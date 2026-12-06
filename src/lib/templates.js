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

export function buildRenterRooms() {
  return RENTER_ROOMS.map((r) => ({
    id: uid('room'),
    key: r.key,
    name: r.name,
    icon: r.icon,
    items: r.items.map((it) => ({
      id: uid('item'),
      name: it.name,
      trap: !!it.trap,
      tip: it.tip || '',
      status: null, // 'good' | 'issue'
      tags: [],
      note: '',
      photos: [], // photo meta {id, ts, hash}
      markedAt: null,
    })),
  }));
}

/* ------------------------------------------------------------------ */
/* Landlord inspection                                                 */
/* ------------------------------------------------------------------ */

export const DEFAULT_PRICE_BOOK = [
  { id: 'pb_fob', label: 'Missing Key Fob', cost: 75 },
  { id: 'pb_key', label: 'Missing Key / Lock Rekey', cost: 125 },
  { id: 'pb_remote', label: 'Missing Garage / Gate Remote', cost: 65 },
  { id: 'pb_wall', label: 'Wall Patch & Paint', cost: 150 },
  { id: 'pb_paint_room', label: 'Full Room Repaint', cost: 350 },
  { id: 'pb_carpet_clean', label: 'Carpet Deep Clean (per room)', cost: 120 },
  { id: 'pb_carpet_replace', label: 'Carpet Replacement (per room)', cost: 650 },
  { id: 'pb_floor_repair', label: 'Hard Floor Repair', cost: 225 },
  { id: 'pb_blinds', label: 'Replace Blinds (per window)', cost: 45 },
  { id: 'pb_counter', label: 'Countertop Repair / Refinish', cost: 300 },
  { id: 'pb_appliance', label: 'Appliance Repair Service Call', cost: 180 },
  { id: 'pb_oven_rack', label: 'Replace Oven Rack', cost: 40 },
  { id: 'pb_fridge_shelf', label: 'Replace Fridge Shelf / Drawer', cost: 60 },
  { id: 'pb_fixture', label: 'Bathroom Fixture Replacement', cost: 140 },
  { id: 'pb_regrout', label: 'Re-grout / Re-caulk Tub', cost: 175 },
  { id: 'pb_mirror', label: 'Replace Mirror / Cabinet', cost: 120 },
  { id: 'pb_door', label: 'Door Repair / Replace', cost: 275 },
  { id: 'pb_screen', label: 'Replace Window Screen', cost: 35 },
  { id: 'pb_clean', label: 'Cleaning Fee (per room)', cost: 85 },
  { id: 'pb_trash', label: 'Trash / Junk Removal', cost: 200 },
];

export const LANDLORD_TAGS = [
  'Beyond Normal Wear & Tear',
  'Broken/Cracked',
  'Stained',
  'Missing Item',
  'Trash/Cleaning Required',
];

// item: [name, damagedPriceId, missingPriceId]
const LL_ROOMS = {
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
};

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
  return t.rooms.map(([key, nameOverride]) => {
    const def = LL_ROOMS[key];
    return {
      id: uid('room'),
      key,
      name: nameOverride || def.name,
      roomOk: false,
      items: def.items.map(([name, dmg, miss]) => ({
        id: uid('item'),
        name,
        priceDamaged: dmg,
        priceMissing: miss,
        moveIn: { photos: [], note: '' },
        moveOut: { status: null, tags: [], photos: [], note: '', priceId: null, cost: 0, at: null },
      })),
    };
  });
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

export const todayISO = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

export const addDays = (iso, n) => {
  const d = new Date(iso + 'T12:00:00');
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
};
