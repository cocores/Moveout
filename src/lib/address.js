// US address checks (offline) and type-ahead suggestions.
// Suggestions come from addresses already saved in the app and, when allowed and online, from Photon
// (photon.komoot.io), a free OpenStreetMap search service. Only the text typed in an address field is sent.
import { t } from './i18n';
import { STATE_LAWS, lawFor } from './stateLaws';

const STATE_BY_NAME = Object.fromEntries(STATE_LAWS.map((s) => [s.name.toLowerCase(), s.code]));

// First three digits of a ZIP code → state. Ranges are inclusive.
const ZIP3 = {
  AL: [[350, 369]], AK: [[995, 999]], AZ: [[850, 865]], AR: [[716, 729]], CA: [[900, 961]], CO: [[800, 816]],
  CT: [[60, 69]], DE: [[197, 199]], DC: [[200, 200], [202, 205], [569, 569]], FL: [[320, 349]], GA: [[300, 319], [398, 399]],
  HI: [[967, 968]], ID: [[832, 838]], IL: [[600, 629]], IN: [[460, 479]], IA: [[500, 528]], KS: [[660, 679]], KY: [[400, 427]],
  LA: [[700, 714]], ME: [[39, 49]], MD: [[206, 219]], MA: [[10, 27], [55, 55]], MI: [[480, 499]], MN: [[550, 567]],
  MS: [[386, 397]], MO: [[630, 658]], MT: [[590, 599]], NE: [[680, 693]], NV: [[889, 898]], NH: [[30, 38]], NJ: [[70, 89]],
  NM: [[870, 884]], NY: [[5, 5], [100, 149]], NC: [[270, 289]], ND: [[580, 588]], OH: [[430, 459]], OK: [[730, 732], [734, 749]],
  OR: [[970, 979]], PA: [[150, 196]], RI: [[28, 29]], SC: [[290, 299]], SD: [[570, 577]], TN: [[370, 385]],
  TX: [[733, 733], [750, 799], [885, 885]], UT: [[840, 847]], VT: [[50, 54], [56, 59]], VA: [[201, 201], [220, 246]], WA: [[980, 994]],
  WV: [[247, 268]], WI: [[530, 549]], WY: [[820, 831]],
};

/** The state a ZIP code belongs to, or '' if unknown. */
export function stateForZip(zip) {
  const n = parseInt(String(zip).slice(0, 3), 10);
  if (Number.isNaN(n)) return '';
  for (const [code, ranges] of Object.entries(ZIP3)) if (ranges.some(([a, b]) => n >= a && n <= b)) return code;
  return '';
}

