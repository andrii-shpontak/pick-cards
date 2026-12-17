import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { captureInstallPrompt } from './lib/install';
import { initTheme } from './lib/theme';
import { startApp } from './state/store';
import './styles/global.css';

captureInstallPrompt();
initTheme();
void startApp();

const root = document.getElementById('root');
if (!root) throw new Error('Root element not found');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
