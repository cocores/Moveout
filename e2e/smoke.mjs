// End-to-end smoke test: builds the app, serves it, and drives the main flows in a mobile browser.
// Run with `npm run test:e2e`. Needs Playwright with Chromium installed (npx playwright install chromium).
import { build, preview } from 'vite';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { backupHandlers, reminderHandlers } from '../server/vault.js';
import { accountHandlers } from '../server/account.js';

const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const PORT = 4179;
const URL = `http://localhost:${PORT}/`;

await build({ logLevel: 'error' });
const server = await preview({ preview: { port: PORT, strictPort: true }, logLevel: 'error' });
const browser = await chromium.launch();
const results = [];

// The app's /api functions, served in-process from an in-memory store instead of Vercel Blob.
const mem = new Map();
const memStore = {
  put: async (p, b) => void mem.set(p, typeof b === 'string' ? b : new Uint8Array(b)),
  getText: async (p) => (mem.has(p) ? (typeof mem.get(p) === 'string' ? mem.get(p) : new TextDecoder().decode(mem.get(p))) : null),
  getStream: async (p) => (mem.has(p) ? new Response(mem.get(p)).body : null),
  exists: async (p) => mem.has(p),
  list: async (prefix) => [...mem.keys()].filter((k) => k.startsWith(prefix)),
  del: async (ps) => ps.forEach((p) => mem.delete(p)),
};
// Sign-in: a fake Clerk (e2e/fakeClerk.js) served from the host in this publishable key, once a step turns it on.
const CLERK_PK = 'pk_test_' + Buffer.from('clerk.e2e.test$').toString('base64');
let clerkOn = false;
const apis = {
  backup: backupHandlers(memStore, () => true, () => true, () => (clerkOn ? { clerk: CLERK_PK } : {})),
  reminders: reminderHandlers(memStore, () => URL),
  account: accountHandlers(memStore, async (req) => (req.headers.get('authorization') || '').match(/^Bearer e2e-token-(\w+)$/)?.[1].replace(/^/, 'user_') || null, () => 'e2e-secret'),
};
async function serveApi(route) {
  const r = route.request();
  const name = new globalThis.URL(r.url()).pathname.split('/')[2];
  const fn = apis[name]?.[r.method()];
  if (!fn) return route.fulfill({ status: 404, body: '' });
  const body = ['GET', 'HEAD'].includes(r.method()) ? undefined : r.postDataBuffer();
  const res = await fn(new Request(r.url(), { method: r.method(), headers: r.headers(), body }));
  route.fulfill({ status: res.status, headers: Object.fromEntries(res.headers), body: Buffer.from(await res.arrayBuffer()) });
}
const errors = [];

async function phone({ fresh, ...opts } = {}) {
  const ctx = await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1, acceptDownloads: true, ...opts });
  // Most steps skip the first-launch login screen; `fresh` keeps it.
  if (!fresh) await ctx.addInitScript(() => localStorage.getItem('move-proof-session') || localStorage.setItem('move-proof-session', '{"welcomed":true}'));
  // Capture share-sheet calls instead of opening the OS sheet.
  await ctx.addInitScript(() => {
    window.__shared = [];
    navigator.share = async (d) => void window.__shared.push(d.url || d.files?.[0]?.name);
  });
  await ctx.route('**/api/**', serveApi);
  await ctx.route('https://clerk.e2e.test/**', async (route) => route.fulfill({ contentType: 'text/javascript', body: await readFile(new globalThis.URL('./fakeClerk.js', import.meta.url), 'utf8') }));
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  if (process.env.E2E_DEBUG) page.on('console', (m) => console.log('[console]', m.text()));
  page.on('dialog', (d) => d.accept());
  return page;
}

// Signs in through the app's own form on the login screen (the fake Clerk accepts the password "pw").
async function formSignIn(page, who = 'tester') {
  if (!page.url().includes('#/login')) await page.goto(URL + '#/login');
  await page.fill('input[name=email]', `${who}@example.test`, { timeout: 30000 });
  await page.click('form button[type=submit]');
  await page.fill('input[name=password]', 'pw');
  await page.click('form button[type=submit]');
  await page.waitForSelector(`text=Signed in as ${who}@example.test`, { timeout: 30000 });
}

async function step(name, fn) {
  try {
    await fn();
    results.push(['✓', name]);
  } catch (e) {
    results.push(['✗', name, e.message.split('\n').slice(0, 3).join(' ')]);
  }
}

