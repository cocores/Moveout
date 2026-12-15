<p align="center"><img src="public/icon-192.png" width="96" alt="Move Proof logo"></p>

# Move Proof

**Snap it at move-in. Get it back at move-out.**

A mobile-first app for move-in and move-out inspections, with two modes:

- **Renter mode ("Cover Your Assets")**: a guided walkthrough of 6 rooms that highlights "Landlord Trap" items. Each item gets one tap: `Looks Good` or `Pre-Existing Issue`. Tapping Pre-Existing Issue opens the camera right away, then you add 1–3 photos, 1-tap issue tags and a voice-to-text note. Move-Out "Clean Exit" mode lists everything flagged at move-in and walks you through "left clean" proof photos. The app builds Move-In and Move-Out Condition Reports and a 1-page **Dispute Deduction** rebuttal.
- **Landlord mode**: set up a unit from a Studio, 1BR/1BA or 2BR/2BA template. Take move-in baseline photos and get the tenant to sign on screen. The move-out walkthrough has swipeable rooms with `Mark Room OK`, `Damaged` and `Missing`. Each flagged item opens a bottom sheet with the move-in photo next to a live camera button. Costs fill in automatically from an editable Price Book. The app then builds an **Itemized Disposition of Security Deposit**: deposit − deductions = refund due (or balance owed), with side-by-side photos and the state refund deadline.

## Proof & tamper-evidence
- **Stamped pixels:** each photo is shrunk, then the date, exact time (with time zone), unit address, item label and photo ID are written into the image itself.
- **File fingerprint:** each photo's SHA-256 is computed over the JPEG file bytes, so it matches `sha256sum photo.jpg` on any computer.
- **Independent timestamps:** when the phone is online, each fingerprint is sent to the public OpenTimestamps calendars. Only the hash is sent, never the photo. The calendars anchor it in a Bitcoin block within a few hours, which proves the photo existed by that time without trusting the phone's clock. Open any photo to download the original JPEG and its standard `.ots` proof, then check it with `ots verify photo.jpg.ots`. This can be turned off under **Backup and proof**.
- **Live capture vs. imported:** the app reads EXIF `DateTimeOriginal` (or the file date). A photo taken more than 10 minutes before it was added needs confirmation, and is then stamped and labeled "imported photo, originally taken …" in the app and in every report.
- **Report fingerprint:** each report also carries a SHA-256 fingerprint of all its entries.

## State deposit law

Pick the state when setting up a unit or apartment (it's guessed from the address). The app uses that state's return deadline (business days where the statute counts them), and the deduction packet, move-out report and dispute letter cite the statute and the penalty for wrongful withholding. The table in `src/lib/stateLaws.js` covers all 50 states and DC as of December 2026. States where sources disagreed are flagged to check. This is a starting point, not legal advice: cities and leases can add rules.

## Resources

A Resources section for renters and for landlords, opened from Home, either mode's home screen, or any apartment or unit (which pre-selects its state). For the chosen state it shows the deposit deadline and penalty, the small-claims court and its limit, and links to the official landlord-tenant guide, small-claims self-help and legal aid (`src/lib/stateResources.js`). Links that loaded when checked open directly; links whose sites blocked automated checks open a search limited to that site. It also has guides (getting a deposit back, charges that don't hold up, meeting the return deadline, documenting deductions, wear and tear vs. damage, useful-life reference) and letter templates filled in from the apartment or unit: a deposit demand letter for renters and a pre-move-out walkthrough invitation for landlords.

## Inspection tools

