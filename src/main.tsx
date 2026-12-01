import '@fontsource-variable/inter/wght.css';
import '@fontsource/barlow-semi-condensed/latin-600.css';
import '@fontsource/barlow-semi-condensed/latin-700.css';
import './styles/index.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { StoreProvider } from './state/store';
import { ErrorBoundary } from './ui/ErrorBoundary';
import { ToastProvider } from './ui/Toast';
import { applySavedTextSize } from './ui/DemoControls';

applySavedTextSize();

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root');

createRoot(root).render(
  <StrictMode>
    <ErrorBoundary>
      <StoreProvider>
        <div className="device">
          <div className="app">
            <ToastProvider>
              <App />
            </ToastProvider>
          </div>
        </div>
      </StoreProvider>
    </ErrorBoundary>
  </StrictMode>,
);
