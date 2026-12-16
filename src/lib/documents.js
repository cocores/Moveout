// Documents (leases, receipts, estimates): PDFs and pictures kept on this device in the photo store, so they're
// backed up, fingerprinted and timestamped like photos. Also recognizes links to leases kept in other apps.
import { getPhoto, putPhoto, deletePhoto } from './photos';
import { downloadFile, shareOrDownloadFile } from './exporter';
import { uid } from './templates';
import { t } from './i18n';
import { isNative, shareData, shareFailedText } from './platform';

/** Store kinds that are documents rather than inspection photos. */
export const DOC_KINDS = ['lease', 'receipt', 'video'];

const MB = 1024 * 1024;
const RULES = {
  lease: { type: /^(application\/pdf|image\/)/, what: 'PDFs and pictures', max: 20 * MB },
  receipt: { type: /^(application\/pdf|image\/)/, what: 'PDFs and pictures', max: 20 * MB },
  video: { type: /^video\//, what: 'videos', max: 150 * MB },
};

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

const readDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });

/** Stores a document and returns what the record keeps about it. kind: 'lease' | 'receipt' | 'video'. */
export async function addDocFile(file, kind = 'lease', extra = {}) {
  const rule = RULES[kind];
  if (!rule.type.test(file.type)) throw new Error(t('{name}: only {what} can be added.', { name: file.name, what: t(rule.what) }));
  if (file.size > rule.max) throw new Error(t('{name} is over {mb} MB.', { name: file.name, mb: rule.max / MB }));
  // SHA-256 of the file's bytes, so it matches `sha256sum` on the original file.
  const hash = hex(await crypto.subtle.digest('SHA-256', await file.arrayBuffer()));
  const dataUrl = await readDataUrl(file);
  const doc = { id: uid(kind), name: file.name, type: file.type, size: file.size, hash, addedAt: Date.now(), ...extra };
  await putPhoto({ ...doc, kind, dataUrl, fileHash: hash, takenAt: doc.addedAt });
  window.dispatchEvent(new Event('ds:photo-added'));
  return doc;
}

export async function docBlob(id) {
  const rec = await getPhoto(id);
  if (!rec) return null;
  return (await fetch(rec.dataUrl)).blob();
}

export const removeDocFile = deletePhoto;

/** Opens a stored document in a new tab (or shares it where tabs can't open). Call from a tap. */
export async function openDoc(doc) {
  if (isNative) return shareDoc(doc); // the app has no tabs; the share sheet can preview it (Quick Look) or save it
  const win = window.open('', '_blank'); // opened during the tap, so it isn't blocked as a popup
  const blob = await docBlob(doc.id);
  if (!blob) return win?.close();
  if (win) win.location.href = URL.createObjectURL(blob);
  else shareOrDownloadFile(new File([blob], doc.name, { type: doc.type }), doc.name).catch((e) => alert(e.message));
}

export async function shareDoc(doc) {
  const blob = await docBlob(doc.id);
  if (blob) shareOrDownloadFile(new File([blob], doc.name, { type: doc.type }), doc.name).catch((e) => alert(e.message));
}

/** Shares several documents in one share sheet, or downloads each where sharing files isn't supported. */
export async function shareDocs(docs, title) {
  const files = [];
  for (const d of docs) {
    const blob = await docBlob(d.id);
    if (blob) files.push(new File([blob], d.name, { type: d.type }));
  }
  const r = files.length ? await shareData({ files, title }) : 'none';
  if (r === 'failed') alert(shareFailedText());
  if (r) return;
  files.forEach(downloadFile);
}

// Apps where leases are commonly signed or stored, recognized by the link's host.
const PROVIDERS = [
  ['DocuSign', /(^|\.)docusign\.(net|com)$/],
  ['Dropbox Sign', /(^|\.)(hellosign\.com|sign\.dropbox\.com)$/],
  ['Adobe Acrobat Sign', /(^|\.)(adobesign\.com|echosign\.com|acrobat\.adobe\.com|documentcloud\.adobe\.com)$/],
  ['Google Drive', /(^|\.)(drive|docs)\.google\.com$/],
  ['Dropbox', /(^|\.)dropbox\.com$/],
  ['OneDrive', /(^|\.)(onedrive\.live\.com|1drv\.ms|sharepoint\.com)$/],
  ['iCloud Drive', /(^|\.)icloud\.com$/],
  ['Box', /(^|\.)box\.com$/],
  ['AppFolio', /(^|\.)appfolio\.com$/],
  ['Buildium', /(^|\.)(buildium\.com|managebuilding\.com)$/],
  ['Yardi', /(^|\.)(yardi\.com|rentcafe\.com)$/],
  ['RealPage', /(^|\.)realpage\.com$/],
  ['Rent Manager', /(^|\.)rentmanager\.com$/],
  ['DoorLoop', /(^|\.)doorloop\.com$/],
  ['TurboTenant', /(^|\.)turbotenant\.com$/],
  ['RentRedi', /(^|\.)rentredi\.com$/],
  ['Avail', /(^|\.)avail\.co$/],
  ['Zillow Rental Manager', /(^|\.)zillow\.com$/],
  ['Apartments.com', /(^|\.)apartments\.com$/],
  ['Innago', /(^|\.)innago\.com$/],
  ['Hemlane', /(^|\.)hemlane\.com$/],
  ['Rentec Direct', /(^|\.)rentecdirect\.com$/],
  ['Baselane', /(^|\.)baselane\.com$/],
  ['Landlord Studio', /(^|\.)landlordstudio\.com$/],
];

export const PROVIDER_NAMES = PROVIDERS.map(([name]) => name);

/** Checks a pasted link: { url, host, provider } with provider '' when the app isn't recognized, or { error }. */
export function parseLeaseLink(raw = '') {
  const text = raw.trim();
  if (!text) return { error: t('Paste the link to the lease.') };
  let u;
  try {
    u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`);
  } catch {
    return { error: t('That doesn’t look like a link.') };
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return { error: t('Use a web link (https://…).') };
  if (!u.hostname.includes('.')) return { error: t('That doesn’t look like a link.') };
  const host = u.hostname.toLowerCase().replace(/^www\./, '');
  const hit = PROVIDERS.find(([, re]) => re.test(host));
  return { url: u.href, host, provider: hit ? hit[0] : '' };
}

export const fmtBytes = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