- **Custom rooms and items**: "Edit rooms and items" on any apartment or unit. Rename, reorder, add presets (laundry, patio, garage, dining, hallway, extra bedrooms) or your own rooms.
- **Photo markup**: open a photo and tap Mark up to circle, point at or draw on damage. Markup is a separate layer; the original image, its fingerprint and its timestamp proof are unchanged, and reports say the markup was added afterwards.
- **Depreciation**: price-book entries carry a useful life. Enter an item's age in the move-out sheet and the charge is prorated (e.g. a 3-year-old repaint with a 4-year life is charged at 25%). The packet shows the full cost, age and life.
- **Landlord move-in report**: a signed copy of the move-in inspection to send the tenant.
- **Leases (landlords)**: each unit has a Lease section. Add the signed lease as a PDF or photos of its pages; it's kept on the device with the photos, so it's in backups and gets the same fingerprint and Bitcoin timestamp. Or link to where the lease lives: paste a share link from DocuSign, Dropbox Sign, Google Drive, AppFolio, Buildium, TurboTenant and other apps (recognized by the link; any https link works). There's no direct sign-in to those services: the app has no server to hold their API keys. On a phone, Add lease file can pick files straight from iCloud Drive, Google Drive, Dropbox or OneDrive through the system file picker. Code: `src/lib/documents.js`, `src/landlord/LeaseSection.jsx`.
- **Key lease terms**: the scan button on a lease PDF (landlords), or Read my lease on an apartment (renters), reads the PDF's text on the device with pdf.js and picks out rent, deposit, start and end dates, notice period, late and pet fees, each with the sentence it came from, plus clauses that matter at move-out (carpet cleaning, painting, non-refundable fees, early termination, renewal). It can fill in the deposit and dates. Scanned leases (pictures of pages) have no text to read. Code: `src/lib/leaseTerms.js`.
- **Examples everywhere**: every checklist item shows what to look for (e.g. Blinds: "bent or missing slats, broken cord"). The ? buttons explain the walkthrough choices, tags, conditions and terms like fingerprint, Bitcoin timestamp and useful life, each with an example. Resources → "What the terms mean" lists them all. Examples are in `src/lib/examples.js` and `src/lib/glossary.js`. **Example pictures**: most checklist items have a thumbnail that opens two pictures, one where it looks fine and one with the problem (e.g. bent blind slats, a burn ring on a counter, a missing oven rack). Carpet, wood floors, fridge and blinds use real, openly licensed photos (`public/samples`, credited under each photo and in `src/lib/sampleCredits.js`); the other kinds are SVG drawings in `src/components/SampleArt.jsx` with the problem circled in red the way photo markup does. Clean exit shots show what the finished photo should look like, and Resources → "Example pictures" has the whole set. Photos are cached for offline use once they've been viewed.
- **Addresses**: address fields suggest matches as you type, from addresses saved in the app and from [Photon](https://photon.komoot.io) (OpenStreetMap). The app checks the format offline: building number, a real state, a 5-digit ZIP, and whether the ZIP belongs to that state. When online it also looks the address up on the map. A missing building number, bad ZIP or unknown state blocks saving; other problems are warnings. Choosing a suggestion fills in the full mailing format (e.g. "627 Gates Ave, Brooklyn, NY 11221", using the borough in New York City). Text typed without choosing is tidied when you leave the field ("627 gates ave" → "627 Gates Ave"). If it's missing the city or state, or isn't on the map, the field offers "Did you mean …" matches. Settings → Address suggestions turns map lookups off, so only addresses saved in the app are suggested and nothing typed leaves the phone.

- **Problems during the lease**: a log on every apartment and unit of repairs and issues: what, where, photos, when it was noticed, when and how it was reported (with an email draft), and when it was fixed. It appears in the renter's move-out report and the landlord's deduction packet.
- **Receipts on deductions**: attach invoices, receipts or estimates (PDF or photo) to each move-out charge. Photos go into the packet; PDFs are listed with their fingerprints and shared alongside it.
- **Side-by-side photos for renters**: in Clean exit, photograph each item flagged at move-in again; the move-out report and dispute letter show move-in and move-out next to each other.
- **Walkthrough videos**: record a walkthrough in the app (the date, time and address are drawn into every frame) or add a video already taken. Each is tagged move-in, during the lease or move-out, fingerprinted, backed up and timestamped; reports list them with their fingerprints and offer to share the files with the PDF.
- **Deposit interest**: on Clean exit and the deduction packet, turn on interest, confirm the rate (suggested where the state data gives one) and see simple interest from lease start to move-out. It's added to the packet's refund and the demand letter.
- **Small claims case kit** (Resources): for the apartment or unit in context, what can be claimed against the state's limit, the evidence already in the app, and how to file.
- **Roommates**: Split with roommates divides what the landlord returned by what each paid, with deductions assigned to one person or shared, and says who sends whom what.

- **Camera roll**: Settings → Camera roll → Also save to camera roll. After each photo or in-app video, a "Save to camera roll" button opens the share sheet, where Save Image / Save Video puts it in Photos. Where the share sheet can't take files, the copies download instead (Android shows downloads in the gallery). Web apps can't write to the camera roll without that one tap. The copies are the stamped versions, with the date and address on them. A photo's Save photo button and each apartment's or unit's "Save all photos to camera roll" do the same for photos you already have. Code: `src/lib/cameraRoll.js`.

## Remote signing

If the tenant isn't there for the move-in walkthrough, tap **Send signing link** under Tenant sign-off. The link carries the checklist (rooms, items, notes and each photo's fingerprint) and a SHA-256 fingerprint of all of it; no server is involved. The tenant opens it on their own phone, signs, and sends back a short reply link. Opening that link on the landlord's phone attaches the signature, but only if the fingerprint still matches the baseline: if photos or notes changed after the link went out, the reply is refused and a new link has to be sent. Send the move-in report PDF alongside so the tenant can see the photos.

