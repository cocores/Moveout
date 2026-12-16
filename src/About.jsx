// About Move Proof: what it is, how the proof works, what happens to your data, and credits.
import { BookOpen, Camera, ChevronRight, Cloud, ExternalLink, Fingerprint, Lock, MapPin, Scale, Smartphone, Stamp } from 'lucide-react';
import { Group, Logo, Row, Screen } from './components/ui';
import Explain from './components/Explain';
import { SAMPLE_CREDITS } from './lib/sampleCredits';
import { go } from './lib/store';
import { t } from './lib/i18n';
import { version } from '../package.json';

function Item({ icon: Icon, title, children, term }) {
  return (
    <Row className="items-start">
      <Icon size={18} className="mt-0.5 shrink-0 text-zinc-400" />
      <div className="min-w-0 flex-1">
        <div className="text-[15px] font-medium tracking-tight">{title}</div>
        <p className="mt-0.5 text-[13px] leading-relaxed text-zinc-500">{children}</p>
      </div>
      {term && <Explain term={term} className="mt-0.5" />}
    </Row>
  );
}

const Link = ({ href, children }) => (
  <a href={href} target="_blank" rel="noreferrer" className="underline decoration-zinc-600 underline-offset-2 active:text-zinc-200">
    {children}
    <ExternalLink size={11} className="ml-1 inline align-[-1px]" />
  </a>
);

export default function About() {
  return (
    <Screen title={t('About')} back="">
      <div className="flex flex-col items-center pb-8 pt-4 text-center">
        <Logo size={88} />
        <div className="mt-4 text-[26px] font-bold tracking-[-0.03em]">
          Move <span className="text-[var(--logo-green)]">Proof</span>
        </div>
        <div className="mt-1 text-[13px] text-zinc-500">{t('Version {v}', { v: version })}</div>
        <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-zinc-400">
          {t('Move-in and move-out inspections that hold up when a security deposit is on the line. Renters document the place to get their deposit back; landlords inspect, itemize and send a clear record.')}
        </p>
      </div>

      <Group title={t('How the proof works')}>
        <Item icon={Camera} title={t('Stamped photos')} term="stamp">
          {t('Every photo taken in the app is stamped with the date, time and address, and imported photos are labeled as imported.')}
        </Item>
        <Item icon={Fingerprint} title={t('SHA-256 fingerprints')} term="fingerprint">
          {t('Each photo gets a fingerprint. If anyone changes the photo later, even slightly, it no longer matches.')}
        </Item>
        <Item icon={Stamp} title={t('Bitcoin timestamps')} term="timestamp">
          {t('Fingerprints can be anchored in the Bitcoin blockchain through OpenTimestamps, independent proof of when the photos existed.')}
        </Item>
      </Group>

      <Group title={t('Your data')}>
        <Item icon={Smartphone} title={t('Stays on this phone')}>
          {t('Your places, photos and reports are saved on this device. No account is needed to use the app.')}
        </Item>
        <Item icon={Lock} title={t('Encrypted backups')}>
          {t('Cloud backup is encrypted on your phone before it’s uploaded. Without an account, only your recovery code can open it.')}
        </Item>
        <Item icon={Cloud} title={t('Optional account')}>
          {t('Signing in keeps your backup key with your account, sealed on the server, so a new phone can restore by signing in. Each account’s places stay separate on a shared phone.')}
        </Item>
        <Item icon={MapPin} title={t('Address suggestions')}>
          {t('When turned on, what you type in address fields is sent to Photon, an OpenStreetMap search service. You can turn this off in Settings.')}
        </Item>
      </Group>

      <Group title={t('Good to know')}>
        <Item icon={Scale} title={t('Not legal advice')}>
          {t('Move Proof gives general information and helps you keep a record. Deposit laws differ by state and city and change over time; for your situation, check your state’s rules or ask a local tenant organization or attorney.')}
        </Item>
        <Row onClick={() => go('resources/renter/_/home')}>
          <BookOpen size={18} className="shrink-0 text-zinc-400" />
          <span className="flex-1 text-[15px] font-medium tracking-tight">{t('Deposit law by state')}</span>
          <ChevronRight size={18} className="shrink-0 text-zinc-600" />
        </Row>
      </Group>

      <Group title={t('Credits')}>
        <div className="space-y-3 px-4 py-4 text-[13px] leading-relaxed text-zinc-500">
          <p>
            {t('Map search results © OpenStreetMap contributors, via Photon.')}{' '}
            <Link href="https://www.openstreetmap.org/copyright">OpenStreetMap</Link>
          </p>
          <p>
            {t('Timestamps by OpenTimestamps.')} <Link href="https://opentimestamps.org">opentimestamps.org</Link>
          </p>
          <p>{t('Icons by Lucide. Typeface: Geist.')}</p>
          <div>
            <p>{t('Example photos, openly licensed:')}</p>
            <ul className="mt-1.5 space-y-1">
              {Object.entries(SAMPLE_CREDITS).map(([id, [title, author, license, url]]) => (
                <li key={id}>
                  <Link href={url}>“{title}”</Link> · {author} · {license}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Group>
    </Screen>
  );
}
