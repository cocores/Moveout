import { useEffect, useRef } from 'react';
import Explain from './components/Explain';
import { buildReminders, notifyDue } from './lib/reminders';
import { fmtDate } from './lib/templates';
import { ArrowUpRight, BookOpen, Building2, Camera, ChevronRight, CircleHelp, Fingerprint, Info, KeyRound, Loader2, ShieldCheck, Stamp, UserRound } from 'lucide-react';
import { useStore, useRoute, go } from './lib/store';
import { Badge, Btn, Dot, SaveBadge, Wordmark, cx } from './components/ui';
import Settings from './Settings';
import About from './About';
import Login, { loginOpen } from './Login';
import { useSession } from './lib/session';
import Resources from './Resources';
import { setTimestampingEnabled, startAnchoring } from './lib/anchor';
import { autoBackup, syncReminders } from './lib/cloud';
import CameraRollPrompt from './components/CameraRoll';
import RenterHome from './renter/RenterHome';
import ApartmentSetup from './renter/ApartmentSetup';
import ApartmentDashboard from './renter/ApartmentDashboard';
import MoveInWalkthrough from './renter/MoveInWalkthrough';
import MoveOutMode from './renter/MoveOutMode';
import ConditionReport from './renter/ConditionReport';
import DisputeGenerator from './renter/DisputeGenerator';
import RoommateSplit from './renter/RoommateSplit';
import { setLang, t, tn, useLang } from './lib/i18n';
import RenterRooms from './renter/RoomsEditor';
import LandlordHome from './landlord/LandlordHome';
import UnitSetup from './landlord/UnitSetup';
import PriceBook from './landlord/PriceBook';
import UnitDashboard from './landlord/UnitDashboard';
import MoveInBaseline from './landlord/MoveInBaseline';
import MoveOutWalkthrough from './landlord/MoveOutWalkthrough';
import DeductionPacket from './landlord/DeductionPacket';
import LandlordRooms from './landlord/RoomsEditor';
import { SignRequestScreen, SignedReplyScreen } from './landlord/RemoteSign';
import { PacketRepliedScreen, PacketReplyScreen } from './landlord/TenantReply';
import MoveInReport from './landlord/MoveInReport';
import IssueLog from './components/IssueLog';
import { useApt } from './renter/hooks';
import { useUnit } from './landlord/hooks';

function RenterIssues({ apt }) {
  return <IssueLog role="renter" rec={apt} upd={useApt(apt.id)} back={`renter/${apt.id}`} />;
}

function LandlordIssues({ unit }) {
  return <IssueLog role="landlord" rec={unit} upd={useUnit(unit.id)} back={`landlord/${unit.id}`} />;
}

function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center bg-zinc-950 p-6 text-center text-zinc-100">
      <div>
        <h1 className="mb-2 text-xl font-semibold">{t('Page not found')}</h1>
        <p className="mb-5 text-zinc-400">{t('This page doesn’t exist. It may have been deleted.')}</p>
        <Btn onClick={() => go('')}>{t('Go home')}</Btn>
      </div>
    </main>
  );
}

function ModeRow({ icon: Icon, title, desc, meta, onClick }) {
  return (
    <button onClick={onClick} className="group flex w-full items-center gap-4 px-4 py-4 text-left transition active:bg-white/[0.04]">
      <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/[0.06] text-zinc-200 ring-1 ring-inset ring-white/[0.06]">
        <Icon size={20} strokeWidth={1.75} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-[15px] font-medium tracking-tight">{title}</div>
        <div className="text-sm leading-snug text-zinc-500">{desc}</div>
      </div>
      <div className="flex items-center gap-2 text-sm text-zinc-500">
        <span className="tabular">{meta}</span>
        <ChevronRight size={18} className="text-zinc-600" />
      </div>
    </button>
  );
}

const MODE_TONES = {
  lime: { card: 'bg-[color-mix(in_oklab,var(--brand)_12%,var(--color-zinc-900))] ring-[color-mix(in_oklab,var(--brand)_28%,transparent)]', tile: 'bg-[var(--brand)] text-[var(--brand-ink)]' },
  sky: { card: 'bg-[color-mix(in_oklab,var(--color-sky-400)_12%,var(--color-zinc-900))] ring-[color-mix(in_oklab,var(--color-sky-400)_28%,transparent)]', tile: 'bg-sky-400 text-zinc-950' },
};

