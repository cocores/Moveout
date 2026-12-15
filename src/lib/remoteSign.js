// Remote signing without a server: the request and the signed reply travel as links.
// The landlord sends a link carrying a summary of the move-in inspection (rooms, items, notes, photo fingerprints)
// and a SHA-256 fingerprint of that summary. The tenant signs on their own phone and sends back a link with their
// name, signature and the same fingerprint. The landlord's app only accepts the reply if the fingerprint still matches
// the inspection as it stands, so a signature can't be applied to a baseline that changed after it was sent.
import { sha256 } from './photos';

const toB64url = (bytes) => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromB64url = (str) => {
  const s = atob(str.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
};

async function pipe(bytes, stream) {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
}

export async function encodePayload(obj) {
  const json = new TextEncoder().encode(JSON.stringify(obj));
  if (typeof CompressionStream === 'undefined') return 'j' + toB64url(json);
  return 'z' + toB64url(await pipe(json, new CompressionStream('deflate-raw')));
}

export async function decodePayload(str) {
  const kind = str[0];
  let bytes = fromB64url(str.slice(1));
  if (kind === 'z') bytes = await pipe(bytes, new DecompressionStream('deflate-raw'));
  else if (kind !== 'j') throw new Error('Unrecognized link');
  return JSON.parse(new TextDecoder().decode(bytes));
}

const appBase = () => location.href.split('#')[0];

/** The inspection summary the tenant is asked to sign. Deterministic for a given unit state and request time. */
export function moveInSummary(unit, company, requestedAt) {
  return {
    v: 1,
    kind: 'movein',
    unitId: unit.id,
    unit: unit.name,
    address: unit.address,
    tenant: unit.tenantName,
    company,
    requestedAt,
    rooms: unit.rooms.map((r) => ({
      name: r.name,
      items: r.items.map((i) => ({ name: i.name, note: i.moveIn.note || '', photos: i.moveIn.photos.map((p) => [p.hash, p.ts]) })),
    })),
  };
}

export const summaryFingerprint = (summary) => sha256(JSON.stringify(summary));

export async function buildSignRequest(unit, company) {
  const summary = moveInSummary(unit, company, Date.now());
  const fp = await summaryFingerprint(summary);
  const link = `${appBase()}#/sign/${await encodePayload({ ...summary, fp })}`;
  return { link, fp, requestedAt: summary.requestedAt };
}

/** Pack the signature as a compressed 1-bit bitmap (a few hundred bytes) so the reply link stays short. */
async function compactSignature(dataUrl, width = 320) {
  const img = await new Promise((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = dataUrl;
  });
  const h = Math.max(1, Math.round((img.naturalHeight / img.naturalWidth) * width));
  const c = Object.assign(document.createElement('canvas'), { width, height: h });
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0, width, h);
  const px = ctx.getImageData(0, 0, width, h).data;
  const bits = new Uint8Array(Math.ceil((width * h) / 8));
  for (let i = 0; i < width * h; i++) if (px[i * 4 + 3] > 60) bits[i >> 3] |= 1 << (i & 7);
  const packed = typeof CompressionStream === 'undefined' ? 'j' + toB64url(bits) : 'z' + toB64url(await pipe(bits, new CompressionStream('deflate-raw')));
  return { w: width, h, d: packed };
}

/** Turn a packed signature back into a PNG data URL. */
export async function expandSignature(sig) {
  if (typeof sig === 'string') return sig;
  let bits = fromB64url(sig.d.slice(1));
  if (sig.d[0] === 'z') bits = await pipe(bits, new DecompressionStream('deflate-raw'));
  const c = Object.assign(document.createElement('canvas'), { width: sig.w, height: sig.h });
  const ctx = c.getContext('2d');
  const im = ctx.createImageData(sig.w, sig.h);
  for (let i = 0; i < sig.w * sig.h; i++)
    if (bits[i >> 3] & (1 << (i & 7))) {
      im.data[i * 4 + 0] = 15;
      im.data[i * 4 + 1] = 23;
      im.data[i * 4 + 2] = 42;
      im.data[i * 4 + 3] = 255;
    }
  ctx.putImageData(im, 0, 0);
  return c.toDataURL('image/png');
}

export async function buildSignedReply(request, name, signature) {
  const reply = { v: 1, kind: 'movein-signed', unitId: request.unitId, fp: request.fp, name, signature: await compactSignature(signature), ts: Date.now() };
  return `${appBase()}#/signed/${await encodePayload(reply)}`;
}

/** Check a reply against the unit. Returns {ok, reason}. */
export async function verifyReply(reply, unit, company) {
  if (reply?.kind !== 'movein-signed') return { ok: false, reason: 'This isn’t a signed move-in reply.' };
  if (!unit) return { ok: false, reason: 'The unit in this reply isn’t on this device.' };
  const req = unit.signRequest;
  if (!req) return { ok: false, reason: 'No signing request was sent from this device for this unit.' };
  if (reply.fp !== req.fp) return { ok: false, reason: 'This signature is for an older version of the request. Send a new signing link.' };
  const now = await summaryFingerprint(moveInSummary(unit, company, req.requestedAt));
  if (now !== req.fp) return { ok: false, reason: 'The baseline changed after the link was sent (photos or notes were edited). Send a new signing link so the tenant signs what’s there now.' };
  return { ok: true };
}

/** The deduction packet the tenant is asked to answer, charge by charge. Deterministic for a given unit state and request time. */
export function packetSummary(unit, company, interest, requestedAt) {
  const items = unit.rooms.flatMap((r) =>
    r.items
      .filter((i) => i.moveOut.status === 'damaged' || i.moveOut.status === 'missing')
      .map((i) => ({ room: r.name, name: i.name, cost: Number(i.moveOut.cost) || 0, finding: [i.moveOut.status, ...(i.moveOut.tags || [])].join(', '), note: i.moveOut.note || '', photos: i.moveOut.photos.map((p) => p.hash) }))
  );
  return { v: 1, kind: 'packet', unitId: unit.id, unit: unit.name, address: unit.address, tenant: unit.tenantName, company, requestedAt, deposit: Number(unit.deposit) || 0, interest: interest || 0, items };
}

export async function buildPacketRequest(unit, company, interest) {
  const summary = packetSummary(unit, company, interest, Date.now());
  const fp = await summaryFingerprint(summary);
  const link = `${appBase()}#/reply/${await encodePayload({ ...summary, fp })}`;
  return { link, fp, requestedAt: summary.requestedAt };
}

/** answers: one {ok, why} per item, in order. */
export async function buildPacketReply(request, name, signature, answers) {
  const reply = { v: 1, kind: 'packet-reply', unitId: request.unitId, fp: request.fp, name, signature: await compactSignature(signature), answers, ts: Date.now() };
  return `${appBase()}#/replied/${await encodePayload(reply)}`;
}

export async function verifyPacketReply(reply, unit, company, interest) {
  if (reply?.kind !== 'packet-reply') return { ok: false, reason: 'This isn’t a reply to a deduction packet.' };
  if (!unit) return { ok: false, reason: 'The unit in this reply isn’t on this device.' };
  const req = unit.moveOut.replyRequest;
  if (!req) return { ok: false, reason: 'No reply link was sent from this device for this unit.' };
  if (reply.fp !== req.fp) return { ok: false, reason: 'This reply is for an older version of the packet. Send a new reply link.' };
  const now = await summaryFingerprint(packetSummary(unit, company, interest, req.requestedAt));
  if (now !== req.fp) return { ok: false, reason: 'The charges changed after the link was sent. Send a new reply link so the tenant answers what’s there now.' };
  return { ok: true };
}
