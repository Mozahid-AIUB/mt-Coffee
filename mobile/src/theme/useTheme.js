import { useColorScheme } from "react-native";

import { dark, fontSize, light, radius, spacing } from "./colors";

/**
 * The colour set matching the device's appearance setting, plus the scales
 * every screen shares. Screens read `c.bg` and `c.fg` rather than branching
 * on the scheme themselves.
 *
 * useColorScheme returns null before the setting is known, so light is the
 * fallback.
 */
export function useTheme() {
  const scheme = useColorScheme();
  const colors = scheme === "dark" ? dark : light;

  return {
    ...colors,
    isDark: scheme === "dark",
    radius,
    spacing,
    fontSize,
  };
}