**Tenant replies to the deduction packet** work the same way: Ask tenant to reply sends a link where the tenant accepts or disputes each charge (with a reason) and signs. The reply is checked against the packet's fingerprint and added to the packet as "Tenant's response".

## Reminders

Home shows what's coming up: deposit dispositions due (from the state deadline, until the packet is marked sent), leases ending, unsigned baselines, move-in reports not yet sent, and, for renters, when the deposit is due back. In Settings you can export the dated ones to your calendar (.ics, with an alert 3 days before) and turn on notifications, which appear when the app is opened within 3 days of a deadline. **Email and text reminders** (Settings, needs the server setup below) send each dated deadline 7 days before, the day before and on the day, even when the app is closed. Only the deadline titles and dates and the email or number are stored, and every email has a one-click unsubscribe.

## Language

English and Spanish. The language follows the phone and can be switched on the home screen or in Settings. Reports, packets, letters and emails stay in English, because they go to the other side or a US court. Strings are keyed on the English text (`src/lib/i18n.js`); the Spanish is in `src/i18n/es/`.

## Appearance

Settings → Appearance: System, Light or Dark. Reports and PDFs always print on white.

The lime accent marks main actions, progress and selected options. Each room has an icon. Taps, sheets and screens have spring motion. Finishing a room, a walkthrough, a signature or a sent packet sets off confetti and a short vibration where the phone supports it. Animations and confetti are off when the system's Reduce Motion setting is on.

## Backup & storage
All app data autosaves to `localStorage`, and photos are kept in IndexedDB on the device. **Backup and proof** saves one backup file (all data, photos and proofs) to share or download, and restores it on any device. It also shows storage use and can ask the browser to protect the data from automatic cleanup; the app asks automatically after the first photo. The home screen shows a "Backup due" reminder after 7 days. A service worker caches the app and the PDF engine for offline use.

**Cloud backup** (Settings, needs the server setup below) uploads the same backup automatically, when the app goes to the background and something changed, at most every 6 hours. It's encrypted on the phone with AES-GCM using a random key shown once as a 52-character recovery code; the server only sees ciphertext and a token derived from the key. Restore on a new phone with the recovery code. Without the code a backup can't be opened, by anyone.

**Login screen** (`#/login`, shown on first launch, after signing out, and from **Sign in** on the home screen) picks Renter or Landlord and signs in with the app's own form (`src/components/SignInForm.jsx`, built on Clerk's custom-flow hooks): email, then a password or emailed code, new-device codes, create account, forgot password, and Google/Apple when they're on in Clerk. Anything it doesn't handle falls back to Clerk's own form. Or continue on that side without an account. The role is saved with the account (Clerk user metadata), so a new phone opens on the same side.

**Separate per account.** Each signed-in account has its own space on the phone: places, units, addresses (and the address suggestions drawn from them), photos and cloud backup settings. Signing out shows the space for use without an account. The first account to sign in on a phone is asked whether to keep what's already there; other accounts start fresh and can restore their own backup. Data saved before accounts existed stays under its original storage keys (see `src/lib/session.js`).

**Account (optional sign-in)** (Settings, shown once Clerk is set up) signs in with an email code, Google or Apple. While signed in, the cloud backup key is also saved with the account, so a new phone only has to sign in and tap **Restore my backup**; the recovery code still works too. The app works the same without signing in. Backups stay encrypted with the phone's key. The saved key is stored apart from the backups, sealed with a server secret (`ACCOUNT_SECRET`) and a per-user subkey, and is only handed to that signed-in user. The trade-off: with sign-in on, the server (not just the phone) can unlock a backup, where with the recovery code alone it never can.

## Server setup (Vercel)

Cloud backup, sign-in and email/text reminders use functions in `api/` and a daily schedule in `vercel.json`. Everything else works without them. Cloud backup appears in Settings once storage is connected; email and text reminders appear once Resend or Twilio is set up too.

