import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/tokens.css';
import './styles/global.css';
import { App } from './app/App.tsx';
import { AppStateProvider } from './lib/AppStateProvider.tsx';
import { createBrowserAppStore } from './lib/defaultStore.ts';

const root = document.getElementById('root');
if (!root) throw new Error('#root not found');

const store = createBrowserAppStore();

createRoot(root).render(
  <StrictMode>
    <AppStateProvider store={store}>
      <App />
    </AppStateProvider>
  </StrictMode>,
);
