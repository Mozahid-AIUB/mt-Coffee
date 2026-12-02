import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

import * as authApi from "../api/authApi";
import { loadTokens, setSessionExpiredHandler } from "../api/axios";
import { isAdmin as roleIsAdmin } from "../utils/roles";

const AuthContext = createContext(null);

// The user object, kept beside the tokens. /auth/me reads the JWT claims, so
// it returns only id, email and role; the full name and employee ID exist
// only in the login response, which is why the whole object is stored.
const USER_KEY = "mt_user";

async function readStoredUser() {
  try {
    const raw = await AsyncStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);

  // SecureStore and AsyncStorage are async, so there is a moment on launch
  // where it is not yet known whether anyone is signed in. Rendering the
  // login screen during it would flash it in front of a signed-in user.
  const [restoring, setRestoring] = useState(true);

  const persistUser = useCallback(async (next) => {
    setUser(next);
    try {
      if (next) {
        await AsyncStorage.setItem(USER_KEY, JSON.stringify(next));
      } else {
        await AsyncStorage.removeItem(USER_KEY);
      }
    } catch {
      // The in-memory user still works for this session
    }
  }, []);

  const signIn = useCallback(
    async (credentials) => {
      const signedIn = await authApi.login(credentials);
      await persistUser(signedIn);
      return signedIn;
    },
    [persistUser]
  );

  const signOut = useCallback(async () => {
    await authApi.logout();
    await persistUser(null);
  }, [persistUser]);

  // Saves the change, then stores what the server actually recorded rather
  // than what was sent, so the screens cannot drift from the database
  const updateProfile = useCallback(
    async (changes) => {
      const updated = await authApi.updateProfile(changes);
      await persistUser(updated);
      return updated;
    },
    [persistUser]
  );

  // Changing the password revokes every refresh token, this device's
  // included, so the session cannot continue
  const changePassword = useCallback(
    async (passwords) => {
      await authApi.changePassword(passwords);
      await persistUser(null);
    },
    [persistUser]
  );

  // Called by the axios interceptor when a refresh fails, which means the
  // refresh token is expired or revoked and the session cannot be saved.
  // The tokens are already cleared by then; this drops the user with them.
  const endSession = useCallback(() => {
    setUser(null);
    AsyncStorage.removeItem(USER_KEY).catch(() => {});
  }, []);

  useEffect(() => {
    setSessionExpiredHandler(endSession);
    return () => setSessionExpiredHandler(null);
  }, [endSession]);

  // Effects run twice in development, and this one performs async writes
  const restored = useRef(false);

  useEffect(() => {
    if (restored.current) return;
    restored.current = true;

    let cancelled = false;

    (async () => {
      try {
        const [{ accessToken }, storedUser] = await Promise.all([
          loadTokens(),
          readStoredUser(),
        ]);

        if (cancelled) return;

        if (!accessToken || !storedUser) {
          return;
        }

        // Trust the stored user so the app opens straight away, then
        // refresh it in the background: /auth/me is the database's copy, so
        // a name changed on another device shows up here. A failure after a
        // failed refresh reaches endSession through the interceptor.
        setUser(storedUser);
        authApi
          .getMe()
          .then((fresh) => {
            if (!cancelled && fresh) void persistUser(fresh);
          })
          .catch(() => {});
      } finally {
        if (!cancelled) setRestoring(false);
      }
    })();

    return () => {
      cancelled = true;
    };
    // persistUser is stable; the restored ref keeps this to one run anyway
  }, [persistUser]);

  const value = useMemo(
    () => ({
      user,
      restoring,
      isAdmin: roleIsAdmin(user),
      signIn,
      signOut,
      updateProfile,
      changePassword,
    }),
    [user, restoring, signIn, signOut, updateProfile, changePassword]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
