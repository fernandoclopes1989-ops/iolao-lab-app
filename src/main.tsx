import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Register Service Worker safely in production ONLY so preview iframes / dev HTTP never throw.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Silently ignore SW registration errors in restricted iframe/non-HTTPS environments.
    });
  });
}

createRoot(document.getElementById('root')!).render(<App />);
