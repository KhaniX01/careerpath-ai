/**
 * POST user profile to the serverless analysis endpoint.
 * @param {object} profile
 * @returns {Promise<object>}
 */
export async function analyzeProfile(profile) {
  let response;

  try {
    response = await fetch('/api/analyze', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(profile),
    });
  } catch (networkError) {
    throw new Error(
      `Unable to reach the analysis service. Please check your connection and try again. (${networkError.message})`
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
      `Analysis request failed with status ${response.status}.`;
    const error = new Error(message);
    error.status = response.status;
    error.details = payload;
    throw error;
  }

  return payload;
}
