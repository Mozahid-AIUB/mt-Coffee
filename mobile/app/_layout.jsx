import { useEffect } from "react";
import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { AuthProvider, useAuth } from "../src/context/AuthContext";
import { onNotificationTapped } from "../src/utils/push";
import { ToastProvider } from "../src/components/Toast";
import { ScreenLoader } from "../src/components/Screen";
import { ThemeProvider, useTheme } from "../src/theme/useTheme";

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

/**
 * Opens the screen a notification is about.
 *
 * A reminder is useless if it drops you on whatever screen you had open
 * last: the tap has to land where the thing it is about lives.
 */
function useNotificationRouting() {
  const { user, isAdmin, restoring } = useAuth();
  const router = useRouter();

  useEffect(() => {
    // Routing before the session is known would send a signed-out user
    // into a screen the layout immediately bounces them out of
    if (restoring || !user) return;

    return onNotificationTapped((data) => {
      if (data.type === "lunch-reminder") {
        router.navigate("/(tabs)/lunch");
      } else if (data.type === "snack-order" && isAdmin) {
        router.navigate("/(admin)/orders");
      }
    });
  }, [restoring, user, isAdmin, router]);
}

function RootNavigator() {
  const { restoring } = useAuth();
  const c = useTheme();

  useProtectedRoutes();
  useNotificationRouting();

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

// Split out so it can call useTheme: the provider has to be above it
function ThemedApp() {
  const c = useTheme();

  return (
    <AuthProvider>
      <ToastProvider>
        <StatusBar style={c.isDark ? "light" : "dark"} />
        <RootNavigator />
      </ToastProvider>
    </AuthProvider>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <ThemedApp />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
