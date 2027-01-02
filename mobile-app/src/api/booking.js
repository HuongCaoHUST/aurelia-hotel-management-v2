import { ROOMS } from '../data/rooms';

export const API_BASE_URL = (
  process.env.EXPO_PUBLIC_API_URL || 'https://et4711.smart-hvac.io.vn/api'
).replace(/\/+$/, '');

// Backend returns a server path (e.g. /public/rooms/images/42). Build the full
// URL so room photos load from MinIO/S3 through the public API.
export function roomImageUrl(path) {
  return path ? `${API_BASE_URL}${path}` : null;
}

export async function request(path, options = {}) {
  const { timeoutMs = 15000, ...fetchOptions } = options;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  const isFormData = typeof FormData !== 'undefined' && fetchOptions.body instanceof FormData;

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...fetchOptions,
      signal: controller.signal,
      headers: {
        ...(!isFormData ? { 'Content-Type': 'application/json' } : {}),
        ...(fetchOptions.headers || {}),
      },
    });
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new Error('The server took too long to respond. Please try again.');
    }
    throw new Error('Unable to reach the server. Please check your connection.');
  } finally {
    clearTimeout(timeout);
  }

  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    throw new Error(data?.message || data?.error || `Request failed (${response.status})`);
  }

  return data;
}

export function searchAvailability({ checkIn, checkOut, guests }) {
  const params = new URLSearchParams({
    checkIn,
    checkOut,
    guests: String(guests),
  });
  return request(`/public/rooms/search?${params.toString()}`);
}

export function createReservation(payload) {
  return request('/public/booking/reservations', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function getReservationStatus(code, email) {
  const params = new URLSearchParams({ email });
  return request(`/public/booking/reservations/${encodeURIComponent(code)}/status?${params.toString()}`);
}

export function getSmartHvacControl(code, email) {
  const params = new URLSearchParams({ email });
  return request(`/public/booking/reservations/${encodeURIComponent(code)}/smart-control?${params.toString()}`);
}

export function updateSmartHvacControl(code, email, control) {
  return request(`/public/booking/reservations/${encodeURIComponent(code)}/smart-control`, {
    method: 'POST',
    body: JSON.stringify({ email, ...control }),
  });
}

export function mapAvailability(items) {
  return items
    .filter((item) => item.availableRooms > 0)
    .map((item) => {
      const local = ROOMS.find(
        (room) => room.name.toLowerCase() === String(item.roomTypeName).toLowerCase(),
      );
      return {
        id: String(item.roomTypeId),
        roomTypeId: item.roomTypeId,
        name: item.roomTypeName,
        price: Number(item.basePrice),
        stock: item.availableRooms,
        capacity: item.maxOccupancy,
        tag: local?.tag || 'ROOM',
        desc: local?.desc || '',
        longDesc: local?.longDesc || local?.desc || '',
        meta: local?.meta || [`Up to ${item.maxOccupancy} guests/room`],
        perks: local?.perks || [],
        image: item.imageUrl
          ? { uri: roomImageUrl(item.imageUrl) }
          : (local?.image || require('../../assets/room-1.jpg')),
      };
    })
    .sort((first, second) => first.price - second.price);
}
