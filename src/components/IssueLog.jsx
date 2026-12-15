import { useRef, useState } from 'react';
import { Camera, CheckCircle2, Mail, Plus, Wrench } from 'lucide-react';
import { BottomSheet, Btn, CameraInput, Chip, Empty, Field, Group, Lightbox, Photo, Row, Screen, VoiceNote } from './ui';
import { DocSection, ReportPhoto } from './Report';
import { fmtDate, todayISO, uid } from '../lib/templates';
import { deletePhoto } from '../lib/photos';
import { mailto } from '../lib/exporter';
import { t } from '../lib/i18n';

const HOW = ['Email', 'Text', 'Portal', 'Phone', 'In person', 'Letter'];

/** Emails the other party about a problem: the renter reports it, the landlord confirms it's logged. */
function noticeEmail(role, rec, issue) {
  const where = role === 'renter' ? rec.fullAddress : rec.address;
  const subject = `Repair request: ${issue.title} — ${where}`;
  const body =
    role === 'renter'
      ? `Hello${rec.landlordName ? ' ' + rec.landlordName : ''},\n\nI'm reporting a problem at ${where}${issue.room ? ` (${issue.room})` : ''}:\n\n${issue.title}${issue.details ? `\n${issue.details}` : ''}\n\nFirst noticed ${fmtDate(issue.noticedOn)}. I have dated photos and can share them. Please let me know when it can be repaired.\n\nThank you,\n${rec.tenantName || ''}`
      : `Hello${rec.tenantName ? ' ' + rec.tenantName : ''},\n\nThanks for reporting this problem at ${where}${issue.room ? ` (${issue.room})` : ''}:\n\n${issue.title}${issue.details ? `\n${issue.details}` : ''}\n\nWe've logged it and will follow up to schedule the repair.\n\nThank you`;
  return mailto(role === 'renter' ? rec.landlordEmail : rec.tenantEmail, subject, body);
}

/**
 * Problems reported during the lease. Renters record when they told the landlord, landlords record
 * when the tenant reported it; both record the repair. At move-out this shows what was already known.
 */
export default function IssueLog({ role, rec, upd, back }) {
  const issues = rec.issues || [];
  const [editing, setEditing] = useState(null);
  const [lightbox, setLightbox] = useState(null);
  const open = issues.filter((i) => !i.fixedOn);
  const fixed = issues.filter((i) => i.fixedOn);
  const save = (issue) =>
    upd((r) => {
      r.issues = r.issues || [];
      const i = r.issues.findIndex((x) => x.id === issue.id);
      if (i >= 0) r.issues[i] = issue;
      else r.issues.unshift(issue);
    });
  const remove = async (issue) => {
    if (!confirm(t('Delete “{title}” and its photos?', { title: issue.title }))) return;
    for (const p of issue.photos) await deletePhoto(p.id);
    upd((r) => (r.issues = r.issues.filter((x) => x.id !== issue.id)));
    setEditing(null);
  };
  const blank = () => ({ id: uid('iss'), title: '', room: '', details: '', photos: [], noticedOn: todayISO(), reportedOn: '', reportedHow: '', fixedOn: '', fixNote: '', createdAt: Date.now() });

  const list = (items) =>
    items.map((i) => (
      <Row key={i.id} onClick={() => setEditing(i)}>
        {i.photos[0] ? <Photo id={i.photos[0].id} className="h-12 w-12 shrink-0" /> : <Wrench size={18} className="mx-3 shrink-0 text-zinc-500" />}
        <div className="min-w-0 flex-1">
          <div className="truncate text-[15px]">{i.title}</div>
          <div className="text-xs text-zinc-500">
            {[i.room && t(i.room), i.reportedOn ? (role === 'renter' ? t('Landlord told {date}', { date: fmtDate(i.reportedOn) }) : t('Reported {date}', { date: fmtDate(i.reportedOn) })) : role === 'renter' ? t('Landlord not told yet') : '', i.fixedOn ? t('Fixed {date}', { date: fmtDate(i.fixedOn) }) : '']
              .filter(Boolean)
              .join(' · ')}
          </div>
        </div>
      </Row>
    ));

  return (
    <Screen
      title={t('Problems during the lease')}
      subtitle={role === 'renter' ? rec.nickname : rec.name}
      back={back}
      footer={
        <Btn className="flex-1" icon={Plus} onClick={() => setEditing(blank())}>
          {t('Log a problem')}
        </Btn>
      }
    >
      <p className="mb-5 text-sm leading-relaxed text-zinc-400">
        {role === 'renter'
          ? t('Log leaks, broken appliances and anything else that goes wrong, with photos and the date you told your landlord. At move-out it shows the problem was reported, not caused by neglect.')
          : t('Log repair requests from the tenant, with photos, the date reported and the date fixed. At move-out it shows what was already known and repaired.')}
      </p>
      {!issues.length && (
        <Empty icon={Wrench} title={t('Nothing logged')}>
          {t('Tap Log a problem when something breaks.')}
        </Empty>
      )}
      {open.length > 0 && <Group title={t('Open · {n}', { n: open.length })}>{list(open)}</Group>}
      {fixed.length > 0 && <Group title={t('Fixed · {n}', { n: fixed.length })}>{list(fixed)}</Group>}
      {editing && (
        <IssueSheet
          key={editing.id}
          role={role}
          rec={rec}
          initial={editing}
          isNew={!issues.some((x) => x.id === editing.id)}
          onClose={() => setEditing(null)}
          onSave={(i) => {
            save(i);
            setEditing(null);
          }}
          onDelete={remove}
          onPhoto={setLightbox}
        />
      )}
      <Lightbox id={lightbox} onClose={() => setLightbox(null)} />
    </Screen>
  );
}

