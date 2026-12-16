// Web vs. the native iPhone app (Capacitor). In the app the page is served from capacitor://localhost, so the API
// and any link meant for other people must point at the public site instead.
import { Capacitor } from '@capacitor/core';
import { t } from './i18n';

export const isNative = Capacitor.isNativePlatform();
export const PUBLIC_URL = (import.meta.env.VITE_PUBLIC_URL || 'https://moveout-inky.vercel.app').replace(/\/$/, '');

/** Base for /api calls: same origin on the web, the public site in the app. */
export const apiBase = () => (isNative ? PUBLIC_URL : '');

/** The app's address without the #route, as other people would open it. */
export const appBase = () => (isNative ? `${PUBLIC_URL}/` : location.href.split('#')[0]);

const toBase64 = (blob) =>
  new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1]);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });

// In the app, files are written to the app's cache folder and handed to the iOS share sheet ("Save Image",
// "Save Video", "Save to Files", Mail…). A web view can't download files or reliably share them itself.
async function shareInApp({ title, text, url, files }) {
  const [{ Share }, { Filesystem, Directory }] = await Promise.all([import('@capacitor/share'), import('@capacitor/filesystem')]);
  let uris;
  if (files?.length) {
    await Filesystem.rmdir({ path: 'share', directory: Directory.Cache, recursive: true }).catch(() => {});
    uris = [];
    // Each file in its own folder: phones often give picked files the same name (image.jpg), and the share
    // sheet shows the file's real name.
    for (const [i, f] of files.entries()) {
      const res = await Filesystem.writeFile({ path: `share/${i}/${f.name || 'file'}`, data: await toBase64(f), directory: Directory.Cache, recursive: true });
      uris.push(res.uri);
    }
  }
  try {
    await Share.share({ title, text, url, files: uris, dialogTitle: title });
    return 'shared';
  } catch (e) {
    if (/cancel/i.test(e?.message || '')) return 'cancelled';
    throw e;
  }
}

export const shareFailedText = () => t('Couldn’t open the share sheet. Try again, or free up some space on this phone.');

/**
 * Opens the share sheet. Returns 'shared' | 'cancelled'; on the web, null where sharing this isn't possible (fall
 * back to a download). In the app there is no download to fall back to, so a failure returns 'failed'.
 */
export async function shareData(data) {
  if (isNative) {
    try {
      return await shareInApp(data);
    } catch {
      return 'failed';
    }
  }
  const ok = data.files ? navigator.canShare?.({ files: data.files }) : !!navigator.share;
  if (!ok) return null;
  try {
    await navigator.share(data);
    return 'shared';
  } catch (e) {
    return e?.name === 'AbortError' ? 'cancelled' : null;
  }
}

/** Whether these files can go to the share sheet (always in the app). */
export const canShareFiles = (files) => isNative || !!navigator.canShare?.({ files });
