// Reads key terms out of a lease on this device: the PDF's text is extracted locally (nothing is uploaded), then
// matched against common lease wording. Scanned leases (pictures of pages) have no text to read.

const WORDS = { one: 1, two: 2, three: 3, five: 5, seven: 7, ten: 10, fourteen: 14, fifteen: 15, twenty: 20, thirty: 30, forty: 40, 'forty-five': 45, sixty: 60, ninety: 90 };
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const DATE = String.raw`((?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+\d{1,2}(?:st|nd|rd|th)?,?\s+\d{4}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{4}-\d{2}-\d{2})`;
const MONEY = String.raw`\$\s?([\d,]+(?:\.\d{2})?)`;

const num = (s) => Number(s.replace(/,/g, ''));
const pad = (n) => String(n).padStart(2, '0');

export function parseDate(s) {
  if (!s) return '';
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return s;
  m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (m) {
    const y = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
    return `${y}-${pad(m[1])}-${pad(m[2])}`;
  }
  m = s.toLowerCase().match(/^([a-z]+)\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})$/);
  if (m) {
    const mi = MONTHS.findIndex((x) => x.startsWith(m[1].slice(0, 3)));
    if (mi >= 0) return `${m[3]}-${pad(mi + 1)}-${pad(m[2])}`;
  }
  return '';
}

const CLAUSES = [
  ['Non-refundable fees', /non-?refundable/i],
  ['Carpet cleaning', /carpet/i],
  ['Cleaning charges', /(professional(ly)?\s+clean|cleaning\s+(fee|charge))/i],
  ['Painting', /(re-?paint|painting)/i],
  ['Early termination', /(early\s+terminat|break(ing)?\s+the\s+lease|lease\s+break|liquidated\s+damages)/i],
  ['Automatic renewal', /(automatic(ally)?\s+renew|month-to-month)/i],
  ['Move-out inspection', /(walk-?\s?through|move-?out\s+inspection)/i],
  ['Forwarding address', /forwarding\s+address/i],
  ['Keys', /\bkeys?\b.{0,40}(return|lost|replace)/i],
];

/** Finds common terms in a lease's text. Each found term keeps the sentence it came from, so it can be checked. */
export function findLeaseTerms(raw) {
  const text = raw.replace(/\s+/g, ' ');
  const sentences = text.split(/(?<=[.;])\s+(?=[A-Z0-9(])/);
  const out = {};
  const grab = (key, re, map) => {
    const m = text.match(re);
    if (!m) return;
    const value = map(m);
    if (value == null || value === '' || Number.isNaN(value)) return;
    const at = m.index;
    const quote = sentences.find((s) => s.includes(m[0].slice(0, 30))) || text.slice(Math.max(0, at - 60), at + m[0].length + 60);
    out[key] = { value, quote: quote.trim().slice(0, 300) };
  };

  grab('deposit', new RegExp(String.raw`security\s+deposit[^$]{0,120}?` + MONEY, 'i'), (m) => num(m[1]));
  grab('rent', new RegExp(String.raw`(?:monthly\s+rent|rent\s+(?:of|is|shall\s+be|in\s+the\s+amount\s+of))[^$]{0,80}?` + MONEY, 'i'), (m) => num(m[1]));
  grab('start', new RegExp(String.raw`(?:commenc\w*|begin\w*|start\w*|from)\s+(?:on\s+)?` + DATE, 'i'), (m) => parseDate(m[1]));
  grab('end', new RegExp(String.raw`(?:end\w*|terminat\w*|expir\w*|through|until|to)\s+(?:on\s+)?` + DATE, 'i'), (m) => parseDate(m[1]));
  grab('notice', /(\d{1,3}|[a-z-]+)\s*(?:\(\d{1,3}\)\s*)?days['’]?\s+(?:advance\s+|prior\s+)?(?:written\s+)?notice/i, (m) => (/^\d+$/.test(m[1]) ? Number(m[1]) : WORDS[m[1].toLowerCase()]));
  grab('lateFee', new RegExp(String.raw`late\s+(?:fee|charge)[^$]{0,80}?` + MONEY, 'i'), (m) => num(m[1]));
  grab('petDeposit', new RegExp(String.raw`pet\s+(?:deposit|fee)[^$]{0,60}?` + MONEY, 'i'), (m) => num(m[1]));
  if (out.start && out.end && out.end.value <= out.start.value) delete out.end;

  const clauses = [];
  for (const [label, re] of CLAUSES) {
    const s = sentences.find((x) => re.test(x));
    if (s) clauses.push({ label, quote: s.trim().slice(0, 300) });
  }
  return { terms: out, clauses, chars: text.length };
}

/** Extracts the text of a PDF (Blob) in the browser. pdf.js is loaded only when needed. */
export async function extractPdfText(blob) {
  const [pdfjs, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise;
  const pages = [];
  for (let i = 1; i <= Math.min(doc.numPages, 60); i++) {
    const c = await (await doc.getPage(i)).getTextContent();
    pages.push(c.items.map((it) => it.str + (it.hasEOL ? '\n' : ' ')).join(''));
  }
  return pages.join('\n');
}

export const TERM_LABELS = {
  deposit: 'Security deposit',
  rent: 'Monthly rent',
  start: 'Lease starts',
  end: 'Lease ends',
  notice: 'Notice to move out',
  lateFee: 'Late fee',
  petDeposit: 'Pet deposit or fee',
};