function IssueSheet({ role, rec, initial, isNew, onClose, onSave, onDelete, onPhoto }) {
  const [f, setF] = useState(initial);
  const cam = useRef(null);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e?.target ? e.target.value : e }));
  const address = role === 'renter' ? rec.fullAddress : rec.address;
  const email = role === 'renter' ? rec.landlordEmail : rec.tenantEmail;
  const valid = f.title.trim();
  // Photos taken in this sheet are deleted again if it's closed without saving.
  const cancel = async () => {
    const kept = new Set(initial.photos.map((p) => p.id));
    for (const p of f.photos) if (!kept.has(p.id)) await deletePhoto(p.id);
    onClose();
  };
  return (
    <BottomSheet
      open
      onClose={cancel}
      title={isNew ? t('Log a problem') : f.title}
      subtitle={isNew ? address : t('Problem during the lease')}
      footer={
        <>
          {!isNew && (
            <Btn variant="secondary" onClick={() => onDelete(f)}>
              {t('Delete')}
            </Btn>
          )}
          <Btn className="flex-1" disabled={!valid} onClick={() => onSave({ ...f, title: f.title.trim() })}>
            {t('Save')}
          </Btn>
        </>
      }
    >
      <div className="space-y-4">
        <Field label={t('What’s wrong')} placeholder={t('e.g. Kitchen faucet leaking under the sink')} value={f.title} onChange={set('title')} autoFocus={isNew} />
        {rec.rooms?.length > 0 && (
          <div>
            <span className="mb-1.5 block text-[13px] font-medium text-zinc-400">{t('Room')}</span>
            <div className="flex flex-wrap gap-1.5">
              {rec.rooms.map((r) => (
                <Chip key={r.id} active={f.room === r.name} onClick={() => setF((x) => ({ ...x, room: x.room === r.name ? '' : r.name }))}>
                  {t(r.name)}
                </Chip>
              ))}
            </div>
          </div>
        )}
        <VoiceNote value={f.details} onChange={set('details')} placeholder={t('Details: when it started, how bad it is')} />
        <div>
          <span className="mb-1.5 block text-[13px] font-medium text-zinc-400">{t('Photos')}</span>
          <div className="flex flex-wrap gap-2">
            {f.photos.map((p) => (
              <Photo key={p.id} id={p.id} className="h-16 w-20" onClick={() => onPhoto(p.id)} />
            ))}
            <button onClick={() => cam.current?.open()} className="press grid h-16 w-20 place-items-center rounded-xl text-zinc-400 ring-1 ring-inset ring-white/10" aria-label={t('Add photo')}>
              <Camera size={20} />
            </button>
          </div>
          <CameraInput
            ref={cam}
            multiple
            meta={() => ({ address, label: `Problem: ${f.title || 'during lease'}` })}
            onCaptured={(shots) => setF((x) => ({ ...x, photos: [...x.photos, ...shots.map(({ id, ts, hash }) => ({ id, ts, hash }))] }))}
          />
        </div>
        <Field label={t('First noticed')} type="date" value={f.noticedOn} onChange={set('noticedOn')} />
        <div className="grid grid-cols-2 gap-3">
          <Field label={role === 'renter' ? t('Told landlord on') : t('Tenant reported on')} type="date" value={f.reportedOn} onChange={set('reportedOn')} />
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-medium text-zinc-400">{t('How')}</span>
            <select value={f.reportedHow} onChange={set('reportedHow')} className="h-12 w-full rounded-xl bg-zinc-900 px-3 text-base text-zinc-50 ring-1 ring-inset ring-white/10">
              <option value="">—</option>
              {HOW.map((h) => (
                <option key={h} value={h}>
                  {t(h)}
                </option>
              ))}
            </select>
          </label>
        </div>
        {email && valid && (
          <a
            href={noticeEmail(role, rec, f)}
            onClick={() => !f.reportedOn && setF((x) => ({ ...x, reportedOn: todayISO(), reportedHow: x.reportedHow || 'Email' }))}
            className="press flex min-h-12 items-center justify-center gap-2 rounded-2xl text-sm font-medium text-[var(--brand)] ring-1 ring-inset ring-white/10"
          >
            <Mail size={16} /> {role === 'renter' ? t('Email landlord about it') : t('Email tenant that it’s logged')}
          </a>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('Fixed on')} type="date" value={f.fixedOn} onChange={set('fixedOn')} />
          <Field label={t('Repair note')} placeholder={t('Who fixed it')} value={f.fixNote} onChange={set('fixNote')} />
        </div>
      </div>
    </BottomSheet>
  );
}

