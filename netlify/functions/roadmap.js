import { callGroqJson, jsonResponse } from '../lib/groq.js';

const MAX_SKILLS = 30;
const MAX_MISSING_SKILLS = 20;
const MAX_INTERESTS = 20;
const MAX_FIELD_LEN = 200;
const VALID_LABELS = new Set(['30 days', '60 days', '90 days']);

const SYSTEM_PROMPT = `You are CareerPath AI, an expert career mentor focused on Pakistan and remote tech/digital careers.
Given a user's profile and a target career (with missing skills), create a practical, focused 90-day learning roadmap.
Return ONLY a valid JSON object matching this exact schema (no markdown, no extra text):
{
  "phases": [
    {
      "label": "30 days",
      "goals": ["string"],
      "free_resources": [
        { "name": "string", "platform": "string" }
      ],
      "project": "string"
    },
    {
      "label": "60 days",
      "goals": ["string"],
      "free_resources": [
        { "name": "string", "platform": "string" }
      ],
      "project": "string"
    },
    {
      "label": "90 days",
      "goals": ["string"],
      "free_resources": [
        { "name": "string", "platform": "string" }
      ],
      "project": "string"
    }
  ]
}
Rules:
- "phases" MUST contain EXACTLY 3 objects with labels "30 days", "60 days", and "90 days" in that order.
- Each phase should have 3 to 5 concise, actionable goals.
- Each phase should have 2 to 4 free resources.
- DO NOT invent URLs or include any http/https links anywhere. Only provide the resource "name" and well-known free "platform" (e.g. freeCodeCamp, Coursera, YouTube, Kaggle, MDN Web Docs, The Odin Project, CS50, Microsoft Learn, Google Cloud Skills Boost, GitHub Docs, Roadmap.sh).
- Each phase must include one concrete hands-on "project" string building portfolio credibility.
- Tailor advice, projects, and job-readiness steps to Pakistan and remote work (e.g. GitHub portfolio, Upwork/LinkedIn positioning, remote team workflows).
- Output ONLY valid JSON.`;

function sanitizeStringArray(arr, fieldName, maxLen) {
  if (arr === undefined || arr === null) return { value: [] };
  if (!Array.isArray(arr)) {
    return { error: `Field "${fieldName}" must be an array of strings.` };
  }
  if (arr.length > maxLen) {
    return { error: `Field "${fieldName}" exceeds the maximum of ${maxLen} items.` };
  }

  const out = [];
  for (const item of arr) {
    if (typeof item !== 'string') {
      return { error: `Every item in "${fieldName}" must be a string.` };
    }
    const trimmed = item.trim();
    if (!trimmed) continue;
    if (trimmed.length > MAX_FIELD_LEN) {
      return { error: `Each item in "${fieldName}" must be at most ${MAX_FIELD_LEN} characters.` };
    }
    out.push(trimmed);
  }
  return { value: out };
}

function sanitizeString(value, fieldName, required = false) {
  if (value === undefined || value === null || value === '') {
    if (required) return { error: `Field "${fieldName}" is required.` };
    return { value: '' };
  }
  if (typeof value !== 'string') {
    return { error: `Field "${fieldName}" must be a string.` };
  }
  const trimmed = value.trim();
  if (trimmed.length > MAX_FIELD_LEN) {
    return { error: `Field "${fieldName}" must be at most ${MAX_FIELD_LEN} characters.` };
  }
  if (required && !trimmed) {
    return { error: `Field "${fieldName}" is required.` };
  }
  return { value: trimmed };
}

function validateInput(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { error: 'Request body must be a JSON object with "profile" and "career".' };
  }

  if (!raw.career || typeof raw.career !== 'object' || Array.isArray(raw.career)) {
    return { error: 'Field "career" must be an object with "title" and "missing_skills".' };
  }

  const title = sanitizeString(raw.career.title, 'career.title', true);
  if (title.error) return title;

  const missingSkills = sanitizeStringArray(
    raw.career.missing_skills,
    'career.missing_skills',
    MAX_MISSING_SKILLS
  );
  if (missingSkills.error) return missingSkills;

  const rawProfile = raw.profile && typeof raw.profile === 'object' ? raw.profile : {};
  const skills = sanitizeStringArray(rawProfile.skills, 'profile.skills', MAX_SKILLS);
  if (skills.error) return skills;

  const interests = sanitizeStringArray(rawProfile.interests, 'profile.interests', MAX_INTERESTS);
  if (interests.error) return interests;

  const education = sanitizeString(rawProfile.education, 'profile.education', false);
  if (education.error) return education;

  const experience = sanitizeString(rawProfile.experience, 'profile.experience', false);
  if (experience.error) return experience;

  const location = sanitizeString(rawProfile.location, 'profile.location', false);
  if (location.error) return location;

  return {
    data: {
      profile: {
        skills: skills.value,
        education: education.value,
        experience: experience.value,
        interests: interests.value,
        location: location.value || 'Pakistan',
      },
      career: {
        title: title.value,
        missing_skills: missingSkills.value,
      },
    },
  };
}

function isValidRoadmapShape(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
  if (!Array.isArray(data.phases) || data.phases.length !== 3) return false;

  for (const phase of data.phases) {
    if (!phase || typeof phase !== 'object' || Array.isArray(phase)) return false;
    if (typeof phase.label !== 'string' || !VALID_LABELS.has(phase.label.trim().toLowerCase())) {
      return false;
    }
    if (!Array.isArray(phase.goals) || phase.goals.length === 0) return false;
    if (!phase.goals.every((g) => typeof g === 'string' && g.trim())) return false;

    if (!Array.isArray(phase.free_resources) || phase.free_resources.length === 0) return false;
    for (const res of phase.free_resources) {
      if (!res || typeof res !== 'object' || Array.isArray(res)) return false;
      if (typeof res.name !== 'string' || !res.name.trim()) return false;
      if (typeof res.platform !== 'string' || !res.platform.trim()) return false;
    }

    if (typeof phase.project !== 'string' || !phase.project.trim()) return false;
  }

  return true;
}

export async function handler(event) {
  if (event.httpMethod !== 'POST') {
    return jsonResponse(405, {
      error: 'Method not allowed. Use POST.',
    });
  }

  let rawBody;
  try {
    rawBody = event.body ? JSON.parse(event.body) : null;
  } catch {
    return jsonResponse(400, {
      error: 'Invalid JSON in request body.',
    });
  }

  const validation = validateInput(rawBody);
  if (validation.error) {
    return jsonResponse(400, { error: validation.error });
  }

  const userPrompt = JSON.stringify(validation.data);

  try {
    const result = await callGroqJson({
      systemPrompt: SYSTEM_PROMPT,
      userPrompt,
      validate: isValidRoadmapShape,
      retryInstruction:
        'Your previous output was invalid JSON or did not match the required roadmap schema. Return ONLY valid JSON with exactly 3 phases labeled "30 days", "60 days", and "90 days", each containing goals[], free_resources[{name, platform}], and project.',
    });
    return jsonResponse(200, result);
  } catch (err) {
    return jsonResponse(err.statusCode || 500, {
      error: err.message || 'Failed to generate roadmap.',
    });
  }
}
