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
  } catch (networkError) {
    throw new Error(
      `Unable to reach the server. Please check your connection and try again. (${networkError.message})`
    );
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
    const text = await response.text();
    payload = text ? { message: text } : null;
  }

  if (!response.ok) {
    const message =
      payload?.error ||
      payload?.message ||
      `${fallbackErrorMessage} (status ${response.status}).`;
    const error = new Error(message);
    error.status = response.status;
    error.details = payload;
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
  return postJson('/api/analyze', profile, 'Analysis request failed');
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
    'Roadmap generation failed'
  );
}
