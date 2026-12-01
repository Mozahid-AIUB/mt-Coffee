import api, { clearTokens, getRefreshToken, saveTokens } from "./axios";

// The API returns { success, message, data } everywhere, and for login
// data holds { accessToken, refreshToken, user }. The refresh token is in the
// body only because axios.js sends the X-Client: mobile header.
export async function login(credentials) {
  const res = await api.post("/auth/login", credentials);
  const { accessToken, refreshToken, user } = res.data.data;
  await saveTokens({ access: accessToken, refresh: refreshToken });
  return user;
}

export async function register(details) {
  const res = await api.post("/auth/register", details);
  return res.data;
}

// Reads the JWT claims, not the database, so this is only { id, email, role } —
// no full name or employee ID. AuthContext stores the richer user object from
// login and uses this call to confirm the session is still valid.
export async function getMe() {
  const res = await api.get("/auth/me");
  return res.data.data;
}

// The server revokes the token it is given, and silently succeeds without one,
// so the refresh token has to go in the body: browsers send it as a cookie.
// Clearing the local tokens must happen even when that call fails, or the app
// stays signed in.
export async function logout() {
  try {
    await api.post("/auth/logout", { refreshToken: getRefreshToken() });
  } catch {
    // Offline or already expired: the local tokens still go
  } finally {
    await clearTokens();
  }
}
