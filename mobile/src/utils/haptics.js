import * as Haptics from "expo-haptics";

import { peekPrefs } from "./prefs";

/**
 * Touch feedback, respecting the Haptics preference.
 *
 * This is most of what separates an app from a website on the same phone:
 * a confirmation you feel lands before you have read it. Every call is
 * fire-and-forget — nothing waits on a vibration, and a device without a
 * motor simply does nothing.
 */

const run = (fn) => {
  if (!peekPrefs().haptics) return;
  fn().catch(() => {});
};

/** A tap on a button or a choice. */
export const tapped = () =>
  run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));

/** A deliberate action: placing an order, picking a dish. */
export const pressed = () =>
  run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));

/** It worked — checked in, order placed, status moved. */
export const succeeded = () =>
  run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));

/** It did not work. */
export const failed = () =>
  run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error));

/** Something needs a second look before going ahead. */
export const warned = () =>
  run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning));
