import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App } from './App';
import { AuthProvider } from './auth/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { EntitlementsProvider } from './entitlements/EntitlementsContext';
import { FeedbackProvider } from './feedback/FeedbackProvider';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary scope="app">
      <BrowserRouter>
        <FeedbackProvider>
          <AuthProvider>
            <EntitlementsProvider>
              <App />
            </EntitlementsProvider>
          </AuthProvider>
        </FeedbackProvider>
      </BrowserRouter>
    </ErrorBoundary>
  </StrictMode>
);