function ModeCard({ icon: Icon, title, desc, meta, tone, onClick }) {
  const tc = MODE_TONES[tone];
  return (
    <button onClick={onClick} className={cx('press hover-wiggle group relative flex min-h-40 flex-col rounded-3xl p-4 text-left ring-1 ring-inset', tc.card)}>
      <div className="flex items-start justify-between">
        <span className={cx('wiggle-target grid h-12 w-12 place-items-center rounded-2xl shadow-lg', tc.tile)}>
          <Icon size={22} strokeWidth={2} />
        </span>
        <ArrowUpRight size={20} className="text-zinc-500 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
      </div>
      <div className="mt-auto pt-6">
        <div className="text-lg font-semibold tracking-tight">{title}</div>
        <div className="mt-0.5 text-[13px] leading-snug text-zinc-400">{desc}</div>
        {meta ? <div className="tabular mt-2 text-xs font-medium text-zinc-400">{meta}</div> : null}
      </div>
    </button>
  );
}

/** A feature label that explains itself when tapped. */
function ExplainChip({ icon: I, label, term }) {
  return (
    <Explain
      term={term}
      className="press flex items-center gap-1.5 rounded-full bg-white/[0.05] px-3 py-1.5 text-zinc-300 ring-1 ring-inset ring-white/[0.06]"
      trigger={
        <>
          <I size={14} className="text-[var(--brand)]" /> {label}
          <CircleHelp size={13} className="text-zinc-500" />
        </>
      }
    />
  );
}

function ComingUp({ state }) {
  const items = buildReminders(state).filter((r) => r.id !== 'backup').slice(0, 4);
  if (!items.length) return null;
  return (
    <div>
      <div className="mb-2 px-1 text-[13px] font-medium text-zinc-500">{t('Coming up')}</div>
      <div className="divide-y divide-white/[0.06] overflow-hidden rounded-2xl bg-zinc-900/70 ring-1 ring-inset ring-white/[0.06]">
        {items.map((r) => (
          <button key={r.id} onClick={() => go(r.to)} className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left transition active:bg-white/[0.04]">
            <Dot tone={r.tone} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[15px] font-medium tracking-tight">{r.title}</div>
              <div className="truncate text-sm text-zinc-500">{r.detail}</div>
            </div>
            {r.days != null && (
              <span className={`tabular shrink-0 text-sm ${r.days < 0 ? 'text-red-300' : r.days <= 7 ? 'text-amber-300' : 'text-zinc-500'}`}>
                {r.days < 0 ? t('{n}d late', { n: -r.days }) : r.days === 0 ? t('Today') : r.days <= 60 ? t('{n}d', { n: r.days }) : fmtDate(r.date)}
              </span>
            )}
            <ChevronRight size={18} className="shrink-0 text-zinc-600" />
          </button>
        ))}
      </div>
    </div>
  );
}

