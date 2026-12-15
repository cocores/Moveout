// The iPhone app (Capacitor) serves its page from capacitor://localhost, so its calls to /api are cross-origin.
// Only the app's own origins are allowed; every endpoint still requires its own key or sign-in token.
export const NATIVE_ORIGINS = ['capacitor://localhost', 'https://localhost'];

function withHeaders(req, res, preflight = false) {
  const origin = req.headers.get('origin');
  if (!NATIVE_ORIGINS.includes(origin)) return res;
  const out = new Response(res.body, res);
  out.headers.set('access-control-allow-origin', origin);
  out.headers.append('vary', 'Origin');
  if (preflight) {
    out.headers.set('access-control-allow-methods', 'GET, PUT, POST, DELETE, OPTIONS');
    out.headers.set('access-control-allow-headers', 'authorization, content-type');
    out.headers.set('access-control-max-age', '86400');
  }
  return out;
}

/** Adds CORS for the app to each method handler, plus an OPTIONS preflight handler. */
export function withCors(handlers) {
  const out = { OPTIONS: async (req) => withHeaders(req, new Response(null, { status: 204 }), true) };
  for (const [method, fn] of Object.entries(handlers)) out[method] = async (req, ...rest) => withHeaders(req, await fn(req, ...rest));
  return out;
}
