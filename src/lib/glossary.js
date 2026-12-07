// What the app's terms mean, each with a concrete example. Shown by the "?" buttons and in Resources.
export const GLOSSARY = {
  walkthrough: {
    term: 'Walkthrough',
    what: 'Going room by room and marking each item, with photos of anything worth recording.',
    example: 'In the kitchen you tap “Looks good” for the cabinets and photograph a burn mark on the counter.',
  },
  baseline: {
    term: 'Move-in baseline',
    what: 'The landlord’s photo record of the unit on move-in day. Everything at move-out is compared with it.',
    example: 'A photo of the bedroom carpet marked “Good condition”, signed by the tenant on Dec 1.',
  },
  moveInReport: {
    term: 'Move-in report',
    what: 'A PDF of the move-in inspection with every photo, note and signature. Both sides keep a copy.',
    example: 'You email it to your landlord the day you move in, so there’s a dated record of the scratches that were already there.',
  },
  trap: {
    term: 'Often charged at move-out',
    what: 'Items landlords commonly deduct for. Look closely at these and photograph any problems.',
    example: 'Bent blind slats, missing oven racks, nail holes left by the last tenant.',
  },
  wear: {
    term: 'Normal wear and tear',
    what: 'The decline that comes from ordinary living. In most states it can’t be taken out of a deposit.',
    example: 'Faded paint or a worn path in the carpet is wear. A hole in the wall or a pet stain is damage.',
  },
  stamp: {
    term: 'Stamped photo',
    what: 'Each photo gets the date, time, address and item printed on it when you take it.',
    example: '“Dec 1, 2026 10:42 AM · 418 Linden Ave · Kitchen — Countertops”.',
  },
  imported: {
    term: 'Imported photo',
    what: 'A photo picked from your gallery instead of taken in the app. It’s labeled so nobody thinks it was captured live.',
    example: 'A picture you took last week with your phone camera, added to the oven item later.',
  },
  fingerprint: {
    term: 'Fingerprint (SHA-256)',
    what: 'A code calculated from a photo or report. Change a single pixel or word and the code changes, so it shows nothing was edited.',
    example: 'Photo fingerprint 3f9a…c21e. If someone brightens the photo, it becomes something completely different.',
  },
  timestamp: {
    term: 'Bitcoin timestamp',
    what: 'The photo’s fingerprint is recorded in the Bitcoin blockchain through OpenTimestamps. It proves the photo existed by that date. The photo itself never leaves your phone.',
    example: 'A court can check that your move-in photo existed on Dec 1, so it couldn’t have been taken after you moved out.',
  },
  signingLink: {
    term: 'Signing link',
    what: 'A link the tenant opens on their own phone to review the move-in checklist and sign it. Their signed reply comes back as another link.',
    example: 'The tenant moved in while you were away. You text them the link, they sign, and the signature attaches to the baseline.',
  },
  cleanExit: {
    term: 'Clean exit',
    what: 'Photos you take on move-out day showing you left the place clean and returned the keys.',
    example: 'A photo of the empty, wiped fridge with the door open, and one of the keys on the counter.',
  },
  packet: {
    term: 'Deduction packet',
    what: 'The itemized statement a landlord sends after move-out: each charge with its cost, reason, and before-and-after photos.',
    example: '“Living room wall, patch and paint: $150. Hole by the TV, not in the move-in photos.”',
  },
  dispute: {
    term: 'Dispute letter',
    what: 'A letter asking the landlord to return money they kept, citing your state’s law and your photos.',
    example: 'You were charged $200 for carpet that your move-in photos show was already stained, so you ask for the $200 back.',
  },
  priceBook: {
    term: 'Price book',
    what: 'Your standard costs for common repairs. A damaged or missing item fills in its charge from here.',
    example: '“Replace blinds (per window): $45”, “Lock rekey: $125”.',
  },
  depreciation: {
    term: 'Useful life and depreciation',
    what: 'Things wear out, so a tenant usually pays only for the life left in an item, not the cost of a new one.',
    example: 'Carpet lasts about 8 years. If it was 6 years old, 25% of its life was left, so a $650 replacement is charged as $162.50.',
  },
  deadline: {
    term: 'Return deadline',
    what: 'How long your state gives the landlord to return the deposit or send an itemized list, counted from move-out.',
    example: 'In Texas it’s 30 days. Move out on Dec 1 and the deadline is Dec 31.',
  },
};

export const GLOSSARY_ORDER = Object.keys(GLOSSARY);
