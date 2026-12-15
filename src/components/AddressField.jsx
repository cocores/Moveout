import { useEffect, useId, useRef, useState } from 'react';
import { CircleAlert, CircleCheck, History, Loader2, MapPin } from 'lucide-react';
import { useStore } from '../lib/store';
import { checkAddress, localMatches, mapSuggestions, tidyAddress, verifyOnMap } from '../lib/address';
import { cx } from './ui';
import { t } from '../lib/i18n';

/**
 * Address input with suggestions as you type and a check of what was entered.
 * onChange(text) on every edit; onPick({address, state, zip}) when a suggestion is chosen.
 * Problems show once the field has been left (or a suggestion picked), so typing isn't interrupted.
 */
export default function AddressField({ label, value, onChange, onPick, expectState, hint, placeholder, required, autoFocus }) {
  const { state } = useStore();
  const lookup = state?.settings?.addressLookup !== false;
  const id = useId();
  const listId = `${id}-list`;
  const [focused, setFocused] = useState(false);
  const [touched, setTouched] = useState(!!value);
  const [remote, setRemote] = useState([]);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(-1);
  const [map, setMap] = useState(null); // null | 'checking' | 'found' | 'street' | 'notfound' | 'unknown'
  const [dismissed, setDismissed] = useState(false);
  const [didYouMean, setDidYouMean] = useState([]);
  const picked = useRef('');
  const blurTimer = useRef(null);
  const inputRef = useRef(null);
  const latest = useRef(value || '');
  latest.current = value || '';
  useEffect(() => () => clearTimeout(blurTimer.current), []);

  const q = value || '';
  const local = focused ? localMatches(state, q) : [];
  const online = typeof navigator === 'undefined' || navigator.onLine !== false;

  // Map suggestions, debounced, cancelled when the text changes.
  useEffect(() => {
    if (!focused || !lookup || !online || q.trim().length < 4 || q === picked.current) {
      setRemote([]);
      setLoading(false);
      return;
    }
    const ctrl = new AbortController();
    setLoading(true);
    const timer = setTimeout(() => {
      mapSuggestions(q, { signal: ctrl.signal })
        .then((r) => setRemote(r))
        .catch(() => setRemote([]))
        .finally(() => !ctrl.signal.aborted && setLoading(false));
    }, 280);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [q, focused, lookup, online]);

  const seen = new Set(local.map((s) => s.address.toLowerCase()));
  const options = [...local, ...remote.filter((s) => !seen.has(s.address.toLowerCase()))].slice(0, 6);
  const open = focused && !dismissed && options.length > 0 && q !== picked.current;

  const check = checkAddress(q, { expectState });
  const showCheck = touched && !focused && q.trim();

  // Once they leave the field, look the address up on the map (when allowed).
  useEffect(() => {
    if (focused || !touched || !lookup || !online || check.errors.length || !check.parts.number) {
      if (!focused && !q.trim()) setMap(null);
      setDidYouMean([]);
      return;
    }
    if (q === picked.current && map === 'found') return;
    const ctrl = new AbortController();
    const offer = () =>
      mapSuggestions(q, { signal: ctrl.signal, limit: 3 })
        .then((r) => !ctrl.signal.aborted && setDidYouMean(r.filter((x) => x.exact && x.address !== q)))
        .catch(() => {});
    setMap('checking');
    setDidYouMean([]);
    if (!check.parts.state || !check.parts.city) {
      // Incomplete: look for the full address instead of checking a partial one.
      offer().finally(() => !ctrl.signal.aborted && setMap(null));
    } else {
      verifyOnMap(q, { signal: ctrl.signal })
        .then((m) => {
          setMap(m);
          if (m === 'notfound' || m === 'street') offer();
        })
        .catch(() => !ctrl.signal.aborted && setMap('unknown'));
    }
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, focused, touched, lookup, online]);

  const pick = (s) => {
    clearTimeout(blurTimer.current);
    picked.current = s.address;
    latest.current = s.address;
    onChange(s.address);
    onPick?.(s);
    setActive(-1);
    setTouched(true);
    setDidYouMean([]);
    setMap(s.exact ? 'found' : null);
  };

  const onKey = (e) => {
    if (!open) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => (i + 1) % options.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => (i <= 0 ? options.length - 1 : i - 1));
    } else if (e.key === 'Enter' && active >= 0) {
      e.preventDefault();
      pick(options[active]);
    } else if (e.key === 'Escape') {
      setDismissed(true);
    }
  };

  const msgs = [];
  if (showCheck) {
    check.errors.forEach((m) => msgs.push(['error', t(m)]));
    check.warnings.forEach((m) => msgs.push(['warn', t(m)]));
    if (!check.errors.length) {
      if (map === 'checking') msgs.push(['info', t('Checking the map…')]);
      else if (map === 'found') msgs.push(['ok', t('Found on the map.')]);
      else if (map === 'street') msgs.push(['warn', t('The street is on the map, but not this building number. That’s common for newer buildings; just double-check it.')]);
      else if (map === 'notfound') msgs.push(['warn', t('Couldn’t find this address on the map. Check the spelling, city and ZIP.')]);
    }
  }

  return (
    <div className="relative">
      <label htmlFor={id} className="mb-1.5 block text-[13px] font-medium text-zinc-400">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          ref={inputRef}
          value={q}
          onChange={(e) => {
            picked.current = '';
            setFocused(true);
            setDidYouMean([]);
            setDismissed(false);
            setActive(-1);
            setMap(null);
            onChange(e.target.value);
          }}
          onFocus={() => {
            clearTimeout(blurTimer.current);
            setFocused(true);
          }}
          onBlur={() => {
            // Wait a moment: on iPhone the field blurs before a tap on a suggestion lands.
            blurTimer.current = setTimeout(() => {
              setFocused(false);
              setTouched(true);
              const now = latest.current;
              if (now !== picked.current) {
                const tidy = tidyAddress(now);
                if (tidy !== now) onChange(tidy);
              }
            }, 250);
          }}
          onKeyDown={onKey}
          placeholder={placeholder}
          required={required}
          autoFocus={autoFocus}
          autoComplete="off"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
          aria-invalid={showCheck && check.errors.length ? true : undefined}
          className={cx(
            'h-12 w-full rounded-xl bg-zinc-900 pl-3.5 pr-10 text-base text-zinc-50 ring-1 ring-inset transition placeholder:text-zinc-600 focus:outline-none focus:ring-2',
            showCheck && check.errors.length ? 'ring-red-400/60 focus:ring-red-400' : 'ring-white/10 focus:ring-zinc-400'
          )}
        />
        <span className="pointer-events-none absolute inset-y-0 right-3 grid place-items-center text-zinc-500">
          {loading ? <Loader2 size={16} className="animate-spin" /> : <MapPin size={16} />}
        </span>
      </div>

      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label={t('Address suggestions')}
          className="fade-in absolute inset-x-0 top-full z-40 mt-1.5 overflow-hidden rounded-2xl bg-zinc-900 shadow-2xl ring-1 ring-white/10"
        >
          {options.map((s, i) => (
            <li
              key={s.address}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onPointerDown={(e) => e.preventDefault()}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                pick(s);
                setFocused(false);
                inputRef.current?.blur(); // close the keyboard; the address is complete
              }}
              className={cx('flex min-h-12 cursor-pointer items-center gap-3 px-3.5 py-2.5 text-sm', i === active ? 'bg-white/[0.08]' : 'active:bg-white/[0.06]')}
            >
              {s.source === 'saved' ? <History size={16} className="shrink-0 text-zinc-500" /> : <MapPin size={16} className="shrink-0 text-[var(--brand)]" />}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-zinc-100">{s.address}</span>
                {s.source === 'saved' ? (
                  <span className="text-xs text-zinc-500">{t('Saved in this app')}</span>
                ) : !s.exact ? (
                  <span className="text-xs text-zinc-500">{t('Street match · check the building number')}</span>
                ) : null}
              </span>
            </li>
          ))}
          {remote.length > 0 && (
            <li role="presentation" className="border-t border-white/[0.06] px-3.5 py-1.5 text-[11px] text-zinc-500">
              {t('Map results © OpenStreetMap contributors, via Photon')}
            </li>
          )}
        </ul>
      )}

      {showCheck && didYouMean.length > 0 && (
        <div className="fade-in mt-2 overflow-hidden rounded-2xl bg-[color-mix(in_oklab,var(--brand)_10%,transparent)] ring-1 ring-inset ring-[color-mix(in_oklab,var(--brand)_25%,transparent)]">
          <div className="px-3.5 pt-2.5 text-xs font-medium text-zinc-400">{t('Did you mean')}</div>
          {didYouMean.map((s) => (
            <button
              key={s.address}
              type="button"
              onClick={() => pick(s)}
              className="press flex min-h-12 w-full items-center gap-3 px-3.5 py-2 text-left text-sm text-zinc-100"
            >
              <MapPin size={16} className="shrink-0 text-[var(--brand)]" />
              <span className="min-w-0 flex-1">{s.address}</span>
              <span className="shrink-0 text-xs font-semibold text-[var(--brand)]">{t('Use')}</span>
            </button>
          ))}
        </div>
      )}

      {msgs.length > 0 ? (
        <ul className="mt-1.5 space-y-1" aria-live="polite">
          {msgs.map(([kind, m]) => (
            <li
              key={m}
              className={cx(
                'flex items-start gap-1.5 text-xs leading-snug',
                kind === 'error' ? 'text-red-300' : kind === 'warn' ? 'text-amber-300' : kind === 'ok' ? 'text-emerald-300' : 'text-zinc-500'
              )}
            >
              {kind === 'ok' ? <CircleCheck size={14} className="shrink-0" /> : kind === 'info' ? <Loader2 size={14} className="shrink-0 animate-spin" /> : <CircleAlert size={14} className="mt-px shrink-0" />}
              {m}
            </li>
          ))}
        </ul>
      ) : (
        hint && <span className="mt-1.5 block text-xs text-zinc-500">{hint}</span>
      )}
    </div>
  );
}
