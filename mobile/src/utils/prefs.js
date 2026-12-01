import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * Per-device preferences. These belong to the phone, not the account: a user
 * who silences notifications on their tablet still wants them on their
 * phone, so they are not sent to the API.
 */
const KEY = "mt_prefs";

const DEFAULTS = {
  // Off until the user turns it on, so the permission prompt is something
  // they asked for rather than something the app sprang on them
  notifications: false,
  haptics: true,
  // The desk or room the last snack order went to. People sit in the same
  // place most days, and retyping it on every order is the kind of friction
  // that stops them ordering at all.
  lastLocation: "",
};

// Read once, then served from memory: haptics are checked on every tap and
// an AsyncStorage round trip per tap would be felt.
let cache = null;

export async function getPrefs() {
  if (cache) return cache;

  try {
    const raw = await AsyncStorage.getItem(KEY);
    cache = raw ? { ...DEFAULTS, ...JSON.parse(raw) } : { ...DEFAULTS };
  } catch {
    cache = { ...DEFAULTS };
  }

  return cache;
}

export async function setPref(key, value) {
  cache = { ...(cache ?? DEFAULTS), [key]: value };

  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(cache));
  } catch {
    // The in-memory value still applies for this session
  }

  return cache;
}

/**
 * The cached preferences, without awaiting. Returns the defaults until the
 * first getPrefs() resolves, which is why callers that only need a hint —
 * such as whether to vibrate — can use this.
 */
export function peekPrefs() {
  return cache ?? DEFAULTS;
}

export async function clearPrefs() {
  cache = null;
  try {
    await AsyncStorage.removeItem(KEY);
  } catch {
    // Already gone
  }
}
