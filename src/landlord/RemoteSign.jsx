import { useEffect, useState } from 'react';
import { Check, Copy, Link2, Loader2, Lock, Send, ShieldAlert, ShieldCheck } from 'lucide-react';
import { go, useStore } from '../lib/store';
import { Btn, Field, Screen, cx } from '../components/ui';
import SignaturePad from '../components/SignaturePad';
import { fmtStamp } from '../lib/templates';
import { mailto } from '../lib/exporter';
import { buildSignRequest, buildSignedReply, decodePayload, expandSignature, summaryFingerprint, verifyReply } from '../lib/remoteSign';
import { shortHash } from '../lib/photos';
import { celebrate } from '../lib/celebrate';
import { t, tn } from '../lib/i18n';

export async function shareLink({ url, title, text, email, subject }) {
  if (navigator.share) {
    try {
      await navigator.share({ title, text, url });
      return 'shared';
    } catch (e) {
      if (e?.name === 'AbortError') return 'cancelled';
    }
  }
  try {
    await navigator.clipboard.writeText(url);
  } catch {
    /* clipboard blocked */
  }
  if (email !== undefined) location.href = mailto(email, subject, `${text}\n\n${url}`);
  return 'copied';
}

/** Landlord side, inside the move-in baseline: send a signing link and accept the reply. */
export function SendForSignature({ unit, upd, company }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [paste, setPaste] = useState('');
  const req = unit.signRequest;

  const send = async () => {
    setBusy(true);
    setMsg('');
    try {
      const { link, fp, requestedAt } = await buildSignRequest(unit, company);
      upd((u) => (u.signRequest = { fp, requestedAt, sentAt: Date.now() }));
      const r = await shareLink({
        url: link,
        title: `Move-in inspection — ${unit.name}`,
        text: `Hi ${unit.tenantName}, please review and sign the move-in inspection for ${unit.address}. The link opens the checklist on your phone; I’ll also send the photo report as a PDF.`,
        email: unit.tenantEmail || '',
        subject: `Please sign: move-in inspection — ${unit.address}`,
      });
      if (r === 'copied') setMsg(t('Link copied and an email draft opened. Send the move-in report PDF too, so the tenant can see the photos.'));
      else if (r === 'shared') setMsg(t('Link sent. Send the move-in report PDF too, so the tenant can see the photos.'));
    } catch (e) {
      setMsg(t('Couldn’t build the link: {error}', { error: t(e.message) }));
    } finally {
      setBusy(false);
    }
  };

  const openReply = () => {
    const m = paste.match(/#\/signed\/([A-Za-z0-9_-]+)/);
    if (!m) return setMsg(t('That doesn’t look like a signed reply link.'));
    go(`signed/${m[1]}`);
  };

  return (
    <div className="space-y-3 rounded-2xl bg-zinc-900/70 p-4 ring-1 ring-inset ring-white/[0.06]">
      <div className="text-[15px] font-medium tracking-tight">{t('Tenant not here?')}</div>
      <p className="text-sm leading-relaxed text-zinc-400">
        {t('Send a signing link. The tenant reviews the checklist on their own phone, signs, and sends a link back. It only attaches if the baseline hasn’t changed since you sent it.')}
      </p>
      <Btn variant="secondary" className="w-full" icon={busy ? Loader2 : Send} onClick={send} disabled={busy}>
        {req ? t('Send a new signing link') : t('Send signing link')}
      </Btn>
      {req && (
        <>
          <div className="text-xs text-zinc-500">
            {t('Link sent {when}', { when: fmtStamp(req.sentAt) })} · {t('fingerprint')} <span className="font-mono">{shortHash(req.fp)}</span>
          </div>
          <div className="flex gap-2">
            <input
              value={paste}
              onChange={(e) => setPaste(e.target.value)}
              placeholder={t('Paste the tenant’s reply link')}
              aria-label={t('Tenant’s reply link')}
              className="h-12 min-w-0 flex-1 rounded-xl bg-zinc-950/60 px-3.5 text-sm text-zinc-50 ring-1 ring-inset ring-white/10 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-zinc-400"
            />
            <Btn variant="secondary" onClick={openReply} disabled={!paste.trim()} aria-label={t('Open reply')}>
              <Link2 size={18} />
            </Btn>
          </div>
        </>
      )}
      {msg && (
        <p className="text-sm text-zinc-300" role="status">
          {msg}
        </p>
      )}
    </div>
  );
}

/** Tenant side: opened from the landlord's link. Works on a phone that has never used the app. */
export function SignRequestScreen({ data }) {
  const [req, setReq] = useState(null);
  const [err, setErr] = useState('');
  const [name, setName] = useState('');
  const [sig, setSig] = useState(null);
  const [agree, setAgree] = useState(false);
  const [reply, setReply] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const r = await decodePayload(data);
        const { fp, ...summary } = r;
        if (r.kind !== 'movein' || (await summaryFingerprint(summary)) !== fp) throw new Error('This link is damaged or was edited.');
        setReq(r);
        setName(r.tenant || '');
      } catch (e) {
        setErr(t(e.message || 'This link couldn’t be read.'));
      }
    })();
  }, [data]);

  if (err)
    return (
      <Screen title={t('Sign move-in inspection')} back="">
        <p className="flex items-start gap-2 text-sm text-red-300">
          <ShieldAlert size={16} className="mt-0.5 shrink-0" /> {err} {t('Ask for a new link.')}
        </p>
      </Screen>
    );
  if (!req)
    return (
      <Screen title={t('Sign move-in inspection')} back="">
        <Loader2 className="animate-spin text-zinc-500" size={18} />
      </Screen>
    );

  const photos = req.rooms.reduce((n, r) => n + r.items.reduce((m, i) => m + i.photos.length, 0), 0);
  const sign = async () => {
    setReply(await buildSignedReply(req, name.trim(), sig));
    celebrate({ big: true });
  };

  return (
    <Screen title={t('Sign move-in inspection')} subtitle={req.unit} back="">
      <div className="mb-6">
        <div className="text-sm text-zinc-500">{t('From {company}', { company: req.company })}</div>
        <h2 className="mt-1 text-xl font-semibold tracking-tight">{req.address}</h2>
        <p className="mt-2 text-sm leading-relaxed text-zinc-400">
          {tn(photos, 'Review the condition recorded for each room. {n} photo was taken; compare it with the PDF report your landlord sent. If something is missing or wrong, don’t sign yet. Reply to your landlord first.', 'Review the condition recorded for each room. {n} photos were taken; compare them with the PDF report your landlord sent. If something is missing or wrong, don’t sign yet. Reply to your landlord first.')}
        </p>
      </div>

      {req.rooms.map((r) => (
        <section key={r.name} className="mb-5">
          <h3 className="mb-2 px-1 text-[13px] font-medium text-zinc-500">{t(r.name)}</h3>
          <div className="divide-y divide-white/[0.06] overflow-hidden rounded-2xl bg-zinc-900/70 ring-1 ring-inset ring-white/[0.06]">
            {r.items.map((i) => (
              <div key={i.name} className="flex items-baseline gap-3 px-4 py-3 text-sm">
                <span className="flex-1 font-medium text-zinc-100">{t(i.name)}</span>
                <span className="text-right text-zinc-400">{i.note ? t(i.note) : t('No note')}</span>
                <span className="tabular w-14 shrink-0 text-right text-xs text-zinc-500">{i.photos.length ? tn(i.photos.length, '{n} photo', '{n} photos') : ''}</span>
              </div>
            ))}
          </div>
        </section>
      ))}

      <p className="mb-6 px-1 text-xs text-zinc-500">
        {t('Inspection fingerprint')} <span className="font-mono">{shortHash(req.fp)}</span>. {t('It covers every note and photo fingerprint above, so your signature applies only to this exact version.')}
      </p>

      {reply ? (
        <div className="space-y-3 rounded-2xl bg-emerald-400/10 p-4 ring-1 ring-inset ring-emerald-400/30">
          <div className="flex items-center gap-2 text-[15px] font-medium text-emerald-300">
            <Check size={16} className="pop-in" /> {t('Signed! Now send it back.')}
          </div>
          <p className="text-sm text-zinc-300">{t('Your signature is in this link. Send it to {company} so they can attach it.', { company: req.company })}</p>
          <Btn
            className="w-full"
            icon={Send}
            onClick={async () => {
              const r = await shareLink({ url: reply, title: 'Signed move-in inspection', text: `Signed move-in inspection for ${req.address}.` });
              if (r === 'copied') setCopied(true);
            }}
          >
            {t('Send signed link')}
          </Btn>
          <Btn
            variant="secondary"
            className="w-full"
            icon={copied ? Check : Copy}
            onClick={() => navigator.clipboard?.writeText(reply).then(() => setCopied(true))}
          >
            {copied ? t('Copied') : t('Copy link')}
          </Btn>
        </div>
      ) : (
        <div className="space-y-5">
          <Field label={t('Your name')} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
          <SignaturePad onChange={setSig} />
          <button type="button" onClick={() => setAgree(!agree)} className="flex min-h-12 w-full items-start gap-3 text-left text-sm leading-snug text-zinc-300">
            <span className={cx('mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md ring-1 ring-inset', agree ? 'bg-[var(--brand)] text-[var(--brand-ink)] ring-[var(--brand)]' : 'ring-white/25')}>
              {agree && <Check size={13} strokeWidth={3} />}
            </span>
            {t('I’ve reviewed the photos and notes, and they accurately show the unit’s condition at move-in.')}
          </button>
          <Btn className="w-full" icon={Lock} disabled={!sig || !agree || !name.trim()} onClick={sign}>
            {t('Sign')}
          </Btn>
        </div>
      )}
    </Screen>
  );
}

