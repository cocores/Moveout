import { useState, useSyncExternalStore } from 'react';
import { Images, Loader2, X } from 'lucide-react';
import { discardQueued, pendingForRoll, photoFile, saveFilesToRoll, saveQueued } from '../lib/cameraRoll';
import { tn, t } from '../lib/i18n';
import { ActionRow } from './ui';

const sub = (fn) => (window.addEventListener('ds:camera-roll', fn), () => window.removeEventListener('ds:camera-roll', fn));

/** Floating button that saves new photos and videos to the camera roll in one tap. */
export default function CameraRollPrompt() {
  const n = useSyncExternalStore(sub, pendingForRoll);
  if (!n) return null;
  return (
    <div className="pop-in fixed inset-x-0 bottom-[max(5.5rem,calc(env(safe-area-inset-bottom)+5rem))] z-[55] flex justify-center px-4 no-print">
      <div className="flex items-center gap-1 rounded-full bg-zinc-100 p-1 pl-1 text-zinc-950 shadow-2xl ring-1 ring-black/10">
        <button onClick={() => saveQueued()} className="flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold">
          <Images size={17} /> {tn(n, 'Save {n} to camera roll', 'Save {n} to camera roll')}
        </button>
        <button onClick={discardQueued} aria-label={t('Don’t save to camera roll')} className="grid h-11 w-11 place-items-center rounded-full text-zinc-500">
          <X size={17} />
        </button>
      </div>
    </div>
  );
}

/**
 * Saves every photo of an apartment or unit to the camera roll. Two taps: the first prepares the files, the second
 * opens the share sheet (it has to be opened straight from a tap).
 */
export function SaveAllPhotos({ ids }) {
  const [files, setFiles] = useState(null);
  const [busy, setBusy] = useState(false);
  if (!ids.length) return null;
  const prepare = async () => {
    setBusy(true);
    setFiles((await Promise.all(ids.map(photoFile))).filter(Boolean));
    setBusy(false);
  };
  // Two taps: preparing the files takes a moment, and the share sheet only opens straight from a tap.
  return (
    <ActionRow
      icon={busy ? Loader2 : Images}
      spin={busy}
      disabled={busy}
      onClick={files ? () => saveFilesToRoll(files).then(() => setFiles(null)) : prepare}
      label={busy ? t('Preparing {n} photos…', { n: ids.length }) : files ? tn(files.length, 'Save {n} to camera roll', 'Save {n} to camera roll') : t('Save all photos to camera roll')}
      sub={files ? t('Ready. Tap to open the share sheet.') : tn(ids.length, '{n} photo, with its date and address stamp', '{n} photos, with their date and address stamps')}
    />
  );
}
