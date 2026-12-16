import { useMemo, useState } from 'react';
import { BookOpen, Check, ChevronDown, Copy, ExternalLink, FileText, Gavel, HandHelping, Mail, Scale, Search } from 'lucide-react';
import { go, renterStats, useStore } from './lib/store';
import { Group, Screen, Segmented, cx } from './components/ui';
import { StateRuleCard, StateSelect } from './components/StateRule';
import { lawFor, stateDeadline } from './lib/stateLaws';
import { stateFromAddress } from './lib/address';
import { resourcesFor } from './lib/stateResources';
import { WEAR_VS_DAMAGE, demandLetter, landlordGuides, renterGuides, walkthroughNotice } from './lib/guides';
import { DEFAULT_PRICE_BOOK, fmtDate, lifeOf, money, todayISO } from './lib/templates';
import { mailto } from './lib/exporter';
import { GLOSSARY, GLOSSARY_ORDER } from './lib/glossary';
import { Example } from './components/Explain';
import { SamplePair } from './components/Samples';
import { depositInterest } from './components/InterestCard';
import SmallClaimsKit from './components/SmallClaims';
import { SAMPLE_KINDS, SAMPLE_TITLES } from './components/SampleArt';
import { t } from './lib/i18n';

const search = (q) => `https://www.google.com/search?q=${encodeURIComponent(q)}`;
const host = (u) => {
  try {
    return new URL(u).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
};

function LinkRow({ icon: Icon, title, desc, href, searchFallback }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="flex min-h-14 items-center gap-3 px-4 py-3 transition active:bg-white/[0.04]"
    >
      <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/[0.06] text-zinc-300">
        <Icon size={16} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-[15px] font-medium tracking-tight">{title}</div>
        <div className="truncate text-sm text-zinc-500">{desc || (searchFallback ? t('Web search') : host(href))}</div>
      </div>
      {searchFallback ? <Search size={16} className="shrink-0 text-zinc-600" /> : <ExternalLink size={16} className="shrink-0 text-zinc-600" />}
    </a>
  );
}

/** Direct link when the page was confirmed to load; a site-limited search when it wasn't; a plain search when there's nothing. */
function ResLink({ res, kind, icon, title, query }) {
  const url = res?.[`${kind}Url`];
  const unverified = res?.[`${kind}Unverified`];
  if (url) return <LinkRow icon={icon} title={title} href={url} />;
  if (unverified) return <LinkRow icon={icon} title={title} desc={host(unverified)} href={search(`site:${host(unverified)} ${title}`)} searchFallback />;
  return <LinkRow icon={icon} title={title} desc={t('Web search')} href={search(query)} searchFallback />;
}

function Guide({ g, open, onToggle, children }) {
  return (
    <div>
      <button onClick={onToggle} aria-expanded={open} className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left transition active:bg-white/[0.04]">
        <div className="min-w-0 flex-1">
          <div className="text-[15px] font-medium tracking-tight">{g.title}</div>
          <div className="text-sm leading-snug text-zinc-500">{g.summary}</div>
        </div>
        <ChevronDown size={18} className={cx('shrink-0 text-zinc-600 transition', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="px-4 pb-4">
          {g.steps && (
            <ol className="space-y-2.5">
              {g.steps.map((s, i) => (
                <li key={i} className="flex gap-3 text-sm leading-relaxed text-zinc-300">
                  <span className="tabular grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/[0.06] text-xs text-zinc-400">{i + 1}</span>
                  <span>{s}</span>
                </li>
              ))}
            </ol>
          )}
          {g.points && (
            <ul className="space-y-2">
              {g.points.map((s, i) => (
                <li key={i} className="flex gap-2.5 text-sm leading-relaxed text-zinc-300">
                  <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-zinc-500" />
                  <span>{s}</span>
                </li>
              ))}
            </ul>
          )}
          {children}
        </div>
      )}
    </div>
  );
}

