// The app's own sign-in form (Clerk underneath, through its custom-flow hooks): email first, then a password or an
// emailed code, whichever the account and Clerk's settings call for; a new device or two-step check asks for a code.
// Also create account, forgot password, and Google/Apple when they're turned on in Clerk. Anything Clerk asks for
// that this form doesn't handle falls back to Clerk's own form via onFallback.
import { useState } from 'react';
import { useSignIn, useSignUp } from '@clerk/react/legacy';
import { Loader2 } from 'lucide-react';
import { Btn, Field } from './ui';
import { t } from '../lib/i18n';
import { isNative } from '../lib/platform';

const base = () => `${location.origin}${location.pathname}`;
const SOCIAL = [
  { strategy: 'oauth_google', label: 'Continue with Google' },
  { strategy: 'oauth_apple', label: 'Continue with Apple' },
];

const errText = (e) => e?.errors?.[0]?.longMessage || e?.errors?.[0]?.message || e?.message || t('Something went wrong. Try again.');
const errCode = (e) => e?.errors?.[0]?.code || '';
// No answer from Clerk at all (Safari: "Load failed"): a dropped connection, or a blocker/VPN stopping the request.
const isNetworkError = (e) => !e?.errors?.length && /network error|load failed|failed to fetch|networkerror/i.test(e?.message || '');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Clerk retries reads itself but not sign-in steps, so one dropped request would end the attempt. Starting a
// sign-in or sign-up again is harmless (nothing is sent yet), so only those get one more try. Steps that email a
// code, and passwords and codes, never repeat: a second email would make the first code stale.
async function retryOnce(start) {
  try {
    const r = await start();
    if (!r?.status) throw new Error('Network error: no answer from Clerk');
    return r;
  } catch (err) {
    if (!isNetworkError(err)) throw err;
    await sleep(1200);
    return start();
  }
}

// Clerk Protect can ask for a bot check mid-flow (sign-up: missing "protect_check"; sign-in: "needs_protect_check").
// Clerk's own React components resolve it with this clerk-js function; returns the updated resource, or null.
async function protectCheck(flow) {
  const C = window.Clerk;
  if (typeof C?.__internal_resolvePendingProtectCheck !== 'function') return null;
  await C.__internal_resolvePendingProtectCheck(flow);
  return C.client?.[flow] || null;
}

// Not in the iPhone app: Google refuses sign-in inside an app's web view, and its redirect can't return to the app.
function enabledSocial() {
  if (isNative) return [];
  const env = window.Clerk?.__internal_environment || window.Clerk?.__unstable__environment;
  const on = env?.userSettings?.authenticatableSocialStrategies || [];
  return SOCIAL.filter((s) => on.includes(s.strategy));
}

