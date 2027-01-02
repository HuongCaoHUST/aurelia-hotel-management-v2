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
