import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(<App />);

if ('serviceWorker' in navigator && window.self === window.top) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => {
        regs.forEach((reg) => {
          const scriptUrl = reg.active?.scriptURL || reg.installing?.scriptURL || reg.waiting?.scriptURL || '';
          if (scriptUrl.includes('dev-sw.js')) {
            reg.unregister().catch(() => {});
          }
        });
      })
      .catch(() => {})
      .finally(() => {
        navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
          // Ignore registration failures in restricted browser/preview contexts.
        });
      });
  });
}
