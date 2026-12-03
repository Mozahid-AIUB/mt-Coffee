import { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { useTheme } from "../theme/useTheme";

/**
 * The app's mark: a cup with steam rising off it.
 *
 * The steam loops rather than sitting still, because a login screen is a
 * moment of waiting and a small sign of life makes it feel like something
 * is running rather than stuck.
 */

/** One wisp, drifting up and fading as it goes. */
function Steam({ delay, offsetX, color }) {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(progress, {
          toValue: 1,
          duration: 2600,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        // Reset instantly, out of sight at zero opacity
        Animated.timing(progress, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
      ])
    );

    loop.start();
    return () => loop.stop();
  }, [progress, delay]);

  return (
    <Animated.View
      style={[
        styles.steam,
        {
          backgroundColor: color,
          left: offsetX,
          opacity: progress.interpolate({
            inputRange: [0, 0.25, 0.75, 1],
            outputRange: [0, 0.55, 0.3, 0],
          }),
          transform: [
            {
              translateY: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [0, -22],
              }),
            },
            {
              scaleX: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [1, 1.8],
              }),
            },
          ],
        },
      ]}
    />
  );
}

export default function SteamingCup({ size = 72 }) {
  const c = useTheme();

  return (
    <View style={[styles.wrap, { width: size, height: size * 1.45 }]}>
      <View style={styles.steamRow}>
        <Steam delay={0} offsetX={size * 0.26} color={c.accent} />
        <Steam delay={850} offsetX={size * 0.46} color={c.accent} />
        <Steam delay={1700} offsetX={size * 0.66} color={c.accent} />
      </View>

      <View
        style={[
          styles.badge,
          { backgroundColor: c.accent, borderRadius: size * 0.3, width: size, height: size },
        ]}
      >
        {/* A mug: body, handle, and the surface of what is in it */}
        <Svg width={size * 0.5} height={size * 0.5} viewBox="0 0 24 24" fill="none">
          <Path
            d="M4 8h12v7a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V8Z"
            stroke={c.accentFg}
            strokeWidth={1.9}
            strokeLinejoin="round"
          />
          <Path
            d="M16 10h1.5a2.5 2.5 0 0 1 0 5H16"
            stroke={c.accentFg}
            strokeWidth={1.9}
            strokeLinecap="round"
          />
          <Path
            d="M4 12h12"
            stroke={c.accentFg}
            strokeWidth={1.5}
            strokeLinecap="round"
            opacity={0.55}
          />
        </Svg>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: "center", justifyContent: "flex-end" },
  steamRow: { position: "absolute", top: 0, left: 0, right: 0, height: 34 },
  steam: {
    position: "absolute",
    bottom: 0,
    width: 3,
    height: 14,
    borderRadius: 2,
  },
  badge: { alignItems: "center", justifyContent: "center" },
});
