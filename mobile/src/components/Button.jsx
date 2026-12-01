import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";

import { useTheme } from "../theme/useTheme";

/**
 * variant: "primary" (filled), "secondary" (outlined), "danger" (destructive)
 *
 * While `loading`, the press handler is detached and the label is replaced by
 * a spinner, so a double tap cannot place two orders.
 */
export default function Button({
  children,
  onPress,
  variant = "primary",
  loading = false,
  disabled = false,
  icon: Icon,
  style,
}) {
  const c = useTheme();
  const inactive = disabled || loading;

  const palette = {
    primary: { bg: c.accent, fg: c.accentFg, border: "transparent" },
    secondary: { bg: "transparent", fg: c.fg, border: c.border },
    danger: { bg: "transparent", fg: c.danger, border: c.danger },
  }[variant];

  return (
    <Pressable
      onPress={inactive ? undefined : onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy: loading }}
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor: palette.bg,
          borderColor: palette.border,
          borderRadius: c.radius.md,
          opacity: inactive ? 0.55 : pressed ? 0.85 : 1,
          transform: [{ scale: pressed && !inactive ? 0.985 : 1 }],
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={palette.fg} />
      ) : (
        <View style={styles.content}>
          {Icon && <Icon size={18} color={palette.fg} />}
          <Text
            style={[styles.label, { color: palette.fg, fontSize: c.fontSize.base }]}
            numberOfLines={1}
          >
            {children}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    // 48 clears the 44pt minimum touch target on both platforms
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    paddingHorizontal: 20,
  },
  content: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  label: {
    fontWeight: "600",
  },
});
