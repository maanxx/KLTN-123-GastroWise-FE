import { afterEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildItineraryTimeWindow,
  DEFAULT_CLIENT_GATEWAY_URL,
  DEFAULT_SSR_GATEWAY_URL,
  extractApiErrorMessage,
  extractObjectId,
  formatTimeHHMM,
  getClientGatewayBaseUrl,
  getSsrGatewayBaseUrl,
  mapUpdateProfilePayload,
} from '../config';
import {
  AUTH_TOKEN_KEY,
  getAuthToken,
  LEGACY_ACCESS_TOKEN_KEY,
  REFRESH_TOKEN_KEY,
  removeAuthToken,
  setAuthToken,
} from '../../utils/storage';

function installMockStorage(initial?: {
  local?: Record<string, string>;
  session?: Record<string, string>;
}) {
  const localMap = new Map<string, string>(Object.entries(initial?.local ?? {}));
  const sessionMap = new Map<string, string>(Object.entries(initial?.session ?? {}));

  const makeStore = (map: Map<string, string>) => ({
    getItem: (key: string) => (map.has(key) ? map.get(key)! : null),
    setItem: (key: string, val: string) => {
      map.set(key, String(val));
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
  });

  (globalThis as { window?: unknown; localStorage?: unknown; sessionStorage?: unknown }).window = {
    location: { pathname: '/explore', href: '' },
  };
  (globalThis as { localStorage?: unknown }).localStorage = makeStore(localMap);
  (globalThis as { sessionStorage?: unknown }).sessionStorage = makeStore(sessionMap);

  return { localMap, sessionMap };
}

describe('Web User Gateway Config & Contract Helpers', () => {
  const originalPublicUrl = process.env.NEXT_PUBLIC_API_GATEWAY_URL;
  const originalInternalUrl = process.env.API_GATEWAY_INTERNAL_URL;

  afterEach(() => {
    if (originalPublicUrl === undefined) delete process.env.NEXT_PUBLIC_API_GATEWAY_URL;
    else process.env.NEXT_PUBLIC_API_GATEWAY_URL = originalPublicUrl;
    if (originalInternalUrl === undefined) delete process.env.API_GATEWAY_INTERNAL_URL;
    else process.env.API_GATEWAY_INTERNAL_URL = originalInternalUrl;
  });

  it('defaults client and SSR URLs to Gateway :8080/api/v1 without legacy :3001', () => {
    delete process.env.NEXT_PUBLIC_API_GATEWAY_URL;
    delete process.env.API_GATEWAY_INTERNAL_URL;

    assert.equal(getClientGatewayBaseUrl(), DEFAULT_CLIENT_GATEWAY_URL);
    assert.equal(getClientGatewayBaseUrl(), 'http://localhost:8080/api/v1');
    assert.equal(getSsrGatewayBaseUrl(), DEFAULT_SSR_GATEWAY_URL);
    assert.equal(getSsrGatewayBaseUrl(), 'http://127.0.0.1:8080/api/v1');

    process.env.NEXT_PUBLIC_API_GATEWAY_URL = 'https://staging-api.example.com/api/v1///';
    assert.equal(getClientGatewayBaseUrl(), 'https://staging-api.example.com/api/v1');
    assert.equal(getSsrGatewayBaseUrl(), 'https://staging-api.example.com/api/v1');

    process.env.API_GATEWAY_INTERNAL_URL = 'http://nginx-gateway:8080/api/v1/';
    assert.equal(getSsrGatewayBaseUrl(), 'http://nginx-gateway:8080/api/v1');
  });

  it('extracts canonical 24-hex ObjectId from slugged restaurant route params', () => {
    assert.equal(
      extractObjectId('pho-hoa-pasteur-675f1a2b3c4d5e6f7a8b9c0d'),
      '675f1a2b3c4d5e6f7a8b9c0d',
    );
    assert.equal(extractObjectId('675f1a2b3c4d5e6f7a8b9c0d'), '675f1a2b3c4d5e6f7a8b9c0d');
    assert.equal(extractObjectId('pho-hoa-pasteur'), 'pho-hoa-pasteur');
  });

  it('formats itinerary start_time and end_time strictly as HH:MM', () => {
    const sampleDate = new Date(2026, 10, 29, 9, 5, 0);
    assert.equal(formatTimeHHMM(sampleDate), '09:05');

    const window = buildItineraryTimeWindow(4, sampleDate);
    assert.match(window.start_time, /^\d{2}:\d{2}$/);
    assert.match(window.end_time, /^\d{2}:\d{2}$/);
    assert.deepEqual(window, { start_time: '09:05', end_time: '13:05' });
  });

  it('extracts structured API error messages and validation arrays', () => {
    assert.equal(
      extractApiErrorMessage({
        response: { data: { message: ['prompt should not be empty', 'start_time invalid'] } },
      }),
      'prompt should not be empty, start_time invalid',
    );
    assert.equal(extractApiErrorMessage({ message: 'Unauthorized' }), 'Unauthorized');
    assert.equal(extractApiErrorMessage({}, 'Fallback'), 'Fallback');
  });
});

describe('Web User Auth Token Storage & Session Cleanup', () => {
  const originalWindow = (globalThis as { window?: unknown }).window;
  const originalLocal = (globalThis as { localStorage?: unknown }).localStorage;
  const originalSession = (globalThis as { sessionStorage?: unknown }).sessionStorage;

  afterEach(() => {
    if (originalWindow === undefined) delete (globalThis as { window?: unknown }).window;
    else (globalThis as { window?: unknown }).window = originalWindow;
    if (originalLocal === undefined) delete (globalThis as { localStorage?: unknown }).localStorage;
    else (globalThis as { localStorage?: unknown }).localStorage = originalLocal;
    if (originalSession === undefined) delete (globalThis as { sessionStorage?: unknown }).sessionStorage;
    else (globalThis as { sessionStorage?: unknown }).sessionStorage = originalSession;
  });

  it('reads tokens consistently across localStorage, sessionStorage, and legacy keys', () => {
    const { localMap, sessionMap } = installMockStorage({
      local: { [LEGACY_ACCESS_TOKEN_KEY]: 'legacy-jwt' },
    });

    assert.equal(getAuthToken(), 'legacy-jwt');

    setAuthToken('remembered-jwt', true);
    assert.equal(localMap.get(AUTH_TOKEN_KEY), 'remembered-jwt');
    assert.equal(localMap.has(LEGACY_ACCESS_TOKEN_KEY), false);
    assert.equal(getAuthToken(), 'remembered-jwt');

    setAuthToken('ephemeral-jwt', false);
    assert.equal(sessionMap.get(AUTH_TOKEN_KEY), 'ephemeral-jwt');
    assert.equal(localMap.has(AUTH_TOKEN_KEY), false);
    assert.equal(getAuthToken(), 'ephemeral-jwt');
  });

  it('clears localStorage, sessionStorage, refreshToken, and zustand auth-storage on logout', () => {
    const { localMap, sessionMap } = installMockStorage({
      local: {
        [AUTH_TOKEN_KEY]: 'tok',
        [REFRESH_TOKEN_KEY]: 'ref',
        user: '{"id":"u1"}',
        'auth-storage': '{"state":{"isAuthenticated":true}}',
      },
      session: {
        [AUTH_TOKEN_KEY]: 'session-tok',
        [LEGACY_ACCESS_TOKEN_KEY]: 'legacy-tok',
      },
    });

    removeAuthToken();

    assert.equal(getAuthToken(), null);
    assert.equal(localMap.size, 0);
    assert.equal(sessionMap.size, 0);
  });

  it('maps Web User full_name into firstName and lastName for UpdateUserDto', () => {
    const payload = mapUpdateProfilePayload({
      full_name: 'Nguyen Van An',
      phone: '0901234567',
      picture: 'https://cdn.gastrowise.test/avatar.png',
    });
    assert.deepEqual(payload, {
      firstName: 'An',
      lastName: 'Nguyen Van',
      phone: '0901234567',
      picture: 'https://cdn.gastrowise.test/avatar.png',
    });
  });
});