try {

  const p = await phone();
  await p.goto(URL);
  await p.waitForSelector('text=I’m a…', { timeout: 30000 });

  await step('seed data loads for both modes', async () => {
    await p.click('text=Renter');
    await p.waitForSelector('text=Apt 4B - Move-In Day');
    await p.goto(URL + '#/landlord');
    await p.waitForSelector('text=Willow Court #12');
    await p.waitForSelector('text=Harbor Lofts #3');
  });

  await step('renter walkthrough marks an item good', async () => {
    await p.goto(URL + '#/renter');
    await p.click('text=Apt 4B - Move-In Day');
    await p.click('text=Move-in walkthrough');
    await p.waitForSelector('button:has-text("Mark remaining")');
    const before = await p.locator('button:has-text("Mark remaining")').count();
    await p.locator('button:has-text("Mark remaining")').first().click();
    await p.waitForFunction((n) => document.querySelectorAll('button').length && [...document.querySelectorAll('button')].filter((b) => b.textContent.includes('Mark remaining')).length < n, before);
  });

  await step('photo markup is saved and survives reopening', async () => {
    await p.goto(URL + '#/landlord');
    await p.click('text=Willow Court #12');
    await p.locator('button:has-text("Move-in baseline")').first().click();
    await p.locator('figure.cursor-zoom-in').first().click();
    await p.click('button:has-text("Mark up")');
    const box = await p.locator('svg.touch-none').boundingBox();
    await p.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.3);
    await p.mouse.down();
    await p.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.6, { steps: 4 });
    await p.mouse.up();
    await p.click('button:has-text("Save")');
    await p.waitForSelector('button:has-text("Edit markup")');
    await p.click('[aria-label="Close photo"]');
    assert.ok((await p.locator('figure svg ellipse').count()) > 0, 'thumbnail shows markup');
  });

  await step('add a custom room', async () => {
    const unitUrl = p.url().replace('/baseline', '');
    await p.goto(unitUrl + '/rooms');
    await p.click('button:has-text("Add room")');
    await p.fill('[aria-label="Custom room name"]', 'Sunroom');
    await p.click('[role=dialog] button:has-text("Add")');
    assert.equal(await p.locator('input[aria-label="Room name"]').last().inputValue(), 'Sunroom');
  });

  await step('depreciation prorates a move-out charge', async () => {
    await p.goto(p.url().replace('/rooms', '/moveout'));
    await p.locator('button:has-text("Damaged")').nth(3).click();
    await p.selectOption('[aria-label="Price book item"]', 'pb_wall');
    await p.fill('[aria-label="Age of the item in years"]', '3');
    await p.waitForSelector('[role=dialog] >> text=$37.50');
    await p.setInputFiles('input[aria-label="Receipt files"]', { name: 'Paint invoice.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n%%EOF\n') });
    await p.waitForSelector('[role=dialog] >> text=Paint invoice.pdf');
    await p.click('[role=dialog] button:has-text("Save deduction")');
    await p.goto(p.url().replace('/moveout', '/packet'));
    await p.waitForSelector('.report-page >> text=Paint invoice.pdf');
    await p.waitForSelector('text=1 PDF receipt can’t go inside the packet PDF');
    await p.locator('label:has-text("Interest on the deposit") input[type=checkbox]').check();
    await p.fill('input[placeholder="Check your state"]', '1');
    await p.waitForSelector('.report-page >> text=Plus interest on the deposit (1% a year');
  });

  await step('deduction packet cites Texas law and exports a PDF', async () => {
    await p.goto(p.url().replace('/moveout', '/packet'));
    await p.waitForSelector('text=Tex. Prop. Code');
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 60000 }), p.click('button:has-text("PDF")')]);
    assert.match(dl.suggestedFilename(), /\.pdf$/);
  });

  await step('tenant answers the deduction packet charge by charge', async () => {
    const packetUrl = p.url();
    await p.evaluate(() => (window.__shared = []));
    await p.click('button:has-text("Ask tenant to reply")');
    await p.waitForFunction(() => window.__shared.length > 0);
    const link = (await p.evaluate(() => window.__shared))[0];

    const t = await phone();
    await t.goto(link);
    await t.waitForSelector('text=Packet fingerprint');
    const disputes = t.locator('button:text-is("Dispute")');
    const n = await disputes.count();
    assert.ok(n > 0, 'packet has charges');
    await disputes.first().click();
    await t.fill('input[placeholder="e.g. This was in the move-in report"]', 'Was in the move-in report');
    for (let i = 1; i < n; i++) await t.locator('button:text-is("Accept")').nth(i).click();
    const pad = t.locator('canvas');
    await pad.scrollIntoViewIfNeeded();
    const b = await pad.boundingBox();
    await t.mouse.move(b.x + 20, b.y + 60);
    await t.mouse.down();
    for (let i = 1; i < 10; i++) await t.mouse.move(b.x + 20 + i * 25, b.y + 60 + (i % 2 ? -30 : 30));
    await t.mouse.up();
    await t.click('button:has-text("Sign and create reply")');
    await t.click('button:has-text("Send answer")');
    await t.waitForFunction(() => window.__shared.length > 0);
    const reply = (await t.evaluate(() => window.__shared))[0];
    await t.context().close();

    await p.goto(reply);
    await p.waitForSelector('text=Matches the packet you sent');
    await p.click('button:has-text("Add the answer to the packet")');
    await p.waitForSelector(`.report-page >> text=Disputed 1 of ${n} charges`);
    await p.waitForSelector('.report-page >> text=Was in the move-in report');
    assert.equal(p.url(), packetUrl);
    await p.evaluate(() => (window.__shared = []));
  });

  await step('remote signing round trip attaches a verified signature', async () => {
    await p.goto(URL + '#/landlord');
    await p.click('text=Harbor Lofts #3');
    await p.locator('button:has-text("Move-in baseline")').first().click();
    await p.click('button:has-text("Send signing link")');
    await p.waitForFunction(() => window.__shared.length > 0);
    const link = (await p.evaluate(() => window.__shared))[0];

    const t = await phone(); // the tenant's own phone
    await t.goto(link);
    await t.waitForSelector('text=Inspection fingerprint');
    const pad = t.locator('canvas');
    await pad.scrollIntoViewIfNeeded();
    const b = await pad.boundingBox();
    await t.mouse.move(b.x + 20, b.y + 60);
    await t.mouse.down();
    for (let i = 1; i < 10; i++) await t.mouse.move(b.x + 20 + i * 25, b.y + 60 + (i % 2 ? -30 : 30));
    await t.mouse.up();
    await t.click('text=I’ve reviewed');
    await t.locator('button:has-text("Sign")').last().click();
    await t.click('button:has-text("Send signed link")');
    await t.waitForFunction(() => window.__shared.length > 0);
    const reply = (await t.evaluate(() => window.__shared))[0];
    assert.ok(reply.length < 4000, `reply link is short (${reply.length})`);

    await p.goto(reply);
    await p.waitForSelector('text=Matches the inspection you sent');
    await p.click('button:has-text("Attach signature")');
    await p.waitForSelector('text=Occupied');
  });

  await step('remote signature is refused if the baseline changed', async () => {
    await p.goto(URL + '#/landlord');
    // Unsigned unit with a pending request: create one, edit a note, then replay a reply for the old version.
    await p.click('text=Harbor Lofts #3');
    const harbor = p.url();
    await p.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('deposit-shield-state-v1'));
      const u = s.landlord.units.find((x) => x.name === 'Harbor Lofts #3');
      u.moveInSignoff = null;
      localStorage.setItem('deposit-shield-state-v1', JSON.stringify(s));
    });
    await p.goto(harbor + '/baseline');
    await p.reload();
    await p.click('button:has-text("Send a new signing link")');
    await p.waitForTimeout(500);
    const link = (await p.evaluate(() => window.__shared)).at(-1);
    const t = await phone();
    await t.goto(link);
    await t.waitForSelector('text=Inspection fingerprint');
    await t.locator('canvas').scrollIntoViewIfNeeded();
    const bb = await t.locator('canvas').boundingBox();
    await t.mouse.move(bb.x + 20, bb.y + 50);
    await t.mouse.down();
    await t.mouse.move(bb.x + 200, bb.y + 90, { steps: 5 });
    await t.mouse.up();
    await t.click('text=I’ve reviewed');
    await t.locator('button:has-text("Sign")').last().click();
    await t.click('button:has-text("Send signed link")');
    await t.waitForFunction(() => window.__shared.length > 0);
    const reply = (await t.evaluate(() => window.__shared))[0];
    await p.locator('button:has-text("Good condition")').first().click(); // landlord edits the baseline afterwards
    await p.goto(reply);
    await p.waitForSelector('text=baseline changed after the link was sent');
    assert.equal(await p.locator('button:has-text("Attach signature")').count(), 0);
  });

  await step('light theme applies, reports stay white', async () => {
    const l = await phone({ colorScheme: 'light' });
    await l.goto(URL);
    await l.waitForSelector('text=I’m a…');
    assert.equal(await l.evaluate(() => document.documentElement.dataset.theme), 'light');
    const bg = await l.evaluate(() => getComputedStyle(document.querySelector('.min-h-dvh')).backgroundColor);
    assert.ok(!/oklch\(0\.1|rgb\(9, 9, 11\)/.test(bg), `page background is light (${bg})`);
    await l.goto(URL + '#/settings');
    await l.click('button:has-text("Dark")');
    assert.equal(await l.evaluate(() => document.documentElement.dataset.theme), 'dark');
  });

  await step('resources follow the apartment’s state and fill in the demand letter', async () => {
    await p.goto(URL + '#/renter');
    await p.click('text=Apt 4B - Move-In Day');
    await p.click('button:has-text("Resources")');
    await p.waitForSelector('text=Oregon deposit law');
    await p.waitForSelector('text=Evidence you have');
    await p.fill('input[type=number] >> nth=0', '100');
    await p.waitForSelector('text=You can ask for:');
    await p.click('text=Deposit demand letter');
    await p.waitForSelector('pre >> text=Or. Rev. Stat. § 90.300');
    await p.click('button:has-text("Landlords")');
    await p.selectOption('select', 'AZ');
    await p.waitForSelector('text=14 business days');
    await p.selectOption('select', 'TX');
    await p.waitForSelector('text=Justice Court – Small Claims Case: up to $20,000');
    assert.equal(await p.locator('a[href^="https://www.texasattorneygeneral.gov/"]').count(), 1);
  });

  await step('home lists upcoming deadlines', async () => {
    await p.goto(URL);
    await p.waitForSelector('text=Coming up');
    await p.waitForSelector('text=Send deposit disposition');
  });

  await step('address suggestions fill the state, and a bad address blocks saving', async () => {
    const a = await phone();
    // Stand in for Photon so the test doesn't depend on the network.
    await a.route('https://photon.komoot.io/**', (r) =>
      r.fulfill({
        contentType: 'application/json',
        headers: { 'access-control-allow-origin': '*' },
        body: JSON.stringify({
          features: [
            { properties: { countrycode: 'US', housenumber: '418', street: 'Linden Avenue', city: 'Portland', state: 'Oregon', postcode: '97214', type: 'house' } },
            { properties: { countrycode: 'CA', housenumber: '418', street: 'Linden Avenue', city: 'Toronto', state: 'Ontario', type: 'house' } },
          ],
        }),
      })
    );
    await a.goto(URL + '#/renter/new');
    const input = a.locator('input[role=combobox]');
    await input.pressSequentially('418 Linden', { delay: 20 });
    await a.waitForSelector('[role=option]:has-text("418 Linden Ave, Portland, OR 97214")');
    assert.equal(await a.locator('[role=option]').count(), 1, 'non-US results are dropped');
    await a.click('[role=option]');
    assert.equal(await input.inputValue(), '418 Linden Ave, Portland, OR 97214');
    assert.equal(await a.locator('select').first().inputValue(), 'OR');
    await input.fill('Linden Ave, Portland, OR 972');
    await a.locator('label:has-text("Unit #")').click();
    await a.waitForSelector('text=Start with the building number');
    await a.fill('input[placeholder="4B"]', '4B');
    await a.fill('input[placeholder="1500"]', '1500');
    assert.ok(await a.locator('button:has-text("Start walkthrough")').isDisabled());

    // Typed without picking: tidied on leaving the field, then offered the full address.
    await input.fill('');
    await input.pressSequentially('418 linden ave', { delay: 10 });
    await a.locator('text=Five fields').click();
    await a.waitForSelector('text=Did you mean');
    assert.equal(await input.inputValue(), '418 Linden Ave');
    await a.click('button:has-text("418 Linden Ave, Portland, OR 97214")');
    assert.equal(await input.inputValue(), '418 Linden Ave, Portland, OR 97214');
    assert.ok(!(await a.locator('button:has-text("Start walkthrough")').isDisabled()));
  });

  await step('items and terms have examples', async () => {
    await p.goto(URL + '#/renter');
    await p.click('text=Apt 4B - Move-In Day');
    await p.click('text=Move-in walkthrough');
    await p.waitForSelector('text=Example: “2 door keys, 1 mailbox key, 1 pool fob.”');
    await p.click('button:has-text("How to mark items")');
    await p.waitForSelector('[role=dialog] >> text=Pre-existing issue');
    await p.click('[role=dialog] [aria-label=Close]');
    await p.goto(URL + '#/renter');
    await p.click('text=Apt 4B - Move-In Day');
    await p.click('text=Move-in walkthrough');
    await p.locator('button[aria-label="Examples for Keys & fobs received"]').click();
    await p.waitForSelector('[role=dialog] svg[aria-label^="Keys and fob missing"]');
    await p.waitForSelector('[role=dialog] >> text=Looks fine');
    await p.click('[role=dialog] [aria-label=Close]');
    await p.goto(URL);
    await p.click('button:has-text("Bitcoin timestamps")');
    await p.waitForSelector('[role=dialog] >> text=OpenTimestamps');
  });

  await step('a unit keeps its lease file and a link to it in another app', async () => {
    await p.goto(URL + '#/landlord');
    const id = await p.evaluate(() => JSON.parse(localStorage.getItem('deposit-shield-state-v1')).landlord.units[0].id);
    await p.goto(URL + `#/landlord/${id}`);
    const pdf = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n');
    await p.setInputFiles('input[aria-label="Lease files"]', { name: 'Signed lease.pdf', mimeType: 'application/pdf', buffer: pdf });
    await p.waitForSelector('text=Signed lease.pdf');
    await p.click('text=Link from another app');
    await p.fill('[role=dialog] input[type=url]', 'https://app.docusign.com/documents/details/abc123');
    await p.waitForSelector('[role=dialog] >> text=Recognized: DocuSign');
    await p.click('[role=dialog] button:has-text("Save link")');
    await p.waitForSelector('text=Lease in DocuSign');
    await p.reload();
    await p.waitForSelector('text=Signed lease.pdf');
    await p.waitForSelector('text=Lease in DocuSign');
    const stored = await p.evaluate(
      (docId) =>
        new Promise((res) => {
          const r = indexedDB.open('deposit-shield');
          r.onsuccess = () => {
            const g = r.result.transaction('photos').objectStore('photos').get(docId);
            g.onsuccess = () => res(g.result?.dataUrl?.slice(0, 28));
          };
        }),
      await p.evaluate((uid) => JSON.parse(localStorage.getItem('deposit-shield-state-v1')).landlord.units.find((u) => u.id === uid).lease.docs[0].id, id)
    );
    assert.equal(stored, 'data:application/pdf;base64,');
  });

  await step('problems logged during the lease show in the move-out report', async () => {
    await p.goto(URL + '#/renter');
    const id = await p.evaluate(() => JSON.parse(localStorage.getItem('deposit-shield-state-v1')).renter.apartments[0].id);
    await p.goto(URL + `#/renter/${id}/issues`);
    await p.click('button:has-text("Log a problem")');
    await p.fill('[role=dialog] input[placeholder^="e.g. Kitchen faucet"]', 'Dishwasher leaking');
    await p.fill('[role=dialog] input[type=date] >> nth=1', '2026-03-02');
    await p.click('[role=dialog] button:has-text("Save")');
    await p.waitForSelector('text=Dishwasher leaking');
    await p.waitForSelector('text=Landlord told Mar 2, 2026');
    await p.goto(URL + `#/renter/${id}/report/moveout`);
    await p.waitForSelector('text=Problems reported during the lease');
    await p.waitForSelector('.report-page >> text=Dishwasher leaking');
  });

  await step('renters photograph flagged items at move-out and see them side by side', async () => {
    await p.goto(URL + '#/renter');
    const id = await p.evaluate(() => JSON.parse(localStorage.getItem('deposit-shield-state-v1')).renter.apartments[0].id);
    await p.goto(URL + `#/renter/${id}/moveout`);
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
    const [chooser] = await Promise.all([p.waitForEvent('filechooser'), p.locator('button[aria-label^="Take a move-out photo of"]').first().click()]);
    await chooser.setFiles({ name: 'after.png', mimeType: 'image/png', buffer: png });
    await p.waitForFunction(() => JSON.parse(localStorage.getItem('deposit-shield-state-v1')).renter.apartments[0].rooms.some((r) => r.items.some((i) => i.moveOutPhotos?.length)));
    await p.goto(URL + `#/renter/${id}/report/moveout`);
    await p.waitForSelector('.report-page div:text-is("Move-out")');
  });

  await step('a walkthrough video is kept with the unit and listed in the move-in report', async () => {
    await p.goto(URL + '#/landlord');
    await p.click('text=Harbor Lofts #3');
    await p.setInputFiles('input[aria-label="Video file"]', { name: 'walk.mp4', mimeType: 'video/mp4', buffer: Buffer.from('not really a video') });
    await p.click('[role=dialog] button:has-text("Move-in")');
    await p.fill('[role=dialog] input[placeholder="Whole apartment"]', 'Kitchen');
    await p.click('[role=dialog] button:has-text("Save video")');
    await p.waitForSelector('text=Move-in · Kitchen');
    await p.goto(p.url() + '/report');
    await p.waitForSelector('.report-page >> text=Walkthrough videos');
    await p.waitForSelector('text=1 walkthrough video can’t go inside the PDF');
  });

  await step('roommates split the returned deposit', async () => {
    await p.goto(URL + '#/renter');
    await p.click('text=Apt 4B - Move-In Day');
    await p.click('button:has-text("Split with roommates")');
    await p.fill('input[aria-label="Name of roommate 2"]', 'Sam');
    await p.fill('input[placeholder="0"] >> nth=0', '1000');
    await p.click('button:has-text("Add deduction")');
    await p.fill('input[aria-label="Deduction 1"]', 'Carpet');
    await p.fill('input[aria-label="Amount of deduction 1"]', '100');
    await p.locator('button:text-is("Sam")').first().click();
    await p.waitForSelector('text=sends Sam');
  });

  await step('a renter’s lease PDF is read on the device and fills in the deposit', async () => {
    const { jsPDF } = require('jspdf');
    const doc = new jsPDF();
    const lines = doc.splitTextToSize(
      'RESIDENTIAL LEASE. The lease shall commence on March 1, 2026 and end on February 28, 2027. Tenant agrees to pay monthly rent of $1,850.00. Tenant shall pay a security deposit in the amount of $1,900.00 upon signing. Tenant shall give sixty (60) days written notice. Carpets must be professionally cleaned at move-out, and a non-refundable cleaning fee applies.',
      170
    );
    doc.text(lines, 20, 20);
    await p.goto(URL + '#/renter');
    await p.click('text=Apt 4B - Move-In Day');
    await p.setInputFiles('input[aria-label="Lease PDF"]', { name: 'lease.pdf', mimeType: 'application/pdf', buffer: Buffer.from(doc.output('arraybuffer')) });
    await p.waitForSelector('[role=dialog] >> text=Security deposit', { timeout: 30000 });
    await p.waitForSelector('[role=dialog] >> text=Carpet cleaning');
    await p.click('[role=dialog] button:has-text("Use deposit")');
    await p.waitForFunction(() => JSON.parse(localStorage.getItem('deposit-shield-state-v1')).renter.apartments.some((a) => a.deposit === 1900 && a.leaseStart === '2026-03-01'));
  });

  await step('cloud backup is encrypted, uploaded and restored on a new phone with the recovery code', async () => {
    await p.goto(URL + '#/settings');
    await p.click('button:has-text("Turn on cloud backup")');
    const code = (await p.locator('.select-all').textContent()).trim();
    assert.match(code, /^([0-9A-Z]{4}-){12}[0-9A-Z]{4}$/);
    await p.waitForSelector('text=/Backed up .* encrypted/', { timeout: 30000 });
    const stored = [...mem.entries()].filter(([k]) => k.includes('/part-'));
    assert.ok(stored.length > 0);
    assert.ok(!new TextDecoder().decode(stored[0][1].slice(0, 2000)).includes('deposit'), 'only ciphertext reaches the server');

    const q = await phone();
    await q.goto(URL);
    await q.waitForSelector('text=I’m a…', { timeout: 30000 });
    await q.goto(URL + '#/settings');
    await q.fill('input[placeholder="Recovery code"]', code.toLowerCase());
    await q.click('button:has-text("Restore from cloud")');
    await q.waitForSelector('text=Restored. Cloud backup is on', { timeout: 30000 });
    await q.context().close();
  });

  await step('email reminders register deadlines with the server', async () => {
    await p.goto(URL + '#/settings');
    await p.fill('input[type=email]', 'renter@example.com');
    await p.click('button:has-text("Turn on reminders")');
    await p.waitForSelector('text=Reminders on.');
    const rec = JSON.parse([...mem.entries()].find(([k]) => k.startsWith('reminders/'))[1]);
    assert.equal(rec.email, 'renter@example.com');
    assert.ok(rec.reminders.length > 0);
  });

  await step('the app switches to Spanish and back', async () => {
    await p.goto(URL);
    await p.click('button:has-text("Español")');
    await p.waitForSelector('text=Soy…');
    await p.click('text=Inquilino');
    const id = await p.evaluate(() => JSON.parse(localStorage.getItem('deposit-shield-state-v1')).renter.apartments[0].id);
    await p.goto(URL + `#/renter/${id}`);
    await p.waitForSelector('button:has-text("Dividir con compañeros")');
    await p.goto(URL);
    await p.click('button:has-text("English")');
    await p.waitForSelector('text=I’m a…');
  });

  await step('new photos can be saved to the camera roll', async () => {
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
    const q = await phone();
    await q.context().addInitScript(() => (navigator.canShare = () => true));
    await q.goto(URL);
    await q.waitForSelector('text=I’m a…', { timeout: 30000 });
    await q.goto(URL + '#/settings');
    await q.click('[role=switch][aria-label="Also save to camera roll"]');
    const id = await q.evaluate(() => JSON.parse(localStorage.getItem('deposit-shield-state-v1')).renter.apartments[0].id);
    await q.goto(URL + `#/renter/${id}/moveout`);
    const [chooser] = await Promise.all([q.waitForEvent('filechooser'), q.locator('button[aria-label^="Take a move-out photo of"]').first().click()]);
    await chooser.setFiles({ name: 'after.png', mimeType: 'image/png', buffer: png });
    await q.click('button:has-text("Save 1 to camera roll")');
    await q.waitForFunction(() => window.__shared.some((n) => /^move-proof-.*\.jpg$/.test(n)));
    await q.context().close();
  });

  await step('the login screen picks renter or landlord, with or without an account', async () => {
    const g = await phone({ fresh: true });
    await g.goto(URL);
    await g.waitForSelector('h1:has-text("Welcome")', { timeout: 30000 });
    await g.waitForSelector('text=Sign-in isn’t set up on this server yet');
    await g.click('[role=radio]:has-text("Landlord")');
    await g.click('button:has-text("Continue as landlord without an account")');
    await g.waitForURL(/#\/landlord$/);
    await g.goto(URL);
    await g.waitForSelector('text=I’m a…'); // shown once; home afterwards
    await g.context().close();

    clerkOn = true;
    const c = await phone({ fresh: true });
    await c.goto(URL);
    await c.click('[role=radio]:has-text("Landlord")');
    await formSignIn(c);
    await c.waitForFunction(() => window.__clerkRole === 'landlord');
    await c.click('button:has-text("Continue as landlord")');
    await c.waitForURL(/#\/landlord$/);
    await c.goto(URL);
    await c.waitForSelector('[aria-label="Account"]', { timeout: 30000 });
    await c.context().close();
    clerkOn = false;
  });

  await step('sign-in survives a dropped status check and explains when it can’t load', async () => {
    clerkOn = true;
    // One dropped check is retried quietly.
    const a = await phone({ fresh: true });
    let drops = 1;
    await a.route('**/api/backup?status', (r) => (drops-- > 0 ? r.abort('connectionreset') : r.fallback()));
    await a.goto(URL);
    await a.waitForSelector('input[name=email]', { timeout: 30000 });
    await a.context().close();
    // No connection to the server: an honest message, and Try again works once it's back.
    const b = await phone({ fresh: true });
    let down = true;
    await b.route('**/api/backup?status', (r) => (down ? r.abort('connectionreset') : r.fallback()));
    await b.goto(URL);
    await b.waitForSelector('text=Couldn’t load sign-in', { timeout: 30000 });
    assert.equal(await b.getByText('Sign-in isn’t set up').count(), 0);
    down = false;
    await b.click('button:has-text("Try again")');
    await b.waitForSelector('input[name=email]', { timeout: 30000 });
    await b.context().close();
    // Clerk's own code blocked: the same message instead of a spinner or "not set up".
    const c = await phone({ fresh: true });
    await c.route('https://clerk.e2e.test/**', (r) => r.abort('blockedbyclient'));
    await c.goto(URL);
    await c.waitForSelector('text=Couldn’t load sign-in', { timeout: 30000 });
    await c.context().close();
    clerkOn = false;
  });

  await step('about page opens from home and settings', async () => {
    const d = await phone();
    await d.goto(URL);
    await d.waitForSelector('text=I’m a…', { timeout: 30000 });
    await d.click('text=How the proof works, your data, credits.');
    await d.waitForSelector('text=How the proof works');
    await d.waitForSelector('text=Not legal advice');
    await d.waitForSelector('text=Example photos, openly licensed:');
    await d.goto(URL + '#/settings');
    await d.click('text=About Move Proof');
    await d.waitForSelector('text=Your data');
    await d.context().close();
  });

  await step('sample content is marked as sample and can be removed', async () => {
    const d = await phone();
    await d.goto(URL);
    await d.waitForSelector('text=I’m a…', { timeout: 30000 });
    await d.goto(URL + '#/renter');
    await d.waitForSelector('text=You’re looking at sample content', { timeout: 30000 });
    assert.equal(await d.getByText('Sample', { exact: true }).count(), 1, 'the sample apartment is tagged');
    await d.click('text=Apt 4B - Move-In Day');
    await d.waitForSelector('text=This is a sample');
    await d.goto(URL + '#/landlord');
    await d.waitForSelector('text=Units marked Sample are made-up examples');
    await d.click('button:has-text("Remove samples")'); // the confirm is accepted
    await d.waitForSelector('text=You’re looking at sample content', { state: 'detached', timeout: 30000 });
    const s = await d.evaluate(() => JSON.parse(localStorage.getItem('deposit-shield-state-v1')));
    assert.equal(s.renter.apartments.length + s.landlord.units.length, 0, 'all samples removed');
    await d.goto(URL + '#/renter');
    await d.waitForSelector('text=Let’s protect that deposit');
    await d.context().close();
  });

  await step('the sign-in form handles a wrong password and creating an account with an emailed code', async () => {
    clerkOn = true;
    const f = await phone();
    await f.goto(URL + '#/login');
    await f.fill('input[name=email]', 'tester@example.test', { timeout: 30000 });
    await f.click('form button[type=submit]');
    await f.fill('input[name=password]', 'wrong');
    await f.click('form button[type=submit]');
    await f.waitForSelector('[role=alert]:has-text("Password is incorrect")');
    await f.click('button:has-text("Use a different email")');
    await f.fill('input[name=email]', 'carol@example.test');
    await f.click('form button[type=submit]');
    await f.waitForSelector('text=There’s no account for that email yet');
    await f.click('form button[type=submit]'); // the email carries over to Create account
    await f.fill('input[name=password]', 'a new password');
    await f.click('form button[type=submit]');
    await f.waitForSelector('text=We sent a code to carol@example.test');
    await f.fill('input[name=code]', '424242');
    await f.click('form button[type=submit]');
    await f.waitForSelector('text=Signed in as carol@example.test', { timeout: 30000 });
    await f.context().close();
    clerkOn = false;
  });

  await step('each account keeps its own places and addresses on a shared phone', async () => {
    clerkOn = true;
    const ph = await phone();
    const signIn = (who) => formSignIn(ph, who);
    const signOut = async () => {
      await ph.click('button:has-text("Sign out")');
      await ph.waitForSelector('button:has-text("Sign in or create account")', { timeout: 30000 });
    };
    const places = async () => {
      await ph.goto(URL + '#/renter');
      await ph.waitForSelector('main', { timeout: 30000 });
      await ph.waitForTimeout(500);
      return ph.locator('main').innerText();
    };
    await ph.goto(URL);
    await ph.waitForSelector('text=I’m a…', { timeout: 30000 });
    // Alice is the first account here and keeps the phone's places (the prompt is accepted), then adds her own.
    await signIn('alice');
    await ph.evaluate(() => {
      const k = 'deposit-shield-state-v1';
      const s = JSON.parse(localStorage.getItem(k));
      Object.assign(s.renter.apartments[0], { nickname: 'Alice home', address: '77 Alice Way, Austin, TX 78701' });
      localStorage.setItem(k, JSON.stringify(s));
    });
    await ph.reload();
    assert.match(await places(), /Alice home/);
    await ph.goto(URL + '#/settings');
    await signOut();
    assert.doesNotMatch(await places(), /Alice home/, 'signed out sees none of Alice’s places');
    await signIn('bob');
    assert.doesNotMatch(await places(), /Alice home/, 'Bob sees none of Alice’s places');
    await ph.goto(URL + '#/settings');
    await signOut();
    await signIn('alice');
    assert.match(await places(), /Alice home/, 'Alice gets her places back');
    await ph.goto(URL + '#/settings');
    await signOut();
    await ph.context().close();
    clerkOn = false;
  });

  await step('signing in links cloud backup to the account, and a new phone restores by signing in', async () => {
    clerkOn = true;
    const a = await phone();
    await a.goto(URL);
    await a.waitForSelector('text=I’m a…', { timeout: 30000 });
    await a.goto(URL + '#/settings');
    await a.click('button:has-text("Sign in or create account")', { timeout: 30000 });
    await formSignIn(a);
    await a.goto(URL + '#/settings');
    await a.waitForSelector('text=Turn on cloud backup below', { timeout: 30000 });
    await a.click('button:has-text("Turn on cloud backup")');
    await a.waitForSelector('text=/Backed up .* encrypted/', { timeout: 30000 });
    await a.waitForSelector('text=Cloud backup is linked to your account');
    const sealed = [...mem.entries()].find(([k]) => k.startsWith('accounts/'));
    assert.ok(sealed, 'the key is saved with the account');
    const key = await a.evaluate(() => JSON.parse(localStorage.getItem('move-proof-cloud')).key);
    assert.ok(!sealed[1].includes(key), 'the saved key is sealed');
    await a.context().close();

    const b = await phone();
    await b.goto(URL);
    await b.waitForSelector('text=I’m a…', { timeout: 30000 });
    await b.goto(URL + '#/settings');
    await b.click('button:has-text("Sign in or create account")', { timeout: 30000 });
    await formSignIn(b);
    await b.goto(URL + '#/settings');
    await b.click('button:has-text("Restore my backup")', { timeout: 30000 });
    await b.waitForSelector('text=Restored. Cloud backup is on and linked to your account.', { timeout: 30000 });
    assert.equal(await b.evaluate(() => JSON.parse(localStorage.getItem('move-proof-cloud')).key), key);
    // Turning backup off and deleting it also clears it from the account.
    await b.click('button:has-text("Turn off")');
    await b.waitForSelector('text=Turn on cloud backup below');
    const { unseal } = await import('../server/account.js');
    assert.deepEqual(unseal('e2e-secret', 'user_tester', mem.get([...mem.keys()].find((k) => k.startsWith('accounts/')))).key, undefined, 'the account no longer holds the key');
    await b.click('button:has-text("Sign out")');
    await b.waitForSelector('text=Sign in or create account');
    await b.context().close();
    clerkOn = false;
  });
} finally {
  await browser.close();
  await server.close();
}

for (const [mark, name, why] of results) console.log(`${mark} ${name}${why ? `\n    ${why}` : ''}`);
if (errors.length) console.log('\nPage errors:\n' + errors.map((e) => '  ' + e).join('\n'));
const failed = results.filter((r) => r[0] === '✗').length + errors.length;
console.log(`\n${results.length - results.filter((r) => r[0] === '✗').length}/${results.length} passed`);
process.exit(failed ? 1 : 0);
