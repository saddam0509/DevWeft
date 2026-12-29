/// <reference types="vite/client" />
// Installable web app (ADR-046): register the offline-shell service worker.
// Production builds in a secure context only; failure never affects the UI.
export function registerServiceWorker(): void {
  if (!window.isSecureContext || !('serviceWorker' in navigator) || !import.meta.env.PROD) return;
  navigator.serviceWorker.register('/sw.js').catch((error: unknown) => {
    console.debug('service worker registration failed', error);
  });
}
