import api from "./axios";

/**
 * Registering this device for notifications.
 *
 * The web client posts a Web Push subscription to /push/subscribe. A phone
 * has no endpoint URL or encryption keys — Expo holds the APNs and FCM
 * credentials — so it registers one opaque token here instead.
 */
export async function registerExpoToken(token) {
  const res = await api.post("/push/expo-token", { token });
  return res.data;
}

// The same route the web client uses: the endpoint column holds a browser
// URL or an Expo token, and either identifies one device.
export async function unregisterExpoToken(token) {
  const res = await api.delete("/push/subscribe", {
    data: { endpoint: token },
  });
  return res.data;
}
