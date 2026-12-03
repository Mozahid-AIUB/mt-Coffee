import { createContext, useContext, useEffect, useMemo, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { dark, fontSize, light, radius, spacing } from "./colors";

const KEY = "mt_theme";

/**
 * Light by default, as on the web.
 *
 * The device's own appearance setting is deliberately not followed: the web
 * client starts light and remembers what the user picked, and an employee
 * who uses both should not meet two different-looking products. The choice
 * is theirs to make in the Me tab.
 */
const DEFAULT_SCHEME = "light";

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [scheme, setScheme] = useState(DEFAULT_SCHEME);

  // Restore the saved choice. Until it arrives the app renders light, which
  // is the default anyway, so there is nothing to flash.
  useEffect(() => {
    let cancelled = false;

    AsyncStorage.getItem(KEY)
      .then((saved) => {
        if (cancelled) return;
        if (saved === "light" || saved === "dark") setScheme(saved);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  const value = useMemo(() => {
    const colors = scheme === "dark" ? dark : light;

    const setTheme = (next) => {
      setScheme(next);
      AsyncStorage.setItem(KEY, next).catch(() => {});
    };

    return {
      ...colors,
      isDark: scheme === "dark",
      scheme,
      setTheme,
      toggleTheme: () => setTheme(scheme === "dark" ? "light" : "dark"),
      radius,
      spacing,
      fontSize,
    };
  }, [scheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/**
 * The colour set in use, plus the scales every screen shares. Screens read
 * `c.bg` and `c.fg` rather than branching on the scheme themselves.
 */
export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider");
  return ctx;
}
