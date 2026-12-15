import { useRef, useState } from 'react';
import { FileText, Loader2, Paperclip, X } from 'lucide-react';
import { addDocFile, openDoc, removeDocFile } from '../lib/documents';
import { t } from '../lib/i18n';

/** Receipts, invoices or estimates backing up one deduction: PDFs or photos, kept with the photos. */
export default function Receipts({ docs = [], onChange }) {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const add = async (files) => {
    setBusy(true);
    setError('');
    const added = [];
    for (const f of files) {
      try {
        added.push(await addDocFile(f, 'receipt'));
      } catch (e) {
        setError(t(e.message));
      }
    }
    if (added.length) onChange([...docs, ...added]);
    setBusy(false);
  };
  const remove = async (d) => {
    if (!confirm(t('Remove “{name}”?', { name: d.name }))) return;
    await removeDocFile(d.id);
    onChange(docs.filter((x) => x.id !== d.id));
  };
  return (
    <div>
      <div className="mb-2 text-[13px] font-medium text-zinc-400">{t('Receipt, invoice or estimate')}</div>
      <div className="space-y-1.5">
        {docs.map((d) => (
          <div key={d.id} className="flex items-center gap-2 rounded-xl bg-white/[0.04] pl-3 ring-1 ring-inset ring-white/[0.06]">
            <FileText size={16} className="shrink-0 text-zinc-400" />
            <button onClick={() => openDoc(d)} className="min-h-11 min-w-0 flex-1 truncate text-left text-sm text-zinc-200">
              {d.name}
            </button>
            <button onClick={() => remove(d)} aria-label={t('Remove file {name}', { name: d.name })} className="grid h-11 w-11 place-items-center text-zinc-500">
              <X size={16} />
            </button>
          </div>
        ))}
        <button onClick={() => input.current?.click()} disabled={busy} className="press flex min-h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-medium text-[var(--brand)] ring-1 ring-inset ring-white/10">
          {busy ? <Loader2 size={16} className="animate-spin" /> : <Paperclip size={16} />} {t('Attach a PDF or photo')}
        </button>
      </div>
      {error && <p className="mt-1.5 text-xs text-red-300">{error}</p>}
      <p className="mt-1.5 text-xs leading-relaxed text-zinc-500">{t('Many states require receipts or estimates for repair charges. They’re added to the deduction packet.')}</p>
      <input
        ref={input}
        type="file"
        accept="application/pdf,image/*"
        multiple
        hidden
        aria-label={t('Receipt files')}
        onChange={(e) => {
          add([...e.target.files]);
          e.target.value = '';
        }}
      />
    </div>
  );
}
