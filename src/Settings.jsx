import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, CalendarPlus, Download, HardDrive, Images, Info, Loader2, Monitor, Moon, RefreshCw, RotateCcw, Sun, Upload } from 'lucide-react';
import { go, useStore } from './lib/store';
import { ActionRow, Badge, Btn, Group, Row, Screen, Segmented, cx } from './components/ui';
import { version } from '../package.json';
import { getThemePref, setThemePref } from './lib/theme';
import { setLang, t, tn, useLang } from './lib/i18n';
import { AccountGroup, CloudBackupGroup, EmailRemindersGroup } from './components/CloudSettings';
import { saveToRollEnabled, setSaveToRoll } from './lib/cameraRoll';
import { buildIcs, buildReminders, notifyDue } from './lib/reminders';
import { downloadFile } from './lib/exporter';
import { buildBackup, readBackup, restoreBackup } from './lib/backup';
import { shareOrDownloadFile } from './lib/exporter';
import { getAllPhotos } from './lib/photos';
import { DOC_KINDS } from './lib/documents';
import { runAnchors, setTimestampingEnabled } from './lib/anchor';
import Explain from './components/Explain';
import { fmtStamp } from './lib/templates';
import { appBase } from './lib/platform';

const mb = (n) => {
  const m = n / 1024 / 1024;
  if (m < 1) return `${Math.max(1, Math.round(n / 1024))} KB`;
  if (m < 1024) return `${m.toFixed(1)} MB`;
  return `${(m / 1024).toFixed(m < 10240 ? 1 : 0)} GB`;
};

function Toggle({ on, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className="grid h-12 w-14 shrink-0 place-items-center"
    >
      <span className={cx('relative h-7 w-12 rounded-full transition-colors', on ? 'bg-emerald-400' : 'bg-zinc-700')}>
        <span className={cx('absolute top-0.5 h-6 w-6 rounded-full bg-[#fff] shadow transition-all', on ? 'left-[22px]' : 'left-0.5')} />
      </span>
    </button>
  );
}

