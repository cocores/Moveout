// Static checklists, tags and defaults for both Renter and Landlord modes.

export const uid = (p = 'id') => `${p}_${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-4)}`;

/* ------------------------------------------------------------------ */
/* Renter ("Cover Your Assets") walkthrough                            */
/* ------------------------------------------------------------------ */

// trap: true = a "Landlord Trap" item commonly charged at move-out.
export const RENTER_ROOMS = [
  {
    key: 'door',
    name: 'Front Door / Locks',
    icon: 'DoorOpen',
    items: [
      { name: 'Keys & fobs received', trap: true, tip: 'Count them. Missing-key charges are common.' },
      { name: 'Door, frame & strike plate', trap: false },
      { name: 'Deadbolt & handle', trap: false },
      { name: 'Peephole / chain / doorstop', trap: true, tip: 'Missing doorstops leave wall dents you get billed for.' },
      { name: 'Entry flooring', trap: false },
    ],
  },
  {
    key: 'living',
    name: 'Living Room',
    icon: 'Sofa',
    items: [
      { name: 'Walls — nail holes & scuffs', trap: true, tip: 'Previous tenants’ nail holes are billed as “wall patch & paint.”' },
      { name: 'Carpet / floor stains', trap: true, tip: 'Shoot stains close-up AND from standing height.' },
      { name: 'Baseboards & trim', trap: false },
      { name: 'Outlets, switches & light fixtures', trap: false },
      { name: 'Closet doors & rods', trap: false },
    ],
  },
  {
    key: 'kitchen',
    name: 'Kitchen',
    icon: 'CookingPot',
    items: [
      { name: 'Oven racks', trap: true, tip: 'Missing or rusted racks are a classic deduction.' },
      { name: 'Stove drip pans / burner grates', trap: true, tip: 'Stained drip pans = “replacement” charges.' },
      { name: 'Fridge shelves & crisper drawers', trap: true, tip: 'Open the fridge. Check for cracked shelves.' },
      { name: 'Countertops (burns, chips, scratches)', trap: true },
      { name: 'Sink stopper & disposal', trap: true },
      { name: 'Cabinets & drawers', trap: false },
      { name: 'Dishwasher', trap: false },
    ],
  },
  {
    key: 'bedroom',
    name: 'Bedroom',
    icon: 'BedDouble',
    items: [
      { name: 'Walls — nail holes & scuffs', trap: true },
      { name: 'Carpet stains & wear', trap: true },
      { name: 'Closet doors, tracks & rods', trap: false },
      { name: 'Smoke detector', trap: false },
    ],
  },
  {
    key: 'bathroom',
    name: 'Bathroom',
    icon: 'Bath',
    items: [
      { name: 'Shower grout & caulk (mold/cracks)', trap: true, tip: 'Discolored grout is often billed as “re-grouting.”' },
      { name: 'Sink stopper & faucet', trap: true },
      { name: 'Toilet & seat', trap: false },
      { name: 'Mirror / medicine cabinet', trap: false },
      { name: 'Towel bars & TP holder', trap: true },
      { name: 'Exhaust fan', trap: false },
    ],
  },
  {
    key: 'windows',
    name: 'Windows / Blinds',
    icon: 'Blinds',
    items: [
      { name: 'Blinds — bent or broken slats', trap: true, tip: 'Bent slats are the #1 nickel-and-dime charge.' },
      { name: 'Window screens (tears/missing)', trap: true },
      { name: 'Window locks & latches', trap: false },
      { name: 'Glass (cracks, seal fog)', trap: false },
    ],
  },
];

// Extra rooms a renter can add. Standard rooms can be added again (e.g. a second bedroom).
export const RENTER_EXTRA_ROOMS = [
  {
    key: 'dining',
    name: 'Dining Room',
    items: [
      { name: 'Walls — nail holes & scuffs', trap: true },
      { name: 'Floor — scratches & stains', trap: true },
      { name: 'Light fixture', trap: false },
    ],
  },
  {
    key: 'hall',
    name: 'Hallway / Closets',
    items: [
      { name: 'Walls & scuffs', trap: true },
      { name: 'Closet doors & shelves', trap: false },
      { name: 'Flooring', trap: false },
    ],
  },
  {
    key: 'laundry',
    name: 'Laundry',
    items: [
      { name: 'Washer & dryer', trap: true, tip: 'Run both briefly. Note any leaks or error codes.' },
      { name: 'Dryer vent & lint trap', trap: false },
      { name: 'Floor under machines', trap: true },
    ],
  },
  {
    key: 'patio',
    name: 'Patio / Balcony',
    items: [
      { name: 'Decking or concrete stains', trap: true },
      { name: 'Railings', trap: false },
      { name: 'Sliding door & track', trap: true, tip: 'Bent tracks and torn screens are often charged.' },
    ],
  },
  {
    key: 'garage',
    name: 'Garage / Parking',
    items: [
      { name: 'Oil stains on floor', trap: true, tip: 'Old oil stains are often billed to the next tenant.' },
      { name: 'Garage door & remote', trap: true },
      { name: 'Walls & shelving', trap: false },
    ],
  },
];