/** Split "2200 Willow Ct, Unit 12, Austin, TX 78704" into parts. Missing parts are ''. */
export function parseAddress(raw = '') {
  const s = String(raw).replace(/\s+/g, ' ').trim();
  const out = { number: '', street: '', unit: '', city: '', state: '', zip: '' };
  if (!s) return out;
  let rest = s.replace(/,?\s*(USA|United States( of America)?)$/i, '');
  const zip = rest.match(/\s(\d{5}(?:-\d{4})?|\d{1,4}|\d{6,})$/);
  if (zip && /\d{3,}/.test(zip[1]) && rest.lastIndexOf(',') !== -1 && rest.lastIndexOf(',') < zip.index) {
    out.zip = zip[1];
    rest = rest.slice(0, zip.index).trim();
  }
  const parts = rest.split(',').map((p) => p.trim()).filter(Boolean);
  if (parts.length > 1) {
    const last = parts[parts.length - 1];
    // Two letters count as a state when typed in capitals or followed by a ZIP, so a city being typed
    // ("Mi" on the way to "Miami") isn't mistaken for one.
    if (/^[A-Z]{2}$/.test(last) || (out.zip && /^[a-z]{2}$/i.test(last))) {
      out.state = last.toUpperCase();
      parts.pop();
    } else if (STATE_BY_NAME[last.toLowerCase()]) {
      out.state = STATE_BY_NAME[last.toLowerCase()];
      parts.pop();
    } else {
      const m = last.match(/^(.*\S)\s+([A-Za-z]{2})$/); // "Austin TX"
      if (m && lawFor(m[2].toUpperCase()) && (/^[A-Z]{2}$/.test(m[2]) || out.zip)) {
        out.state = m[2].toUpperCase();
        parts[parts.length - 1] = m[1];
      }
    }
  }
  if (parts.length > 1) out.city = parts.pop();
  const first = parts.shift() || '';
  const num = first.match(/^(\d+\s\d\/\d|\d+[A-Za-z]?(?:-\d+)?)\s+(.*)$/);
  if (num) {
    out.number = num[1];
    out.street = num[2];
  } else out.street = first;
  out.unit = parts.join(', ');
  // "123 Main St Apt 4" without a comma
  const inline = out.street.match(/^(.*?)\s+((?:apt|apartment|unit|ste|suite|#)\s*\S+)$/i);
  if (inline && !out.unit) {
    out.street = inline[1];
    out.unit = inline[2];
  }
  return out;
}

/** The state code in an address ("…, Austin, TX 78704" or "…, Austin, Texas"), or ''. */
export function stateFromAddress(addr = '') {
  const { state } = parseAddress(addr);
  return lawFor(state) ? state : '';
}

/**
 * Check an address. Returns {errors, warnings, parts}. Errors make the address unusable for a stamp or a letter;
 * warnings are worth a second look but may be fine.
 */
export function checkAddress(raw = '', { expectState } = {}) {
  const parts = parseAddress(raw);
  const errors = [];
  const warnings = [];
  if (!String(raw).trim()) return { errors, warnings, parts };
  if (!parts.number) errors.push(t('Start with the building number, like “418 Linden Ave”.'));
  else if (!parts.street) errors.push(t('Add the street name after the number.'));
  if (parts.state && !lawFor(parts.state)) errors.push(t('“{state}” isn’t a US state abbreviation.', { state: parts.state }));
  if (parts.zip && !/^\d{5}(-\d{4})?$/.test(parts.zip)) errors.push(t('ZIP codes are 5 digits, like 97214 (or ZIP+4, like 97214-1234).'));
  if (!errors.length) {
    if (!parts.city || !parts.state) warnings.push(t('Add the city and state, separated by commas: “418 Linden Ave, Portland, OR 97214”.'));
    else if (!parts.zip) warnings.push(t('Add the ZIP code so letters and reports have the full address.'));
    const zipState = parts.zip && stateForZip(parts.zip);
    if (zipState && parts.state && lawFor(parts.state) && zipState !== parts.state)
      warnings.push(t('ZIP {zip} is in {a}, not {b}. Check the ZIP or the state.', { zip: parts.zip.slice(0, 5), a: lawFor(zipState).name, b: lawFor(parts.state).name }));
    if (expectState && parts.state && lawFor(parts.state) && parts.state !== expectState)
      warnings.push(t('This address is in {a}, but the state below is set to {b}.', { a: lawFor(parts.state).name, b: lawFor(expectState)?.name || expectState }));
  }
  return { errors, warnings, parts };
}

/* ------------------------------------------------------------------ */
/* Suggestions                                                         */
/* ------------------------------------------------------------------ */

const ABBR = { avenue: 'Ave', street: 'St', road: 'Rd', drive: 'Dr', court: 'Ct', boulevard: 'Blvd', lane: 'Ln', place: 'Pl', terrace: 'Ter', parkway: 'Pkwy', circle: 'Cir', highway: 'Hwy', trail: 'Trl' };
const DIRS = { north: 'N', south: 'S', east: 'E', west: 'W', northeast: 'NE', northwest: 'NW', southeast: 'SE', southwest: 'SW' };

/** "Southeast Linden Avenue" → "SE Linden Ave": the short form people write on envelopes. */
export function shortStreet(street = '') {
  const w = street.split(' ');
  if (w.length > 1 && ABBR[w[w.length - 1].toLowerCase()]) w[w.length - 1] = ABBR[w[w.length - 1].toLowerCase()];
  if (w.length > 2 && DIRS[w[0].toLowerCase()]) w[0] = DIRS[w[0].toLowerCase()]; // "South St" is a street named South
  return w.join(' ');
}

const BOROUGHS = ['Brooklyn', 'Bronx', 'The Bronx', 'Staten Island', 'Queens'];

/** The city name mail uses. In New York City that's the borough (Brooklyn, Bronx, Staten Island), not "New York". */
function mailingCity(p) {
  const city = p.city || p.town || p.village || p.locality || p.county || '';
  if (city === 'New York' && BOROUGHS.includes(p.district)) {
    if (p.district === 'Queens') return p.locality && !/^Queens/.test(p.locality) ? p.locality : 'Queens';
    return p.district === 'The Bronx' ? 'Bronx' : p.district;
  }
  return city;
}

const SUFFIX_FIX = { ...Object.fromEntries(Object.values(ABBR).map((a) => [a.toLowerCase(), a])), ...Object.fromEntries(Object.entries(ABBR)) };
const DIR_FIX = { n: 'N', s: 'S', e: 'E', w: 'W', ne: 'NE', nw: 'NW', se: 'SE', sw: 'SW', ...DIRS };
const UNIT_FIX = { apt: 'Apt', apartment: 'Apt', unit: 'Unit', ste: 'Ste', suite: 'Ste', fl: 'Fl', floor: 'Fl', bldg: 'Bldg' };

/** True when the word at i is the street's name, as in "12 North St": the next word is the last one and a suffix. */
function streetNamed(tokens, i) {
  const next = tokens[i + 1] || '';
  return !!SUFFIX_FIX[next.replace(/,$/, '').toLowerCase()] && (i + 2 >= tokens.length || next.endsWith(','));
}

/**
 * Tidy what someone typed into the usual mailing format without moving anything around:
 * "627 gates ave, brooklyn, ny 11221" → "627 Gates Ave, Brooklyn, NY 11221".
 * Words already typed with capitals are left alone (McDonald, SE, PO).
 */
export function tidyAddress(raw = '') {
  const s = String(raw).replace(/\s+/g, ' ').replace(/\s*,\s*/g, ', ').trim().replace(/,$/, '');
  if (!s) return s;
  const tokens = s.split(' ');
  return tokens
    .map((tok, i) => {
      const comma = tok.endsWith(',') ? ',' : '';
      const w = comma ? tok.slice(0, -1) : tok;
      const lower = w.toLowerCase();
      const prevComma = i > 0 && tokens[i - 1].endsWith(',');
      const nextZip = /^\d{5}(-\d{4})?,?$/.test(tokens[i + 1] || '');
      const isLast = i === tokens.length - 1;
      let out = w;
      if (/^\d+(st|nd|rd|th)$/i.test(w)) out = lower; // 5th, 21st
      else if (/^[a-z]{2}$/i.test(w) && lawFor(w.toUpperCase()) && (nextZip || (prevComma && isLast))) out = w.toUpperCase();
      else if (w !== lower) out = w; // typed with capitals on purpose
      else if (i > 0 && DIR_FIX[lower] && (i === 1 || /^\d/.test(tokens[i - 1])) && !streetNamed(tokens, i)) out = DIR_FIX[lower];
      else if (i > 1 && SUFFIX_FIX[lower] && !prevComma) out = SUFFIX_FIX[lower];
      else if (UNIT_FIX[lower]) out = UNIT_FIX[lower];
      else if (/^[a-z]/.test(w)) out = w.replace(/(^|[-'])([a-z])/g, (m, a, b) => a + b.toUpperCase());
      return out + comma;
    })
    .join(' ');
}

/** Format a Photon feature as a one-line US address, or null if it isn't a usable US result. */
export function formatPhoton(f, typedNumber = '') {
  const p = f?.properties || {};
  if (p.countrycode !== 'US') return null;
  const state = STATE_BY_NAME[(p.state || '').toLowerCase()];
  const street = p.street || (p.type === 'street' ? p.name : '');
  if (!street || !state) return null;
  const number = p.housenumber || typedNumber;
  const city = mailingCity(p);
  const line = `${number ? number + ' ' : ''}${shortStreet(street)}${city ? ', ' + city : ''}, ${state}${p.postcode ? ' ' + p.postcode : ''}`;
  return { address: line, state, zip: p.postcode || '', exact: !!p.housenumber, source: 'map' };
}

/** Addresses already saved in the app that match what's typed. */
export function localMatches(state, q) {
  const needle = q.trim().toLowerCase();
  if (needle.length < 2 || !state) return [];
  const all = [
    ...state.landlord.units.map((u) => u.address),
    ...state.renter.apartments.map((a) => a.address),
    ...state.landlord.units.map((u) => u.moveOut?.forwardingAddress),
    ...state.renter.apartments.map((a) => a.moveOut?.forwardingAddress),
  ].filter(Boolean);
  const seen = new Set();
  return all
    .filter((a) => a.toLowerCase().includes(needle) && a.toLowerCase() !== needle && !seen.has(a) && seen.add(a))
    .slice(0, 3)
    .map((a) => {
      const { state, zip } = parseAddress(a);
      return { address: a, state, zip, exact: true, source: 'saved' };
    });
}

const PHOTON = 'https://photon.komoot.io/api/';

/** Map suggestions for what's typed. Throws on network errors; pass an AbortSignal to cancel. */
export async function mapSuggestions(q, { signal, limit = 5 } = {}) {
  const typed = q.trim();
  if (typed.length < 4) return [];
  const url = `${PHOTON}?${new URLSearchParams({ q: typed, limit: '15', lang: 'en', bbox: '-170,17,-65,72' })}`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`Address search failed (${res.status})`);
  const data = await res.json();
  const typedNumber = (typed.match(/^(\d+[A-Za-z]?)\s/) || [])[1] || '';
  const seen = new Set();
  const out = [];
  for (const f of data.features || []) {
    const s = formatPhoton(f, typedNumber);
    if (!s || seen.has(s.address)) continue;
    // If they typed a number, a different house on the same street isn't what they meant.
    if (typedNumber && f.properties.housenumber && f.properties.housenumber.toLowerCase() !== typedNumber.toLowerCase()) continue;
    seen.add(s.address);
    out.push(s);
    if (out.length >= limit) break;
  }
  return out;
}

/** Is a typed address on the map? Returns 'found', 'street' (street exists, number not mapped), 'notfound' or 'unknown'. */
export async function verifyOnMap(raw, { signal } = {}) {
  const parts = parseAddress(raw);
  if (!parts.number || !parts.street || !parts.state) return 'unknown';
  const q = `${parts.number} ${parts.street}, ${parts.city ? parts.city + ', ' : ''}${parts.state}${parts.zip ? ' ' + parts.zip : ''}`;
  const res = await fetch(`${PHOTON}?${new URLSearchParams({ q, limit: '10', lang: 'en', bbox: '-170,17,-65,72' })}`, { signal });
  if (!res.ok) return 'unknown';
  const feats = ((await res.json()).features || []).map((f) => f.properties).filter((p) => p.countrycode === 'US' && STATE_BY_NAME[(p.state || '').toLowerCase()] === parts.state);
  const norm = (x = '') => shortStreet(x).toLowerCase().replace(/[^a-z0-9]/g, '');
  const sameStreet = feats.filter((p) => p.street && (norm(p.street).includes(norm(parts.street)) || norm(parts.street).includes(norm(p.street))));
  if (sameStreet.some((p) => (p.housenumber || '').toLowerCase() === parts.number.toLowerCase())) return 'found';
  return sameStreet.length ? 'street' : 'notfound';
}