/** Landlord side: opened from the tenant's reply link. */
export function SignedReplyScreen({ data }) {
  const { state, update } = useStore();
  const [reply, setReply] = useState(null);
  const [check, setCheck] = useState(null);
  const unit = reply && state.landlord.units.find((u) => u.id === reply.unitId);

  useEffect(() => {
    decodePayload(data)
      .then(async (r) => setReply({ ...r, signature: r.signature ? await expandSignature(r.signature) : null }))
      .catch(() => setCheck({ ok: false, reason: 'This link couldn’t be read.' }));
  }, [data]);

  useEffect(() => {
    if (reply) verifyReply(reply, unit, state.landlord.company).then(setCheck);
  }, [reply, unit, state.landlord.company]);

  const attach = () => {
    update((s) => {
      const u = s.landlord.units.find((x) => x.id === reply.unitId);
      u.moveInSignoff = { name: reply.name, signature: reply.signature, ts: reply.ts, remote: true, fp: reply.fp, receivedAt: Date.now() };
    });
    celebrate({ big: true });
    go(`landlord/${reply.unitId}`);
  };

  return (
    <Screen title={t('Signed inspection')} subtitle={unit?.name} back="landlord">
      {!check ? (
        <Loader2 className="animate-spin text-zinc-500" size={18} />
      ) : (
        <div className="space-y-5">
          {reply?.signature && <img src={reply.signature} alt={t('Tenant signature')} className="h-28 w-full rounded-xl bg-[#fafafa] object-contain" />}
          {reply?.name && (
            <div className="text-sm text-zinc-400">
              <span className="font-medium text-zinc-100">{reply.name}</span> · {t('signed {when}', { when: fmtStamp(reply.ts) })}
            </div>
          )}
          <p className={cx('flex items-start gap-2 text-sm', check.ok ? 'text-emerald-300' : 'text-amber-300')}>
            {check.ok ? <ShieldCheck size={16} className="mt-0.5 shrink-0" /> : <ShieldAlert size={16} className="mt-0.5 shrink-0" />}
            {check.ok ? t('Matches the inspection you sent (fingerprint {fp}).', { fp: shortHash(reply.fp) }) : t(check.reason)}
          </p>
          {unit?.moveInSignoff && check.ok && <p className="text-sm text-zinc-500">{t('This unit is already signed. Attaching replaces the current signature.')}</p>}
          {check.ok && (
            <Btn className="w-full" icon={Lock} onClick={attach}>
              {t('Attach signature and lock baseline')}
            </Btn>
          )}
        </div>
      )}
    </Screen>
  );
}
