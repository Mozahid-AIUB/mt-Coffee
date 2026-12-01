import { useEffect } from "react";
import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { AuthProvider, useAuth } from "../src/context/AuthContext";
import { ToastProvider } from "../src/components/Toast";
import { ScreenLoader } from "../src/components/Screen";
import { useTheme } from "../src/theme/useTheme";

/**
 * Stands in for the web client's ProtectedRoute and AdminRoute: a signed-out
 * user is sent to login, and a signed-in one is kept out of the auth screens
 * and out of the group their role does not belong to.
 *
 * Redirecting from an effect rather than rendering <Redirect> keeps it to one
 * navigation per change, and expo-router needs the navigator mounted before
 * it will accept one.
 */
function useProtectedRoutes() {
  const { user, restoring, isAdmin } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (restoring) return;

    const group = segments[0];
    const inAuthGroup = group === "(auth)";

    // app/index.jsx owns "/" and redirects from there; stepping in here as
    // well would fight it
    if (!group) return;

    if (!user) {
      if (!inAuthGroup) router.replace("/(auth)/login");
      return;
    }

    if (inAuthGroup) {
      router.replace(isAdmin ? "/(admin)/orders" : "/(tabs)/lunch");
      return;
    }

    // An employee cannot reach the admin group. An admin is left alone in
    // the employee group: the tea server eats lunch too, and the web client
    // lets admins open those pages as well.
    if (!isAdmin && group === "(admin)") {
      router.replace("/(tabs)/lunch");
    }
  }, [user, restoring, isAdmin, segments, router]);
}

function RootNavigator() {
  const { restoring } = useAuth();
  const c = useTheme();

  useProtectedRoutes();

  if (restoring) return <ScreenLoader />;

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: c.bg },
        animation: "fade",
      }}
    />
  );
}

export default function RootLayout() {
  const c = useTheme();

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <ToastProvider>
          <StatusBar style={c.isDark ? "light" : "dark"} />
          <RootNavigator />
        </ToastProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
