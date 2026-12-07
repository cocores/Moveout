import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, HardDrive, Loader2, RefreshCw, RotateCcw, Upload } from 'lucide-react';
import { useStore } from './lib/store';
import { Badge, Btn, Group, Row, Screen, cx } from './components/ui';
import { buildBackup, readBackup, restoreBackup } from './lib/backup';
import { shareOrDownloadFile } from './lib/exporter';
import { getAllPhotos } from './lib/photos';
import { runAnchors, setTimestampingEnabled } from './lib/anchor';
import { fmtStamp } from './lib/templates';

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
        <span className={cx('absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all', on ? 'left-[22px]' : 'left-0.5')} />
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

  const refresh = useCallback(async () => {
    const photos = await getAllPhotos();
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
      const r = await shareOrDownloadFile(file, 'Deposit Shield backup');
      if (r !== 'cancelled') {
        update((s) => (s.settings = { ...(s.settings || {}), lastBackupAt: Date.now() }));
        setMsg(`Backup saved: ${photoCount} photos, ${mb(file.size)}. Keep it somewhere other than this phone, like email, iCloud or Google Drive.`);
      }
    } catch (e) {
      setMsg(`Backup failed: ${e.message}`);
    } finally {
      setBusy('');
    }
  };

  const restore = async (file) => {
    setMsg('');
    try {
      const data = await readBackup(file);
      const ok = confirm(
        `Restore this backup${data.exportedAt ? ` from ${fmtStamp(data.exportedAt)}` : ''}?\n\nIt has ${data.photos.length} photos. Everything currently on this device will be replaced.`
      );
      if (!ok) return;
      setBusy('restore');
      await restoreBackup(data);
      replaceState(data.state);
      setMsg(`Restored ${data.photos.length} photos.`);
      refresh();
    } catch (e) {
      setMsg(e.message);
    } finally {
      setBusy('');
    }
  };

  const persist = async () => {
    const granted = await navigator.storage?.persist?.();
    setMsg(granted ? 'This browser will keep your data unless you delete it yourself.' : 'The browser declined. Add the app to your home screen and try again, and keep regular backups.');
    refresh();
  };

  const checkNow = async () => {
    setBusy('anchor');
    setMsg('');
    const r = await runAnchors({ force: true });
    setBusy('');
    if (r.skipped) setMsg(r.offline ? 'You’re offline. Timestamps will be added when you reconnect.' : 'Timestamping is turned off.');
    else setMsg(`Checked: ${r.stamped} newly timestamped, ${r.confirmed} newly confirmed in Bitcoin${r.failed ? `, ${r.failed} couldn’t reach the service` : ''}.`);
    refresh();
  };

  const lastBackup = settings.lastBackupAt;
  const stale = !lastBackup || Date.now() - lastBackup > 7 * 864e5;

  return (
    <Screen title="Backup and proof" back="">
      {msg && (
        <div className="mb-6 rounded-xl bg-white/[0.04] px-4 py-3 text-sm text-zinc-300 ring-1 ring-inset ring-white/[0.06]" role="status">
          {msg}
        </div>
      )}

      <Group title="Backup">
        <Row>
          <div className="min-w-0 flex-1">
            <div className="text-[15px] font-medium tracking-tight">Back up everything</div>
            <div className="text-sm text-zinc-500">
              {lastBackup ? `Last backup ${fmtStamp(lastBackup)}` : 'No backup yet'}
              {counts ? ` · ${counts.total} photos` : ''}
            </div>
          </div>
          {stale && <Badge tone="issue">Due</Badge>}
        </Row>
        <div className="grid grid-cols-2 gap-2 p-3">
          <Btn icon={busy === 'backup' ? Loader2 : Download} onClick={backup} disabled={!!busy}>
            Save backup
          </Btn>
          <Btn variant="secondary" icon={busy === 'restore' ? Loader2 : Upload} onClick={() => fileInput.current?.click()} disabled={!!busy}>
            Restore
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
        Your apartments, units and every photo with its proof live only on this phone. A backup is one file you can keep in email or cloud storage and
        restore on any device.
      </p>

      <Group title="Independent timestamps">
        <Row>
          <div className="min-w-0 flex-1">
            <div className="text-[15px] font-medium tracking-tight">Timestamp photos with OpenTimestamps</div>
            <div className="text-sm leading-snug text-zinc-500">Proves when each photo existed without trusting this phone’s clock.</div>
          </div>
          <Toggle
            label="Independent timestamps"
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
              [counts.confirmed, 'In Bitcoin'],
              [counts.pending, 'Submitted'],
              [counts.waiting, 'Waiting'],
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
          <span className="flex-1 text-sm">Check now</span>
        </Row>
      </Group>
      <p className="-mt-4 mb-6 px-1 text-xs leading-relaxed text-zinc-500">
        Only a 64-character fingerprint of each photo is sent to the public OpenTimestamps calendars, never the photo itself. Open any photo to save the
        original and its .ots proof file, which anyone can check with the free OpenTimestamps verifier.
        {counts?.imported ? ` ${counts.imported} photo${counts.imported > 1 ? 's were' : ' was'} imported from the library and labeled as such.` : ''}
      </p>

      {storage && (
        <Group title="Storage on this device">
          <Row>
            <HardDrive size={16} className="text-zinc-400" />
            <div className="min-w-0 flex-1">
              <div className="text-sm">
                {mb(storage.usage)} used{storage.quota ? ` of ${mb(storage.quota)} available` : ''}
              </div>
              <div className="text-xs text-zinc-500">{storage.persisted ? 'Protected from automatic cleanup' : 'The browser may clear this if the phone runs low on space'}</div>
            </div>
            {storage.persisted ? (
              <Badge tone="good">Protected</Badge>
            ) : (
              <Btn variant="secondary" className="px-3 text-sm" onClick={persist}>
                Protect
              </Btn>
            )}
          </Row>
        </Group>
      )}

      <button
        onClick={() => confirm('Erase all data on this device and reload the sample apartments?') && resetDemo().then(refresh)}
        className="inline-flex min-h-12 items-center gap-2 text-sm text-zinc-500 active:text-zinc-300"
      >
        <RotateCcw size={14} /> Reset to sample data
      </button>
    </Screen>
  );
}
