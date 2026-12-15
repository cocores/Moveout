// Sample (demo) content: the made-up apartment and units a fresh install starts with, so the app can be tried before
// adding a real place. They carry `sample: true`; ones saved before that flag existed are recognized by name and address.
import { deletePhoto } from './photos';

const SEEDED = [
  ['renter', 'Apt 4B - Move-In Day', '418 Linden Ave, Portland, OR 97214'],
  ['landlord', 'Willow Court #12', '2200 Willow Ct, Unit 12, Austin, TX 78704'],
  ['landlord', 'Harbor Lofts #3', '75 Harbor St, Unit 3, Austin, TX 78701'],
];

/** Flags sample records saved before the `sample` flag existed. Mutates and returns state. */
export function markSamples(state) {
  if (!state) return state;
  for (const a of state.renter?.apartments || []) if (a.sample === undefined && SEEDED.some(([r, n, ad]) => r === 'renter' && n === a.nickname && ad === a.address)) a.sample = true;
  for (const u of state.landlord?.units || []) if (u.sample === undefined && SEEDED.some(([r, n, ad]) => r === 'landlord' && n === u.name && ad === u.address)) u.sample = true;
  return state;
}

/** Every photo, video and document stored for a renter apartment. */
export const aptMedia = (apt) => [
  ...apt.rooms.flatMap((r) => r.items.flatMap((i) => [...i.photos, ...(i.moveOutPhotos || [])])),
  ...Object.values(apt.moveOut?.shots || {}).flat(),
  ...(apt.issues || []).flatMap((i) => i.photos),
  ...(apt.videos || []),
];

/** Every photo, video and document stored for a landlord unit. */
export const unitMedia = (unit) => [
  ...unit.rooms.flatMap((r) => r.items.flatMap((i) => [...i.moveIn.photos, ...i.moveOut.photos, ...(i.moveOut.receipts || [])])),
  ...(unit.lease?.docs || []),
  ...(unit.issues || []).flatMap((i) => i.photos),
  ...(unit.videos || []),
];

/** Deletes all sample apartments and units, with their photos. */
export async function removeSamples(state, update) {
  for (const a of state.renter.apartments.filter((x) => x.sample)) for (const p of aptMedia(a)) await deletePhoto(p.id);
  for (const u of state.landlord.units.filter((x) => x.sample)) for (const p of unitMedia(u)) await deletePhoto(p.id);
  update((s) => {
    s.renter.apartments = s.renter.apartments.filter((x) => !x.sample);
    s.landlord.units = s.landlord.units.filter((x) => !x.sample);
  });
}
