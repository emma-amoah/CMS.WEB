import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App } from './App';
import { AuthProvider } from './auth/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { EntitlementsProvider } from './entitlements/EntitlementsContext';
import { FeedbackProvider } from './feedback/FeedbackProvider';
import { SyncStatusProvider } from './offline/SyncContext';
import './index.css';

// Registers the service worker that precaches the app shell for offline load (see src/sw.ts). This is
// unconditional — separate from push.ts, which only registers it once someone turns on alerts — so the
// app is installable and opens offline even for someone who never enables push notifications.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => undefined); // offline just won't precache; the app still runs online
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary scope="app">
      <BrowserRouter>
        <FeedbackProvider>
          <AuthProvider>
            <EntitlementsProvider>
              <SyncStatusProvider>
                <App />
              </SyncStatusProvider>
            </EntitlementsProvider>
          </AuthProvider>
        </FeedbackProvider>
      </BrowserRouter>
    </ErrorBoundary>
  </StrictMode>
);
