// Optional sign-in with Clerk (loaded only when this deployment offers it). While signed in, the cloud backup key is
// kept with the account, so a new phone can sign in and restore without typing the recovery code.
import { useEffect, useRef, useState } from 'react';
import { AuthenticateWithRedirectCallback, ClerkFailed, ClerkLoading, ClerkProvider, SignIn, useAuth, useClerk, useUser } from '@clerk/react';
import SignInUnavailable from './SignInUnavailable';
import SignInForm from './SignInForm';
import { esES } from '@clerk/localizations';
import { ArrowRight, Cloud, Loader2, LogIn, LogOut, UserRound } from 'lucide-react';
import { Btn, Group } from './ui';
import { useCloud } from './CloudSettings';
import { go, useStore } from '../lib/store';
import { restoreBackup } from '../lib/backup';
import { fmtStamp } from '../lib/templates';
import { getLang, t } from '../lib/i18n';
import { NATIVE_AUTH } from '../lib/clerkNative';
import { session, setSession } from '../lib/session';
import { accountKeys, adoptReminderKey, cloudSettings, enableCloud, fetchCloudBackup, saveToAccount, setAccountSession } from '../lib/cloud';

// Clerk moves between its steps and back to the app by URL. Same-page addresses differ only after the #, which the
// browser changes without reloading; by default Clerk would wait for a reload that never comes and not finish
// signing in. Navigating through the hash router lets Clerk know the move is done.
const navigate = (replace) => (to) => {
  const url = new URL(to, location.href);
  if (url.origin !== location.origin || url.pathname !== location.pathname) location.assign(url.href);
  else if (replace) location.replace(url.href);
  else location.hash = url.hash;
};

const Provider = ({ publishableKey, children }) => (
  <ClerkProvider
    publishableKey={publishableKey}
    localization={getLang() === 'es' ? esES : undefined}
    routerPush={navigate(false)}
    routerReplace={navigate(true)}
    standardBrowser={!NATIVE_AUTH}
  >
    {children}
  </ClerkProvider>
);

export default function ClerkAccount({ publishableKey }) {
  return (
    <Provider publishableKey={publishableKey}>
      <Account />
    </Provider>
  );
}

/** The login screen's sign-in: the app's own form, then the account card and a button into the chosen side of the app. */
export function LoginPanel({ publishableKey, ...p }) {
  return (
    <Provider publishableKey={publishableKey}>
      <Login {...p} />
    </Provider>
  );
}

const loginUrl = () => `${location.origin}${location.pathname}#/login`;