1. Storage: a private Blob store (`moveout-blob`) is connected to the project, which sets `BLOB_READ_WRITE_TOKEN`, and `APP_URL` is set to https://moveout-inky.vercel.app. Done.
2. For email: create a [Resend](https://resend.com) API key and verified sending domain, then set `RESEND_API_KEY` and `REMINDER_FROM` (e.g. `Move Proof <reminders@yourdomain.com>`).
3. For texts (optional): set `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` and `TWILIO_FROM`.
4. Sign-in: add **Clerk** from the Vercel Marketplace (Integrations → Clerk) and connect it to this project. It sets `CLERK_SECRET_KEY` and the publishable key (`NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `VITE_CLERK_PUBLISHABLE_KEY` or `CLERK_PUBLISHABLE_KEY`; any of them works, the app reads it at runtime). In the Clerk dashboard, turn on Email code, Google and Apple, and add the app's domain. `ACCOUNT_SECRET` is already set; don't change it, or saved account keys can no longer be opened. Redeploy afterwards.
5. Set `APP_URL` to the app's address (used in email links) and redeploy. The `send-reminders` schedule runs daily at 15:07 UTC; run it now with `vercel schedules invoke send-reminders`.

Server code is in `server/vault.js` and `server/account.js` (tested with an in-memory store in `tests/server.test.js` and `tests/account.test.js`). The e2e test drives sign-in with a stand-in for Clerk's browser script (`e2e/fakeClerk.js`).

## Export
- **Share PDF / Download PDF** builds a real letter-size PDF in the browser (jsPDF + html-to-image), with smart page breaks and page numbers. On phones it opens the share sheet, so you can attach it in Mail.
- **Print** uses print-optimized CSS.
- **Email** opens a pre-filled draft to the landlord or tenant.

## Sample data
On first load the app creates sample data, and photos are generated on the fly:
- Renter: **"Apt 4B - Move-In Day"** with 5 flagged pre-existing issues and time-stamped photos.
- Landlord: **Willow Court #12** (occupied, signed move-in baseline with 15 photos, ready for move-out) and **Harbor Lofts #3** (studio, waiting for its move-in baseline).

Use "Reset to sample data" under **Backup and proof** to start over.

## iPhone app (Capacitor)

The same web app, wrapped as a native iOS app in `ios/` (Capacitor 9, Swift Package Manager, no CocoaPods).

- **Build:** on a Mac with Xcode and Node 24+, run `npm install`, then `npm run ios` (builds the web app, copies it into the Xcode project and opens Xcode). Pick your team under Signing & Capabilities, then run on a phone or archive for the App Store. After web changes, `npm run ios:sync`.
- **App ID:** `com.moveproof.app` in `capacitor.config.json`; change it to one you own before the first App Store upload (and in Xcode's bundle identifier).
- **What differs in the app** (`src/lib/platform.js`): API calls and links people receive (signing links, calendar files) go to the public site (`VITE_PUBLIC_URL`, default moveout-inky.vercel.app); files are saved through the iOS share sheet (Save Image / Save Video / Save to Files) instead of downloads; no service worker; Google/Apple sign-in buttons are hidden (Google refuses sign-in inside app web views), so the app signs in with email.
- **Sign-in in the app** (`src/lib/clerkNative.js`): Clerk runs in its native mode (`standardBrowser: false`), with no cookies. Its client token goes in the Authorization header and is kept in the app's storage. Clerk's requests go out through iOS networking (CapacitorHttp), because Clerk refuses requests that carry both Origin and Authorization headers, and a web view always adds Origin. Native session tokens have no `azp` claim; `api/account.js` accepts those and still checks `azp` on browser tokens. Clerk's prebuilt screens don't load in this mode, so a step the app's form doesn't handle asks to finish it on the website. To try this mode in a browser, build with `VITE_CLERK_NATIVE_AUTH=1`; Clerk's servers then need requests without an Origin header.
- **Server:** `/api/backup`, `/api/account` and `/api/reminders` allow requests from the app's origin (`capacitor://localhost`) via `server/cors.js`, and account tokens from the app are accepted. 
- Camera, microphone and photo-library permission texts are in `ios/App/App/Info.plist`.

## Tests

```
npm test            # unit tests (Vitest): depreciation, state rules, interest, reminders, OpenTimestamps, remote signing, addresses, examples, lease terms, roommate split, i18n, cloud crypto and the server API
npm run test:e2e    # builds, serves and drives the main flows in mobile Chromium (needs Playwright)
```

## Run
```bash
npm install
npm run dev      # http://localhost:5173
npm run build && npm run preview
```
Stack: React 19 + Vite, Tailwind CSS v4, lucide-react, Geist typeface (bundled for offline use).
