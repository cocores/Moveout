// Background job: independently timestamps every photo fingerprint with OpenTimestamps when online,
// then periodically checks whether each proof has been anchored in a Bitcoin block.
import { fromHex, stamp, upgrade } from './ots';
import { getAllPhotos, patchPhoto, sha256File } from './photos';

const UPGRADE_AFTER_MS = 60 * 60 * 1000; // calendars usually anchor within a few hours
const RECHECK_EVERY_MS = 30 * 60 * 1000;
let enabled = true;

export function setTimestampingEnabled(v) {
  enabled = v !== false;
}

let inflight = null;

async function processOne(rec, force, tally) {
  try {
    if (!rec.ots) {
      const fileHash = rec.hashOf === 'jpeg' ? rec.hash : rec.fileHash || (await sha256File(rec.dataUrl));
      const ots = await stamp(fromHex(fileHash));
      await patchPhoto(rec.id, { fileHash, ots });
      tally.stamped++;
    } else if (rec.ots.status === 'pending') {
      const due = Date.now() - rec.ots.submittedAt > UPGRADE_AFTER_MS && Date.now() - (rec.ots.lastCheck || 0) > RECHECK_EVERY_MS;
      if (!due && !force) return;
      const ots = await upgrade(rec.ots);
      await patchPhoto(rec.id, { ots });
      if (ots.status === 'confirmed') tally.confirmed++;
    }
  } catch {
    tally.failed++;
  }
}

/** Timestamps new photos and checks pending proofs. Concurrent callers share the same run. */
export function runAnchors({ force = false } = {}) {
  if (!enabled || !navigator.onLine || !globalThis.crypto?.subtle) return Promise.resolve({ skipped: true, offline: !navigator.onLine });
  if (inflight) return force ? inflight.then(() => runAnchors({ force })) : inflight;
  inflight = (async () => {
    const tally = { stamped: 0, confirmed: 0, failed: 0 };
    const queue = await getAllPhotos();
    const worker = async () => {
      while (queue.length && navigator.onLine) await processOne(queue.shift(), force, tally);
    };
    await Promise.all(Array.from({ length: 4 }, worker));
    window.dispatchEvent(new Event('ds:anchors-updated'));
    return tally;
  })().finally(() => {
    inflight = null;
  });
  return inflight;
}

/** Starts the background loop. Returns a cleanup function. */
export function startAnchoring() {
  let timer;
  const kick = () => {
    clearTimeout(timer);
    timer = setTimeout(() => runAnchors(), 1500);
  };
  window.addEventListener('online', kick);
  window.addEventListener('ds:photo-added', kick);
  const interval = setInterval(kick, 10 * 60 * 1000);
  kick();
  return () => {
    clearTimeout(timer);
    clearInterval(interval);
    window.removeEventListener('online', kick);
    window.removeEventListener('ds:photo-added', kick);
  };
}
