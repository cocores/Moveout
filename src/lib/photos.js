// Photo pipeline: capture -> downscale -> burn-in timestamp/address stamp -> SHA-256 fingerprint -> IndexedDB.
import { useEffect, useState } from 'react';
import { uid } from './templates';
import { storageSuffix } from './session';

const DB_NAME = 'deposit-shield' + storageSuffix(); // per account (see session.js)
const STORE = 'photos';
let dbPromise;

function db() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

async function tx(mode, fn) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const t = d.transaction(STORE, mode);
    const out = fn(t.objectStore(STORE));
    t.oncomplete = () => resolve(out?.result);
    t.onerror = () => reject(t.error);
  });
}

const cache = new Map();
const listeners = new Map();

function changed(record) {
  cache.set(record.id, record);
  (listeners.get(record.id) || []).forEach((fn) => fn(record));
}

export async function putPhoto(record) {
  await tx('readwrite', (s) => s.put(record));
  changed(record);
}

/**
 * Merge fields into the stored record. The read and the write share one transaction, so concurrent
 * writers (timestamping, markup) can't overwrite each other's fields.
 */
export async function patchPhoto(id, fields) {
  let next = null;
  await tx('readwrite', (s) => {
    const req = s.get(id);
    req.onsuccess = () => {
      if (!req.result) return;
      next = { ...req.result, ...fields };
      s.put(next);
    };
  });
  if (next) changed(next);
  return next;
}

/** Replace every photo in one transaction: if any write fails, nothing is cleared. */
export async function replaceAllPhotos(photos) {
  await tx('readwrite', (s) => {
    s.clear();
    photos.forEach((p) => s.put(p));
  });
  cache.clear();
  photos.forEach(changed);
}

export async function getPhoto(id) {
  if (cache.has(id)) return cache.get(id);
  const rec = await tx('readonly', (s) => s.get(id));
  if (rec) cache.set(id, rec);
  return rec;
}

export async function deletePhoto(id) {
  cache.delete(id);
  await tx('readwrite', (s) => s.delete(id));
}

export async function getAllPhotos() {
  const all = await tx('readonly', (s) => s.getAll());
  return all || [];
}

export async function clearPhotos() {
  cache.clear();
  await tx('readwrite', (s) => s.clear());
}

export function usePhoto(id) {
  const [rec, setRec] = useState(() => (id ? cache.get(id) : null));
  useEffect(() => {
    if (!id) return;
    let live = true;
    getPhoto(id).then((r) => live && setRec(r || null));
    const fn = (r) => live && setRec(r);
    listeners.set(id, [...(listeners.get(id) || []), fn]);
    return () => {
      live = false;
      listeners.set(id, (listeners.get(id) || []).filter((f) => f !== fn));
    };
  }, [id]);
  return rec;
}

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

export async function sha256(text) {
  try {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return hex(buf);
  } catch {
    // Non-secure context fallback (FNV-1a, 64-bit-ish). Clearly labeled weaker.
    let h1 = 0x811c9dc5, h2 = 0x01000193;
    for (let i = 0; i < text.length; i++) {
      h1 = Math.imul(h1 ^ text.charCodeAt(i), 16777619);
      h2 = Math.imul(h2 ^ text.charCodeAt(i), 2246822519);
    }
    return 'fnv-' + (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
  }
}

export function dataUrlBytes(dataUrl) {
  const bin = atob(dataUrl.slice(dataUrl.indexOf(',') + 1));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** SHA-256 of the JPEG file bytes, so it matches `sha256sum photo.jpg` on any computer. */
export async function sha256File(dataUrl) {
  if (!crypto?.subtle) return sha256(dataUrl);
  const buf = await crypto.subtle.digest('SHA-256', dataUrlBytes(dataUrl));
  return hex(buf);
}

export const shortHash = (h) => (h ? h.replace(/^fnv-/, '').slice(0, 12).toUpperCase() : '');

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function readFile(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}

/**
 * Draws a source (image or canvas) into a stamped JPEG.
 * The stamp (date, exact time, address, label, photo ID) is burned into the pixels so it
 * cannot be separated from the photo; the SHA-256 of the final JPEG is recorded alongside.
 */
export async function stampAndStore(source, { address, label, ts = Date.now(), kind = 'photo', origin = 'camera', takenAt = null }) {
  const MAX = 1280;
  const sw = source.naturalWidth || source.width;
  const sh = source.naturalHeight || source.height;
  const scale = Math.min(1, MAX / Math.max(sw, sh));
  const w = Math.round(sw * scale);
  const h = Math.round(sh * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(source, 0, 0, w, h);

  const id = uid('ph');
  const d = new Date(ts);
  const dateStr = d.toLocaleDateString('en-US', { weekday: 'short', year: 'numeric', month: 'short', day: '2-digit' });
  const timeStr = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZoneName: 'short' });

  const fs = Math.max(13, Math.round(w / 48));
  const pad = Math.round(fs * 0.9);
  const lh = fs * 1.35;
  const imported = origin === 'imported';
  const takenStr = takenAt
    ? new Date(takenAt).toLocaleString('en-US', { year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit' })
    : 'unknown date';
  const lines = [
    imported ? `ADDED ${dateStr}  ${timeStr}` : `${dateStr}  ${timeStr}`,
    imported ? `IMPORTED PHOTO · originally taken ${takenStr}` : '',
    address || '',
    `${label || ''} · ${id.slice(3, 10).toUpperCase()}`,
  ].filter(Boolean);
  const boxH = lines.length * lh + pad * 1.6;
  const grad = ctx.createLinearGradient(0, h - boxH - pad * 2, 0, h);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(0.35, 'rgba(0,0,0,0.55)');
  grad.addColorStop(1, 'rgba(0,0,0,0.78)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, h - boxH - pad * 2, w, boxH + pad * 2);
  ctx.textBaseline = 'top';
  lines.forEach((line, i) => {
    ctx.font = `${i === 0 ? '600' : '400'} ${fs}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.fillStyle = i === 0 ? '#ffffff' : 'rgba(255,255,255,0.78)';
    ctx.fillText(line, pad, h - boxH + pad * 0.6 + i * lh, w - pad * 2);
  });
  // Corner mark
  ctx.font = `600 ${Math.round(fs * 0.8)}px ui-sans-serif, system-ui, sans-serif`;
  const badge = imported ? 'Move Proof · imported photo' : 'Move Proof · live capture';
  const bw = ctx.measureText(badge).width + fs * 1.4;
  const bh = fs * 1.7;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath();
  ctx.roundRect(w - bw - pad * 0.7, pad * 0.7, bw, bh, bh / 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textBaseline = 'middle';
  ctx.fillText(badge, w - bw - pad * 0.7 + fs * 0.7, pad * 0.7 + bh / 2);

  const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
  const hash = await sha256File(dataUrl);
  const record = { id, dataUrl, ts, hash, hashOf: 'jpeg', address: address || '', label: label || '', kind, origin, takenAt };
  await putPhoto(record);
  window.dispatchEvent(new Event('ds:photo-added'));
  return { id, ts, hash, origin };
}

export async function captureFromFile(file, meta) {
  const src = await readFile(file);
  const img = await loadImage(src);
  return stampAndStore(img, meta);
}

