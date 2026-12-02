import { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, Text, View } from "react-native";
import { Check } from "lucide-react-native";

import { useTheme } from "../theme/useTheme";

/**
 * The confirmation after checking in.
 *
 * It animates in rather than appearing: the tick springs up and the panel
 * settles under it. Checking in is the one thing an employee opens this app
 * to do, so the moment it lands is worth marking — and the movement makes
 * it unmistakable that something happened.
 */
export default function CheckedInBanner({ dishName }) {
  const c = useTheme();

  const tick = useRef(new Animated.Value(0)).current;
  const panel = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.spring(tick, {
        toValue: 1,
        friction: 4,
        tension: 90,
        useNativeDriver: true,
      }),
      Animated.timing(panel, {
        toValue: 1,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [tick, panel]);

  return (
    <View
      style={[
        styles.wrap,
        { backgroundColor: `${c.success}1a`, borderRadius: c.radius.card },
      ]}
    >
      <Animated.View
        style={[
          styles.tick,
          {
            backgroundColor: c.success,
            transform: [
              { scale: tick },
              // Overshoots a little before settling, so it reads as a pop
              {
                rotate: tick.interpolate({
                  inputRange: [0, 1],
                  outputRange: ["-25deg", "0deg"],
                }),
              },
            ],
          },
        ]}
      >
        <Check size={21} color="#ffffff" strokeWidth={3.5} />
      </Animated.View>

      <Animated.View
        style={{
          opacity: panel,
          transform: [
            {
              translateY: panel.interpolate({
                inputRange: [0, 1],
                outputRange: [6, 0],
              }),
            },
          ],
        }}
      >
        <Text style={[styles.title, { color: c.success, fontSize: c.fontSize.base }]}>
          You are checked in
        </Text>
        {dishName ? (
          <Text style={[styles.dish, { color: c.fg, fontSize: c.fontSize.sm }]}>
            {dishName}
          </Text>
        ) : null}
        <Text style={{ color: c.muted, fontSize: c.fontSize.xs, marginTop: 3 }}>
          See you at lunch
        </Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: "center", paddingVertical: 24, paddingHorizontal: 18 },
  tick: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 13,
  },
  title: { fontWeight: "700", textAlign: "center" },
  dish: { fontWeight: "600", textAlign: "center", marginTop: 3 },
});
