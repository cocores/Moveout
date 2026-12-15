import { Component, lazy, Suspense, useEffect, useState, useSyncExternalStore } from 'react';
import { Cloud, CloudOff, Copy, Loader2, Mail } from 'lucide-react';
import { Btn, Field, Group } from './ui';
import { useStore } from '../lib/store';
import { restoreBackup } from '../lib/backup';
import { fmtBytes } from '../lib/documents';
import { fmtStamp } from '../lib/templates';
import { t } from '../lib/i18n';
import { accountsKey, backupNow, cloudAvailable, remindersAvailable, cloudSettings, disableCloud, enableCloud, fetchCloudBackup, recoveryCode, setReminderContact } from '../lib/cloud';

let snap = cloudSettings();
const sub = (fn) => {
  const on = () => {
    snap = cloudSettings();
    fn();
  };
  window.addEventListener('ds:cloud', on);
  return () => window.removeEventListener('ds:cloud', on);
};
export const useCloud = () => useSyncExternalStore(sub, () => snap);

function useAvailable(check = cloudAvailable) {
  const [ok, setOk] = useState(null);
  useEffect(() => {
    check().then(setOk);
  }, [check]);
  return ok;
}

const ClerkAccount = lazy(() => import('./AccountClerk'));

// If sign-in can't load (bad key, Clerk unreachable), hide it rather than break Settings.
class HideOnError extends Component {
  state = { failed: false };
  static getDerivedStateFromError = () => ({ failed: true });
  render = () => (this.state.failed ? null : this.props.children);
}

/** Settings: optional sign-in, shown when this deployment has Clerk set up. */
export function AccountGroup() {
  const key = useAvailable(accountsKey);
  if (!key) return null;
  return (
    <HideOnError>
      <Suspense fallback={null}>
        <ClerkAccount publishableKey={key} />
      </Suspense>
    </HideOnError>
  );
}

/** Settings: automatic encrypted cloud backup. */
export function CloudBackupGroup() {
  const { state, replaceState } = useStore();
  const s = useCloud();
  const available = useAvailable();
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const [code, setCode] = useState('');
  const [shown, setShown] = useState('');

  const run = (label, fn) => async () => {
    setBusy(label);
    setMsg('');
    try {
      await fn();
    } catch (e) {
      setMsg(e.message);
    } finally {
      setBusy('');
    }
  };

  const turnOn = run('on', async () => {
    setShown(enableCloud());
    await backupNow(state);
  });

  const restore = run('restore', async () => {
    const data = await fetchCloudBackup(code);
    if (!confirm(t('Restore the cloud backup from {when}? It has {n} photos. Everything on this device will be replaced.', { when: fmtStamp(data.savedAt), n: data.photos.length }))) return;
    await restoreBackup(data);
    replaceState(data.state);
    enableCloud(data.keyBytes);
    setCode('');
    setMsg(t('Restored. Cloud backup is on with the same recovery code.'));
  });

  if (available === false && !s.enabled)
    return (
      <Group title={t('Cloud backup')}>
        <p className="flex items-start gap-3 px-4 py-3.5 text-sm leading-snug text-zinc-500">
          <CloudOff size={16} className="mt-0.5 shrink-0" /> {t('Cloud backup isn’t set up on this server yet. Save a backup file instead.')}
        </p>
      </Group>
    );

  return (
    <Group title={t('Cloud backup')}>
      <div className="space-y-3 px-4 py-3.5">
        {s.enabled ? (
          <>
            <p className="flex items-start gap-3 text-sm leading-snug text-zinc-300">
              <Cloud size={16} className="mt-0.5 shrink-0 text-emerald-400" />
              <span>
                {s.lastAt ? t('Backed up {when} · {size}, encrypted.', { when: fmtStamp(s.lastAt), size: fmtBytes(s.lastBytes || 0) }) : t('On. The first backup runs now.')}{' '}
                {t('Backs up automatically when something changes.')}
              </span>
            </p>
            {s.error && <p className="text-sm text-amber-300">{t('Last try failed: {error}', { error: s.error })}</p>}
            {shown ? (
              <div className="rounded-xl bg-amber-400/10 p-3 ring-1 ring-inset ring-amber-400/30">
                <div className="text-sm font-medium text-amber-200">{t('Write down your recovery code')}</div>
                <p className="mt-1 text-xs leading-relaxed text-zinc-400">{t('Backups are encrypted with it on this phone. You need it to restore on a new phone, and no one can recover it for you.')}</p>
                <div className="mt-2 select-all break-all font-mono text-[15px] tracking-wide text-zinc-100">{shown}</div>
                <div className="mt-2 flex gap-2">
                  <Btn variant="secondary" icon={Copy} onClick={() => navigator.clipboard?.writeText(shown)}>
                    {t('Copy')}
                  </Btn>
                  <Btn variant="secondary" onClick={() => setShown('')}>
                    {t('I saved it')}
                  </Btn>
                </div>
              </div>
            ) : (
              <button className="min-h-11 text-sm text-[var(--brand)]" onClick={() => setShown(recoveryCode())}>
                {t('Show recovery code')}
              </button>
            )}
            <div className="flex gap-2">
              <Btn variant="secondary" className="flex-1" icon={busy === 'now' ? Loader2 : Cloud} disabled={!!busy} onClick={run('now', () => backupNow(state))}>
                {t('Back up now')}
              </Btn>
              <Btn
                variant="secondary"
                className="flex-1"
                disabled={!!busy}
                onClick={run('off', async () => {
                  const del = confirm(t('Also delete the backup stored in the cloud? Cancel keeps it, so you can still restore it with your recovery code.'));
                  await disableCloud({ deleteRemote: del });
                })}
              >
                {t('Turn off')}
              </Btn>
            </div>
          </>
        ) : (
          <>
            <p className="text-sm leading-relaxed text-zinc-400">
              {t('Keep an encrypted copy of your photos and records online, updated automatically. It’s locked with a code only you have.')}
            </p>
            <Btn className="w-full" icon={busy === 'on' ? Loader2 : Cloud} disabled={!!busy || !available} onClick={turnOn}>
              {t('Turn on cloud backup')}
            </Btn>
            <div className="border-t border-white/[0.06] pt-3">
              <Field label={t('Restore on this phone')} placeholder={t('Recovery code')} value={code} onChange={(e) => setCode(e.target.value)} autoCapitalize="characters" autoComplete="off" />
              <Btn variant="secondary" className="mt-2 w-full" icon={busy === 'restore' ? Loader2 : undefined} disabled={!!busy || !code.trim()} onClick={restore}>
                {t('Restore from cloud')}
              </Btn>
            </div>
          </>
        )}
        {msg && (
          <p className="text-sm text-zinc-300" role="status">
            {msg}
          </p>
        )}
      </div>
    </Group>
  );
}