export const newRenterItem = (name, trap = false, tip = '') => ({
  id: uid('item'),
  name,
  trap: !!trap,
  tip,
  status: null,
  tags: [],
  note: '',
  photos: [],
  markedAt: null,
});

export function renterRoomFromPreset(key, name) {
  const def = [...RENTER_ROOMS, ...RENTER_EXTRA_ROOMS].find((r) => r.key === key);
  return {
    id: uid('room'),
    key: key || 'custom',
    name: name || def?.name || 'New room',
    items: (def?.items || []).map((it) => newRenterItem(it.name, it.trap, it.tip || '')),
  };
}

export const RENTER_TAGS = [
  'Pre-Existing Scratch/Dent',
  'Stain/Wear',
  'Broken/Not Working',
  'Missing Part',
  'Dirty Upon Arrival',
];

// "Clean Exit" proof shots (move-out)
export const EXIT_SHOTS = [
  { key: 'door', label: 'Front door & entry — clean & intact' },
  { key: 'living', label: 'Living room — wide shot' },
  { key: 'kitchen', label: 'Kitchen — wide shot' },
  { key: 'oven', label: 'Scrubbed oven & racks' },
  { key: 'fridge', label: 'Empty, wiped fridge (door open)' },
  { key: 'bedroom', label: 'Bedroom — wide shot' },
  { key: 'closets', label: 'Empty closets' },
  { key: 'bathroom', label: 'Bathroom — tub, toilet & sink' },
  { key: 'windows', label: 'Blinds & windows' },
  { key: 'keys', label: 'Keys returned on the counter' },
];

// Items: status null | 'good' | 'issue'; photos hold {id, ts, hash} metadata.
export function buildRenterRooms() {
  return RENTER_ROOMS.map((r) => renterRoomFromPreset(r.key));
}

/* ------------------------------------------------------------------ */
/* Landlord inspection                                                 */
/* ------------------------------------------------------------------ */

// life: useful life in years for depreciation (null = not depreciated, e.g. keys, cleaning).
export const DEFAULT_PRICE_BOOK = [
  { id: 'pb_fob', label: 'Missing Key Fob', cost: 75, life: null },
  { id: 'pb_key', label: 'Missing Key / Lock Rekey', cost: 125, life: null },
  { id: 'pb_remote', label: 'Missing Garage / Gate Remote', cost: 65, life: null },
  { id: 'pb_wall', label: 'Wall Patch & Paint', cost: 150, life: 4 },
  { id: 'pb_paint_room', label: 'Full Room Repaint', cost: 350, life: 4 },
  { id: 'pb_carpet_clean', label: 'Carpet Deep Clean (per room)', cost: 120, life: null },
  { id: 'pb_carpet_replace', label: 'Carpet Replacement (per room)', cost: 650, life: 8 },
  { id: 'pb_floor_repair', label: 'Hard Floor Repair', cost: 225, life: 15 },
  { id: 'pb_blinds', label: 'Replace Blinds (per window)', cost: 45, life: 5 },
  { id: 'pb_counter', label: 'Countertop Repair / Refinish', cost: 300, life: 15 },
  { id: 'pb_appliance', label: 'Appliance Repair Service Call', cost: 180, life: 10 },
  { id: 'pb_oven_rack', label: 'Replace Oven Rack', cost: 40, life: 10 },
  { id: 'pb_fridge_shelf', label: 'Replace Fridge Shelf / Drawer', cost: 60, life: 10 },
  { id: 'pb_fixture', label: 'Bathroom Fixture Replacement', cost: 140, life: 10 },
  { id: 'pb_regrout', label: 'Re-grout / Re-caulk Tub', cost: 175, life: 10 },
  { id: 'pb_mirror', label: 'Replace Mirror / Cabinet', cost: 120, life: 15 },
  { id: 'pb_door', label: 'Door Repair / Replace', cost: 275, life: 20 },
  { id: 'pb_screen', label: 'Replace Window Screen', cost: 35, life: 5 },
  { id: 'pb_clean', label: 'Cleaning Fee (per room)', cost: 85, life: null },
  { id: 'pb_trash', label: 'Trash / Junk Removal', cost: 200, life: null },
];

