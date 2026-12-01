import { daysInMonth, localDateString, makeLevel, parseDate, weekdayForDate } from './rules.js';

// Puzzle dates have no year: every valid month/day may use any weekday.
export function puzzleSelection(month, day, weekday) {
  return makeLevel(month, Math.min(day, daysInMonth(2000, month)), weekday);
}

export function calendarSelection(value) {
  const parts = parseDate(value);
  return parts ? makeLevel(parts.month, parts.day, weekdayForDate(value)) : null;
}

export function initialSelection(params, today = localDateString()) {
  const fallback = calendarSelection(today);
  const weekday = /^[0-6]$/.test(params.get('weekday') || '') ? Number(params.get('weekday')) : null;
  // Keep links from the first release working, including weekday overrides.
  const calendar = calendarSelection(params.get('date') || '') || fallback;
  if (params.has('month') && params.has('day')) {
    try { return makeLevel(Number(params.get('month')), Number(params.get('day')), weekday ?? calendar.weekday); }
    catch { return fallback; }
  }
  return makeLevel(calendar.month, calendar.day, weekday ?? calendar.weekday);
}

export function selectionQuery(level) {
  return new URLSearchParams({ month: level.month, day: level.day, weekday: level.weekday }).toString();
}
