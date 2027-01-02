// Pure date helpers for the customer booking flow (ES module for the React app).
// Kept in sync with public/js/date-utils.js.

export function toDateStr(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function parseDateStr(str) {
  if (!str) return null;
  const parts = str.split("-").map(Number);
  if (parts.length !== 3 || parts.some((part) => !Number.isFinite(part))) return null;
  const [year, month, day] = parts;
  return new Date(year, month - 1, day);
}

export function formatDisplayDate(str, locale) {
  const date = parseDateStr(str);
  if (!date) return "—";
  return date.toLocaleDateString(locale || "en-US", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
}

export function nightsBetween(start, end) {
  const from = parseDateStr(start);
  const to = parseDateStr(end);
  if (!from || !to) return 0;
  return Math.max(0, Math.round((to - from) / 86400000));
}

// Always returns 42 cells so the month grid keeps a stable height.
export function buildMonthGrid(viewMonth) {
  const first = new Date(viewMonth.getFullYear(), viewMonth.getMonth(), 1);
  const offset = (first.getDay() + 6) % 7; // Monday-first
  const start = new Date(first);
  start.setDate(first.getDate() - offset);
  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    return date;
  });
}

// Two-click range selection: start -> end, restarting when a full range exists.
export function pickRange(start, end, iso) {
  if (!start || (start && end)) return { start: iso, end: "" };
  if (iso <= start) return { start: iso, end: "" };
  return { start, end: iso };
}

export function todayIso() {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return toDateStr(now);
}

export function addDaysIso(iso, days) {
  const date = parseDateStr(iso) || new Date();
  date.setDate(date.getDate() + days);
  return toDateStr(date);
}
