import fs from 'node:fs';
import path from 'node:path';
import { callGroqJson, jsonResponse } from '../lib/groq.js';

const MAX_SKILLS = 30;
const MAX_INTERESTS = 20;
const MAX_FIELD_LEN = 200;

const SYSTEM_PROMPT = `You are CareerPath AI, an expert career advisor focused on Pakistan and remote tech/digital careers.
Analyze the user's profile against the provided market role context and return ONLY a valid JSON object matching this exact schema (no markdown, no extra text):
{
  "top_careers": [
    {
      "title": "string",
      "match_score": 0,
      "why": "string (concise 1-2 sentence explanation tailored to the user)",
      "missing_skills": ["string"],
      "salary_note": "string"
    }
  ],
  "strengths": ["string"],
  "skill_gap_summary": "string (concise 2-3 sentence actionable summary)"
}
Rules:
- "top_careers" MUST contain EXACTLY 3 items, ordered from highest to lowest match_score.
- "match_score" MUST be a number between 0 and 100.
- "missing_skills" MUST be an array of concise skill strings not already in the user's skills.
- "strengths" MUST be a non-empty array of concise strings highlighting the user's relevant strengths.
- "skill_gap_summary" MUST be a non-empty string summarizing the key gap and recommended next step.
- Tailor salary notes and advice to the user's preferred location (Pakistan, Remote, or Global).
- Output ONLY valid JSON.`;

function loadSkillsMarket() {
  const candidates = [path.resolve(process.cwd(), 'data/skills-market.json')];

  if (typeof __dirname !== 'undefined') {
    candidates.push(path.resolve(__dirname, '../../data/skills-market.json'));
  }

  for (const filePath of candidates) {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    }
  }

  throw new Error('Could not locate data/skills-market.json');
}

function validateAndSanitizeProfile(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { error: 'Request body must be a JSON object representing a user profile.' };
  }

  if (!Array.isArray(raw.skills) || raw.skills.length === 0) {
    return { error: 'Field "skills" must be a non-empty array of strings.' };
  }

  if (raw.skills.length > MAX_SKILLS) {
    return { error: `Field "skills" exceeds the maximum of ${MAX_SKILLS} skills.` };
  }

  const skills = [];
  for (const item of raw.skills) {
    if (typeof item !== 'string') {
      return { error: 'Every item in "skills" must be a string.' };
    }
    const trimmed = item.trim();
    if (!trimmed) continue;
    if (trimmed.length > MAX_FIELD_LEN) {
      return { error: `Each skill must be at most ${MAX_FIELD_LEN} characters.` };
    }
    skills.push(trimmed);
  }

  if (skills.length === 0) {
    return { error: 'Field "skills" must contain at least one non-empty skill.' };
  }

  const checkStringField = (name) => {
    const val = raw[name];
    if (val === undefined || val === null || val === '') return { value: '' };
    if (typeof val !== 'string') return { error: `Field "${name}" must be a string.` };
    const trimmed = val.trim();
    if (trimmed.length > MAX_FIELD_LEN) {
      return { error: `Field "${name}" must be at most ${MAX_FIELD_LEN} characters.` };
    }
    return { value: trimmed };
  };

  const education = checkStringField('education');
  if (education.error) return education;

  const experience = checkStringField('experience');
  if (experience.error) return experience;

  const targetRole = checkStringField('targetRole');
  if (targetRole.error) return targetRole;

  const location = checkStringField('location');
  if (location.error) return location;

  const interests = [];
  if (raw.interests !== undefined && raw.interests !== null) {
    if (!Array.isArray(raw.interests)) {
      return { error: 'Field "interests" must be an array of strings.' };
    }
    if (raw.interests.length > MAX_INTERESTS) {
      return { error: `Field "interests" exceeds the maximum of ${MAX_INTERESTS} items.` };
    }
    for (const item of raw.interests) {
      if (typeof item !== 'string') {
        return { error: 'Every item in "interests" must be a string.' };
      }
      const trimmed = item.trim();
      if (!trimmed) continue;
      if (trimmed.length > MAX_FIELD_LEN) {
        return { error: `Each interest must be at most ${MAX_FIELD_LEN} characters.` };
      }
      interests.push(trimmed);
    }
  }

  return {
    profile: {
      skills,
      education: education.value,
      experience: experience.value,
      interests,
      targetRole: targetRole.value || null,
      location: location.value || 'Pakistan',
    },
  };
}

function selectTopRelevantRoles(roles, profile, limit = 5) {
  const userSkillsLower = new Set(profile.skills.map((s) => s.toLowerCase()));
  const targetLower = profile.targetRole ? profile.targetRole.toLowerCase() : '';

  const scored = roles.map((role) => {
    let overlap = 0;
    for (const req of role.required_skills) {
      const reqLower = req.toLowerCase();
      if (userSkillsLower.has(reqLower)) {
        overlap += 2;
      } else {
        for (const userSkill of userSkillsLower) {
          if (reqLower.includes(userSkill) || userSkill.includes(reqLower)) {
            overlap += 1;
            break;
          }
        }
      }
    }

    const titleBonus =
      targetLower && role.title.toLowerCase().includes(targetLower) ? 10 : 0;

    return { role, score: overlap + titleBonus };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((entry) => entry.role);
}

function isValidAnalysisShape(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
  if (!Array.isArray(data.top_careers) || data.top_careers.length !== 3) return false;

  for (const career of data.top_careers) {
    if (!career || typeof career !== 'object' || Array.isArray(career)) return false;
    if (typeof career.title !== 'string' || !career.title.trim()) return false;
    if (
      typeof career.match_score !== 'number' ||
      !Number.isFinite(career.match_score) ||
      career.match_score < 0 ||
      career.match_score > 100
    ) {
      return false;
    }
    if (typeof career.why !== 'string' || !career.why.trim()) return false;
    if (
      !Array.isArray(career.missing_skills) ||
      !career.missing_skills.every((s) => typeof s === 'string')
    ) {
      return false;
    }
    if (typeof career.salary_note !== 'string' || !career.salary_note.trim()) return false;
  }

  if (
    !Array.isArray(data.strengths) ||
    !data.strengths.every((s) => typeof s === 'string')
  ) {
    return false;
  }

  if (typeof data.skill_gap_summary !== 'string' || !data.skill_gap_summary.trim()) {
    return false;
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

  const validation = validateAndSanitizeProfile(rawBody);
  if (validation.error) {
    return jsonResponse(400, { error: validation.error });
  }

  const { profile } = validation;

  let marketData;
  try {
    marketData = loadSkillsMarket();
  } catch (err) {
    return jsonResponse(500, {
      error: `Failed to load skills market dataset: ${err.message}`,
    });
  }

  const relevantRoles = selectTopRelevantRoles(marketData.roles || [], profile, 5);

  const userPrompt = JSON.stringify({
    user_profile: profile,
    relevant_market_roles: relevantRoles,
    dataset_note: marketData.note,
  });

  try {
    const result = await callGroqJson({
      systemPrompt: SYSTEM_PROMPT,
      userPrompt,
      validate: isValidAnalysisShape,
      retryInstruction:
        'Your previous output was invalid JSON or did not match the required schema. Return ONLY valid JSON with exactly 3 items in top_careers and all required fields.',
    });
    return jsonResponse(200, result);
  } catch (err) {
    return jsonResponse(err.statusCode || 500, {
      error: err.message || 'Failed to generate analysis.',
    });
  }
}