const DEFAULT_LIFE = Object.fromEntries(DEFAULT_PRICE_BOOK.map((p) => [p.id, p.life]));
/** Useful life for a price-book entry, falling back to defaults for books saved before depreciation existed. */
export const lifeOf = (p) => (p ? (p.life !== undefined ? p.life : DEFAULT_LIFE[p.id] ?? null) : null);
/** Prorated charge: full cost × remaining life. Age and life in years. */
export function depreciate(full, age, life) {
  if (!life || age == null || age === '') return full;
  return Math.round(full * Math.max(0, 1 - Number(age) / life) * 100) / 100;
}

export const LANDLORD_TAGS = [
  'Beyond Normal Wear & Tear',
  'Broken/Cracked',
  'Stained',
  'Missing Item',
  'Trash/Cleaning Required',
];

// item: [name, damagedPriceId, missingPriceId]
export const LL_ROOMS = {
  entry: {
    name: 'Entry & Keys',
    items: [
      ['Keys / Fobs', 'pb_key', 'pb_fob'],
      ['Garage / Gate Remote', 'pb_remote', 'pb_remote'],
      ['Front Door & Locks', 'pb_door', 'pb_key'],
      ['Walls / Paint', 'pb_wall', 'pb_wall'],
      ['Flooring', 'pb_floor_repair', 'pb_floor_repair'],
    ],
  },
  living: {
    name: 'Living Room',
    items: [
      ['Walls / Paint', 'pb_wall', 'pb_wall'],
      ['Flooring', 'pb_carpet_clean', 'pb_carpet_replace'],
      ['Blinds', 'pb_blinds', 'pb_blinds'],
      ['Light Fixtures & Outlets', 'pb_fixture', 'pb_fixture'],
      ['Window Screens', 'pb_screen', 'pb_screen'],
    ],
  },
  studio: {
    name: 'Living / Sleeping Area',
    items: [
      ['Walls / Paint', 'pb_wall', 'pb_wall'],
      ['Flooring', 'pb_carpet_clean', 'pb_carpet_replace'],
      ['Blinds', 'pb_blinds', 'pb_blinds'],
      ['Closet Doors', 'pb_door', 'pb_door'],
    ],
  },
  kitchen: {
    name: 'Kitchen',
    items: [
      ['Refrigerator & Shelves', 'pb_appliance', 'pb_fridge_shelf'],
      ['Oven / Range & Racks', 'pb_appliance', 'pb_oven_rack'],
      ['Dishwasher', 'pb_appliance', 'pb_appliance'],
      ['Countertops', 'pb_counter', 'pb_counter'],
      ['Cabinets', 'pb_door', 'pb_door'],
      ['Flooring', 'pb_floor_repair', 'pb_floor_repair'],
    ],
  },
  bedroom: {
    name: 'Bedroom',
    items: [
      ['Walls / Paint', 'pb_wall', 'pb_wall'],
      ['Flooring', 'pb_carpet_clean', 'pb_carpet_replace'],
      ['Blinds', 'pb_blinds', 'pb_blinds'],
      ['Closet Doors', 'pb_door', 'pb_door'],
    ],
  },
  bathroom: {
    name: 'Bathroom',
    items: [
      ['Sink & Faucet', 'pb_fixture', 'pb_fixture'],
      ['Toilet', 'pb_fixture', 'pb_fixture'],
      ['Tub / Shower & Grout', 'pb_regrout', 'pb_regrout'],
      ['Mirror / Medicine Cabinet', 'pb_mirror', 'pb_mirror'],
      ['Towel Bars & Fixtures', 'pb_fixture', 'pb_fixture'],
      ['Flooring', 'pb_floor_repair', 'pb_floor_repair'],
    ],
  },
  dining: {
    name: 'Dining Room',
    extra: true,
    items: [
      ['Walls / Paint', 'pb_wall', 'pb_wall'],
      ['Flooring', 'pb_floor_repair', 'pb_floor_repair'],
      ['Light Fixture', 'pb_fixture', 'pb_fixture'],
    ],
  },
  hall: {
    name: 'Hallway / Closets',
    extra: true,
    items: [
      ['Walls / Paint', 'pb_wall', 'pb_wall'],
      ['Closet Doors', 'pb_door', 'pb_door'],
      ['Flooring', 'pb_carpet_clean', 'pb_carpet_replace'],
    ],
  },
  laundry: {
    name: 'Laundry',
    extra: true,
    items: [
      ['Washer & Dryer', 'pb_appliance', 'pb_appliance'],
      ['Flooring', 'pb_floor_repair', 'pb_floor_repair'],
      ['Cabinets / Shelving', 'pb_door', 'pb_door'],
    ],
  },
  patio: {
    name: 'Patio / Balcony',
    extra: true,
    items: [
      ['Decking / Surface', 'pb_floor_repair', 'pb_floor_repair'],
      ['Sliding Door & Screen', 'pb_door', 'pb_screen'],
      ['Railings', 'pb_fixture', 'pb_fixture'],
    ],
  },
  garage: {
    name: 'Garage / Parking',
    extra: true,
    items: [
      ['Floor (oil stains)', 'pb_clean', 'pb_clean'],
      ['Garage Door & Remote', 'pb_door', 'pb_remote'],
      ['Walls', 'pb_wall', 'pb_wall'],
    ],
  },
};