function Home() {
  const { state } = useStore();
  const lastBackup = state.settings?.lastBackupAt;
  const backupDue = !lastBackup || Date.now() - lastBackup > 7 * 864e5;
  const apt = state.renter.apartments.length;
  const units = state.landlord.units.length;
  const lang = useLang();
  const signedIn = !!useSession().email;
  return (
    <main className="min-h-dvh bg-zinc-950 px-5 pb-12 pt-[max(1.25rem,env(safe-area-inset-top))] text-zinc-100">
      <div className="mx-auto max-w-xl">
        <div className="flex h-12 items-center justify-between">
          <Wordmark />
          <div className="flex items-center gap-2">
            <button
              onClick={() => setLang(lang === 'es' ? 'en' : 'es')}
              lang={lang === 'es' ? 'en' : 'es'}
              className="min-h-11 rounded-full px-3 text-sm font-medium text-zinc-400 ring-1 ring-inset ring-white/10 active:text-zinc-200"
            >
              {lang === 'es' ? 'English' : 'Español'}
            </button>
            {signedIn ? (
              <button onClick={() => go('login')} aria-label={t('Account')} className="grid size-11 place-items-center rounded-full text-zinc-300 ring-1 ring-inset ring-white/10 active:bg-white/[0.06]">
                <UserRound size={18} />
              </button>
            ) : (
              <button onClick={() => go('login')} className="min-h-11 rounded-full bg-zinc-100 px-4 text-sm font-semibold text-zinc-950 active:opacity-80">
                {t('Sign in')}
              </button>
            )}
          </div>
        </div>

        <div className="pb-8 pt-10">
          <h1 className="text-[36px] font-semibold leading-[1.05] tracking-[-0.035em]">
            {t('Snap it at move‑in.')}
            <br />
            <span className="text-[var(--brand)]">{t('Get it back')}</span> <span className="text-zinc-500">{t('at move‑out.')}</span>
          </h1>
          <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-zinc-400">
            {t('Time-stamped move-in and move-out inspections that hold up when a security deposit is on the line.')}
          </p>
        </div>

        <div className="mb-2.5 px-1 text-[13px] font-medium text-zinc-500">{t('I’m a…')}</div>
        <div className="grid grid-cols-2 gap-3">
          <ModeCard icon={KeyRound} tone="lime" title={t('Renter')} desc={t('Protect your deposit.')} meta={apt ? (state.renter.apartments.every((a) => a.sample) ? t('Sample') : tn(apt, '{n} place', '{n} places')) : ''} onClick={() => go('renter')} />
          <ModeCard icon={Building2} tone="sky" title={t('Landlord')} desc={t('Inspect and itemize.')} meta={units ? (state.landlord.units.every((u) => u.sample) ? t('Sample') : tn(units, '{n} unit', '{n} units')) : ''} onClick={() => go('landlord')} />
        </div>

        <ul className="mt-6 flex flex-wrap gap-2 text-[13px]">
          {[
            [Camera, 'Stamped photos', 'stamp'],
            [Fingerprint, 'SHA-256 fingerprints', 'fingerprint'],
            [Stamp, 'Bitcoin timestamps', 'timestamp'],
          ].map(([I, label, term]) => (
            <li key={label}>
              <ExplainChip icon={I} label={t(label)} term={term} />
            </li>
          ))}
        </ul>

        <div className="mt-8 [&:empty]:hidden">
          <ComingUp state={state} />
        </div>

        <div className="mt-8 divide-y divide-white/[0.06] overflow-hidden rounded-2xl bg-zinc-900/70 ring-1 ring-inset ring-white/[0.06]">
          <ModeRow icon={BookOpen} title={t('Resources')} desc={t('Deposit law by state, guides and letters.')} meta="" onClick={() => go('resources/renter/_/home')} />
          <ModeRow
            icon={ShieldCheck}
            title={t('Settings')}
            desc={lastBackup ? t('Backup, timestamps, appearance, language.') : t('Photos live only on this phone. Save a backup.')}
            meta={backupDue ? <Badge tone="issue">{t('Backup due')}</Badge> : ''}
            onClick={() => go('settings')}
          />
          <ModeRow icon={Info} title={t('About')} desc={t('How the proof works, your data, credits.')} meta="" onClick={() => go('about')} />
        </div>

        <div className="mt-6 px-1">
          <SaveBadge />
        </div>
      </div>
    </main>
  );
}

export default function App() {
  const lang = useLang();
  return (
    <>
      <Routes key={lang} />
      <CameraRollPrompt />
    </>
  );
}

// Steps of Clerk's sign-in form change the hash (e.g. #/create, #/factor-one); these also arrive on a fresh load,
// such as returning from Google. Other unknown addresses stay on the login screen while it's open (see Login.jsx).
const CLERK_STEPS = new Set(['create', 'factor-one', 'factor-two', 'client-trust', 'sso-callback', 'verify', 'continue', 'choose', 'reset-password', 'reset-password-success', 'tasks']);

