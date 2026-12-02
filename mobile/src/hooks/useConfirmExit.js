import { useEffect, useRef } from "react";
import { BackHandler, Platform } from "react-native";

const WINDOW_MS = 2000;

/**
 * Makes Android's back button ask before leaving.
 *
 * On a first-level screen, back closes the app. One stray press while
 * reaching for something else and the whole app is gone — annoying when you
 * are mid-order. Two presses within two seconds confirm it instead.
 *
 * iOS has no hardware back, so this does nothing there.
 *
 * @param onFirstPress called on the first press, to show the hint
 */
export function useConfirmExit(onFirstPress) {
  const armed = useRef(false);
  const timer = useRef(null);

  useEffect(() => {
    if (Platform.OS !== "android") return;

    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        if (armed.current) return false; // let the system close the app

        armed.current = true;
        onFirstPress?.();

        timer.current = setTimeout(() => {
          armed.current = false;
        }, WINDOW_MS);

        return true; // handled: do not exit yet
      }
    );

    return () => {
      subscription.remove();
      if (timer.current) clearTimeout(timer.current);
    };
  }, [onFirstPress]);
}