/** Settings: deadline reminders by email or text. */
export function EmailRemindersGroup() {
  const { state } = useStore();
  const s = useCloud();
  const available = useAvailable(remindersAvailable);
  const saved = s.remind || {};
  const [email, setEmail] = useState(saved.email || '');
  const [phone, setPhone] = useState(saved.phone || '');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  if (!available && !saved.on) return null;

  const apply = async (on) => {
    setBusy(true);
    setMsg('');
    try {
      await setReminderContact(state, { on, email: email.trim(), phone: phone.trim() });
      setMsg(on ? t('Reminders on. You’ll hear from us 7 days, 1 day and the day of each deadline.') : t('Reminders off. Your contact details were deleted from the server.'));
    } catch (e) {
      setMsg(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Group title={t('Email and text reminders')}>
      <div className="space-y-3 px-4 py-3.5">
        <p className="text-sm leading-relaxed text-zinc-400">
          {t('Get deadlines like refund due dates and lease ends even when the app is closed. Only the deadline titles and dates are sent to the server, with your email or number.')}
        </p>
        <Field label={t('Email')} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <Field label={t('Mobile number (optional)')} type="tel" autoComplete="tel" placeholder="+1 555 123 4567" value={phone} onChange={(e) => setPhone(e.target.value)} />
        <div className="flex gap-2">
          <Btn className="flex-1" icon={busy ? Loader2 : Mail} disabled={busy || (!email.trim() && !phone.trim())} onClick={() => apply(true)}>
            {saved.on ? t('Update reminders') : t('Turn on reminders')}
          </Btn>
          {saved.on && (
            <Btn variant="secondary" disabled={busy} onClick={() => apply(false)}>
              {t('Turn off')}
            </Btn>
          )}
        </div>
        {msg && (
          <p className="text-sm text-zinc-300" role="status">
            {msg}
          </p>
        )}
      </div>
    </Group>
  );
}
