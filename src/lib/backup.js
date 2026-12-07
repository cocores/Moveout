// Full backup: app state + every photo (with its stamp, fingerprint and timestamp proof) in one file.
import { clearPhotos, getAllPhotos, putPhoto } from './photos';

const FORMAT = 'deposit-shield-backup';

export async function buildBackup(state) {
  const photos = await getAllPhotos();
  const body = JSON.stringify({ format: FORMAT, version: 1, exportedAt: new Date().toISOString(), state, photos });
  const stamp = new Date().toISOString().slice(0, 10);
  return { file: new File([body], `deposit-shield-backup-${stamp}.json`, { type: 'application/json' }), photoCount: photos.length };
}

export async function readBackup(file) {
  let data;
  try {
    data = JSON.parse(await file.text());
  } catch {
    throw new Error('That file isn’t a Deposit Shield backup.');
  }
  if (data?.format !== FORMAT || !data.state?.renter || !data.state?.landlord || !Array.isArray(data.photos)) {
    throw new Error('That file isn’t a Deposit Shield backup.');
  }
  const photos = data.photos.filter((p) => p && typeof p.id === 'string' && typeof p.dataUrl === 'string' && p.dataUrl.startsWith('data:image/'));
  return { state: data.state, photos, exportedAt: data.exportedAt };
}

export async function restoreBackup({ photos }) {
  await clearPhotos();
  for (const p of photos) await putPhoto(p);
}
