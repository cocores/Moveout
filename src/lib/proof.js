// Human-readable evidence status for a stored photo record.
import { fmtStamp } from './templates';

export function proofStatus(rec) {
  if (!rec) return null;
  const imported = rec.origin === 'imported';
  const ots = rec.ots;
  let anchor;
  if (ots?.status === 'confirmed')
    anchor = { tone: 'good', short: `Bitcoin block ${ots.bitcoinHeight.toLocaleString()}`, long: `Timestamp anchored in Bitcoin block ${ots.bitcoinHeight.toLocaleString()} (submitted ${fmtStamp(ots.submittedAt)}).` };
  else if (ots)
    anchor = { tone: 'info', short: `Timestamp submitted ${fmtStamp(ots.submittedAt)}`, long: `Fingerprint submitted to OpenTimestamps ${fmtStamp(ots.submittedAt)}. Bitcoin confirmation usually follows within a few hours.` };
  else anchor = { tone: 'idle', short: 'Timestamp waiting for connection', long: 'Will be independently timestamped next time this device is online.' };
  return {
    imported,
    source: imported
      ? `Imported photo${rec.takenAt ? `, originally taken ${fmtStamp(rec.takenAt)}` : ''}`
      : rec.origin === 'camera'
        ? 'Live camera capture'
        : null,
    anchor,
  };
}
