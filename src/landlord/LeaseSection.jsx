import { useRef, useState } from 'react';
import { ExternalLink, FileText, Link2, Loader2, Paperclip, ScanText, Share, Trash2 } from 'lucide-react';
import { BottomSheet, Btn, Field, Group, IconButton, Row } from '../components/ui';
import { PROVIDER_NAMES, addDocFile, docBlob, fmtBytes, openDoc, parseLeaseLink, removeDocFile, shareDoc } from '../lib/documents';
import LeaseTermsSheet from '../components/LeaseTerms';
import { fmtDate, uid } from '../lib/templates';
import { useUnit } from './hooks';
import { t } from '../lib/i18n';

/** The unit's lease: files stored on this device and links to where it's kept in other apps. */
export default function LeaseSection({ unit }) {
  const upd = useUnit(unit.id);
  const lease = unit.lease || { docs: [], links: [] };
  const fileInput = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [linking, setLinking] = useState(false);
  const [reading, setReading] = useState(null);

  const addFiles = async (files) => {
    setBusy(true);
    setError('');
    const added = [];
    for (const f of files) {
      try {
        added.push(await addDocFile(f, 'lease'));
      } catch (e) {
        setError(t(e.message));
      }
    }
    if (added.length) upd((u) => (u.lease = { links: [], ...u.lease, docs: [...(u.lease?.docs || []), ...added] }));
    setBusy(false);
  };

  const removeDoc = async (doc) => {
    if (!confirm(t('Delete “{name}” from this device?', { name: doc.name }))) return;
    await removeDocFile(doc.id);
    upd((u) => (u.lease.docs = u.lease.docs.filter((d) => d.id !== doc.id)));
  };

  const removeLink = (link) => {
    if (!confirm(t('Remove the link to {app}? The lease stays in that app.', { app: link.provider || link.host }))) return;
    upd((u) => (u.lease.links = u.lease.links.filter((l) => l.id !== link.id)));
  };

  const empty = !lease.docs.length && !lease.links.length;
  return (
    <Group title={t('Lease')}>
      {empty && (
        <div className="px-4 py-3.5 text-sm leading-snug text-zinc-500">
          {t('Keep the signed lease with this unit: add the PDF or photos of each page, or link to where it’s kept, like DocuSign, Google Drive or your property software.')}
        </div>
      )}
      {lease.docs.map((d) => (
        <div key={d.id} className="flex items-center">
          <Row onClick={() => openDoc(d)} className="min-w-0 flex-1 pr-1">
            <FileText size={18} className="shrink-0 text-zinc-400" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[15px]">{d.name}</div>
              <div className="text-xs text-zinc-500">
                {d.type === 'application/pdf' ? 'PDF' : t('Picture')} · {fmtBytes(d.size)} · {t('added {date}', { date: fmtDate(d.addedAt) })} · {t('fingerprint')} <span className="font-mono">{d.hash.slice(0, 8)}</span>
              </div>
            </div>
          </Row>
          {d.type === 'application/pdf' && (
            <IconButton label={t('Read key terms in {name}', { name: d.name })} className="h-11 w-11 text-zinc-400" onClick={async () => setReading({ blob: await docBlob(d.id), name: d.name })}>
              <ScanText size={16} />
            </IconButton>
          )}
          <IconButton label={t('Share {name}', { name: d.name })} className="h-11 w-11 text-zinc-400" onClick={() => shareDoc(d)}>
            <Share size={16} />
          </IconButton>
          <IconButton label={t('Delete {name}', { name: d.name })} className="mr-1 h-11 w-11 text-zinc-500" onClick={() => removeDoc(d)}>
            <Trash2 size={16} />
          </IconButton>
        </div>
      ))}
      {lease.links.map((l) => (
        <div key={l.id} className="flex items-center">
          <Row className="min-w-0 flex-1 pr-1" onClick={() => window.open(l.url, '_blank', 'noopener')}>
            <ExternalLink size={18} className="shrink-0 text-zinc-400" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[15px]">{l.label || t('Lease in {app}', { app: l.provider || l.host })}</div>
              <div className="truncate text-xs text-zinc-500">
                {l.provider ? `${l.provider} · ` : ''}
                {l.host} · {t('linked {date}', { date: fmtDate(l.addedAt) })}
              </div>
            </div>
          </Row>
          <IconButton label={t('Remove link to {app}', { app: l.provider || l.host })} className="mr-1 h-11 w-11 text-zinc-500" onClick={() => removeLink(l)}>
            <Trash2 size={16} />
          </IconButton>
        </div>
      ))}
      {error && <div className="px-4 py-2.5 text-xs text-red-300">{error}</div>}
      <div className="flex divide-x divide-white/[0.06]">
        <button onClick={() => fileInput.current?.click()} disabled={busy} className="press flex min-h-12 flex-1 items-center justify-center gap-2 text-sm font-medium text-[var(--brand)]">
          {busy ? <Loader2 size={16} className="animate-spin" /> : <Paperclip size={16} />} {t('Add lease file')}
        </button>
        <button onClick={() => setLinking(true)} className="press flex min-h-12 flex-1 items-center justify-center gap-2 text-sm font-medium text-[var(--brand)]">
          <Link2 size={16} /> {t('Link from another app')}
        </button>
      </div>
      <input
        ref={fileInput}
        type="file"
        accept="application/pdf,image/*"
        multiple
        hidden
        aria-label={t('Lease files')}
        onChange={(e) => {
          addFiles([...e.target.files]);
          e.target.value = '';
        }}
      />
      <LeaseTermsSheet
        blob={reading?.blob}
        name={reading?.name}
        onClose={() => setReading(null)}
        fields={{ deposit: unit.deposit, leaseStart: unit.leaseStart, leaseEnd: unit.leaseEnd }}
        onApply={(f) => {
          upd((u) => Object.assign(u, f));
          setReading(null);
        }}
      />
      <LinkSheet
        open={linking}
        onClose={() => setLinking(false)}
        onSave={(link) => {
          upd((u) => (u.lease = { docs: [], ...u.lease, links: [...(u.lease?.links || []), link] }));
          setLinking(false);
        }}
      />
    </Group>
  );
}