/** A landlord item's move-out record before anything is recorded. */
export const emptyMoveOut = () => ({ status: null, tags: [], photos: [], note: '', priceId: null, cost: 0, fullCost: 0, age: null, life: null, at: null, receipts: [] });

export const newLandlordItem = (name, dmg = 'pb_wall', miss = dmg) => ({
  id: uid('item'),
  name,
  priceDamaged: dmg,
  priceMissing: miss,
  moveIn: { photos: [], note: '' },
  moveOut: emptyMoveOut(),
});

export function landlordRoomFromPreset(key, nameOverride) {
  const def = LL_ROOMS[key];
  return {
    id: uid('room'),
    key: key || 'custom',
    name: nameOverride || def?.name || 'New room',
    roomOk: false,
    items: (def?.items || []).map(([name, dmg, miss]) => newLandlordItem(name, dmg, miss)),
  };
}

export const UNIT_TEMPLATES = {
  studio: { label: 'Studio', rooms: [['entry'], ['studio'], ['kitchen'], ['bathroom']] },
  '1br1ba': { label: '1BR / 1BA', rooms: [['entry'], ['living'], ['kitchen'], ['bedroom'], ['bathroom']] },
  '2br2ba': {
    label: '2BR / 2BA',
    rooms: [
      ['entry'],
      ['living'],
      ['kitchen'],
      ['bedroom', 'Bedroom 1'],
      ['bedroom', 'Bedroom 2'],
      ['bathroom', 'Bathroom 1'],
      ['bathroom', 'Bathroom 2'],
    ],
  },
};

export function buildLandlordRooms(templateKey) {
  const t = UNIT_TEMPLATES[templateKey] || UNIT_TEMPLATES['1br1ba'];
  return t.rooms.map(([key, nameOverride]) => landlordRoomFromPreset(key, nameOverride));
}

/* ------------------------------------------------------------------ */
/* Formatting helpers                                                  */
/* ------------------------------------------------------------------ */

export const money = (n) =>
  (Number(n) || 0).toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2 });

export const fmtDate = (d) =>
  d ? new Date(d.length === 10 ? d + 'T12:00:00' : d).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) : '—';

export const fmtStamp = (ts) =>
  ts
    ? new Date(ts).toLocaleString('en-US', {
        year: 'numeric',
        month: 'short',
        day: '2-digit',
        hour: 'numeric',
        minute: '2-digit',
        second: '2-digit',
      })
    : '—';

/** A Date as YYYY-MM-DD in local time (toISOString would use UTC and can land on the wrong day). */
export const localISO = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const todayISO = () => localISO(new Date());

export const addDays = (iso, n) => {
  const d = new Date(iso + 'T12:00:00');
  d.setDate(d.getDate() + n);
  return localISO(d);
};
