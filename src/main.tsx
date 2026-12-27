import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// The offline shell is for the built app. Skip it in development so hot reload stays clean.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const hadController = Boolean(navigator.serviceWorker.controller);
    navigator.serviceWorker
      .register('/sw.js')
      .then((registration) => {
        void registration.update().catch(() => undefined);
      })
      .catch((error: unknown) => {
        console.warn('Freecamp offline support could not start.', error);
      });
    // When a new app version takes over, reload the map once so the phone shows it.
    // If the user is typing in a form or reading a list or details, wait for the next app open instead.
    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloading) return;
      const busy = document.querySelector(
        '.pin-form-backdrop, .details-panel, .results-panel--expanded, .pin-preview',
      );
      if (busy) return;
      reloading = true;
      window.location.reload();
    });
  });
}
