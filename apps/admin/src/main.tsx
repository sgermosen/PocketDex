import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Client } from './api/client.ts';
import { ApiProvider } from './api/context.tsx';
import { SessionStore } from './api/session.ts';
import { App } from './app.tsx';
import { startTheme } from './hooks/use-theme.ts';
import './styles/index.css';

startTheme();
const sessions = new SessionStore(window.sessionStorage);
const client = new Client({ sessions });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ApiProvider api={{ client, sessions }}>
      <App />
    </ApiProvider>
  </StrictMode>,
);
