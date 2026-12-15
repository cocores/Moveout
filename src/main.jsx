import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { StoreProvider } from './lib/store';
import { applyTheme, watchSystemTheme } from './lib/theme';
import { isNative } from './lib/platform';

applyTheme();
watchSystemTheme();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <StoreProvider>
      <App />
    </StoreProvider>
  </StrictMode>
);

// The native app bundles its files, so it needs no service worker (and capacitor:// can't register one).
if ('serviceWorker' in navigator && import.meta.env.PROD && !isNative) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
    // Warm the PDF engine so the service worker caches it for offline export.
    setTimeout(() => import('./lib/pdf').catch(() => {}), 4000);
  });
}
