import { useState } from 'react';
import { createPortal } from 'react-dom';
import { CircleHelp } from 'lucide-react';
import { BottomSheet, cx } from './ui';
import { GLOSSARY } from '../lib/glossary';
import { t } from '../lib/i18n';

/** One term: what it means and an example. */
function TermBody({ entry }) {
  return (
    <div className="space-y-3">
      <p className="text-[15px] leading-relaxed text-zinc-200">{t(entry.what)}</p>
      <Example>{t(entry.example)}</Example>
    </div>
  );
}

export function Example({ children, className }) {
  return (
    <div className={cx('rounded-xl bg-[color-mix(in_oklab,var(--brand)_10%,transparent)] px-3.5 py-2.5 text-sm leading-relaxed text-zinc-300 ring-1 ring-inset ring-[color-mix(in_oklab,var(--brand)_22%,transparent)]', className)}>
      <span className="font-semibold text-zinc-100">{t('Example')} </span>
      {children}
    </div>
  );
}

/** A list of options, each with what it means. rows: [[label, text]]. */
export function OptionList({ rows }) {
  return (
    <dl className="space-y-4">
      {rows.map(([label, text]) => (
        <div key={label}>
          <dt className="text-[15px] font-medium text-zinc-100">{t(label)}</dt>
          <dd className="mt-0.5 text-sm leading-relaxed text-zinc-400">{t(text)}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * A small "?" that opens a sheet explaining a term.
 * Pass `term` (a glossary key), or `title` with `children` for custom content.
 * `label` shows text next to the icon (e.g. "What do these mean?").
 */
export default function Explain({ term, title, children, label, className, size = 16, trigger }) {
  const [open, setOpen] = useState(false);
  const entry = term && GLOSSARY[term];
  const heading = title || (entry?.term && t(entry.term)) || t('What this means');
  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          e.preventDefault();
          setOpen(true);
        }}
        aria-label={label || trigger ? undefined : t('What is {term}?', { term: heading })}
        className={
          trigger
            ? className
            : cx(
                'press inline-flex shrink-0 items-center gap-1 rounded-full align-middle text-zinc-500 hover:text-zinc-300',
                label ? 'min-h-10 px-1 text-[13px] font-medium' : "relative h-8 w-8 justify-center after:absolute after:-inset-1.5 after:content-['']", // 44px to tap, 32px in the layout
                className
              )
        }
      >
        {trigger || (
          <>
            <CircleHelp size={size} strokeWidth={2} />
            {label}
          </>
        )}
      </button>
      {open &&
        createPortal(
          <BottomSheet open onClose={() => setOpen(false)} title={heading}>
            {entry ? <TermBody entry={entry} /> : children}
          </BottomSheet>,
          document.body
        )}
    </>
  );
}
