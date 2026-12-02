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

// The full profile, read from the database: id, fullName, employeeId, email,
// role and isActive.
export async function getMe() {
  const res = await api.get("/auth/me");
  return res.data.data;
}

// Only the fields a user may change about themselves. Email and employee ID
// identify the account at sign-in, so those stay with an admin.
export async function updateProfile(changes) {
  const res = await api.patch("/auth/me", changes);
  return res.data.data;
}

// The server revokes every refresh token on success, so the session has to
// be restarted afterwards.
export async function changePassword({ currentPassword, newPassword }) {
  const res = await api.patch("/auth/me/password", {
    currentPassword,
    newPassword,
  });
  return res.data;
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
