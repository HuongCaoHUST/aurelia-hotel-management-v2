import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = 'aurelia.bookings.v1';
const MAX_BOOKINGS = 50;

// Lightweight subscription so the Bookings tab updates immediately after a
// booking is created, without remounting screens.
let listeners = new Set();

export async function loadBookings() {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export async function saveBooking(booking) {
  const current = await loadBookings();
  const next = [booking, ...current].slice(0, MAX_BOOKINGS);
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore persistence failures (e.g. quota) but still update in-memory state.
  }
  listeners.forEach((listener) => listener(next));
  return next;
}

export async function updateBookingStatus(code, status, roomNumbers) {
  const current = await loadBookings();
  const next = current.map((booking) =>
    booking.code === code
      ? {
          ...booking,
          status,
          ...(roomNumbers ? { roomNumbers } : {}),
        }
      : booking
  );
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  listeners.forEach((listener) => listener(next));
  return next;
}

export function subscribeBookings(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
