// Login screen: pick Renter or Landlord, then sign in (when this deployment has Clerk) or continue without an account.
import { Component, lazy, Suspense, useEffect, useState } from 'react';
import { ArrowLeft, Building2, KeyRound, Loader2 } from 'lucide-react';
import { go } from './lib/store';
import { accountsKey } from './lib/cloud';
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
  { id: 'renter', icon: KeyRound, title: 'Renter', desc: 'Protect your deposit.' },
  { id: 'landlord', icon: Building2, title: 'Landlord', desc: 'Inspect and itemize.' },
];

// While this screen is open, Clerk's form may move the hash through its own steps (#/create, #/factor-one,
// #/client-trust…). The router keeps showing this screen for any address it doesn't know meanwhile.
let open = false;
export const loginOpen = () => open;

export default function Login() {
  const lang = useLang();
  const [role, setRole] = useState(session().role === 'landlord' ? 'landlord' : 'renter');
  const [touched, setTouched] = useState(false);
  const [clerkKey, setClerkKey] = useState(null);
  const signedIn = !!useSession().email;
  useEffect(() => {
    accountsKey().then(setClerkKey);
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

        <div className="pb-6 pt-6">
          <Wordmark size={26} />
          <h1 className="mt-6 text-[30px] font-semibold leading-tight tracking-[-0.03em]">{t('Sign in')}</h1>
          <p className="mt-2 text-[15px] leading-relaxed text-zinc-400">{t('Choose how you use Move Proof, then sign in to keep your records backed up with your account.')}</p>
        </div>

        <div role="radiogroup" aria-label={t('I’m a…')} className="grid grid-cols-2 gap-3">
          {ROLES.map(({ id, icon: Icon, title, desc }) => {
            const on = role === id;
            return (
              <button
                key={id}
                role="radio"
                aria-checked={on}
                onClick={() => pick(id)}
                className={cx(
                  'rounded-2xl p-4 text-left ring-1 ring-inset transition active:scale-[0.98]',
                  on ? 'bg-[var(--brand)]/10 ring-2 ring-[var(--brand)]' : 'bg-zinc-900/70 ring-white/[0.08]',
                )}
              >
                <Icon size={22} className={on ? 'text-[var(--brand)]' : 'text-zinc-400'} />
                <div className="mt-3 text-[17px] font-semibold tracking-tight">{t(title)}</div>
                <div className="mt-0.5 text-sm text-zinc-500">{t(desc)}</div>
              </button>
            );
          })}
        </div>

        <div className="mt-6 space-y-4">
          {clerkKey === null ? (
            <p className="flex justify-center py-6 text-zinc-500">
              <Loader2 size={18} className="animate-spin" />
            </p>
          ) : clerkKey ? (
            <HideOnError fallback={guest}>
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
          ) : (
            guest
          )}
          {!(clerkKey && signedIn) && (
            <Btn variant={clerkKey ? 'secondary' : 'primary'} className="w-full" onClick={enter}>
              {role === 'landlord' ? t('Continue as landlord without an account') : t('Continue as renter without an account')}
            </Btn>
          )}
        </div>
      </div>
    </main>
  );
}
