import { afterEach, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';

import {
  createAuthService,
  createHttpClient,
  createWebStorage,
} from '../src/index.js';

const jsonResponse = (status, body) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
});

describe('createHttpClient', () => {
  let originalFetch;
  let calls;

  beforeEach(() => {
    originalFetch = globalThis.fetch;
    calls = [];
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  const stubFetch = (response) => {
    globalThis.fetch = async (url, options) => {
      calls.push({ url, options });
      return response;
    };
  };

  test('sends JSON content type and no authorization header without token', async () => {
    stubFetch(jsonResponse(200, { ok: true }));
    const http = createHttpClient({ baseUrl: '/api', getAccessToken: () => null });

    const result = await http.get('/rooms');

    assert.equal(calls[0].url, '/api/rooms');
    assert.equal(calls[0].options.headers['Content-Type'], 'application/json');
    assert.equal(calls[0].options.headers.Authorization, undefined);
    assert.deepEqual(result, { ok: true });
  });

  test('adds bearer token when available', async () => {
    stubFetch(jsonResponse(200, {}));
    const http = createHttpClient({ baseUrl: '/api', getAccessToken: () => 'abc123' });

    await http.get('/auth/me');

    assert.equal(calls[0].options.headers.Authorization, 'Bearer abc123');
  });

  test('serializes JSON body for post', async () => {
    stubFetch(jsonResponse(201, { id: 1 }));
    const http = createHttpClient({ baseUrl: '/api' });

    await http.post('/guests', { firstName: 'Alice' });

    assert.equal(calls[0].options.method, 'POST');
    assert.equal(calls[0].options.body, JSON.stringify({ firstName: 'Alice' }));
  });

  test('keeps FormData body and omits JSON content type', async () => {
    stubFetch(jsonResponse(200, { uploaded: true }));
    const http = createHttpClient({ baseUrl: '/api' });
    const form = new FormData();
    form.append('file', 'content');

    await http.post('/upload', form);

    assert.equal(calls[0].options.body, form);
    assert.equal(calls[0].options.headers['Content-Type'], undefined);
  });

  test('returns null for 204 responses', async () => {
    stubFetch({ ok: true, status: 204, json: async () => null });
    const http = createHttpClient({ baseUrl: '' });

    assert.equal(await http.delete('/guests/1'), null);
  });

  test('returns blob for getBlob', async () => {
    stubFetch({ ok: true, status: 200, blob: async () => 'BLOB' });
    const http = createHttpClient({ baseUrl: '' });

    assert.equal(await http.getBlob('/invoice/1'), 'BLOB');
  });

  test('throws mapped fallback message for unknown error body', async () => {
    stubFetch(jsonResponse(404, {}));
    const http = createHttpClient({ baseUrl: '' });

    await assert.rejects(
      () => http.get('/missing'),
      (error) => {
        assert.equal(error.status, 404);
        assert.match(error.message, /Không tìm thấy/);
        return true;
      },
    );
  });

  test('prefers server provided error message', async () => {
    stubFetch(jsonResponse(409, { message: 'Email đã tồn tại' }));
    const http = createHttpClient({ baseUrl: '' });

    await assert.rejects(
      () => http.post('/guests', {}),
      (error) => {
        assert.equal(error.status, 409);
        assert.equal(error.message, 'Email đã tồn tại');
        return true;
      },
    );
  });
});

describe('createAuthService', () => {
  const fakeStorage = () => {
    let token = null;
    return {
      getAccessToken: () => token,
      setAccessToken: (value) => { token = value; },
      clear: () => { token = null; },
    };
  };

  test('login stores access token and returns user from response', async () => {
    const storage = fakeStorage();
    const api = {
      login: async () => ({
        accessToken: 'token-1',
        user: { fullName: 'Alice', roles: ['ADMIN'], permissions: ['DASHBOARD_VIEW'] },
      }),
      me: async () => ({}),
    };
    const auth = createAuthService({ api, storage });

    const result = await auth.login({ email: 'a@b.c' });

    assert.equal(storage.getAccessToken(), 'token-1');
    assert.equal(result.user.fullName, 'Alice');
    assert.equal(result.accessToken, 'token-1');
  });

  test('login builds fallback user from flat response fields', async () => {
    const storage = fakeStorage();
    const api = {
      login: async () => ({
        token: 'token-2',
        fullName: 'Bob',
        roles: ['STAFF'],
        permissions: ['GUEST_VIEW'],
      }),
      me: async () => ({}),
    };
    const auth = createAuthService({ api, storage });

    const result = await auth.login({});

    assert.equal(result.user.fullName, 'Bob');
    assert.deepEqual(result.user.roles, ['STAFF']);
    assert.deepEqual(result.user.permissions, ['GUEST_VIEW']);
    assert.equal(storage.getAccessToken(), 'token-2');
  });

  test('hasSession and logout follow stored token', async () => {
    const storage = fakeStorage();
    const auth = createAuthService({ api: {}, storage });

    assert.equal(auth.hasSession(), false);
    storage.setAccessToken('token-3');
    assert.equal(auth.hasSession(), true);
    auth.logout();
    assert.equal(auth.hasSession(), false);
  });
});

describe('createWebStorage', () => {
  test('reads, writes and clears the access token', () => {
    const store = new Map();
    const original = globalThis.localStorage;
    globalThis.localStorage = {
      getItem: (key) => (store.has(key) ? store.get(key) : null),
      setItem: (key, value) => store.set(key, String(value)),
      removeItem: (key) => store.delete(key),
    };

    try {
      const storage = createWebStorage();
      storage.setAccessToken('token-4');
      assert.equal(storage.getAccessToken(), 'token-4');
      storage.clear();
      assert.equal(storage.getAccessToken(), null);
    } finally {
      globalThis.localStorage = original;
    }
  });
});
