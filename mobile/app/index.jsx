import { Redirect } from "expo-router";

import { useAuth } from "../src/context/AuthContext";
import { ScreenLoader } from "../src/components/Screen";
import { homeRouteFor } from "../src/utils/roles";

/**
 * The entry route. expo-router needs a screen at "/" — route groups alone
 * do not match it — so this sends each visitor to their landing screen:
 * login when signed out, and the role's home when signed in.
 */
export default function Index() {
  const { user, restoring } = useAuth();

  if (restoring) return <ScreenLoader />;
  if (!user) return <Redirect href="/(auth)/login" />;

  return <Redirect href={homeRouteFor(user)} />;
}