export default function SignInForm({ onFallback }) {
  const { isLoaded, signIn, setActive } = useSignIn();
  const { signUp } = useSignUp();
  const [mode, setMode] = useState('signin'); // signin | signup | reset
  const [step, setStep] = useState('email'); // email | password | code | newPassword
  const [factor, setFactor] = useState(null); // what the code is for: { kind: first|second|reset|signup, strategy }
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');

  if (!isLoaded)
    return (
      <p className="flex justify-center py-6 text-zinc-500">
        <Loader2 size={18} className="animate-spin" />
      </p>
    );

  const switchMode = (m) => {
    setMode(m);
    setStep('email');
    setFactor(null);
    setPassword('');
    setCode('');
    setError('');
    setNote('');
  };

  const finish = (sessionId) => setActive({ session: sessionId });
  const handOver = (r) => {
    console.warn('Sign-in: handing over to Clerk’s form at', r?.status, { missing: r?.missingFields, unverified: r?.unverifiedFields });
    onFallback();
  };

  const askCode = (kind, strategy, sentTo) => {
    setFactor({ kind, strategy });
    setCode('');
    setStep('code');
    setNote(sentTo ? t('We sent a code to {to}.', { to: sentTo }) : '');
  };

  // Moves a sign-in to its next step, whatever Clerk says that is.
  async function next(r, depth = 0) {
    if (!r?.status) throw new Error('Network error: no answer from Clerk'); // a lost request comes back empty
    if (r.status === 'complete') return finish(r.createdSessionId);
    if (r.status === 'needs_first_factor') {
      const factors = r.supportedFirstFactors || [];
      if (factors.some((f) => f.strategy === 'password')) return setStep('password');
      const ec = factors.find((f) => f.strategy === 'email_code');
      if (ec) {
        await r.prepareFirstFactor({ strategy: 'email_code', emailAddressId: ec.emailAddressId });
        return askCode('first', 'email_code', ec.safeIdentifier || email);
      }
    }
    if (r.status === 'needs_second_factor' || r.status === 'needs_client_trust') {
      const factors = r.supportedSecondFactors || [];
      const f = factors.find((x) => x.strategy === 'email_code') || factors.find((x) => x.strategy === 'phone_code') || factors.find((x) => x.strategy === 'totp');
      if (f) {
        if (f.strategy !== 'totp') await r.prepareSecondFactor({ strategy: f.strategy, ...(f.emailAddressId && { emailAddressId: f.emailAddressId }), ...(f.phoneNumberId && { phoneNumberId: f.phoneNumberId }) });
        if (r.status === 'needs_client_trust') setNote(t('This is a new device for your account, so we sent a code to confirm it’s you.'));
        return askCode('second', f.strategy, f.strategy === 'totp' ? '' : f.safeIdentifier);
      }
    }
    if (r.status === 'needs_new_password') return setStep('newPassword');
    if (r.status === 'needs_protect_check' && depth < 2) {
      const after = await protectCheck('signIn');
      if (after) return next(after, depth + 1);
    }
    handOver(r);
  }

  // Moves a sign-up to its next step.
  async function nextSignUp(r, depth = 0) {
    if (!r?.status) throw new Error('Network error: no answer from Clerk');
    if (r.status === 'complete') return finish(r.createdSessionId);
    const missing = r.missingFields || [];
    if (missing.includes('protect_check') && depth < 2) {
      const after = await protectCheck('signUp');
      if (after) return nextSignUp(after, depth + 1);
    }
    if (missing.includes('password') && !password) return setStep('password');
    if (missing.includes('password')) return nextSignUp(await r.update({ password }));
    if ((r.unverifiedFields || []).includes('email_address')) {
      await r.prepareEmailAddressVerification({ strategy: 'email_code' });
      return askCode('signup', 'email_code', email);
    }
    handOver(r);
  }

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const run = async () => {
      if (mode === 'signin' && step === 'email') await next(await retryOnce(() => signIn.create({ identifier: email.trim() })));
      else if (mode === 'signin' && step === 'password') await next(await signIn.attemptFirstFactor({ strategy: 'password', password }));
      else if (mode === 'signup' && step === 'email') await nextSignUp(await retryOnce(() => signUp.create({ emailAddress: email.trim() })));
      else if (mode === 'signup' && step === 'password') await nextSignUp(await signUp.update({ password }));
      else if (mode === 'reset' && step === 'email') {
        await signIn.create({ strategy: 'reset_password_email_code', identifier: email.trim() });
        askCode('reset', 'reset_password_email_code', email.trim());
      } else if (step === 'newPassword') await next(await signIn.resetPassword({ password, signOutOfOtherSessions: true }));
      else if (step === 'code') {
        const c = code.replace(/\s/g, '');
        if (factor.kind === 'signup') await nextSignUp(await signUp.attemptEmailAddressVerification({ code: c }));
        else if (factor.kind === 'second') await next(await signIn.attemptSecondFactor({ strategy: factor.strategy, code: c }));
        else {
          const r = await signIn.attemptFirstFactor({ strategy: factor.strategy, code: c });
          if (factor.kind === 'reset' && r.status === 'needs_new_password') {
            setPassword('');
            setStep('newPassword');
          } else await next(r);
        }
      }
    };
    try {
      await run();
    } catch (err) {
      const c = errCode(err);
      if (mode === 'signin' && c === 'form_identifier_not_found') {
        switchMode('signup');
        setEmail(email.trim());
        setNote(t('There’s no account for that email yet. Create one below.'));
      } else if (c === 'form_identifier_exists') {
        switchMode('signin');
        setEmail(email.trim());
        setNote(t('That email already has an account. Sign in instead.'));
      } else if (isNetworkError(err))
        setError(t('Couldn’t reach the sign-in service. Check your connection and try again. If it keeps happening, turn off content blockers, VPN or iCloud Private Relay for this site.'));
      else setError(errText(err));
    } finally {
      setBusy(false);
    }
  };

  const social = (strategy) => async () => {
    setError('');
    try {
      await signIn.authenticateWithRedirect({ strategy, redirectUrl: `${base()}#/sso-callback`, redirectUrlComplete: `${base()}#/login` });
    } catch (err) {
      setError(isNetworkError(err) ? t('Couldn’t reach the sign-in service. Check your connection and try again. If it keeps happening, turn off content blockers, VPN or iCloud Private Relay for this site.') : errText(err));
    }
  };

  const title = { signin: t('Sign in'), signup: t('Create account'), reset: t('Reset password') }[mode];
  const cta =
    step === 'code' ? t('Verify') : step === 'newPassword' ? t('Set new password') : mode === 'reset' ? t('Send reset code') : step === 'password' && mode === 'signin' ? t('Sign in') : t('Continue');
  const socials = step === 'email' && mode !== 'reset' ? enabledSocial() : [];

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl bg-zinc-900/70 p-4 ring-1 ring-inset ring-white/[0.08]" aria-label={title}>
      <h2 className="text-[17px] font-semibold tracking-tight">{title}</h2>

      {socials.map((s) => (
        <Btn key={s.strategy} type="button" variant="secondary" className="w-full" onClick={social(s.strategy)}>
          {t(s.label)}
        </Btn>
      ))}
      {socials.length > 0 && (
        <div className="flex items-center gap-3 text-xs text-zinc-500">
          <span className="h-px flex-1 bg-white/10" /> {t('or')} <span className="h-px flex-1 bg-white/10" />
        </div>
      )}

      {note && <p className="text-sm leading-snug text-zinc-300">{note}</p>}

      {(step === 'email' || step === 'password') && (
        <Field
          label={t('Email')}
          type="email"
          name="email"
          autoComplete={mode === 'signup' ? 'email' : 'username'}
          inputMode="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          readOnly={step === 'password'}
          required
          autoFocus={step === 'email'}
        />
      )}
      {(step === 'password' || step === 'newPassword') && (
        <Field
          label={step === 'newPassword' ? t('New password') : t('Password')}
          type="password"
          name="password"
          autoComplete={mode === 'signin' && step === 'password' ? 'current-password' : 'new-password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          autoFocus
        />
      )}
      {step === 'code' && (
        <Field
          label={factor?.strategy === 'totp' ? t('Code from your authenticator app') : t('Verification code')}
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          required
          autoFocus
        />
      )}
      {/* Clerk shows its bot check here when it needs one (sign-up). */}
      {mode === 'signup' && <div id="clerk-captcha" />}

      {error && (
        <p className="text-sm text-red-400" role="alert">
          {error}
        </p>
      )}

      <Btn type="submit" className="w-full" icon={busy ? Loader2 : undefined} disabled={busy}>
        {cta}
      </Btn>

      <div className="flex flex-wrap justify-between gap-2 text-sm">
        {mode === 'signin' ? (
          <>
            <button type="button" className="min-h-11 text-[var(--brand)]" onClick={() => switchMode('signup')}>
              {t('Create account')}
            </button>
            <button type="button" className="min-h-11 text-zinc-400" onClick={() => (switchMode('reset'), setEmail(email))}>
              {t('Forgot password?')}
            </button>
          </>
        ) : (
          <button type="button" className="min-h-11 text-[var(--brand)]" onClick={() => switchMode('signin')}>
            {t('I already have an account')}
          </button>
        )}
        {step !== 'email' && (
          <button type="button" className="min-h-11 text-zinc-400" onClick={() => switchMode(mode)}>
            {t('Use a different email')}
          </button>
        )}
      </div>
    </form>
  );
}
