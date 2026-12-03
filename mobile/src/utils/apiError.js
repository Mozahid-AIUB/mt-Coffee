/**
 * The sentence to show a user when an API call fails.
 *
 * axios sets e.message to "Request failed with status code 400", which says
 * nothing a person can act on. The API's own message — "The dishes cannot be
 * changed because employees have already checked in." — is the one worth
 * reading, and it lives in the response body.
 */
// The error an axios interceptor rejects with after a failed refresh is
// the refresh call's own, so its URL is what identifies this case.
function isExpiredSession(error) {
  return Boolean(error?.config?.url?.includes("/auth/refresh"));
}

export function apiErrorMessage(error, fallback = "Something went wrong. Please try again.") {
  // A 401 that survived the interceptor means the refresh failed too, so
  // the session is over and the app is already on its way to login. Saying
  // "cannot reach the server" there is simply wrong.
  if (error?.response?.status === 401 || isExpiredSession(error)) {
    return "Your session has expired. Please sign in again.";
  }

  // No response at all: the request never reached the server
  if (!error?.response) {
    return "Cannot reach the server. Check your connection and try again.";
  }

  const { status, data } = error.response;

  // Validation failures arrive as { errors: { field: message } }
  if (data?.errors && typeof data.errors === "object") {
    const first = Object.values(data.errors)[0];
    if (first) return String(first);
  }

  if (typeof data?.message === "string" && data.message) return data.message;

  // Nest sometimes sends message as an array of constraint strings
  if (Array.isArray(data?.message) && data.message.length) {
    return String(data.message[0]);
  }

  // Nothing usable in the body: say something true about the status
  if (status === 401) return "Your session has expired. Please sign in again.";
  if (status === 403) return "You do not have permission to do that.";
  if (status === 404) return "That item no longer exists. Try refreshing.";
  if (status === 429) return "Too many attempts. Please wait a minute and try again.";
  if (status >= 500) return "The server had a problem. Please try again in a moment.";

  return fallback;
}
