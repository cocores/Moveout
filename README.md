# Deposit Shield

A mobile-first app for move-in and move-out inspections, with two modes:

- **Renter mode ("Cover Your Assets")**: a guided walkthrough of 6 rooms that highlights "Landlord Trap" items. Each item gets one tap: `Looks Good` or `Pre-Existing Issue`. Tapping Pre-Existing Issue opens the camera right away, then you add 1–3 photos, 1-tap issue tags and a voice-to-text note. Move-Out "Clean Exit" mode lists everything flagged at move-in and walks you through "left clean" proof photos. The app builds Move-In and Move-Out Condition Reports and a 1-page **Dispute Deduction** rebuttal.
- **Landlord mode**: set up a unit from a Studio, 1BR/1BA or 2BR/2BA template. Take move-in baseline photos and get the tenant to sign on screen. The move-out walkthrough has swipeable rooms with `Mark Room OK`, `Damaged` and `Missing`. Each flagged item opens a bottom sheet with the move-in photo next to a live camera button. Costs fill in automatically from an editable Price Book. The app then builds an **Itemized Disposition of Security Deposit**: deposit − deductions = refund due (or balance owed), with side-by-side photos and the state refund deadline.

## Proof & tamper-evidence
Every photo is shrunk, then the date, exact time (with time zone), unit address, item label and photo ID are written into the image pixels. The app records a SHA-256 fingerprint of each final image. Reports list each photo's fingerprint plus a fingerprint of the whole report.

## Offline
All app data autosaves to `localStorage`, and photos are kept in IndexedDB. Nothing is uploaded. A service worker caches the app shell in production builds.

## Export
- **PDF / Print** uses print-optimized CSS (choose "Save as PDF").
- **Share / Download** creates a self-contained HTML packet with all photos embedded. It uses the Web Share API on phones.
- **Email** opens a pre-filled draft to the landlord or tenant.

## Sample data
On first load the app creates sample data, and photos are generated on the fly:
- Renter: **"Apt 4B - Move-In Day"** with 5 flagged pre-existing issues and time-stamped photos.
- Landlord: **Willow Court #12** (occupied, signed move-in baseline with 15 photos, ready for move-out) and **Harbor Lofts #3** (studio, waiting for its move-in baseline).

Use "Reset to sample data" on the home screen to start over.

## Run
```bash
npm install
npm run dev      # http://localhost:5173
npm run build && npm run preview
```
Stack: React 19 + Vite, Tailwind CSS v4, lucide-react, Geist typeface (bundled for offline use).
