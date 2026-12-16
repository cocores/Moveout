import { RotateCw } from 'lucide-react';
import { Btn } from './ui';
import { t } from '../lib/i18n';

/** Sign-in couldn't be reached or loaded (no connection, or a blocker stopping Clerk). Not the same as "not set up". */
export default function SignInUnavailable({ onRetry }) {
  return (
    <div className="space-y-3 rounded-2xl bg-white/[0.03] p-4 text-center ring-1 ring-inset ring-white/[0.06]">
      <p className="text-sm leading-relaxed text-zinc-400">
        {t('Couldn’t load sign-in. Check your connection, or turn off content blockers, VPN or iCloud Private Relay for this site. You can still use everything on this phone.')}
      </p>
      <Btn variant="secondary" className="w-full" icon={RotateCw} onClick={onRetry}>
        {t('Try again')}
      </Btn>
    </div>
  );
}
