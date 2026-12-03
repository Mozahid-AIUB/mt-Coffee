import { Platform } from "react-native";
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";

import { registerExpoToken, unregisterExpoToken } from "../api/pushApi";

/**
 * Push notifications for the app.
 *
 * The web client uses the Web Push standard: a browser endpoint plus p256dh
 * and auth keys. A phone cannot produce those. Expo issues a single opaque
 * token instead — ExponentPushToken[...] — and Expo's service fans it out to
 * APNs and FCM.
 *
 * The API stores both: push_subscriptions.channel says which protocol a row
 * speaks, and POST /push/expo-token registers one of these tokens.
 */

// A notification arriving while the app is open should still be seen: the
// tea server is walking around with the app in front of them.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/**
 * Android groups notifications into channels, and one has to exist before
 * any notification can be shown. iOS ignores this.
 */
export async function configureAndroidChannel() {
  if (Platform.OS !== "android") return;

  await Notifications.setNotificationChannelAsync("default", {
    name: "Lunch and snacks",
    importance: Notifications.AndroidImportance.DEFAULT,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: "#b5651d",
  });
}

/**
 * Asks for permission if it has not been answered yet, and returns the
 * device's Expo push token.
 *
 * Returns null rather than throwing when push is unavailable: on a simulator,
 * when the user declines, or when the project ID is missing. Push is a
 * convenience here — the app polls as well — so a failure must not block
 * signing in.
 */
export async function registerForPush() {
  // Simulators have no push support, and asking there only produces errors
  if (!Device.isDevice) return null;

  await configureAndroidChannel();

  const { status: existing } = await Notifications.getPermissionsAsync();
  let status = existing;

  // Asking again after a refusal does nothing on either platform; the user
  // has to re-enable it in system settings
  if (status !== "granted") {
    const asked = await Notifications.requestPermissionsAsync();
    status = asked.status;
  }

  if (status !== "granted") return null;

  // EAS needs the project ID to issue a token for the right app
  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ??
    Constants.easConfig?.projectId;

  if (!projectId) return null;

  try {
    const { data: token } = await Notifications.getExpoPushTokenAsync({
      projectId,
    });

    // Registering is what actually makes the device reachable; a token the
    // API never saw is of no use to anyone
    await registerExpoToken(token);

    return token;
  } catch {
    // No network, a project not set up for push, or the API refused it
    return null;
  }
}

/**
 * Stops notifications reaching this device.
 *
 * The token is left on the device — Expo keeps issuing the same one — and
 * only the API's copy goes, so turning notifications back on costs one
 * request rather than another permission prompt.
 */
export async function unregisterPush() {
  if (!Device.isDevice) return;

  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ??
    Constants.easConfig?.projectId;

  if (!projectId) return;

  try {
    const { data: token } = await Notifications.getExpoPushTokenAsync({
      projectId,
    });
    await unregisterExpoToken(token);
  } catch {
    // Offline, or the API never had it. The preference is off either way.
  }
}

/** Whether the user has already granted permission. */
export async function hasPushPermission() {
  if (!Device.isDevice) return false;
  const { status } = await Notifications.getPermissionsAsync();
  return status === "granted";
}

/**
 * Runs when a notification is tapped, including from a cold start.
 * `handler` receives the notification's data payload, so a reminder can open
 * the lunch screen and a new order can open the queue.
 */
export function onNotificationTapped(handler) {
  const subscription = Notifications.addNotificationResponseReceivedListener(
    (response) => {
      handler(response.notification.request.content.data ?? {});
    }
  );

  // A tap that launched the app is not delivered to the listener
  Notifications.getLastNotificationResponseAsync()
    .then((response) => {
      if (response) handler(response.notification.request.content.data ?? {});
    })
    .catch(() => {});

  return () => subscription.remove();
}
