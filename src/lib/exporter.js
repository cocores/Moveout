// Export helpers: print, share/download a file, email draft.
import { isNative, shareData, shareFailedText } from './platform';

export function printReport() {
  window.print();
}

export const slug = (s) => s.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase();

export function downloadFile(file) {
  // The app can't download; it uses the share sheet.
  if (isNative) return void shareData({ files: [file], title: file.name }).then((r) => r === 'failed' && alert(shareFailedText()));
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Opens the phone's share sheet (Mail, Messages, Files…) when possible, otherwise downloads. */
export async function shareOrDownloadFile(file, title) {
  const r = await shareData({ files: [file], title });
  if (r === 'failed') throw new Error(shareFailedText()); // so callers don't report it saved
  if (r) return r;
  downloadFile(file);
  return 'downloaded';
}

export function mailto(to, subject, body) {
  return `mailto:${encodeURIComponent(to || '')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