function LinkSheet({ open, onClose, onSave }) {
  const [url, setUrl] = useState('');
  const [label, setLabel] = useState('');
  const [tried, setTried] = useState(false);
  const parsed = parseLeaseLink(url);
  const close = () => {
    setUrl('');
    setLabel('');
    setTried(false);
    onClose();
  };
  const save = () => {
    setTried(true);
    if (parsed.error) return;
    onSave({ id: uid('link'), url: parsed.url, host: parsed.host, provider: parsed.provider, label: label.trim(), addedAt: Date.now() });
    close();
  };
  return (
    <BottomSheet
      open={open}
      onClose={close}
      title={t('Link the lease')}
      subtitle={t('Where it’s signed or stored')}
      footer={
        <Btn className="w-full" onClick={save}>
          {t('Save link')}
        </Btn>
      }
    >
      <div className="space-y-4">
        <p className="text-sm leading-relaxed text-zinc-400">
          {t('In the app that holds the lease, use Share or Copy link, then paste it here. Opening it takes you to that app, which handles sign-in and access.')}
        </p>
        <Field
          label={t('Link')}
          type="url"
          inputMode="url"
          autoComplete="off"
          placeholder="https://…"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          hint={
            url.trim() && !parsed.error
              ? parsed.provider
                ? t('Recognized: {app}', { app: parsed.provider })
                : t('Link to {host}', { host: parsed.host })
              : tried && parsed.error
              ? t(parsed.error)
              : undefined
          }
        />
        <Field label={t('Name (optional)')} placeholder={t('e.g. Signed lease 2026–27')} value={label} onChange={(e) => setLabel(e.target.value)} />
        <p className="text-xs leading-relaxed text-zinc-500">{t('Recognized apps: {apps}. Links to any other site work too.', { apps: PROVIDER_NAMES.join(', ') })}</p>
        <p className="text-xs leading-relaxed text-zinc-500">
          {t('To keep a copy here instead, download the lease from that app and use Add lease file. On a phone, Add lease file can also pick from iCloud Drive, Google Drive, Dropbox or OneDrive.')}
        </p>
      </div>
    </BottomSheet>
  );
}
