// Appearance: 'system' | 'light' | 'dark'. Stored on its own key so index.html can apply it before first paint.
const KEY = 'ds-theme';
const mq = () => window.matchMedia?.('(prefers-color-scheme: light)');

export const getThemePref = () => {
  try {
    return localStorage.getItem(KEY) || 'system';
  } catch {
    return 'system';
  }
};

export function applyTheme(pref = getThemePref()) {
  const light = pref === 'light' || (pref === 'system' && mq()?.matches);
  document.documentElement.dataset.theme = light ? 'light' : 'dark';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', light ? '#f6f6f7' : '#09090b');
}

export function setThemePref(pref) {
  try {
    localStorage.setItem(KEY, pref);
  } catch {
    /* private mode */
  }
  applyTheme(pref);
  window.dispatchEvent(new Event('ds:theme'));
}

/** Follow the OS setting while the preference is "system". */
export function watchSystemTheme() {
  const m = mq();
  const fn = () => getThemePref() === 'system' && applyTheme('system');
  m?.addEventListener?.('change', fn);
  return () => m?.removeEventListener?.('change', fn);
}
