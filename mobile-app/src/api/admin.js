import { API_BASE_URL } from './booking';
import { loadSession } from '../storage/session';

async function authedRequest(path, options = {}) {
  const { method = 'GET', body } = options;
  const session = await loadSession();
  const token = session?.token;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      ...(body !== undefined ? { body: isFormData ? body : JSON.stringify(body) } : {}),
      signal: controller.signal,
      headers: {
        ...(!isFormData ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
      },
    });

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
      const error = new Error(
        data?.message || data?.error || `Request failed (${response.status})`
      );
      error.status = response.status;
      throw error;
    }
    return data;
  } finally {
    clearTimeout(timeout);
  }
}

export async function login(email, password) {
  const response = await fetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(
      data?.message || data?.error || 'Login failed. Check your email and password.'
    );
    error.status = response.status;
    throw error;
  }
  return data; // { token, fullName, roles, permissions }
}

export function fetchDashboard() {
  return authedRequest('/dashboard/summary');
}

export function fetchReservations(params = {}) {
  return authedRequest(`/reservations${toQuery(params)}`);
}

export function confirmReservation(id) {
  return authedRequest(`/reservations/${id}/confirm`, { method: 'POST' });
}

export function cancelReservation(id) {
  return authedRequest(`/reservations/${id}/cancel`, { method: 'POST' });
}

function toQuery(params = {}) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') search.set(key, value);
  });
  const query = search.toString();
  return query ? `?${query}` : '';
}

// Convert a binary buffer to a base64 string without relying on `btoa`
// (which is not available in React Native).
function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let result = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b1 = bytes[i];
    const b2 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b3 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    result += chars[b1 >> 2];
    result += chars[((b1 & 3) << 4) | (b2 >> 4)];
    result += i + 1 < bytes.length ? chars[((b2 & 15) << 2) | (b3 >> 6)] : '=';
    result += i + 2 < bytes.length ? chars[b3 & 63] : '=';
  }
  return result;
}

// Fetches the current staff member's avatar and returns it as a data URI,
// or null when no avatar is set / the request fails.
export async function fetchAvatarDataUri() {
  const session = await loadSession();
  const token = session?.token;
  if (!token) return null;
  try {
    const response = await fetch(`${API_BASE_URL}/auth/avatar`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) return null;
    const buffer = await response.arrayBuffer();
    const base64 = arrayBufferToBase64(buffer);
    const contentType = response.headers.get('content-type') || 'image/jpeg';
    return `data:${contentType};base64,${base64}`;
  } catch {
    return null;
  }
}
