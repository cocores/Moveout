// Optional sign-in with Clerk (loaded only when this deployment offers it). While signed in, the cloud backup key is
// kept with the account, so a new phone can sign in and restore without typing the recovery code.
import { useEffect, useState } from 'react';
import { ClerkProvider, useAuth, useClerk, useUser } from '@clerk/react';
import { esES } from '@clerk/localizations';
import { Cloud, Loader2, LogIn, LogOut, UserRound } from 'lucide-react';
import { Btn, Group } from './ui';
import { useCloud } from './CloudSettings';
import { useStore } from '../lib/store';
import { restoreBackup } from '../lib/backup';
import { fmtStamp } from '../lib/templates';
import { getLang, t } from '../lib/i18n';
import { accountKeys, adoptReminderKey, cloudSettings, enableCloud, fetchCloudBackup, saveToAccount, setAccountSession } from '../lib/cloud';

export default function ClerkAccount({ publishableKey }) {
  return (
    <ClerkProvider publishableKey={publishableKey} localization={getLang() === 'es' ? esES : undefined}>
      <Account />
    </ClerkProvider>
  );
}

function Account() {
  const { isLoaded, isSignedIn, getToken, signOut } = useAuth();
  const { user } = useUser();
  const clerk = useClerk();
  const { replaceState } = useStore();
  const s = useCloud();
  const [remote, setRemote] = useState(null); // keys saved with the account
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    setAccountSession(isSignedIn ? () => getToken() : null);
    if (!isSignedIn) return setRemote(null);
    let live = true;
    (async () => {
      const keys = await accountKeys();
      const local = cloudSettings();
      if (keys.remindKey && !local.remindKey) adoptReminderKey(keys.remindKey);
      const link = { ...(!keys.key && local.key && { key: local.key }), ...(!keys.remindKey && local.remindKey && { remindKey: local.remindKey }) };
      if (Object.keys(link).length) await saveToAccount(link);
      if (live) setRemote({ ...keys, ...link });
    })().catch((e) => live && setMsg(e.message));
    return () => {
      live = false;
      setAccountSession(null);
    };
  }, [isSignedIn, getToken]);

  // A backup turned on (or off) elsewhere in Settings updates the account; mirror it here.
  useEffect(() => {
    if (remote && !remote.key && s.key) setRemote((r) => ({ ...r, key: s.key }));
  }, [s.key, remote]);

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

  const restore = run('restore', async () => {
    const data = await fetchCloudBackup(null, { keyHex: remote.key });
    if (!confirm(t('Restore the cloud backup from {when}? It has {n} photos. Everything on this device will be replaced.', { when: fmtStamp(data.savedAt), n: data.photos.length }))) return;
    await restoreBackup(data);
    replaceState(data.state);
    enableCloud(data.keyBytes);
    setMsg(t('Restored. Cloud backup is on and linked to your account.'));
  });

  const useThisPhone = run('link', async () => {
    if (!confirm(t('Link this phone’s backup to your account instead? The account’s other backup stays in the cloud and still opens with its recovery code.'))) return;
    await saveToAccount({ key: s.key });
    setRemote((r) => ({ ...r, key: s.key }));
  });

  if (!isLoaded)
    return (
      <Group title={t('Account')}>
        <p className="flex items-center gap-2 px-4 py-3.5 text-sm text-zinc-500">
          <Loader2 size={16} className="animate-spin" /> {t('Loading…')}
        </p>
      </Group>
    );

  if (!isSignedIn)
    return (
      <Group title={t('Account')}>
        <div className="space-y-3 px-4 py-3.5">
          <p className="text-sm leading-relaxed text-zinc-400">
            {t('Sign in with email, Google or Apple to keep your cloud backup with your account. On a new phone, just sign in to restore. Signing in is optional.')}
          </p>
          <Btn className="w-full" icon={LogIn} onClick={() => clerk.openSignIn({ fallbackRedirectUrl: location.href, signUpFallbackRedirectUrl: location.href })}>
            {t('Sign in or create account')}
          </Btn>
        </div>
      </Group>
    );

  const email = user?.primaryEmailAddress?.emailAddress || user?.username || '';
  const differs = remote?.key && s.key && remote.key !== s.key;

  return (
    <Group title={t('Account')}>
      <div className="space-y-3 px-4 py-3.5">
        <p className="flex items-center gap-3 text-sm text-zinc-300">
          <UserRound size={16} className="shrink-0 text-zinc-400" />
          <span className="min-w-0 flex-1 truncate">{t('Signed in as {email}', { email })}</span>
        </p>
        {!remote ? (
          <p className="flex items-center gap-2 text-sm text-zinc-500">
            <Loader2 size={16} className="animate-spin" /> {t('Checking your account…')}
          </p>
        ) : differs ? (
          <>
            <p className="text-sm leading-snug text-amber-300">{t('This phone backs up to a different cloud backup than the one saved with your account.')}</p>
            <div className="flex gap-2">
              <Btn className="flex-1" icon={busy === 'restore' ? Loader2 : Cloud} disabled={!!busy} onClick={restore}>
                {t('Restore account backup')}
              </Btn>
              <Btn variant="secondary" className="flex-1" disabled={!!busy} onClick={useThisPhone}>
                {t('Keep this phone’s')}
              </Btn>
            </div>
          </>
        ) : remote.key && !s.key ? (
          <>
            <p className="text-sm leading-snug text-zinc-300">{t('Your account has a cloud backup. Restore it to bring your photos and records to this phone.')}</p>
            <Btn className="w-full" icon={busy === 'restore' ? Loader2 : Cloud} disabled={!!busy} onClick={restore}>
              {t('Restore my backup')}
            </Btn>
          </>
        ) : remote.key ? (
          <p className="flex items-start gap-3 text-sm leading-snug text-zinc-400">
            <Cloud size={16} className="mt-0.5 shrink-0 text-emerald-400" /> {t('Cloud backup is linked to your account. On a new phone, sign in here to restore it.')}
          </p>
        ) : (
          <p className="text-sm leading-snug text-zinc-400">{t('Turn on cloud backup below and it will be linked to your account.')}</p>
        )}
        <div className="flex gap-2">
          <Btn variant="secondary" className="flex-1" onClick={() => clerk.openUserProfile()}>
            {t('Manage account')}
          </Btn>
          <Btn variant="secondary" className="flex-1" icon={LogOut} onClick={() => signOut()}>
            {t('Sign out')}
          </Btn>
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