/** Report section: the problems logged during the lease, with dates and photos. */
export function IssueLogSection({ issues, role }) {
  if (!issues?.length) return null;
  return (
    <DocSection title="Problems reported during the lease">
      <div className="space-y-5">
        {issues.map((i) => (
          <div key={i.id} className="avoid-break border-t border-zinc-200 pt-3">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4">
              <div className="font-medium text-zinc-950">
                {i.room && <span className="text-zinc-400">{i.room} · </span>}
                {i.title}
              </div>
              <div className="flex items-center gap-1 text-[11px] text-zinc-500">
                {i.fixedOn && <CheckCircle2 size={11} />}
                {i.fixedOn ? `Fixed ${fmtDate(i.fixedOn)}` : 'Not fixed'}
              </div>
            </div>
            <p className="mt-1 text-[12px] text-zinc-600">
              Noticed {fmtDate(i.noticedOn)}
              {i.reportedOn ? ` · ${role === 'renter' ? 'landlord told' : 'reported by tenant'} ${fmtDate(i.reportedOn)}${i.reportedHow ? ` (${i.reportedHow.toLowerCase()})` : ''}` : ''}
              {i.fixNote ? ` · ${i.fixNote}` : ''}
            </p>
            {i.details && <p className="mt-1 text-zinc-600">{i.details}</p>}
            {i.photos.length > 0 && (
              <div className="mt-2 grid grid-cols-4 gap-2">
                {i.photos.map((p) => (
                  <ReportPhoto key={p.id} id={p.id} />
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </DocSection>
  );
}
