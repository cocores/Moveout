// Login screen: pick Renter or Landlord, then sign in (when this deployment has Clerk) or continue without an account.
import { Component, lazy, Suspense, useEffect, useState } from 'react';
import { ArrowLeft, Building2, KeyRound, Loader2 } from 'lucide-react';
import SignInUnavailable from './components/SignInUnavailable';
import { go } from './lib/store';
import { accountsStatus } from './lib/cloud';
import { session, setSession, useSession } from './lib/session';
import { setLang, t, useLang } from './lib/i18n';
import { Btn, Wordmark, cx } from './components/ui';

const LoginPanel = lazy(() => import('./components/AccountClerk').then((m) => ({ default: m.LoginPanel })));

class HideOnError extends Component {
  state = { failed: false };
  static getDerivedStateFromError = () => ({ failed: true });
  render = () => (this.state.failed ? this.props.fallback : this.props.children);
}


const ROLES = [
  { id: 'renter', icon: KeyRound, title: 'Renter' },
  { id: 'landlord', icon: Building2, title: 'Landlord' },
];

// While this screen is open, Clerk's form may move the hash through its own steps (#/create, #/factor-one,
// #/client-trust…). The router keeps showing this screen for any address it doesn't know meanwhile.
let open = false;
export const loginOpen = () => open;

export default function Login() {
  const lang = useLang();
  const [role, setRole] = useState(session().role === 'landlord' ? 'landlord' : 'renter');
  const [touched, setTouched] = useState(false);
  const [auth, setAuth] = useState(null); // null while checking, then { key } or { unreachable }
  const clerkKey = auth?.key || '';
  const signedIn = !!useSession().email;
  const check = () => {
    setAuth(null);
    accountsStatus().then(setAuth);
  };
  useEffect(() => {
    accountsStatus().then(setAuth);
    open = true;
    return () => {
      open = false;
    };
  }, []);

  const pick = (id) => {
    setRole(id);
    setTouched(true);
    setSession({ role: id });
  };
  const enter = () => {
    setSession({ role, welcomed: true });
    go(role);
  };
  const guest = (
    <p className="text-center text-sm leading-relaxed text-zinc-500">{t('Sign-in isn’t set up on this server yet. You can still use everything on this phone.')}</p>
  );

  return (
    <main className="min-h-dvh bg-zinc-950 px-5 pb-12 pt-[max(1.25rem,env(safe-area-inset-top))] text-zinc-100">
      <div className="mx-auto max-w-md">
        <div className="flex h-12 items-center justify-between">
          <button onClick={() => (setSession({ welcomed: true }), go(''))} aria-label={t('Back')} className="-ml-2 grid size-11 place-items-center rounded-full text-zinc-400 active:bg-white/[0.06]">
            <ArrowLeft size={20} />
          </button>
          <button
            onClick={() => setLang(lang === 'es' ? 'en' : 'es')}
            lang={lang === 'es' ? 'en' : 'es'}
            className="min-h-11 rounded-full px-3 text-sm font-medium text-zinc-400 ring-1 ring-inset ring-white/10 active:text-zinc-200"
          >
            {lang === 'es' ? 'English' : 'Español'}
          </button>
        </div>

        <div className="pb-5 pt-4">
          <Wordmark />
          <h1 className="mt-5 text-[30px] font-semibold leading-tight tracking-[-0.03em]">{t('Welcome')}</h1>
          <p className="mt-1.5 text-[15px] leading-relaxed text-zinc-400">{t('Sign in to keep your places, photos and backups with your account.')}</p>
        </div>

        <div className="mb-1.5 px-1 text-[13px] font-medium text-zinc-500">{t('I’m a…')}</div>
        <div role="radiogroup" aria-label={t('I’m a…')} className="grid grid-cols-2 gap-1 rounded-2xl bg-zinc-900/70 p-1 ring-1 ring-inset ring-white/[0.08]">
          {ROLES.map(({ id, icon: Icon, title }) => {
            const on = role === id;
            return (
              <button
                key={id}
                role="radio"
                aria-checked={on}
                onClick={() => pick(id)}
                className={cx('flex min-h-11 items-center justify-center gap-2 rounded-xl text-[15px] font-medium transition', on ? 'bg-[var(--brand)] text-[var(--brand-ink)]' : 'text-zinc-400 active:bg-white/[0.04]')}
              >
                <Icon size={17} /> {t(title)}
              </button>
            );
          })}
        </div>

        <div className="mt-5 space-y-4">
          {auth === null ? (
            <p className="flex justify-center py-6 text-zinc-500">
              <Loader2 size={18} className="animate-spin" />
            </p>
          ) : clerkKey ? (
            // Clerk's code failing to load (blocked or offline) reloads the page to try again: it can't restart in place.
            <HideOnError fallback={<SignInUnavailable onRetry={() => location.reload()} />}>
              <Suspense
                fallback={
                  <p className="flex justify-center py-6 text-zinc-500">
                    <Loader2 size={18} className="animate-spin" />
                  </p>
                }
              >
                <LoginPanel publishableKey={clerkKey} role={role} touched={touched} onRole={setRole} onContinue={enter} />
              </Suspense>
            </HideOnError>
          ) : auth.unreachable ? (
            <SignInUnavailable onRetry={check} />
          ) : (
            guest
          )}
          {!(clerkKey && signedIn) && (
            <Btn variant={clerkKey ? 'secondary' : 'primary'} className="w-full" onClick={enter}>
              {role === 'landlord' ? t('Continue as landlord without an account') : t('Continue as renter without an account')}
            </Btn>
          )}
          {!(clerkKey && signedIn) && <p className="text-center text-xs leading-relaxed text-zinc-500">{t('Without an account you start with sample content to try things out. Remove it anytime.')}</p>}
        </div>
      </div>
    </main>
  );
}
