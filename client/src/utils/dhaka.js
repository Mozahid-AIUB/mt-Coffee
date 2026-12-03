// Every date here is Dhaka time (UTC+6). Bangladesh has no daylight saving.
const OFFSET = 6 * 60 * 60 * 1000;
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

// Formats an already-shifted date as "YYYY-MM-DD"
const ymd = (d) => d.toISOString().slice(0, 10);

// The API sends either "2026-11-26" or a full ISO timestamp, so accept both
export const toYmd = (date) => String(date ?? "").slice(0, 10);

export const todayYmd = (now = Date.now()) => ymd(new Date(now + OFFSET));

// Sunday to Thursday of this week. On Friday and Saturday, shows the coming week.
export function weekDates(now = Date.now()) {
  const t = new Date(now + OFFSET);
  const dow = t.getUTCDay(); // 0 = Sunday
  const start = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()));
  if (dow >= 5) start.setUTCDate(start.getUTCDate() + (7 - dow));
  else start.setUTCDate(start.getUTCDate() - dow);
  return [0, 1, 2, 3, 4].map((i) => {
    const d = new Date(start);
    d.setUTCDate(d.getUTCDate() + i);
    return ymd(d);
  });
}

export const dayNameOf = (date) => DAY_NAMES[new Date(toYmd(date) + "T00:00:00Z").getUTCDay()];

// Check-in closes the night before, at 10pm Dhaka time unless the admin set
// another time on the menu. Pass the menu's cutoffAt to use that instead.
export const DEFAULT_CUTOFF_TIME = "22:30";

export function cutoffMs(date, cutoffAt) {
  if (cutoffAt) return Date.parse(cutoffAt);
  const prev = new Date(date + "T00:00:00Z");
  prev.setUTCDate(prev.getUTCDate() - 1);
  return Date.parse(`${ymd(prev)}T${DEFAULT_CUTOFF_TIME}:00+06:00`);
}

// An ISO timestamp as the "HH:mm" an admin sees and edits, in Dhaka time
export function cutoffTimeOf(cutoffAt) {
  if (!cutoffAt) return DEFAULT_CUTOFF_TIME;
  const t = new Date(Date.parse(cutoffAt) + OFFSET);
  if (Number.isNaN(t.getTime())) return DEFAULT_CUTOFF_TIME;
  return `${String(t.getUTCHours()).padStart(2, "0")}:${String(
    t.getUTCMinutes()
  ).padStart(2, "0")}`;
}

export const formatDate = (date) =>
  new Date(toYmd(date) + "T00:00:00Z").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

// Whether snack service is open (8am to 8pm Dhaka time)
export function snackServiceOpen(now = Date.now()) {
  const t = new Date(now + OFFSET);
  const h = t.getUTCHours();
  return h >= 8 && h < 20;
}

// Milliseconds until service next opens or closes
export function nextSnackBoundary(now = Date.now()) {
  const t = new Date(now + OFFSET);
  const h = t.getUTCHours();
  const m = t.getUTCMinutes();
  const s = t.getUTCSeconds();
  const ms = t.getUTCMilliseconds();
  const currentMs = ((h * 60 + m) * 60 + s) * 1000 + ms;
  const isOpen = h >= 8 && h < 20;
  // 8am = 8*3600*1000, 8pm = 20*3600*1000
  const targetMs = isOpen ? 20 * 3600000 : (h < 8 ? 8 * 3600000 : 24 * 3600000 + 8 * 3600000);
  return targetMs - currentMs;
}

export function formatClock(now = Date.now()) {
  const t = new Date(now + OFFSET);
  const h = t.getUTCHours();
  const m = t.getUTCMinutes();
  const ampm = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 || 12;
  return `${h12}:${String(m).padStart(2, "0")} ${ampm}`;
}

// A stored cut-off instant as the clock time employees read, Dhaka time
export function formatCutoffClock(cutoffAt) {
  const ms = Date.parse(cutoffAt);
  if (Number.isNaN(ms)) return "";
  return formatClock(ms);
}

/**
 * A date as a person refers to it: "Today", "Yesterday", or the weekday and
 * date for anything further back. Relative words are what someone reaches
 * for when picking a report, and they save reading a date to work out which
 * day it was.
 */
export function relativeDayLabel(date, now = Date.now()) {
  const ymd = toYmd(date);
  const today = todayYmd(now);

  if (ymd === today) return "Today";

  const tomorrow = new Date(today + "T00:00:00Z");
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  if (ymd === tomorrow.toISOString().slice(0, 10)) return "Tomorrow";

  const yesterday = new Date(today + "T00:00:00Z");
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);

  if (ymd === yesterday.toISOString().slice(0, 10)) return "Yesterday";

  return `${dayNameOf(ymd).slice(0, 3)} ${formatDate(ymd)}`;
}

/**
 * The last `count` days up to and including today, most recent first.
 *
 * Every day, not only Sunday to Thursday: a menu can exist for any date an
 * admin published one for, and a report nobody can reach is no report.
 */
// How far ahead a lunch menu may be published. Matches the API.
export const MENU_HORIZON_DAYS = 14;

/** A date shifted by whole days, as "YYYY-MM-DD". */
export function shiftYmd(date, days) {
  const d = new Date(toYmd(date) + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * Dates for the report picker: tomorrow first, then today and backwards.
 *
 * Tomorrow leads because that is the report the kitchen acts on — how many
 * lunches to cook, and of what. The past is a record; tomorrow is the job.
 *
 * Every day, not only Sunday to Thursday: a menu can exist for any date an
 * admin published one for, and a report nobody can reach is no report.
 */
export function reportDays(past = 6, now = Date.now()) {
  const days = [shiftYmd(todayYmd(now), 1)];
  const cursor = new Date(todayYmd(now) + "T00:00:00Z");

  for (let i = 0; i <= past; i++) {
    days.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }

  return days;
}

export function formatCountdown(ms) {
  const totalMin = Math.max(0, Math.floor(ms / 60000));
  const d = Math.floor(totalMin / 1440);
  const h = Math.floor((totalMin % 1440) / 60);
  const m = totalMin % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}
