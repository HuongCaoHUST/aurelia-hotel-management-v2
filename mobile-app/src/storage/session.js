import * as SecureStore from 'expo-secure-store';

const TOKEN_KEY = 'aurelia.auth.token';
const USER_KEY = 'aurelia.auth.user';

let listeners = new Set();

export async function loadSession() {
  try {
    const [token, userRaw] = await Promise.all([
      SecureStore.getItemAsync(TOKEN_KEY),
      SecureStore.getItemAsync(USER_KEY),
    ]);
    if (!token) return null;
    let user = null;
    if (userRaw) {
      try {
        user = JSON.parse(userRaw);
      } catch {
        user = null;
      }
    }
    return { token, user };
  } catch {
    return null;
  }
}

export async function saveSession({ token, user }) {
  try {
    await SecureStore.setItemAsync(TOKEN_KEY, token);
    await SecureStore.setItemAsync(USER_KEY, JSON.stringify(user || null));
  } catch {
    // Ignore persistence failures but still update in-memory state.
  }
  const session = { token, user: user || null };
  listeners.forEach((listener) => listener(session));
  return session;
}

export async function clearSession() {
  try {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    await SecureStore.deleteItemAsync(USER_KEY);
  } catch {
    // ignore
  }
  listeners.forEach((listener) => listener(null));
}

export function subscribeSession(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
