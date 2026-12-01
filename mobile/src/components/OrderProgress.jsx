import { StyleSheet, Text, View } from "react-native";

import { useTheme } from "../theme/useTheme";

// The order a snack order moves through, matching SnacksService's
// allowedTransitions. CANCELLED leaves the track entirely.
const STEPS = [
  { status: "PENDING", label: "Ordered" },
  { status: "PREPARING", label: "Making" },
  { status: "SERVED", label: "Served" },
];

/**
 * Where an order has got to, as three dots on a line.
 *
 * "Preparing" on its own says what is happening but not how far along it is.
 * Waiting is easier when the distance left is visible, and it saves the
 * walk over to the counter to ask.
 */
export default function OrderProgress({ status }) {
  const c = useTheme();

  if (status === "CANCELLED") return null;

  const current = STEPS.findIndex((s) => s.status === status);
  if (current < 0) return null;

  return (
    <View style={styles.row} accessibilityLabel={`Order ${STEPS[current].label}`}>
      {STEPS.map((step, index) => {
        const done = index <= current;
        const isLast = index === STEPS.length - 1;

        return (
          <View key={step.status} style={[styles.step, !isLast && styles.stepGrow]}>
            <View style={styles.dotRow}>
              <View
                style={[
                  styles.dot,
                  {
                    backgroundColor: done ? c.accent : "transparent",
                    borderColor: done ? c.accent : c.border,
                  },
                  // The step in progress is larger, so the eye lands on it
                  index === current && styles.dotCurrent,
                ]}
              />
              {!isLast && (
                <View
                  style={[
                    styles.line,
                    { backgroundColor: index < current ? c.accent : c.border },
                  ]}
                />
              )}
            </View>

            <Text
              style={[
                styles.label,
                {
                  color: index === current ? c.accent : c.muted,
                  fontSize: c.fontSize.xs,
                  fontWeight: index === current ? "700" : "500",
                },
              ]}
            >
              {step.label}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", marginTop: 10 },
  step: { alignItems: "flex-start" },
  stepGrow: { flex: 1 },
  dotRow: { flexDirection: "row", alignItems: "center", alignSelf: "stretch" },
  dot: { width: 9, height: 9, borderRadius: 5, borderWidth: 1.5 },
  dotCurrent: { width: 12, height: 12, borderRadius: 6, marginLeft: -1.5 },
  line: { flex: 1, height: 1.5, marginHorizontal: 3 },
  label: { marginTop: 5 },
});
