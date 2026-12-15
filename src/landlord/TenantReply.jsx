import { useEffect, useState } from 'react';
import { Check, Copy, Link2, Loader2, Lock, Send, ShieldAlert, ShieldCheck } from 'lucide-react';
import { go, useStore } from '../lib/store';
import { Btn, Field, Screen, cx } from '../components/ui';
import SignaturePad from '../components/SignaturePad';
import { DocSection } from '../components/Report';
import { fmtStamp, money } from '../lib/templates';
import { buildPacketReply, buildPacketRequest, decodePayload, expandSignature, summaryFingerprint, verifyPacketReply } from '../lib/remoteSign';
import { shortHash } from '../lib/photos';
import { celebrate } from '../lib/celebrate';
import { stateFromAddress } from '../lib/address';
import { depositInterest } from '../components/InterestCard';
import { shareLink } from './RemoteSign';
import { t } from '../lib/i18n';

const unitInterest = (unit) => depositInterest(unit, unit.state || stateFromAddress(unit.address), unit.leaseStart, unit.moveOut.date || new Date().toISOString().slice(0, 10)).amount;
const tally = (reply) => {
  const disputed = reply.answers.filter((a) => !a.ok).length;
  return disputed ? `Disputed ${disputed} of ${reply.answers.length} charges` : `Accepted all ${reply.answers.length} charges`;
};
/** Same as tally, translated for screens (tally itself stays English for the report). */
const tallyT = (reply) => {
  const disputed = reply.answers.filter((a) => !a.ok).length;
  return disputed ? t('Disputed {n} of {total} charges', { n: disputed, total: reply.answers.length }) : t('Accepted all {total} charges', { total: reply.answers.length });
};