function Template({ title, desc, text, email, subject }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  return (
    <div>
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left transition active:bg-white/[0.04]">
        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/[0.06] text-zinc-300">
          <FileText size={16} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[15px] font-medium tracking-tight">{title}</div>
          <div className="text-sm leading-snug text-zinc-500">{desc}</div>
        </div>
        <ChevronDown size={18} className={cx('shrink-0 text-zinc-600 transition', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="space-y-3 px-4 pb-4">
          <pre className="max-h-80 overflow-auto whitespace-pre-wrap rounded-xl bg-zinc-950/60 p-4 font-sans text-[13px] leading-relaxed text-zinc-300 ring-1 ring-inset ring-white/[0.06]">
            {text}
          </pre>
          <p className="text-xs text-zinc-500">{t('Fill in anything in [brackets] and pick the sentence that fits before sending.')}</p>
          <div className="flex gap-2">
            <button
              onClick={() => navigator.clipboard?.writeText(text).then(() => setCopied(true))}
              className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-zinc-50 text-[15px] font-medium text-zinc-950 active:bg-zinc-300"
            >
              {copied ? <Check size={16} /> : <Copy size={16} />} {copied ? t('Copied') : t('Copy')}
            </button>
            <a
              href={mailto(email || '', subject, text)}
              className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-zinc-900 text-[15px] font-medium text-zinc-100 ring-1 ring-inset ring-white/10 active:bg-zinc-800"
            >
              <Mail size={16} /> {t('Email')}
            </a>
          </div>
        </div>
      )}
    </div>
  );
}

