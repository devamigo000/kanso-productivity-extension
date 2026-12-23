import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { SignInGate } from '@/components/SignInGate';
import { initStore } from '@/lib/store';
import '@/assets/tailwind.css';

initStore();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <SignInGate className="h-[600px] w-[520px]">
      <App />
    </SignInGate>
  </React.StrictMode>,
);