/** Landlord side, in the deduction packet: send a link the tenant answers charge by charge. */
export function PacketReplyCard({ unit, upd, company, interest }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [paste, setPaste] = useState('');
  const req = unit.moveOut.replyRequest;
  const got = unit.moveOut.tenantReply;

  const send = async () => {
    setBusy(true);
    setMsg('');
    try {
      const { link, fp, requestedAt } = await buildPacketRequest(unit, company, interest);
      upd((u) => {
        u.moveOut.replyRequest = { fp, requestedAt, sentAt: Date.now() };
        u.moveOut.tenantReply = null;
      });
      const r = await shareLink({
        url: link,
        title: `Deposit deductions — ${unit.name}`,
        text: `Hi ${unit.tenantName}, here are the deductions from your deposit for ${unit.address}. The link lets you accept or dispute each charge and sign your answer.`,
        email: unit.tenantEmail || '',
        subject: `Your deposit deductions — ${unit.address}`,
      });
      if (r !== 'cancelled') setMsg(r === 'copied' ? t('Link copied and an email draft opened.') : t('Link sent.'));
    } catch (e) {
      setMsg(t('Couldn’t build the link: {error}', { error: t(e.message) }));
    } finally {
      setBusy(false);
    }
  };

  const openReply = () => {
    const m = paste.match(/#\/replied\/([A-Za-z0-9_-]+)/);
    if (!m) return setMsg(t('That doesn’t look like a reply link.'));
    go(`replied/${m[1]}`);
  };

  return (
    <div className="space-y-3 rounded-2xl bg-zinc-900/70 p-4 ring-1 ring-inset ring-white/[0.06]">
      <div className="text-[15px] font-medium tracking-tight">{t('Tenant’s answer')}</div>
      {got ? (
        <p className={cx('flex items-start gap-2 text-sm', got.answers.some((a) => !a.ok) ? 'text-amber-300' : 'text-emerald-300')}>
          <ShieldCheck size={16} className="mt-0.5 shrink-0" /> {tallyT(got)} · {t('signed by {name} {when}. It’s in the packet.', { name: got.name, when: fmtStamp(got.ts) })}
        </p>
      ) : (
        <p className="text-sm leading-relaxed text-zinc-400">
          {t('Send a link where the tenant accepts or disputes each charge and signs. A signed acceptance settles it; a dispute tells you exactly which charges to talk about.')}
        </p>
      )}
      <Btn variant="secondary" className="w-full" icon={busy ? Loader2 : Send} onClick={send} disabled={busy}>
        {req ? t('Send a new reply link') : t('Ask tenant to reply')}
      </Btn>
      {req && !got && (
        <>
          <div className="text-xs text-zinc-500">
            {t('Link sent {when}', { when: fmtStamp(req.sentAt) })} · {t('fingerprint')} <span className="font-mono">{shortHash(req.fp)}</span>
          </div>
          <div className="flex gap-2">
            <input
              value={paste}
              onChange={(e) => setPaste(e.target.value)}
              placeholder={t('Paste the tenant’s reply link')}
              aria-label={t('Tenant’s packet reply link')}
              className="h-12 min-w-0 flex-1 rounded-xl bg-zinc-950/60 px-3.5 text-sm text-zinc-50 ring-1 ring-inset ring-white/10 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-zinc-400"
            />
            <Btn variant="secondary" onClick={openReply} disabled={!paste.trim()} aria-label={t('Open packet reply')}>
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
export function PacketReplyScreen({ data }) {
  const [req, setReq] = useState(null);
  const [err, setErr] = useState('');
  const [answers, setAnswers] = useState([]);
  const [name, setName] = useState('');
  const [sig, setSig] = useState(null);
  const [reply, setReply] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const r = await decodePayload(data);
        const { fp, ...summary } = r;
        if (r.kind !== 'packet' || (await summaryFingerprint(summary)) !== fp) throw new Error('This link is damaged or was edited.');
        setReq(r);
        setName(r.tenant || '');
        setAnswers(r.items.map(() => ({ ok: null, why: '' })));
      } catch (e) {
        setErr(t(e.message || 'This link couldn’t be read.'));
      }
    })();
  }, [data]);

  const title = t('Answer deposit deductions');
  if (err)
    return (
      <Screen title={title} back="">
        <p className="flex items-start gap-2 text-sm text-red-300">
          <ShieldAlert size={16} className="mt-0.5 shrink-0" /> {err} {t('Ask for a new link.')}
        </p>
      </Screen>
    );
  if (!req)
    return (
      <Screen title={title} back="">
        <Loader2 className="animate-spin text-zinc-500" size={18} />
      </Screen>
    );

  const set = (i, patch) => setAnswers((a) => a.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const total = req.items.reduce((s, i) => s + i.cost, 0);
  const disputedSum = req.items.reduce((s, it, i) => s + (answers[i]?.ok === false ? it.cost : 0), 0);
  const net = req.deposit - total + req.interest;
  const ready = answers.every((a) => a.ok === true || (a.ok === false && a.why.trim())) && name.trim() && sig;
  const send = async () => {
    setReply(await buildPacketReply(req, name.trim(), sig, answers.map((a) => ({ ok: a.ok, why: a.ok ? '' : a.why.trim() }))));
    celebrate({ big: true });
  };

  return (
    <Screen title={title} subtitle={req.unit} back="">
      <div className="mb-6">
        <div className="text-sm text-zinc-500">{t('From {company}', { company: req.company })}</div>
        <h2 className="mt-1 text-xl font-semibold tracking-tight">{req.address}</h2>
        <p className="mt-2 text-sm leading-relaxed text-zinc-400">
          {t('Deposit {deposit}, deductions {deductions}', { deposit: money(req.deposit), deductions: money(total) })}
          {req.interest > 0 ? t(', interest {interest}', { interest: money(req.interest) }) : ''}: {net >= 0 ? t('refund of {amount}', { amount: money(net) }) : t('you’d owe {amount}', { amount: money(-net) })}.{' '}
          {t('Accept or dispute each charge. Compare with the photo packet your landlord sent.')}
        </p>
      </div>

      <div className="space-y-3">
        {req.items.map((it, i) => (
          <div key={i} className="rounded-2xl bg-zinc-900/70 p-4 ring-1 ring-inset ring-white/[0.06]">
            <div className="flex items-baseline gap-3">
              <div className="flex-1">
                <div className="font-medium text-zinc-100">{t(it.name)}</div>
                <div className="text-xs text-zinc-500">
                  {t(it.room)} · {it.finding.split(', ').map((f) => t(f)).join(', ')}
                </div>
              </div>
              <div className="tabular font-medium">{money(it.cost)}</div>
            </div>
            {it.note && <p className="mt-1 text-sm text-zinc-400">{it.note}</p>}
            <div className="mt-3 grid grid-cols-2 gap-2" role="group" aria-label={t('Your answer for {item}', { item: t(it.name) })}>
              {[
                [true, 'Accept'],
                [false, 'Dispute'],
              ].map(([v, l]) => (
                <button
                  key={l}
                  type="button"
                  aria-pressed={answers[i]?.ok === v}
                  onClick={() => set(i, { ok: v })}
                  className={cx(
                    'min-h-11 rounded-xl text-sm font-medium ring-1 ring-inset',
                    answers[i]?.ok === v ? (v ? 'bg-emerald-400/15 text-emerald-300 ring-emerald-400/40' : 'bg-amber-400/15 text-amber-300 ring-amber-400/40') : 'text-zinc-300 ring-white/10'
                  )}
                >
                  {t(l)}
                </button>
              ))}
            </div>
            {answers[i]?.ok === false && (
              <div className="mt-3">
                <Field label={t('Why are you disputing {item}?', { item: t(it.name) })} placeholder={t('e.g. This was in the move-in report')} value={answers[i].why} onChange={(e) => set(i, { why: e.target.value })} />
              </div>
            )}
          </div>
        ))}
        {req.items.length === 0 && <p className="text-sm text-zinc-400">{t('There are no deductions. Sign to confirm you received this.')}</p>}
      </div>

      {disputedSum > 0 && <p className="mt-4 px-1 text-sm text-amber-300">{t('You’re disputing {amount}.', { amount: money(disputedSum) })}</p>}
      <p className="my-6 px-1 text-xs text-zinc-500">
        {t('Packet fingerprint')} <span className="font-mono">{shortHash(req.fp)}</span>. {t('Your answer applies only to this exact list of charges.')}
      </p>

      {reply ? (
        <div className="space-y-3 rounded-2xl bg-emerald-400/10 p-4 ring-1 ring-inset ring-emerald-400/30">
          <div className="flex items-center gap-2 text-[15px] font-medium text-emerald-300">
            <Check size={16} className="pop-in" /> {t('Signed! Now send it back.')}
          </div>
          <p className="text-sm text-zinc-300">{t('Your answer is in this link. Send it to {company}. Keep a copy: it’s your record of what you disputed and when.', { company: req.company })}</p>
          <Btn
            className="w-full"
            icon={Send}
            onClick={async () => {
              const r = await shareLink({ url: reply, title: 'My answer to the deposit deductions', text: `My answer to the deposit deductions for ${req.address}.` });
              if (r === 'copied') setCopied(true);
            }}
          >
            {t('Send answer')}
          </Btn>
          <Btn variant="secondary" className="w-full" icon={copied ? Check : Copy} onClick={() => navigator.clipboard?.writeText(reply).then(() => setCopied(true))}>
            {copied ? t('Copied') : t('Copy link')}
          </Btn>
        </div>
      ) : (
        <div className="space-y-5">
          <Field label={t('Your name')} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
          <SignaturePad onChange={setSig} />
          <Btn className="w-full" icon={Lock} disabled={!ready} onClick={send}>
            {t('Sign and create reply')}
          </Btn>
          {!ready && <p className="px-1 text-xs text-zinc-500">{t('Answer every charge (say why for each dispute), then sign.')}</p>}
        </div>
      )}
    </Screen>
  );
}

/** Landlord side: opened from the tenant's reply link. */
export function PacketRepliedScreen({ data }) {
  const { state, update } = useStore();
  const [reply, setReply] = useState(null);
  const [check, setCheck] = useState(null);
  const unit = reply && state.landlord.units.find((u) => u.id === reply.unitId);
  const company = state.landlord.company;

  useEffect(() => {
    decodePayload(data)
      .then(async (r) => setReply({ ...r, signature: r.signature ? await expandSignature(r.signature) : null }))
      .catch(() => setCheck({ ok: false, reason: 'This link couldn’t be read.' }));
  }, [data]);

  useEffect(() => {
    if (reply) verifyPacketReply(reply, unit, company, unit && unitInterest(unit)).then(setCheck);
  }, [reply, unit, company]);

  const attach = () => {
    update((s) => {
      const u = s.landlord.units.find((x) => x.id === reply.unitId);
      u.moveOut.tenantReply = { name: reply.name, signature: reply.signature, ts: reply.ts, answers: reply.answers, fp: reply.fp, receivedAt: Date.now() };
    });
    celebrate();
    go(`landlord/${reply.unitId}/packet`);
  };

  return (
    <Screen title={t('Tenant’s answer')} subtitle={unit?.name} back="landlord">
      {!check ? (
        <Loader2 className="animate-spin text-zinc-500" size={18} />
      ) : (
        <div className="space-y-5">
          {reply?.answers && <div className="text-[15px] font-medium">{tallyT(reply)}</div>}
          {reply?.signature && <img src={reply.signature} alt={t('Tenant signature')} className="h-28 w-full rounded-xl bg-[#fafafa] object-contain" />}
          {reply?.name && (
            <div className="text-sm text-zinc-400">
              <span className="font-medium text-zinc-100">{reply.name}</span> · {t('signed {when}', { when: fmtStamp(reply.ts) })}
            </div>
          )}
          <p className={cx('flex items-start gap-2 text-sm', check.ok ? 'text-emerald-300' : 'text-amber-300')}>
            {check.ok ? <ShieldCheck size={16} className="mt-0.5 shrink-0" /> : <ShieldAlert size={16} className="mt-0.5 shrink-0" />}
            {check.ok ? t('Matches the packet you sent (fingerprint {fp}).', { fp: shortHash(reply.fp) }) : t(check.reason)}
          </p>
          {check.ok && (
            <Btn className="w-full" icon={Check} onClick={attach}>
              {t('Add the answer to the packet')}
            </Btn>
          )}
        </div>
      )}
    </Screen>
  );
}

/** Report section: the tenant's signed answer, charge by charge. */
export function TenantReplySection({ reply, deductions }) {
  if (!reply) return null;
  return (
    <DocSection title="Tenant’s response">
      <p className="mb-3 text-[12px] text-zinc-600">
        {tally(reply)}. Signed by {reply.name} on {fmtStamp(reply.ts)} (packet fingerprint <span className="font-mono">{reply.fp.slice(0, 16)}</span>).
      </p>
      <table className="w-full text-[12px]">
        <tbody>
          {reply.answers.map((a, i) => (
            <tr key={i} className="avoid-break border-b border-zinc-200 align-top">
              <td className="tabular w-6 py-2 text-zinc-400">{i + 1}</td>
              <td className="py-2 pr-3 text-zinc-900">{deductions[i] ? `${deductions[i].room} · ${deductions[i].name}` : `Charge ${i + 1}`}</td>
              <td className={cx('py-2 pr-3 font-medium', a.ok ? 'text-emerald-700' : 'text-amber-700')}>{a.ok ? 'Accepted' : 'Disputed'}</td>
              <td className="py-2 text-zinc-600">{a.why}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {reply.signature && <img src={reply.signature} alt="Tenant signature" className="mt-3 h-14 object-contain" />}
    </DocSection>
  );
}