function Login({ role, touched, onRole, onContinue }) {
  const { isLoaded, isSignedIn } = useAuth();
  const { user } = useUser();
  const synced = useRef(false);
  const [fallback, setFallback] = useState(false); // Clerk asked for a step SignInForm doesn't handle
  const [slow, setSlow] = useState(false); // Clerk still hasn't loaded after 15 seconds
  useEffect(() => {
    if (isLoaded) return setSlow(false);
    const id = setTimeout(() => setSlow(true), 15000);
    return () => clearTimeout(id);
  }, [isLoaded]);

  // The role is kept with the account: a new phone opens on the same side. Picking the other side updates it.
  useEffect(() => {
    if (!isSignedIn || !user) return void (synced.current = false);
    const saved = user.unsafeMetadata?.role;
    if (!synced.current && saved && !touched) onRole(saved);
    else if (saved !== role) user.updateMetadata({ unsafeMetadata: { role } }).catch(() => {});
    synced.current = true;
  }, [isSignedIn, user, role, touched, onRole]);

  // Clerk's code comes from Clerk's servers. If it fails to load, or hangs (a blocker can stall it), say so
  // instead of spinning forever. It can't restart in place, so trying again reloads the page.
  if (!isLoaded)
    return slow ? (
      <SignInUnavailable onRetry={() => location.reload()} />
    ) : (
      <>
        <ClerkLoading>
          <p className="flex justify-center py-6 text-zinc-500">
            <Loader2 size={18} className="animate-spin" />
          </p>
        </ClerkLoading>
        <ClerkFailed>
          <SignInUnavailable onRetry={() => location.reload()} />
        </ClerkFailed>
      </>
    );
  // Back from Google or Apple: Clerk finishes the sign-in, then returns to the login screen.
  if (location.hash.startsWith('#/sso-callback')) return <AuthenticateWithRedirectCallback signInForceRedirectUrl={loginUrl()} signUpForceRedirectUrl={loginUrl()} />;
  // In the iPhone app Clerk runs without its own screens, so a step the app's form doesn't handle can't be shown.
  if (!isSignedIn && fallback && NATIVE_AUTH)
    return (
      <div className="space-y-3 text-center text-sm text-zinc-500">
        <p>{t('This sign-in step isn’t available in the app yet. Finish it on the website, then sign in here again.')}</p>
        <Btn variant="secondary" className="w-full" onClick={() => setFallback(false)}>
          {t('Back')}
        </Btn>
      </div>
    );
  if (!isSignedIn && fallback)
    return (
      <div className="flex justify-center">
        <SignIn routing="virtual" withSignUp forceRedirectUrl={loginUrl()} signUpForceRedirectUrl={loginUrl()} />
      </div>
    );
  if (!isSignedIn) return <SignInForm onFallback={() => setFallback(true)} />;
  return (
    <>
      <Account />
      <Btn className="w-full" big icon={ArrowRight} onClick={onContinue}>
        {role === 'landlord' ? t('Continue as landlord') : t('Continue as renter')}
      </Btn>
    </>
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

  const email = user?.primaryEmailAddress?.emailAddress || user?.username || '';
  useEffect(() => {
    if (isLoaded) setSession({ email: isSignedIn ? email || ' ' : '' });
  }, [isLoaded, isSignedIn, email]);

  // Each account has its own space on this phone (places, photos, backup settings); signed out is the guest space.
  // The first account to sign in here may keep what's already on the phone. Storage is chosen at startup, so reload.
  const userId = user?.id;
  useEffect(() => {
    if (!isLoaded || (isSignedIn && !userId)) return;
    const want = isSignedIn ? userId : 'guest';
    const now = session();
    if (want === (now.space || 'guest')) return;
    const patch = { space: want };
    if (want !== 'guest' && !now.owner) patch.owner = confirm(t('Keep the places and photos already on this phone with this account? Cancel starts the account fresh.')) ? want : 'guest';
    setSession(patch);
    location.reload();
  }, [isLoaded, isSignedIn, userId]);

  // Clerk passes a new getToken on each render; read the latest through a ref so linking runs once per sign-in.
  const tokenRef = useRef(getToken);
  tokenRef.current = getToken;
  useEffect(() => {
    // Until this phone has switched to the account's own space (a reload away), link nothing.
    const inSpace = isSignedIn && userId && session().space === userId;
    setAccountSession(inSpace ? () => tokenRef.current() : null);
    if (!inSpace) return setRemote(null);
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
  }, [isSignedIn, userId]);

  // A backup turned on (or off) elsewhere in Settings updates the account; mirror it here.
  useEffect(() => {
    if (remote && !remote.key && s.key) setRemote((r) => ({ ...r, key: s.key }));
  }, [s.key, remote]);
  const hadKey = useRef(s.key);
  useEffect(() => {
    // Turned off (and maybe deleted) here: ask the account what it holds now.
    if (hadKey.current && !s.key && isSignedIn) accountKeys().then(setRemote, () => {});
    hadKey.current = s.key;
  }, [s.key, isSignedIn]);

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
          <Btn className="w-full" icon={LogIn} onClick={() => go('login')}>
            {t('Sign in or create account')}
          </Btn>
        </div>
      </Group>
    );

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
          <Btn variant="secondary" className="flex-1" icon={LogOut} onClick={() => (setSession({ welcomed: false }), signOut())}>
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
