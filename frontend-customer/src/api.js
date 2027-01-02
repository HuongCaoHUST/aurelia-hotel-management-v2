// API wiring for the customer booking flow. The customer site reaches the
// backend through the /api proxy (see vite.config.js and infra/nginx).

const API_ORIGIN = "/api";

// Backend returns a server path (e.g. /public/rooms/images/42).
export function resolveImageUrl(path) {
  return path ? `${API_ORIGIN}${path}` : "";
}

async function request(path, options = {}) {
  const response = await fetch(`${API_ORIGIN}${path}`, options);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.message || data.error || `Request failed (${response.status})`);
  }
  return data;
}

export function fetchRoomTypes() {
  return request("/public/room-types");
}

export function searchAvailability({ checkIn, checkOut }) {
  const params = new URLSearchParams({ checkIn, checkOut });
  return request(`/public/rooms/search?${params.toString()}`);
}

export function createReservation(payload) {
  return request("/public/booking/reservations", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
}
