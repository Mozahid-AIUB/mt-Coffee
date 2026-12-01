import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTheme } from "../theme/useTheme";

const ToastContext = createContext(null);

const VISIBLE_MS = 2200;
const FADE_MS = 200;

/**
 * Brief confirmations: "Checked in", "Order placed". A modal dialog would
 * interrupt for something the user already expects, so these appear over the
 * screen and leave on their own.
 */
export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  const opacity = useRef(new Animated.Value(0)).current;
  const timer = useRef(null);

  const show = useCallback(
    (message, variant = "success") => {
      if (!message) return;
      if (timer.current) clearTimeout(timer.current);

      setToast({ message, variant });

      Animated.timing(opacity, {
        toValue: 1,
        duration: FADE_MS,
        useNativeDriver: true,
      }).start();

      timer.current = setTimeout(() => {
        Animated.timing(opacity, {
          toValue: 0,
          duration: FADE_MS,
          useNativeDriver: true,
        }).start(({ finished }) => {
          if (finished) setToast(null);
        });
      }, VISIBLE_MS);
    },
    [opacity]
  );

  // A pending timer would fire into an unmounted tree
  useEffect(() => () => timer.current && clearTimeout(timer.current), []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      {toast && <Toast message={toast.message} variant={toast.variant} opacity={opacity} />}
    </ToastContext.Provider>
  );
}

function Toast({ message, variant, opacity }) {
  const c = useTheme();
  const insets = useSafeAreaInsets();

  const background = variant === "error" ? c.danger : c.success;

  return (
    <Animated.View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      style={[
        styles.wrap,
        { bottom: insets.bottom + c.spacing.xxl, opacity },
      ]}
    >
      <View style={[styles.toast, { backgroundColor: background, borderRadius: c.radius.pill }]}>
        <Text style={[styles.text, { fontSize: c.fontSize.sm }]} numberOfLines={2}>
          {message}
        </Text>
      </View>
    </Animated.View>
  );
}

export function useToast() {
  const show = useContext(ToastContext);
  if (!show) throw new Error("useToast must be used inside ToastProvider");
  return show;
}

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    left: 16,
    right: 16,
    alignItems: "center",
  },
  toast: {
    paddingHorizontal: 18,
    paddingVertical: 11,
    maxWidth: "100%",
  },
  text: {
    color: "#ffffff",
    fontWeight: "600",
    textAlign: "center",
  },
});
