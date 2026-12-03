import axios from "axios";
import * as SecureStore from "expo-secure-store";
import Constants from "expo-constants";

const ACCESS_KEY = "mt_access_token";
const REFRESH_KEY = "mt_refresh_token";

// The web client reads VITE_API_URL at build time; Expo exposes the same value
// through app.json -> extra, or EXPO_PUBLIC_API_URL in the environment.
export const API_URL =
  process.env.EXPO_PUBLIC_API_URL ||
  Constants.expoConfig?.extra?.apiUrl ||
  "http://localhost:4000/api";

// SecureStore is async, unlike localStorage, so a request interceptor cannot
// read it without awaiting. Keep the tokens in memory and treat the store as
// the copy that survives a restart.
let accessToken = null;
let refreshToken = null;

export async function loadTokens() {
  try {
    [accessToken, refreshToken] = await Promise.all([
      SecureStore.getItemAsync(ACCESS_KEY),
      SecureStore.getItemAsync(REFRESH_KEY),
    ]);
  } catch {
    accessToken = null;
    refreshToken = null;
  }
  return { accessToken, refreshToken };
}

export async function saveTokens({ access, refresh }) {
  accessToken = access ?? accessToken;
  refreshToken = refresh ?? refreshToken;
  try {
    const writes = [];
    if (access) writes.push(SecureStore.setItemAsync(ACCESS_KEY, access));
    if (refresh) writes.push(SecureStore.setItemAsync(REFRESH_KEY, refresh));
    await Promise.all(writes);
  } catch {
    // Keep the in-memory copy: the session still works until the app closes
  }
}

export async function clearTokens() {
  accessToken = null;
  refreshToken = null;
  try {
    await Promise.all([
      SecureStore.deleteItemAsync(ACCESS_KEY),
      SecureStore.deleteItemAsync(REFRESH_KEY),
    ]);
  } catch {
    // Already gone
  }
}

export const getAccessToken = () => accessToken;

// Logout needs this: the server revokes the token it is handed, and browsers
// hand it over as a cookie.
export const getRefreshToken = () => refreshToken;

// The API keeps the refresh token in an HTTP-only cookie for browsers. There
// is no cookie jar here, so this header asks it to return the token in the
// response body instead. See LoginAuth.controller.ts on the server.
const MOBILE_HEADERS = { "X-Client": "mobile" };

// A free Render instance sleeps after 15 minutes and takes 30-60 seconds
// to wake, so the first request of a session needs far longer than a
// warm one. 15s was failing every cold start.
const REQUEST_TIMEOUT_MS = 60000;

const api = axios.create({
  baseURL: API_URL,
  timeout: REQUEST_TIMEOUT_MS,
  headers: MOBILE_HEADERS,
});

api.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

// A separate instance for the refresh call. Reusing `api` here would let a
// failing refresh retry itself forever.
const refreshClient = axios.create({
  baseURL: API_URL,
  timeout: REQUEST_TIMEOUT_MS,
  headers: MOBILE_HEADERS,
});

// Share one refresh between every request that got a 401 at the same time
let refreshing = null;

// The web client sends the refresh token in a cookie. There is no cookie jar
// here, so it goes in the body instead.
function refreshAccessToken() {
  refreshing ??= refreshClient
    .post("/auth/refresh", { refreshToken })
    .then(async (res) => {
      const { accessToken: access, refreshToken: refresh } = res.data.data;
      await saveTokens({ access, refresh });
      return access;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

// Set by AuthContext so a dead session can send the user back to login
let onSessionExpired = null;
export const setSessionExpiredHandler = (fn) => {
  onSessionExpired = fn;
};

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;

    // Retry once only, and leave 401s from the auth calls alone
    if (
      error.response?.status !== 401 ||
      !original ||
      original._retried ||
      original.url?.includes("/auth/")
    ) {
      return Promise.reject(error);
    }

    original._retried = true;

    try {
      const token = await refreshAccessToken();
      original.headers.Authorization = `Bearer ${token}`;
      return api(original);
    } catch (refreshError) {
      // Refresh failed too: the session is over
      await clearTokens();
      onSessionExpired?.();
      return Promise.reject(refreshError);
    }
  }
);

export default api;
