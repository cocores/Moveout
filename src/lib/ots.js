// Minimal OpenTimestamps client (https://opentimestamps.org).
// Only a SHA-256 fingerprint of each photo leaves the device. Calendars aggregate it into a Bitcoin
// transaction within a few hours, after which anyone can verify the proof with the official `ots` tool.

const HEADER_MAGIC = new Uint8Array([
  0x00, 0x4f, 0x70, 0x65, 0x6e, 0x54, 0x69, 0x6d, 0x65, 0x73, 0x74, 0x61, 0x6d, 0x70, 0x73, 0x00, 0x00, 0x50, 0x72, 0x6f, 0x6f, 0x66, 0x00, 0xbf, 0x89,
  0xe2, 0xe8, 0x84, 0xe8, 0x92, 0x94,
]);
const TAG_PENDING = '83dfe30d2ef90c8e';
const TAG_BITCOIN = '0588960d73d71901';
const OP_SHA256 = 0x08;
const OP_APPEND = 0xf0;
const OP_PREPEND = 0xf1;

export const CALENDARS = ['https://a.pool.opentimestamps.org', 'https://b.pool.opentimestamps.org'];
// Upgrade requests only go to known public calendars (the URI comes from a receipt).
const TRUSTED_CALENDAR = /^https:\/\/([a-z0-9-]+\.)*(opentimestamps\.org|eternitywall\.com|catallaxy\.com)$/i;

export const toHex = (b) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
export const fromHex = (h) => new Uint8Array(h.match(/../g).map((x) => parseInt(x, 16)));
const concat = (...arrs) => {
  const out = new Uint8Array(arrs.reduce((n, a) => n + a.length, 0));
  let o = 0;
  for (const a of arrs) {
    out.set(a, o);
    o += a.length;
  }
  return out;
};
export async function sha256Bytes(bytes) {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
}

/* ---------------- binary (de)serialization ---------------- */

class Reader {
  constructor(bytes) {
    this.b = bytes;
    this.i = 0;
  }
  byte() {
    if (this.i >= this.b.length) throw new Error('Truncated timestamp');
    return this.b[this.i++];
  }
  bytes(n) {
    if (this.i + n > this.b.length) throw new Error('Truncated timestamp');
    const out = this.b.slice(this.i, this.i + n);
    this.i += n;
    return out;
  }
  varuint() {
    let v = 0,
      shift = 0,
      b;
    do {
      b = this.byte();
      v += (b & 0x7f) * 2 ** shift;
      shift += 7;
    } while (b & 0x80);
    return v;
  }
  varbytes() {
    return this.bytes(this.varuint());
  }
}

function varuint(n) {
  const out = [];
  do {
    let b = n % 128;
    n = Math.floor(n / 128);
    if (n > 0) b |= 0x80;
    out.push(b);
  } while (n > 0);
  return new Uint8Array(out);
}
const varbytes = (b) => concat(varuint(b.length), b);

async function applyOp(op, arg, msg) {
  if (!msg) return null;
  if (op === OP_SHA256) return sha256Bytes(msg);
  if (op === OP_APPEND) return concat(msg, arg);
  if (op === OP_PREPEND) return concat(arg, msg);
  return null; // other ops (sha1, ripemd160, keccak) are kept but not evaluated
}
const isBinaryOp = (op) => op === OP_APPEND || op === OP_PREPEND;

// node: { msg: Uint8Array|null, attestations: [{tag, payload}], ops: [{op, arg, child}] }
async function parseTimestamp(r, msg) {
  const node = { msg, attestations: [], ops: [] };
  const item = async (tag) => {
    if (tag === 0x00) {
      node.attestations.push({ tag: toHex(r.bytes(8)), payload: r.varbytes() });
    } else {
      const arg = isBinaryOp(tag) ? r.varbytes() : null;
      const child = await parseTimestamp(r, await applyOp(tag, arg, msg));
      node.ops.push({ op: tag, arg, child });
    }
  };
  let tag = r.byte();
  while (tag === 0xff) {
    await item(r.byte());
    tag = r.byte();
  }
  await item(tag);
  return node;
}

