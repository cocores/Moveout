// In-memory stand-in for server/blobStore.js.
export function memStore() {
  const m = new Map();
  return {
    m,
    put: async (p, b) => void m.set(p, typeof b === 'string' ? b : new Uint8Array(b)),
    getText: async (p) => (m.has(p) ? (typeof m.get(p) === 'string' ? m.get(p) : new TextDecoder().decode(m.get(p))) : null),
    getStream: async (p) => (m.has(p) ? new Response(m.get(p)).body : null),
    exists: async (p) => m.has(p),
    list: async (prefix) => [...m.keys()].filter((k) => k.startsWith(prefix)),
    del: async (ps) => ps.forEach((p) => m.delete(p)),
  };
}
