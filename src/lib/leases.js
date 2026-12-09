// Lease documents for landlord units: files kept on this device (in the photo store, so they're backed up,
// fingerprinted and timestamped like photos) and links to leases kept in other apps.
import { getPhoto, putPhoto, deletePhoto, sha256File } from './photos';
import { uid } from './templates';

const MAX_LEASE_BYTES = 20 * 1024 * 1024;

const readDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });

/** Stores a lease file and returns what the unit keeps about it. */
export async function addLeaseFile(file) {
  if (!/^(application\/pdf|image\/)/.test(file.type)) throw new Error(`${file.name}: only PDFs and pictures can be added.`);
  if (file.size > MAX_LEASE_BYTES) throw new Error(`${file.name} is over 20 MB.`);
  const dataUrl = await readDataUrl(file);
  const hash = await sha256File(dataUrl);
  const doc = { id: uid('lease'), name: file.name, type: file.type, size: file.size, hash, addedAt: Date.now() };
  await putPhoto({ ...doc, kind: 'lease', dataUrl, fileHash: hash, takenAt: doc.addedAt });
  return doc;
}

export async function leaseBlob(id) {
  const rec = await getPhoto(id);
  if (!rec) return null;
  return (await fetch(rec.dataUrl)).blob();
}

export const removeLeaseFile = deletePhoto;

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
  if (!text) return { error: 'Paste the link to the lease.' };
  let u;
  try {
    u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`);
  } catch {
    return { error: 'That doesn’t look like a link.' };
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return { error: 'Use a web link (https://…).' };
  if (!u.hostname.includes('.')) return { error: 'That doesn’t look like a link.' };
  const host = u.hostname.toLowerCase().replace(/^www\./, '');
  const hit = PROVIDERS.find(([, re]) => re.test(host));
  return { url: u.href, host, provider: hit ? hit[0] : '' };
}

export const fmtBytes = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
