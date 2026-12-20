import React from 'react';
import ReactDOM from 'react-dom/client';
import App from '../popup/App';
import { initStore } from '@/lib/store';
import '@/assets/tailwind.css';

initStore();
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App sidePanel />
  </React.StrictMode>,
);
