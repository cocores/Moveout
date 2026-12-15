// Copies of new photos and videos for the phone's own camera roll / gallery.
// Web apps can't write to the camera roll directly. Where the system share sheet takes files (iPhone, iPad, most
// Android phones), one tap opens it with "Save Images" / "Save Video"; elsewhere the files are downloaded (Android
// shows downloads in the gallery). The copies are the stamped JPEGs, so the date and address travel with them.
import { downloadFile } from './exporter';
import { dataUrlBytes, getPhoto } from './photos';

const KEY = 'move-proof-camera-roll';
let queue = [];
const emit = () => window.dispatchEvent(new Event('ds:camera-roll'));

export const saveToRollEnabled = () => {
  try {
    return localStorage.getItem(KEY) === 'on';
  } catch {
    return false;
  }
};

export function setSaveToRoll(on) {
  localStorage.setItem(KEY, on ? 'on' : 'off');
  if (!on) queue = [];
  emit();
}

export const pendingForRoll = () => queue.length;

const canShareFiles = (files) => !!navigator.canShare?.({ files });

/** File for a stored photo record, named so it sorts sensibly in a gallery. */
export function recordFile(rec) {
  if (!rec?.dataUrl) return null;
  const slug = (rec.label || 'photo').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase().slice(0, 40);
  return new File([dataUrlBytes(rec.dataUrl)], `move-proof-${slug}-${rec.id.slice(3, 10)}.jpg`, { type: 'image/jpeg' });
}

export const photoFile = async (id) => recordFile(await getPhoto(id));

/** Saves files now. Call from a tap so the share sheet is allowed to open. Returns 'shared' | 'downloaded' | 'cancelled'. */
export async function saveFilesToRoll(files) {
  files = files.filter(Boolean);
  if (!files.length) return 'cancelled';
  if (canShareFiles(files)) {
    try {
      await navigator.share({ files });
      return 'shared';
    } catch (e) {
      if (e?.name === 'AbortError') return 'cancelled';
    }
  }
  files.forEach(downloadFile);
  return 'downloaded';
}

/**
 * After a capture: when the setting is on, keep copies for the camera roll. Where saving needs the share sheet,
 * they wait for a tap on the "Save to camera roll" button; otherwise they're downloaded straight away.
 */
export async function offerToRoll(items) {
  if (!saveToRollEnabled()) return;
  const files = (await Promise.all(items.map((x) => (x instanceof File ? x : photoFile(x))))).filter(Boolean);
  if (!files.length) return;
  if (canShareFiles(files)) {
    queue.push(...files);
    emit();
  } else files.forEach(downloadFile);
}

/** Saves everything waiting. Call from a tap. */
export async function saveQueued() {
  const files = queue;
  queue = [];
  emit();
  const r = await saveFilesToRoll(files);
  if (r === 'cancelled') {
    queue = [...files, ...queue];
    emit();
  }
  return r;
}

export function discardQueued() {
  queue = [];
  emit();
}