export default function Settings() {
  const { state, update, replaceState, resetDemo } = useStore();
  const settings = state.settings || {};
  const timestamping = settings.timestamping !== false;
  const [storage, setStorage] = useState(null);
  const [counts, setCounts] = useState(null);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const fileInput = useRef(null);
  const [theme, setTheme] = useState(getThemePref);
  const lang = useLang();
  const [roll, setRoll] = useState(saveToRollEnabled);

  const refresh = useCallback(async () => {
    const photos = (await getAllPhotos()).filter((p) => !DOC_KINDS.includes(p.kind));
    setCounts({
      total: photos.length,
      confirmed: photos.filter((p) => p.ots?.status === 'confirmed').length,
      pending: photos.filter((p) => p.ots?.status === 'pending').length,
      waiting: photos.filter((p) => !p.ots).length,
      imported: photos.filter((p) => p.origin === 'imported').length,
    });
    if (navigator.storage?.estimate) {
      const est = await navigator.storage.estimate();
      const persisted = navigator.storage.persisted ? await navigator.storage.persisted() : false;
      setStorage({ usage: est.usage || 0, quota: est.quota || 0, persisted });
    }
  }, []);

  useEffect(() => {
    refresh();
    window.addEventListener('ds:anchors-updated', refresh);
    return () => window.removeEventListener('ds:anchors-updated', refresh);
  }, [refresh]);

  const backup = async () => {
    setBusy('backup');
    setMsg('');
    try {
      const { file, photoCount } = await buildBackup(state);
      const r = await shareOrDownloadFile(file, 'Move Proof backup');
      if (r !== 'cancelled') {
        update((s) => (s.settings = { ...(s.settings || {}), lastBackupAt: Date.now() }));
        setMsg(
          tn(
            photoCount,
            'Backup saved: {n} photo, {size}. Keep it somewhere other than this phone, like email, iCloud or Google Drive.',
            'Backup saved: {n} photos, {size}. Keep it somewhere other than this phone, like email, iCloud or Google Drive.',
            { size: mb(file.size) },
          ),
        );
      }
    } catch (e) {
      setMsg(t('Backup failed: {error}', { error: e.message }));
    } finally {
      setBusy('');
    }
  };

  const restore = async (file) => {
    setMsg('');
    try {
      const data = await readBackup(file);
      const ok = confirm(
        (data.exportedAt ? t('Restore this backup from {when}?', { when: fmtStamp(data.exportedAt) }) : t('Restore this backup?')) +
          '\n\n' +
          tn(
            data.photos.length,
            'It has {n} photo. Everything currently on this device will be replaced.',
            'It has {n} photos. Everything currently on this device will be replaced.',
          ),
      );
      if (!ok) return;
      setBusy('restore');
      await restoreBackup(data);
      replaceState(data.state);
      setMsg(tn(data.photos.length, 'Restored {n} photo.', 'Restored {n} photos.'));
      refresh();
    } catch (e) {
      setMsg(e.message);
    } finally {
      setBusy('');
    }
  };

  const persist = async () => {
    const granted = await navigator.storage?.persist?.();
    setMsg(
      granted
        ? t('This browser will keep your data unless you delete it yourself.')
        : t('The browser declined. Add the app to your home screen and try again, and keep regular backups.'),
    );
    refresh();
  };

  const checkNow = async () => {
    setBusy('anchor');
    setMsg('');
    const r = await runAnchors({ force: true });
    setBusy('');
    if (r.skipped) setMsg(r.offline ? t('You’re offline. Timestamps will be added when you reconnect.') : t('Timestamping is turned off.'));
    else
      setMsg(
        r.failed
          ? t('Checked: {stamped} newly timestamped, {confirmed} newly confirmed in Bitcoin, {failed} couldn’t reach the service.', {
              stamped: r.stamped,
              confirmed: r.confirmed,
              failed: r.failed,
            })
          : t('Checked: {stamped} newly timestamped, {confirmed} newly confirmed in Bitcoin.', { stamped: r.stamped, confirmed: r.confirmed }),
      );
    refresh();
  };

  const lastBackup = settings.lastBackupAt;
  const stale = !lastBackup || Date.now() - lastBackup > 7 * 864e5;

  return (
    <Screen title={t('Settings')} back="">
      {msg && (
        <div className="mb-6 rounded-xl bg-white/[0.04] px-4 py-3 text-sm text-zinc-300 ring-1 ring-inset ring-white/[0.06]" role="status">
          {msg}
        </div>
      )}

      <Group title={t('Appearance')}>
        <div className="p-1">
          <Segmented
            value={theme}
            onChange={(v) => {
              setTheme(v);
              setThemePref(v);
            }}
            options={[
              { value: 'system', label: t('System'), icon: Monitor },
              { value: 'light', label: t('Light'), icon: Sun },
              { value: 'dark', label: t('Dark'), icon: Moon },
            ]}
          />
        </div>
      </Group>

      <Group title={t('Camera roll')}>
        <Row>
          <Images size={16} className="shrink-0 text-zinc-400" />
          <div className="min-w-0 flex-1">
            <div className="text-[15px] font-medium tracking-tight">{t('Also save to camera roll')}</div>
            <div className="text-sm leading-snug text-zinc-500">
              {t(
                'New photos and videos get a “Save to camera roll” button that opens the share sheet (choose Save Image or Save Video). Where that isn’t available, they’re downloaded. The saved copies keep the date and address stamp.',
              )}
            </div>
          </div>
          <Toggle
            on={roll}
            label={t('Also save to camera roll')}
            onChange={(v) => {
              setSaveToRoll(v);
              setRoll(v);
            }}
          />
        </Row>
      </Group>

      <Group title="Language · Idioma">
        <div className="p-1">
          <Segmented
            value={lang}
            onChange={setLang}
            options={[
              { value: 'en', label: 'English' },
              { value: 'es', label: 'Español' },
            ]}
          />
        </div>
        <p className="px-4 pb-3 pt-1 text-xs leading-relaxed text-zinc-500">
          {t('Reports, packets and letters stay in English, because they go to the other side or a US court.')}
        </p>
      </Group>

      <Group title={t('Reminders')}>
        <Row>
          <Bell size={16} className="shrink-0 text-zinc-400" />
          <div className="min-w-0 flex-1">
            <div className="text-[15px] font-medium tracking-tight">{t('Deadline notifications')}</div>
            <div className="text-sm leading-snug text-zinc-500">
              {typeof Notification === 'undefined'
                ? t('Not supported in this browser. Add deadlines to your calendar instead.')
                : t('Alerts when a deposit deadline is 3 days away, shown when you open the app.')}
            </div>
          </div>
          <Toggle
            label={t('Deadline notifications')}
            on={!!settings.notifications}
            onChange={async (v) => {
              if (v && typeof Notification !== 'undefined' && Notification.permission !== 'granted') {
                const p = await Notification.requestPermission();
                if (p !== 'granted') return setMsg(t('Notifications are blocked for this site. Allow them in your browser settings.'));
              }
              update((s) => (s.settings = { ...(s.settings || {}), notifications: v }));
              if (v) notifyDue({ ...state, settings: { ...settings, notifications: true } });
            }}
          />
        </Row>
        <Row
          onClick={() => {
            const rs = buildReminders(state).filter((r) => r.date && r.calendar);
            if (!rs.length) return setMsg(t('No dated deadlines yet. They appear once a move-out date or lease end is set.'));
            const url = appBase();
            downloadFile(new File([buildIcs(rs, url)], 'move-proof-deadlines.ics', { type: 'text/calendar' }));
            setMsg(
              tn(
                rs.length,
                'Calendar file saved with {n} deadline. Open it to add them to your calendar, with an alert 3 days before each.',
                'Calendar file saved with {n} deadlines. Open it to add them to your calendar, with an alert 3 days before each.',
              ),
            );
          }}
        >
          <CalendarPlus size={16} className="shrink-0 text-zinc-400" />
          <span className="flex-1 text-sm">{t('Add deadlines to calendar')}</span>
        </Row>
      </Group>

      <AccountGroup />

      <EmailRemindersGroup />

      <CloudBackupGroup />

      <Group title={t('Backup')}>
        <Row>
          <div className="min-w-0 flex-1">
            <div className="text-[15px] font-medium tracking-tight">{t('Back up everything')}</div>
            <div className="text-sm text-zinc-500">
              {lastBackup ? t('Last backup {when}', { when: fmtStamp(lastBackup) }) : t('No backup yet')}
              {counts ? ` · ${tn(counts.total, '{n} photo', '{n} photos')}` : ''}
            </div>
          </div>
          {stale && <Badge tone="issue">{t('Due')}</Badge>}
        </Row>
        <div className="grid grid-cols-2 gap-2 p-3">
          <Btn icon={busy === 'backup' ? Loader2 : Download} onClick={backup} disabled={!!busy}>
            {t('Save backup')}
          </Btn>
          <Btn variant="secondary" icon={busy === 'restore' ? Loader2 : Upload} onClick={() => fileInput.current?.click()} disabled={!!busy}>
            {t('Restore')}
          </Btn>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) restore(f);
            }}
          />
        </div>
      </Group>
      <p className="-mt-4 mb-6 px-1 text-xs leading-relaxed text-zinc-500">
        {t(
          'Your apartments, units and every photo with its proof live only on this phone. A backup is one file you can keep in email or cloud storage and restore on any device.',
        )}
      </p>

      <Group title={t('Address suggestions')}>
        <Row>
          <div className="min-w-0 flex-1">
            <div className="text-[15px] font-medium tracking-tight">{t('Suggest and check addresses on the map')}</div>
            <div className="text-sm leading-snug text-zinc-500">
              {t(
                'Sends what you type in address fields to Photon, a free OpenStreetMap search service, and nothing else. Off: suggestions come only from addresses saved in this app.',
              )}
            </div>
          </div>
          <Toggle
            label={t('Address suggestions')}
            on={settings.addressLookup !== false}
            onChange={(v) => update((s) => (s.settings = { ...(s.settings || {}), addressLookup: v }))}
          />
        </Row>
      </Group>

      <Group title={t('Independent timestamps')} action={<Explain term="timestamp" label={t('What’s this?')} />}>
        <Row>
          <div className="min-w-0 flex-1">
            <div className="text-[15px] font-medium tracking-tight">{t('Timestamp photos with OpenTimestamps')}</div>
            <div className="text-sm leading-snug text-zinc-500">{t('Proves when each photo existed without trusting this phone’s clock.')}</div>
          </div>
          <Toggle
            label={t('Independent timestamps')}
            on={timestamping}
            onChange={(v) => {
              update((s) => (s.settings = { ...(s.settings || {}), timestamping: v }));
              setTimestampingEnabled(v);
              if (v) runAnchors().then(refresh);
            }}
          />
        </Row>
        {counts && (
          <div className="grid grid-cols-3 divide-x divide-white/[0.06] py-3">
            {[
              [counts.confirmed, t('In Bitcoin')],
              [counts.pending, t('Submitted')],
              [counts.waiting, t('Waiting')],
            ].map(([v, l]) => (
              <div key={l} className="px-4">
                <div className="tabular text-lg font-semibold tracking-tight">{v}</div>
                <div className="text-xs text-zinc-500">{l}</div>
              </div>
            ))}
          </div>
        )}
        <Row onClick={busy ? undefined : checkNow}>
          {busy === 'anchor' ? <Loader2 size={16} className="animate-spin text-zinc-400" /> : <RefreshCw size={16} className="text-zinc-400" />}
          <span className="flex-1 text-sm">{t('Check now')}</span>
        </Row>
      </Group>
      <p className="-mt-4 mb-6 px-1 text-xs leading-relaxed text-zinc-500">
        {t(
          'Only a 64-character fingerprint of each photo is sent to the public OpenTimestamps calendars, never the photo itself. Open any photo to save the original and its .ots proof file, which anyone can check with the free OpenTimestamps verifier.',
        )}
        {counts?.imported
          ? ' ' +
            tn(
              counts.imported,
              '{n} photo was imported from the library and labeled as such.',
              '{n} photos were imported from the library and labeled as such.',
            )
          : ''}
      </p>

      {storage && (
        <Group title={t('Storage on this device')}>
          <Row>
            <HardDrive size={16} className="text-zinc-400" />
            <div className="min-w-0 flex-1">
              <div className="text-sm">
                {storage.quota
                  ? t('{used} used of {total} available', { used: mb(storage.usage), total: mb(storage.quota) })
                  : t('{used} used', { used: mb(storage.usage) })}
              </div>
              <div className="text-xs text-zinc-500">
                {storage.persisted ? t('Protected from automatic cleanup') : t('The browser may clear this if the phone runs low on space')}
              </div>
            </div>
            {storage.persisted ? (
              <Badge tone="good">{t('Protected')}</Badge>
            ) : (
              <Btn variant="secondary" className="px-3 text-sm" onClick={persist}>
                {t('Protect')}
              </Btn>
            )}
          </Row>
        </Group>
      )}

      <Group>
        <ActionRow icon={Info} label={t('About Move Proof')} sub={t('Version {v}', { v: version })} onClick={() => go('about')} />
      </Group>

      <button
        onClick={() => confirm(t('Erase all data on this device and reload the sample apartments?')) && resetDemo().then(refresh)}
        className="inline-flex min-h-12 items-center gap-2 text-sm text-zinc-500 active:text-zinc-300"
      >
        <RotateCcw size={14} /> {t('Reset to sample data')}
      </button>
    </Screen>
  );
}
