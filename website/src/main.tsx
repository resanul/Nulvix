import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import '@fontsource-variable/jetbrains-mono';
import './index.css';
import App from './App.tsx';

const container = document.getElementById('root');

if (!container) {
  throw new Error('Root container "#root" not found in document.');
}

const app = (
  <StrictMode>
    <App initialPath={window.location.pathname} />
  </StrictMode>
);

if (container.firstElementChild !== null) {
  hydrateRoot(container, app);
} else {
  createRoot(container).render(app);
}
