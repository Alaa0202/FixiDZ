// main.jsx
// Entry point of the React app: loads the CSS, the router, the LanguageProvider (interface language)
// and the AuthProvider, then shows <App />.

import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { LanguageProvider } from './context/LanguageContext.jsx';
import App from './App.jsx';
import './index.css';

// After a new version is deployed, the page files of the old version no longer exist.
// If a page file cannot be downloaded, reload the site to get the new version
// (not more than once every 10 seconds, so it never reloads in a loop).
window.addEventListener('vite:preloadError', () => {
  const lastReload = Number(sessionStorage.getItem('fixidz.reloadedAt') || 0);
  if (Date.now() - lastReload > 10000) {
    sessionStorage.setItem('fixidz.reloadedAt', String(Date.now()));
    window.location.reload();
  }
});

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      {/* Outside AuthProvider, so the public pages (login, tracking) get the language too */}
      <LanguageProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </LanguageProvider>
    </BrowserRouter>
  </React.StrictMode>
);
