const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const DEFAULT_GROQ_MODEL = 'openai/gpt-oss-120b';
const FALLBACK_GROQ_MODEL = 'openai/gpt-oss-20b';
const SECONDARY_FALLBACK_MODEL = 'qwen/qwen3.8-27b';
const MAX_COMPLETION_TOKENS = 4096;

export function jsonResponse(statusCode, body) {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
    },
    body: JSON.stringify(body),
  };
}

function getCandidateModels() {
  const configured = (process.env.GROQ_MODEL || '').trim();
  const list = [
    configured || DEFAULT_GROQ_MODEL,
    DEFAULT_GROQ_MODEL,
    FALLBACK_GROQ_MODEL,
    SECONDARY_FALLBACK_MODEL,
  ];
  return Array.from(new Set(list.filter(Boolean)));
}

function stripMarkdownFences(text) {
  let cleaned = String(text || '').trim();
  const fencedMatch = cleaned.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fencedMatch) {
    cleaned = fencedMatch[1].trim();
  }
  return cleaned;
}

function isModelNotFoundError(status, bodyText) {
  if (status === 404) return true;
  return /model_not_found|model.*does not exist|model.*not found/i.test(bodyText || '');
}

function isResponseFormatRejected(status, bodyText) {
  if (status !== 400) return false;
  return /response_format|json_object|failed to validate json|json mode/i.test(bodyText || '');
}

async function requestGroqCompletion(apiKey, model, messages, useJsonObjectFormat) {
  const body = {
    model,
    temperature: 0.3,
    max_completion_tokens: MAX_COMPLETION_TOKENS,
    messages,
  };

  if (useJsonObjectFormat) {
    body.response_format = { type: 'json_object' };
  }

  return fetch(GROQ_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
  });
}

async function callGroq(apiKey, messages, modelCandidates) {
  let lastError = null;

  for (const model of modelCandidates) {
    let response = await requestGroqCompletion(apiKey, model, messages, true);

    if (response.status === 429) {
      const err = new Error('Rate limit exceeded from AI provider. Please try again shortly.');
      err.statusCode = 429;
      throw err;
    }

    if (!response.ok) {
      const text = await response.text().catch(() => '');

      if (isModelNotFoundError(response.status, text)) {
        lastError = new Error(`Model "${model}" unavailable (${response.status}).`);
        lastError.statusCode = 404;
        continue;
      }

      if (isResponseFormatRejected(response.status, text)) {
        const plainJsonMessages = messages.map((msg, idx) =>
          idx === 0 && msg.role === 'system'
            ? { ...msg, content: `${msg.content}\n\nIMPORTANT: Return ONLY valid JSON.` }
            : msg
        );
        response = await requestGroqCompletion(apiKey, model, plainJsonMessages, false);

        if (response.status === 429) {
          const err = new Error('Rate limit exceeded from AI provider. Please try again shortly.');
          err.statusCode = 429;
          throw err;
        }

        if (!response.ok) {
          const retryText = await response.text().catch(() => '');
          if (isModelNotFoundError(response.status, retryText)) {
            lastError = new Error(`Model "${model}" unavailable (${response.status}).`);
            lastError.statusCode = 404;
            continue;
          }
          const err = new Error(
            `AI provider returned status ${response.status}${retryText ? `: ${retryText.slice(0, 200)}` : ''}`
          );
          err.statusCode = 500;
          throw err;
        }
      } else {
        const err = new Error(
          `AI provider returned status ${response.status}${text ? `: ${text.slice(0, 200)}` : ''}`
        );
        err.statusCode = 500;
        throw err;
      }
    }

    const payload = await response.json();
    const content = payload?.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || !content.trim()) {
      throw new Error(`AI provider returned an empty completion for model "${model}".`);
    }

    return { content, model };
  }

  const finalErr = lastError || new Error('No available Groq chat model found.');
  finalErr.statusCode = 500;
  throw finalErr;
}

/**
 * Calls Groq chat completions with model fallback, JSON-mode fallback,
 * markdown fence stripping, schema validation, and a single retry on parse/shape error.
 */
export async function callGroqJson({
  systemPrompt,
  userPrompt,
  validate,
  retryInstruction = 'Your previous output was invalid JSON or did not match the required schema. Return ONLY valid JSON matching the exact schema.',
}) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    const err = new Error('Server configuration error: GROQ_API_KEY is not set.');
    err.statusCode = 500;
    throw err;
  }

  const baseMessages = [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: userPrompt },
  ];

  const modelCandidates = getCandidateModels();
  let lastParseError = null;

  for (let attempt = 1; attempt <= 2; attempt++) {
    const messages =
      attempt === 1
        ? baseMessages
        : [...baseMessages, { role: 'user', content: retryInstruction }];

    const { content } = await callGroq(apiKey, messages, modelCandidates);

    try {
      const cleaned = stripMarkdownFences(content);
      const parsed = JSON.parse(cleaned);
      if (typeof validate !== 'function' || validate(parsed)) {
        return parsed;
      }
      lastParseError = 'Model JSON did not match the required response shape.';
    } catch {
      lastParseError = 'Model response was not valid JSON.';
    }
  }

  const err = new Error(
    `Failed to generate a valid JSON response after retry. ${lastParseError || ''}`.trim()
  );
  err.statusCode = 500;
  throw err;
}
