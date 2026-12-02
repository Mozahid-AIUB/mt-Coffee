import { Stack } from "expo-router";

import { useTheme } from "../../src/theme/useTheme";

/**
 * Login and register.
 *
 * Register is pushed onto login rather than replacing it, so the platform's
 * own back — the Android hardware button, an iOS swipe, or the arrow in the
 * header — returns to login without the screen having to handle it.
 *
 * Login itself has no header: it is the root of this stack, so there is
 * nothing to go back to, and Android's back button leaves the app as it
 * should from a first screen.
 */
export default function AuthLayout() {
  const c = useTheme();

  return (
    <Stack
      screenOptions={{
        contentStyle: { backgroundColor: c.bg },
        headerStyle: { backgroundColor: c.bg },
        headerTintColor: c.fg,
        headerShadowVisible: false,
        headerTitleStyle: { fontSize: c.fontSize.base, fontWeight: "600" },
      }}
    >
      <Stack.Screen name="login" options={{ headerShown: false }} />
      <Stack.Screen
        name="register"
        options={{
          title: "Create account",
          headerBackTitle: "Login",
        }}
      />
    </Stack>
  );
}
