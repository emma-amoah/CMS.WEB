import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App } from './App';
import { BrandingProvider } from './branding/BrandingContext';
import { AuthProvider } from './auth/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { EntitlementsProvider } from './entitlements/EntitlementsContext';
import { FeedbackProvider } from './feedback/FeedbackProvider';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary scope="app">
      <BrowserRouter>
        <BrandingProvider>
          <FeedbackProvider>
            <AuthProvider>
              <EntitlementsProvider>
                <App />
              </EntitlementsProvider>
            </AuthProvider>
          </FeedbackProvider>
        </BrandingProvider>
      </BrowserRouter>
    </ErrorBoundary>
  </StrictMode>
);
