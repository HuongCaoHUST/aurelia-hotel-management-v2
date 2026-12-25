const pad = (value) => String(value).padStart(2, '0');

export function toDateStr(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function parseDateStr(value) {
  if (!value) return null;
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day, 12, 0, 0);
}

export function addDays(value, amount) {
  const date = parseDateStr(value);
  date.setDate(date.getDate() + amount);
  return toDateStr(date);
}

export const todayStr = () => toDateStr(new Date());

export const startOfMonth = (value) => {
  const date = parseDateStr(value) || new Date();
  return new Date(date.getFullYear(), date.getMonth(), 1, 12, 0, 0);
};

export function formatDisplayDate(value) {
  const date = parseDateStr(value);
  if (!date) return '—';
  return date.toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatMonth(date) {
  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

export function nightsBetween(start, end) {
  const from = parseDateStr(start);
  const to = parseDateStr(end);
  if (!from || !to) return 0;
  return Math.max(0, Math.round((to - from) / 86400000));
}

function pluralize(count, singular, plural) {
  return `${count} ${count === 1 ? singular : plural}`;
}

export const nightsLabel = (count) => pluralize(count, 'night', 'nights');
export const adultsLabel = (count) => pluralize(count, 'adult', 'adults');
export const childrenLabel = (count) => pluralize(count, 'child', 'children');
export const roomsLabel = (count) => pluralize(count, 'room', 'rooms');
export const guestsLabel = (count) => pluralize(count, 'guest', 'guests');
export const formatMoney = (amount) => `${Number(amount || 0).toLocaleString('en-US')} VND`;

export const INITIAL_CHECKIN = addDays(todayStr(), 1);
export const INITIAL_CHECKOUT = addDays(todayStr(), 2);
