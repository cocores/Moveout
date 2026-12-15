// Sign-in inside the iPhone app. The app's page lives at capacitor://localhost, where the web view's cookies can't
// be relied on (and a production Clerk instance's cookies would be third-party), so Clerk runs in its native mode
// (standardBrowser: false), as in Clerk's own Expo SDK: no cookies; the Clerk client token travels in the
// Authorization header, and the app stores it (localStorage, kept with the app's other data) so you stay signed in.
//
// Clerk refuses requests that carry both an Authorization and an Origin header, and a web view adds Origin to
// every fetch. So in the app, Clerk's requests go out through iOS networking (Capacitor's native HTTP), which
// doesn't add one.
import { CapacitorHttp } from '@capacitor/core';
import { isNative } from './platform';

export const NATIVE_AUTH = isNative || import.meta.env.VITE_CLERK_NATIVE_AUTH === '1'; // the flag is for testing in a browser

const KEY = 'move-proof-clerk-client';
const MARK = '_is_native=1';
const read = () => {
  try {
    return localStorage.getItem(KEY) || '';
  } catch {
    return '';
  }
};

async function nativeFetch(url, init = {}) {
  const headers = {};
  new Headers(init.headers).forEach((v, k) => (headers[k] = v));
  const res = await CapacitorHttp.request({
    url,
    method: init.method || 'GET',
    headers,
    data: init.body == null ? undefined : String(init.body),
    responseType: 'text',
  });
  const body = res.status === 204 ? null : typeof res.data === 'string' ? res.data : JSON.stringify(res.data);
  const out = new Headers();
  for (const [k, v] of Object.entries(res.headers || {})) out.set(k, Array.isArray(v) ? v.join(', ') : String(v));
  return new Response(body, { status: res.status, headers: out });
}

if (NATIVE_AUTH && typeof window !== 'undefined') {
  // clerk-js calls these around every request to Clerk.
  window.__internal_onBeforeRequest = (req) => {
    req.credentials = 'omit';
    req.url?.searchParams?.append('_is_native', '1');
    const jwt = read();
    if (jwt) req.headers?.set('authorization', jwt);
  };
  window.__internal_onAfterResponse = (_req, res) => {
    const jwt = res?.headers?.get('authorization');
    if (jwt) localStorage.setItem(KEY, jwt);
  };
  if (isNative) {
    const webFetch = window.fetch.bind(window);
    window.fetch = (input, init) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input?.url;
      const plainBody = init?.body == null || typeof init.body === 'string';
      return url?.includes(MARK) && plainBody ? nativeFetch(url, init) : webFetch(input, init);
    };
  }
}
