import { StyleSheet, Text, View } from "react-native";

import { useTheme } from "../theme/useTheme";

const LABELS = {
  pending: "Pending",
  preparing: "Preparing",
  served: "Served",
  cancelled: "Cancelled",
};

/**
 * Order status, in the same colours the web client uses. The API sends
 * SnackOrderStatus as an uppercase enum name, so the key is lowercased.
 */
export default function StatusBadge({ status }) {
  const c = useTheme();
  const key = String(status || "").toLowerCase();

  const tint = {
    pending: c.warning,
    preparing: c.accent,
    served: c.success,
    cancelled: c.danger,
  }[key];

  // A hex colour plus "26" is roughly 15% alpha, matching the web client's
  // /15 tints without needing a colour library
  const background = tint ? `${tint}26` : c.surface2;

  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: background, borderRadius: c.radius.pill },
      ]}
    >
      <Text
        style={[
          styles.text,
          { color: tint ?? c.muted, fontSize: c.fontSize.xs },
        ]}
      >
        {LABELS[key] ?? status}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    alignSelf: "flex-start",
  },
  text: {
    fontWeight: "700",
  },
});
