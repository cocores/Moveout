// Upcoming deadlines and to-dos across apartments and units, for the Home screen, calendar export and notifications.
import { addDays, fmtDate, todayISO } from './templates';
import { lawFor, stateDeadline } from './stateLaws';
import { stateFromAddress } from './address';
import { t, tn } from './i18n';

/** Whole calendar days from today to the date (0 = due today, negative = overdue). */
const daysUntil = (iso) => Math.round((new Date(iso + 'T12:00:00') - new Date(todayISO() + 'T12:00:00')) / 864e5);

export function landlordDeadline(unit) {
  if (!unit.moveOut?.date) return null;
  const law = lawFor(unit.state || stateFromAddress(unit.address));
  return law ? stateDeadline(unit.moveOut.date, { ...law, days: unit.refundDays || law.days }) : addDays(unit.moveOut.date, unit.refundDays || 30);
}

function renterDeadline(apt) {
  if (!apt.moveOut?.date) return null;
  const law = lawFor(apt.state || stateFromAddress(apt.address));
  return law ? stateDeadline(apt.moveOut.date, law) : addDays(apt.moveOut.date, 30);
}

/** Returns reminders sorted by urgency: {id, title, detail, date?, days?, tone, to}. */
export function buildReminders(state) {
  const out = [];
  const push = (r) => out.push({ ...r, days: r.date ? daysUntil(r.date) : null });

  for (const u of state.landlord.units) {
    const deadline = landlordDeadline(u);
    if (deadline && !u.moveOut.packetSentAt)
      push({
        id: `ll-refund-${u.id}`,
        title: t('Send deposit disposition · {name}', { name: u.name }),
        detail: t('To {tenant}, due {date}', { tenant: u.tenantName, date: fmtDate(deadline) }),
        date: deadline,
        to: `landlord/${u.id}/packet`,
        calendar: true,
      });
    if (!u.moveInSignoff && u.leaseStart)
      push({ id: `ll-base-${u.id}`, title: t('Move-in baseline · {name}', { name: u.name }), detail: t('Photograph the unit and get the tenant’s signature'), date: u.leaseStart, to: `landlord/${u.id}/baseline` });
    if (u.moveInSignoff && !u.moveOut.date && u.leaseEnd && daysUntil(u.leaseEnd) <= 45)
      push({
        id: `ll-end-${u.id}`,
        title: t('Lease ends · {name}', { name: u.name }),
        detail: t('Plan the move-out walkthrough with {tenant}', { tenant: u.tenantName }),
        date: u.leaseEnd,
        to: `landlord/${u.id}`,
        calendar: true,
      });
  }

  for (const a of state.renter.apartments) {
    if (a.moveIn.completedAt && !a.moveIn.sentAt)
      push({ id: `r-send-${a.id}`, title: t('Send move-in report · {name}', { name: a.nickname }), detail: t('Starts your dated paper trail'), to: `renter/${a.id}/report/movein` });
    const due = renterDeadline(a);
    if (due && !a.depositReturnedAt) {
      const law = lawFor(a.state || stateFromAddress(a.address));
      push({
        id: `r-deposit-${a.id}`,
        title: daysUntil(due) < 0 ? t('Deposit overdue · {name}', { name: a.nickname }) : t('Deposit due back · {name}', { name: a.nickname }),
        detail: law
          ? t('{state} law: deposit or itemized list due {date}', { state: law.name, date: fmtDate(due) })
          : t('deposit or itemized list due {date}', { date: fmtDate(due) }),
        date: due,
        to: daysUntil(due) < 0 ? `renter/${a.id}/dispute` : `renter/${a.id}/moveout`,
        calendar: true,
      });
    }
  }

  const lb = state.settings?.lastBackupAt;
  if (!lb || Date.now() - lb > 7 * 864e5) out.push({ id: 'backup', title: t('Back up your photos'), detail: lb ? t('Last backup over a week ago') : t('Photos live only on this phone'), to: 'settings', days: null });

  for (const r of out) r.tone = r.days == null ? 'idle' : r.days < 0 ? 'danger' : r.days <= 7 ? 'issue' : 'good';
  return out.sort((x, y) => (x.days ?? 999) - (y.days ?? 999));
}

/* ---------------- Calendar (.ics) ---------------- */

const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/[;,]/g, (c) => '\\' + c).replace(/\n/g, '\\n');
const ymd = (iso) => iso.replaceAll('-', '');

export function buildIcs(reminders, appUrl) {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const events = reminders
    .filter((r) => r.date && r.calendar)
    .map((r) =>
      [
        'BEGIN:VEVENT',
        `UID:${r.id}@move-proof`,
        `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${ymd(r.date)}`,
        `DTEND;VALUE=DATE:${ymd(addDays(r.date, 1))}`,
        `SUMMARY:${esc(r.title)}`,
        `DESCRIPTION:${esc(`${r.detail}${appUrl ? `\n${appUrl}#/${r.to}` : ''}`)}`,
        'BEGIN:VALARM',
        'TRIGGER:-P3D',
        'ACTION:DISPLAY',
        `DESCRIPTION:${esc(r.title)}`,
        'END:VALARM',
        'END:VEVENT',
      ].join('\r\n')
    );
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Move Proof//EN', 'CALSCALE:GREGORIAN', ...events, 'END:VCALENDAR', ''].join('\r\n');
}

/* ---------------- Notifications (shown when the app is opened) ---------------- */

const NOTIFIED_KEY = 'ds-notified';

/** Show a system notification for deadlines within 3 days, at most once per reminder per day. */
export async function notifyDue(state) {
  if (!state.settings?.notifications || typeof Notification === 'undefined' || Notification.permission !== 'granted') return 0;
  let seen = {};
  try {
    seen = JSON.parse(localStorage.getItem(NOTIFIED_KEY) || '{}');
  } catch {
    /* ignore */
  }
  const today = todayISO();
  const due = buildReminders(state).filter((r) => r.days != null && r.days <= 3 && seen[r.id] !== today);
  if (!due.length) return 0;
  const reg = await navigator.serviceWorker?.getRegistration?.().catch(() => null);
  for (const r of due) {
    const body = `${r.detail} · ${r.days < 0 ? tn(-r.days, '{n} day late', '{n} days late') : r.days === 0 ? t('today') : tn(r.days, '{n} day left', '{n} days left')}`;
    if (reg?.showNotification) await reg.showNotification(r.title, { body, tag: r.id, data: { to: r.to } });
    else new Notification(r.title, { body, tag: r.id });
    seen[r.id] = today;
  }
  // Keep only today's entries so the record doesn't grow forever.
  localStorage.setItem(NOTIFIED_KEY, JSON.stringify(Object.fromEntries(Object.entries(seen).filter(([, d]) => d === today))));
  return due.length;
}