function serializeTimestamp(node) {
  const items = [
    ...node.attestations.map((a) => concat(new Uint8Array([0x00]), fromHex(a.tag), varbytes(a.payload))),
    ...node.ops.map((o) => concat(new Uint8Array([o.op]), o.arg ? varbytes(o.arg) : new Uint8Array(), serializeTimestamp(o.child))),
  ];
  const parts = items.map((it, i) => (i < items.length - 1 ? concat(new Uint8Array([0xff]), it) : it));
  return concat(...parts);
}

function walk(node, fn) {
  fn(node);
  node.ops.forEach((o) => walk(o.child, fn));
}

/* ---------------- public API ---------------- */

/** Submit a file digest to the calendars. Returns a stored proof object or throws. */
export async function stamp(digest) {
  const nonce = crypto.getRandomValues(new Uint8Array(16));
  const committed = await sha256Bytes(concat(digest, nonce));
  const leaf = { msg: committed, attestations: [], ops: [] };
  const root = { msg: digest, attestations: [], ops: [{ op: OP_APPEND, arg: nonce, child: { msg: concat(digest, nonce), attestations: [], ops: [{ op: OP_SHA256, arg: null, child: leaf }] } }] };

  const results = await Promise.allSettled(
    CALENDARS.map(async (url) => {
      const res = await fetch(`${url}/digest`, {
        method: 'POST',
        headers: { Accept: 'application/vnd.opentimestamps.v1', 'Content-Type': 'application/x-www-form-urlencoded' },
        body: committed,
      });
      if (!res.ok) throw new Error(`${url} ${res.status}`);
      const bytes = new Uint8Array(await res.arrayBuffer());
      return parseTimestamp(new Reader(bytes), committed);
    })
  );
  for (const r of results) {
    if (r.status !== 'fulfilled') continue;
    leaf.attestations.push(...r.value.attestations);
    leaf.ops.push(...r.value.ops);
  }
  if (!leaf.attestations.length && !leaf.ops.length) throw new Error('No calendar reachable');
  return { v: 1, digest: toHex(digest), tree: toHex(serializeTimestamp(root)), submittedAt: Date.now(), status: 'pending', lastCheck: Date.now() };
}

export async function describe(proof) {
  const root = await parseTimestamp(new Reader(fromHex(proof.tree)), fromHex(proof.digest));
  const pending = [];
  const bitcoin = [];
  walk(root, (n) =>
    n.attestations.forEach((a) => {
      if (a.tag === TAG_PENDING) pending.push(new TextDecoder().decode(new Reader(a.payload).varbytes()));
      if (a.tag === TAG_BITCOIN) bitcoin.push(new Reader(a.payload).varuint());
    })
  );
  return { root, pending, bitcoin };
}

/** Ask the calendars whether the proof has been anchored in Bitcoin yet. Returns an updated proof. */
export async function upgrade(proof) {
  const { root } = await describe(proof);
  let changed = false;
  const jobs = [];
  walk(root, (n) =>
    n.attestations.forEach((a) => {
      if (a.tag !== TAG_PENDING || !n.msg) return;
      const uri = new TextDecoder().decode(new Reader(a.payload).varbytes());
      if (!TRUSTED_CALENDAR.test(uri)) return;
      jobs.push(
        (async () => {
          const res = await fetch(`${uri}/timestamp/${toHex(n.msg)}`, { headers: { Accept: 'application/vnd.opentimestamps.v1' } });
          if (!res.ok) return; // 404 = not yet anchored
          const sub = await parseTimestamp(new Reader(new Uint8Array(await res.arrayBuffer())), n.msg);
          n.attestations = n.attestations.filter((x) => x !== a);
          n.attestations.push(...sub.attestations);
          n.ops.push(...sub.ops);
          changed = true;
        })().catch(() => {})
      );
    })
  );
  await Promise.all(jobs);
  const next = { ...proof, lastCheck: Date.now() };
  if (changed) next.tree = toHex(serializeTimestamp(root));
  const info = await describe(next);
  if (info.bitcoin.length) {
    next.status = 'confirmed';
    next.bitcoinHeight = Math.min(...info.bitcoin);
  }
  return next;
}

/** A standard .ots file, verifiable with `ots verify photo.jpg.ots`. */
export function otsFile(proof) {
  return new Blob([concat(HEADER_MAGIC, new Uint8Array([0x01, OP_SHA256]), fromHex(proof.digest), fromHex(proof.tree))], {
    type: 'application/vnd.opentimestamps.v1',
  });
}
