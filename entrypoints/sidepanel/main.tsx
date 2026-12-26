import React from 'react';
import ReactDOM from 'react-dom/client';
import App from '@/components/App';
import { SignInGate } from '@/components/SignInGate';
import { initStore } from '@/lib/store';
import '@/assets/tailwind.css';

initStore();
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <SignInGate>
      <App panel />
    </SignInGate>
  </React.StrictMode>,
);
