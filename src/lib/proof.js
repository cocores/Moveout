// Human-readable evidence status for a stored photo record.
import { fmtStamp } from './templates';

/** tr translates on screen (pass t); reports leave it out and stay English. */
export function proofStatus(rec, tr = (str, v) => str.replace(/\{(\w+)\}/g, (m, k) => v[k])) {
  if (!rec) return null;
  const imported = rec.origin === 'imported';
  const ots = rec.ots;
  let anchor;
  if (ots?.status === 'confirmed')
    anchor = { tone: 'good', short: tr('Bitcoin block {n}', { n: ots.bitcoinHeight.toLocaleString() }), long: tr('Timestamp anchored in Bitcoin block {n} (submitted {when}).', { n: ots.bitcoinHeight.toLocaleString(), when: fmtStamp(ots.submittedAt) }) };
  else if (ots)
    anchor = { tone: 'info', short: tr('Timestamp submitted {when}', { when: fmtStamp(ots.submittedAt) }), long: tr('Fingerprint submitted to OpenTimestamps {when}. Bitcoin confirmation usually follows within a few hours.', { when: fmtStamp(ots.submittedAt) }) };
  else anchor = { tone: 'idle', short: tr('Timestamp waiting for connection', {}), long: tr('Will be independently timestamped next time this device is online.', {}) };
  return {
    imported,
    source: imported
      ? rec.takenAt
        ? tr('Imported photo, originally taken {when}', { when: fmtStamp(rec.takenAt) })
        : tr('Imported photo', {})
      : rec.origin === 'camera'
        ? tr('Live camera capture', {})
        : null,
    anchor,
  };
}
