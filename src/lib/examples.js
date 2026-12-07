// Plain-language examples so people know what each checklist item, tag and option means.
// Items are matched by name (not id), so rooms saved before this file existed, and custom items
// with familiar names, get examples too.

// Ordered: the first pattern that matches an item name wins.
const ITEM_RULES = [
  [/key|fob/, 'Count every key, fob and mailbox key. Example: “2 door keys, 1 mailbox key, 1 pool fob.”'],
  [/garage door/, 'Example: door doesn’t open all the way, dented panel, missing remote.'],
  [/remote/, 'Check it opens the gate or garage. Example: “1 garage remote, works.”'],
  [/peephole|chain|doorstop/, 'Example: doorstop missing, so the handle has dented the wall behind the door.'],
  [/sliding door/, 'Example: door is hard to slide, track is bent, screen is torn.'],
  [/screen/, 'Example: torn mesh, bent frame, screen missing from a window.'],
  [/window|glass|latch/, 'Example: cracked pane, fog between the panes, latch that won’t lock.'],
  [/deadbolt|handle|lock/, 'Example: deadbolt sticks, handle is loose, lock turns only from inside.'],
  [/front door|door, frame|strike/, 'Example: scratches on the door, cracked frame, strike plate pulled loose.'],
  [/closet/, 'Example: sliding door off its track, missing rod or shelf, chipped paint.'],
  [/wall|paint|scuff/, 'Example: nail holes from old pictures, black scuffs behind the couch, chipped corners.'],
  [/oil/, 'Example: dark oil spots where a car was parked.'],
  [/decking|concrete|surface/, 'Example: rust rings from planters, cracked boards, oil stains.'],
  [/carpet|floor|flooring|stain/, 'Example: a coffee stain by the couch, worn path in the hallway, scratched wood near the door.'],
  [/baseboard|trim/, 'Example: chipped paint, a loose or missing section, gaps along the floor.'],
  [/towel|tp holder|paper/, 'Example: towel bar loose or pulled out of the wall, missing toilet paper holder.'],
  [/outlet|switch|light|fixture/, 'Example: cracked switch plate, outlet that doesn’t work, burned-out or missing bulb.'],
  [/smoke/, 'Press the test button. Example: no beep, missing battery, detector missing from the ceiling.'],
  [/oven|range|rack/, 'Example: racks missing or rusted, burner doesn’t light, baked-on grease inside.'],
  [/drip pan|burner|grate/, 'Example: drip pans stained black, a grate cracked or missing.'],
  [/fridge|refrigerator|crisper/, 'Open the door. Example: cracked shelf, missing crisper drawer, smell or mold on the seal.'],
  [/counter/, 'Example: burn ring from a hot pan, chipped edge, knife scratches.'],
  [/sink|faucet|stopper|disposal/, 'Run the water. Example: dripping faucet, missing stopper, disposal hums but doesn’t spin.'],
  [/mirror|medicine/, 'Example: cracked mirror, cabinet door won’t close, rusted shelves.'],
  [/cabinet|drawer|shelving/, 'Example: door hangs crooked, drawer off its track, water damage under the sink.'],
  [/dishwasher/, 'Example: rack rusted, door won’t latch, water left in the bottom.'],
  [/vent|lint/, 'Example: lint trap torn, vent hose crushed or disconnected.'],
  [/washer|dryer/, 'Run both briefly. Example: leaks, error code on the display, dryer doesn’t heat.'],
  [/grout|caulk|tub|shower/, 'Example: black mold in the caulk, cracked or missing grout, chipped tub.'],
  [/toilet/, 'Flush it. Example: runs nonstop, cracked seat, wobbles on the floor.'],
  [/exhaust|fan/, 'Turn it on. Example: fan doesn’t run, loud rattle, dust-caked cover.'],
  [/blind/, 'Pull them up and down. Example: bent or missing slats, broken cord, wand missing.'],
  [/railing/, 'Example: loose railing, rust, peeling paint.'],
  [/dirty|clean/, 'Example: grease on the stove, hair in the drains, crumbs in the drawers.'],
];

/** Example text for a checklist item, or '' when nothing matches. */
export function itemExample(name = '') {
  const n = name.toLowerCase();
  const hit = ITEM_RULES.find(([re]) => re.test(n));
  return hit ? hit[1] : '';
}

export const RENTER_TAG_EXAMPLES = {
  'Pre-Existing Scratch/Dent': 'Marks that were already there. Example: a dent in the fridge door, scratches on the wood floor.',
  'Stain/Wear': 'Discoloring or wear from earlier use. Example: a wine stain on the carpet, faded paint by the window.',
  'Broken/Not Working': 'Something that doesn’t work. Example: a burner that won’t light, a blind that won’t raise.',
  'Missing Part': 'Something that should be there but isn’t. Example: an oven rack, a doorstop, a window screen.',
  'Dirty Upon Arrival': 'Left dirty by the last tenant. Example: grease in the oven, hair in the tub, a dirty fridge.',
};

export const LANDLORD_TAG_EXAMPLES = {
  'Beyond Normal Wear & Tear': 'More than everyday living causes. Example: large holes in drywall, pet scratches on a door.',
  'Broken/Cracked': 'Physically damaged. Example: a cracked bathroom sink, a broken blind, a shattered light cover.',
  Stained: 'Marks that won’t clean out. Example: pet urine on carpet, red wine on a counter, burn marks.',
  'Missing Item': 'Not returned or removed. Example: keys, garage remote, oven racks, a shower head.',
  'Trash/Cleaning Required': 'Left behind or left dirty. Example: furniture in the garage, a greasy oven, a full fridge.',
};

/** Landlord move-in condition chips. */
export const CONDITION_EXAMPLES = {
  New: 'Installed or replaced recently. Example: new carpet laid last month.',
  'Good condition': 'Clean and working, with no marks worth noting.',
  'Fair': 'Small, normal signs of use. Example: a few light scuffs, slight carpet wear.',
  'Worn': 'Older and visibly used, recorded so it isn’t charged later. Example: carpet matted in the hallway, faded paint.',
};

/** What each choice in a walkthrough means. */
export const STATUS_EXAMPLES = {
  renter: [
    ['Looks good', 'Nothing wrong you’d want to prove later. Example: walls clean, carpet spotless, everything works.'],
    ['Pre-existing issue', 'Damage, dirt or something missing that was there before you moved in. Take a photo so you aren’t charged for it. Example: a burn on the counter, a torn screen.'],
  ],
  landlord: [
    ['OK', 'Same as at move-in, or only normal wear. Example: light scuffs, carpet slightly worn on the walking path.'],
    ['Damaged', 'Worse than at move-in, beyond normal wear. Example: a hole in the wall, a cracked counter, pet stains.'],
    ['Missing', 'Was there at move-in and isn’t now. Example: keys not returned, an oven rack gone, a screen missing.'],
  ],
};
