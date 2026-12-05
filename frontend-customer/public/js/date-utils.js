/*
 * Pure date helpers for the customer booking calendar.
 * Works both as a browser global (window.AureliaDateUtils) and as a CommonJS
 * module so it can be unit-tested with `node --test`.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.AureliaDateUtils = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function toDateStr(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function parseDateStr(str) {
    if (!str) return null;
    const parts = str.split("-").map(Number);
    if (parts.length !== 3 || parts.some((part) => !Number.isFinite(part))) return null;
    const [year, month, day] = parts;
    return new Date(year, month - 1, day);
  }

  function formatDisplayDate(str, locale) {
    const date = parseDateStr(str);
    if (!date) return "—";
    return date.toLocaleDateString(locale || "en-US", {
      day: "2-digit",
      month: "short",
      year: "numeric"
    });
  }

  function nightsBetween(start, end) {
    const from = parseDateStr(start);
    const to = parseDateStr(end);
    if (!from || !to) return 0;
    return Math.max(0, Math.round((to - from) / 86400000));
  }

  // Always returns 42 cells so the month grid keeps a stable height.
  function buildMonthGrid(viewMonth) {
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
  function pickRange(start, end, iso) {
    if (!start || (start && end)) return { start: iso, end: "" };
    if (iso <= start) return { start: iso, end: "" };
    return { start: start, end: iso };
  }

  return {
    toDateStr: toDateStr,
    parseDateStr: parseDateStr,
    formatDisplayDate: formatDisplayDate,
    nightsBetween: nightsBetween,
    buildMonthGrid: buildMonthGrid,
    pickRange: pickRange
  };
});