function Routes() {
  const { state } = useStore();
  const welcomed = useSession().welcomed;
  const r = useRoute();
  const ready = !!state;
  const stateRef = useRef(state);
  stateRef.current = state;
  const timestamping = state?.settings?.timestamping !== false;

  useEffect(() => {
    setTimestampingEnabled(timestamping);
  }, [timestamping]);

  useEffect(() => {
    if (!ready) return;
    const stop = startAnchoring();
    notifyDue(stateRef.current).catch(() => {});
    // Ask the browser not to evict photos once the user has started capturing evidence.
    const protect = () => navigator.storage?.persist?.().catch(() => {});
    window.addEventListener('ds:photo-added', protect, { once: true });
    // Cloud backup and server reminders, when turned on: when the app goes to the background, and every 30 minutes.
    const sync = () => {
      autoBackup(stateRef.current).catch(() => {});
      syncReminders(stateRef.current).catch(() => {});
    };
    const onHide = () => document.visibilityState === 'hidden' && sync();
    document.addEventListener('visibilitychange', onHide);
    const timer = setInterval(sync, 30 * 60 * 1000);
    const first = setTimeout(sync, 10000);
    return () => {
      stop();
      window.removeEventListener('ds:photo-added', protect);
      document.removeEventListener('visibilitychange', onHide);
      clearInterval(timer);
      clearTimeout(first);
    };
  }, [ready]);

  if (!state)
    return (
      <div className="grid min-h-dvh place-items-center bg-zinc-950 text-zinc-400">
        <div className="flex items-center gap-3 text-sm">
          <Loader2 size={16} className="animate-spin" /> {t('Preparing sample data…')}
        </div>
      </div>
    );

  const [mode, a, b, c] = r;
  if (!mode) return welcomed ? <Home /> : <Login />;
  if (mode === 'login' || CLERK_STEPS.has(mode)) return <Login />;
  if (mode === 'settings') return <Settings />;
  if (mode === 'about') return <About />;
  if (mode === 'resources') return <Resources key={c || 'general'} role={a} stateParam={b} contextId={c} />;
  if (mode === 'sign' && a) return <SignRequestScreen data={a} />;
  if (mode === 'signed' && a) return <SignedReplyScreen data={a} />;
  if (mode === 'reply' && a) return <PacketReplyScreen data={a} />;
  if (mode === 'replied' && a) return <PacketRepliedScreen data={a} />;

  if (mode === 'renter') {
    if (!a) return <RenterHome />;
    if (a === 'new') return <ApartmentSetup />;
    const apt = state.renter.apartments.find((x) => x.id === a);
    if (!apt) return <NotFound />;
    if (!b) return <ApartmentDashboard apt={apt} />;
    if (b === 'edit') return <ApartmentSetup apt={apt} />;
    if (b === 'movein') return <MoveInWalkthrough apt={apt} />;
    if (b === 'moveout') return <MoveOutMode apt={apt} />;
    if (b === 'report') return <ConditionReport apt={apt} kind={c === 'moveout' ? 'moveout' : 'movein'} />;
    if (b === 'rooms') return <RenterRooms apt={apt} />;
    if (b === 'dispute') return <DisputeGenerator apt={apt} itemId={c} />;
    if (b === 'issues') return <RenterIssues apt={apt} />;
    if (b === 'split') return <RoommateSplit apt={apt} />;
  }

  if (mode === 'landlord') {
    if (!a) return <LandlordHome />;
    if (a === 'new') return <UnitSetup />;
    if (a === 'pricebook') return <PriceBook />;
    const unit = state.landlord.units.find((x) => x.id === a);
    if (!unit) return <NotFound />;
    if (!b) return <UnitDashboard unit={unit} />;
    if (b === 'edit') return <UnitSetup unit={unit} />;
    if (b === 'baseline') return <MoveInBaseline unit={unit} />;
    if (b === 'moveout') return <MoveOutWalkthrough unit={unit} />;
    if (b === 'packet') return <DeductionPacket unit={unit} />;
    if (b === 'rooms') return <LandlordRooms unit={unit} />;
    if (b === 'report') return <MoveInReport unit={unit} />;
    if (b === 'issues') return <LandlordIssues unit={unit} />;
  }

  return loginOpen() ? <Login /> : <NotFound />;
}
