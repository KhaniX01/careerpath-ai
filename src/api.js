function looksLikeRawData(text) {
  const trimmed = String(text || '').trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('{') || trimmed.startsWith('[') || trimmed.startsWith('<')) return true;
  if (/\{[\s\S]*\}/.test(trimmed)) return true;
  return false;
}

function toFriendlyErrorMessage(status, payload, fallbackErrorMessage) {
  if (status === 429) {
    return 'Too many requests, please wait a minute.';
  }

  if (status === 400) {
    const candidate = payload?.error;
    if (typeof candidate === 'string' && candidate.trim() && !looksLikeRawData(candidate)) {
      return candidate.trim();
    }
    return 'Please check your inputs and try again.';
  }

  if (status >= 500) {
    return 'The AI service is temporarily unavailable. Please try again in a moment.';
  }

  return fallbackErrorMessage || 'Something went wrong. Please try again.';
}

async function postJson(endpoint, body, fallbackErrorMessage) {
  let response;

  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error('Unable to reach the server. Please check your connection and try again.');
  }

  let payload = null;
  const contentType = response.headers.get('content-type') || '';

  if (contentType.includes('application/json')) {
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
  } else {
    try {
      await response.text();
    } catch {
      // ignore body read errors
    }
    payload = null;
  }

  if (!response.ok) {
    const message = toFriendlyErrorMessage(response.status, payload, fallbackErrorMessage);
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }

  return payload;
}

/**
 * POST user profile to /api/analyze.
 * @param {object} profile
 * @returns {Promise<object>}
 */
export async function analyzeProfile(profile) {
  return postJson('/api/analyze', profile, 'Unable to analyze your profile right now.');
}

/**
 * POST profile + chosen career to /api/roadmap.
 * @param {object} profile
 * @param {{ title: string, missing_skills: string[] }} career
 * @returns {Promise<object>}
 */
export async function generateRoadmap(profile, career) {
  return postJson(
    '/api/roadmap',
    {
      profile,
      career: {
        title: career.title,
        missing_skills: Array.isArray(career.missing_skills) ? career.missing_skills : [],
      },
    },
    'Unable to generate your roadmap right now.'
  );
}