/** Route: resources/<renter|landlord>/<state?>/<aptId|unitId?> */
export default function Resources({ role: roleParam, stateParam, contextId }) {
  const { state, update } = useStore();
  const apt = state.renter.apartments.find((a) => a.id === contextId);
  const unit = state.landlord.units.find((u) => u.id === contextId);
  const role = roleParam === 'landlord' ? 'landlord' : 'renter';
  const initial =
    (stateParam !== '_' && stateParam) ||
    (apt && (apt.state || stateFromAddress(apt.address))) ||
    (unit && (unit.state || stateFromAddress(unit.address))) ||
    state.settings?.resourceState ||
    '';
  const [code, setCode] = useState(initial);
  const [open, setOpen] = useState('');
  const law = lawFor(code);
  const res = resourcesFor(code);

  const setRole = (r) => go(`resources/${r}/${code || '_'}${contextId && (r === role || contextId === 'home') ? `/${contextId}` : ''}`);
  const pickState = (c) => {
    setCode(c);
    // Keep the URL in step (without a navigation) so the page can be bookmarked or shared.
    history.replaceState(null, '', `#/resources/${role}/${c || '_'}${contextId ? `/${contextId}` : ''}`);
    update((s) => (s.settings = { ...(s.settings || {}), resourceState: c }));
  };

  const guides = role === 'renter' ? renterGuides(law) : landlordGuides(law);
  const back = apt ? `renter/${apt.id}` : unit ? `landlord/${unit.id}` : contextId === 'home' ? '' : role;

  const renterLetter = useMemo(() => {
    if (role !== 'renter') return '';
    const due = law && apt?.moveOut?.date ? fmtDate(stateDeadline(apt.moveOut.date, law)) : '';
    const interest = apt ? depositInterest(apt, code, apt.leaseStart, apt.moveOut?.date || todayISO()).amount : 0;
    return demandLetter({
      law,
      interest: interest ? money(interest) : '',
      amount: apt ? money((Number(apt.deposit) || 0) + interest) : '',
      apt: apt
        ? {
            today: fmtDate(todayISO()),
            landlordName: apt.landlordName,
            landlordEmail: apt.landlordEmail,
            fullAddress: apt.fullAddress,
            moveOutDate: apt.moveOut?.date ? fmtDate(apt.moveOut.date) : '',
            deposit: money(apt.deposit),
            forwardingAddress: apt.moveOut?.forwardingAddress,
            tenantName: apt.tenantName,
            dueDate: due,
          }
        : {},
    });
  }, [role, law, apt, code]);

  const notice = useMemo(
    () =>
      role === 'landlord'
        ? walkthroughNotice({
            law,
            company: state.landlord.company,
            unit: unit ? { today: fmtDate(todayISO()), tenantName: unit.tenantName, address: unit.address, leaseEnd: unit.leaseEnd ? fmtDate(unit.leaseEnd) : '' } : {},
          })
        : '',
    [role, law, unit, state.landlord.company]
  );

  const lives = (state.landlord.priceBook || DEFAULT_PRICE_BOOK).filter((p) => lifeOf(p));
  const name = law?.name || 'your state';

  return (
    <Screen title={t('Resources')} subtitle={apt ? apt.nickname : unit ? unit.name : law ? law.name : t('Deposit law and guides')} back={back}>
      <div className="mb-6 space-y-4">
        <Segmented
          value={role}
          onChange={setRole}
          options={[
            { value: 'renter', label: t('Renters') },
            { value: 'landlord', label: t('Landlords') },
          ]}
        />
        <StateSelect value={code} onChange={pickState} />
      </div>

      {law ? (
        <>
          <div className="mb-6">
            <StateRuleCard code={code} audience={role} />
          </div>

          {res?.smallClaimsMax ? (
            <div className="mb-6 flex items-center gap-4 rounded-2xl bg-zinc-900/70 p-4 ring-1 ring-inset ring-white/[0.06]">
              <Gavel size={18} className="shrink-0 text-zinc-400" />
              <div className="min-w-0 flex-1">
                <div className="text-[15px] font-medium tracking-tight">
                  {t('{court}: up to', { court: res.claimsCourt || t('Small claims') })} <span className="tabular">{money(res.smallClaimsMax).replace('.00', '')}</span>
                </div>
                <div className="text-sm leading-snug text-zinc-500">
                  {(res.claimsNote && t(res.claimsNote)) || (role === 'renter' ? t('Enough for most deposit disputes. You don’t need a lawyer.') : t('Where most deposit disputes are heard.'))}
                  {res.verify ? ` ${t('Confirm the current limit with the court.')}` : ''}
                </div>
              </div>
            </div>
          ) : null}

          <Group title={t('Official {state} resources', { state: name })}>
            <div className="divide-y divide-white/[0.06]">
              <ResLink
                res={res}
                kind="guide"
                icon={BookOpen}
                title={res?.guideTitle || t('{state} landlord-tenant guide', { state: name })}
                query={`${name} attorney general landlord tenant security deposit guide`}
              />
              <LinkRow icon={Scale} title={t('Read the statute')} desc={law.statute} href={search(`${law.statute} security deposit`)} searchFallback />
              <ResLink
                res={res}
                kind="claims"
                icon={Gavel}
                title={t('How to file in small claims')}
                query={`${name} small claims court how to file`}
              />
              {role === 'renter' && <ResLink res={res} kind="legalAid" icon={HandHelping} title={t('Free legal help')} query={`${name} legal aid tenant`} />}
            </div>
          </Group>
          <p className="-mt-4 mb-6 px-1 text-xs leading-relaxed text-zinc-500">
            {t('Links marked with a magnifier open a web search, because the official page couldn’t be confirmed automatically.')}
          </p>
        </>
      ) : (
        <p className="mb-6 rounded-2xl bg-zinc-900/70 p-4 text-sm leading-relaxed text-zinc-400 ring-1 ring-inset ring-white/[0.06]">
          {t('Pick a state to see its deposit deadline, penalties, small-claims limit and official guides.')}
        </p>
      )}

      <SmallClaimsKit
        role={role}
        rec={role === 'renter' ? apt : unit}
        upd={(fn) => update((s) => fn(s.renter.apartments.find((x) => x.id === apt.id)))}
        law={law}
        res={res}
        code={code}
      />

      <Group title={role === 'renter' ? t('Guides for renters') : t('Guides for landlords')}>
        <div className="divide-y divide-white/[0.06]">
          {guides.map((g) => (
            <Guide key={g.id} g={g} open={open === g.id} onToggle={() => setOpen(open === g.id ? '' : g.id)} />
          ))}
          <Guide
            g={{ id: 'wear', title: t('Wear and tear vs. damage'), summary: t('The line most deposit disputes turn on.') }}
            open={open === 'wear'}
            onToggle={() => setOpen(open === 'wear' ? '' : 'wear')}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              {[
                ['Normal wear and tear', 'Not deductible', WEAR_VS_DAMAGE.wear, 'bg-emerald-400'],
                ['Damage', 'Can be deducted', WEAR_VS_DAMAGE.damage, 'bg-red-400'],
              ].map(([head, sub, list, dot]) => (
                <div key={head}>
                  <div className="text-sm font-medium text-zinc-100">{t(head)}</div>
                  <div className="mb-2 text-xs text-zinc-500">{t(sub)}</div>
                  <ul className="space-y-1.5">
                    {list.map((x) => (
                      <li key={x} className="flex gap-2.5 text-sm leading-snug text-zinc-300">
                        <span className={cx('mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full', dot)} />
                        {t(x)}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </Guide>
          {role === 'landlord' && (
            <Guide
              g={{ id: 'life', title: t('Useful life reference'), summary: t('From your price book, for prorating replacements.') }}
              open={open === 'life'}
              onToggle={() => setOpen(open === 'life' ? '' : 'life')}
            >
              <div className="divide-y divide-white/[0.06] text-sm">
                {lives.map((p) => (
                  <div key={p.id} className="flex justify-between gap-4 py-2">
                    <span className="text-zinc-300">{t(p.label)}</span>
                    <span className="tabular shrink-0 text-zinc-500">{t('{n} yr', { n: lifeOf(p) })}</span>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-xs leading-relaxed text-zinc-500">
                {t('Example: replacing 4-year-old carpet with an 8-year life, the tenant owes at most half the cost. Edit these in the price book.')}
              </p>
            </Guide>
          )}
          <Guide
            g={{ id: 'pictures', title: t('Example pictures'), summary: t('What fine and problem conditions look like, room by room.') }}
            open={open === 'pictures'}
            onToggle={() => setOpen(open === 'pictures' ? '' : 'pictures')}
          >
            <div className="space-y-7">
              {SAMPLE_KINDS.map((k) => (
                <section key={k}>
                  <h3 className="mb-2.5 text-[15px] font-medium text-zinc-100">{t(SAMPLE_TITLES[k])}</h3>
                  <SamplePair kind={k} badLabel={role === 'landlord' ? t('Damaged') : t('Problem')} />
                </section>
              ))}
            </div>
          </Guide>
          <Guide
            g={{ id: 'terms', title: t('What the terms mean'), summary: t('Every term in the app, with an example.') }}
            open={open === 'terms'}
            onToggle={() => setOpen(open === 'terms' ? '' : 'terms')}
          >
            <dl className="space-y-5">
              {GLOSSARY_ORDER.map((k) => (
                <div key={k} id={`term-${k}`}>
                  <dt className="text-[15px] font-medium text-zinc-100">{t(GLOSSARY[k].term)}</dt>
                  <dd className="mt-1 space-y-2">
                    <p className="text-sm leading-relaxed text-zinc-400">{t(GLOSSARY[k].what)}</p>
                    <Example>{t(GLOSSARY[k].example)}</Example>
                  </dd>
                </div>
              ))}
            </dl>
          </Guide>
        </div>
      </Group>

      <Group title={t('Letter templates')}>
        <div className="divide-y divide-white/[0.06]">
          {role === 'renter' ? (
            <Template
              title={t('Deposit demand letter')}
              desc={apt ? t('Filled in for {name}', { name: apt.nickname }) : t('When the deposit is late or the deductions are wrong')}
              text={renterLetter}
              email={apt?.landlordEmail}
              subject={`Return of security deposit${apt ? ` — ${apt.fullAddress}` : ''}`}
            />
          ) : (
            <Template
              title={t('Pre-move-out walkthrough invite')}
              desc={unit ? t('Filled in for {name}', { name: unit.name }) : t('Offer the tenant a chance to fix issues first')}
              text={notice}
              email={unit?.tenantEmail}
              subject={`Move-out walkthrough${unit ? ` — ${unit.address}` : ''}`}
            />
          )}
        </div>
      </Group>

      {role === 'renter' && apt && (
        <Group title={t('Your tools')}>
          <div className="divide-y divide-white/[0.06]">
            <button onClick={() => go(`renter/${apt.id}/dispute`)} className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left active:bg-white/[0.04]">
              <FileText size={16} className="text-zinc-400" />
              <span className="flex-1 text-sm">{t('Dispute a specific deduction with photo evidence')}</span>
              <span className="text-xs text-zinc-500">{t('{n} documented', { n: renterStats(apt).issues.length })}</span>
            </button>
          </div>
        </Group>
      )}

      <p className="px-1 text-xs leading-relaxed text-zinc-500">
        {t('General information, not legal advice. Cities can add rules (Chicago, Seattle, Los Angeles and others do), and statutes change. Check the statute or talk to a local legal aid office before relying on it.')}
        {law?.verify ? ` ${t('Sources disagreed on parts of {state}’s rule, so check the statute.', { state: name })}` : ''}
      </p>
    </Screen>
  );
}
