import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import '@i18n/i18n';
import App from './App.tsx'

if (import.meta.env.DEV && import.meta.env.MODE !== 'test') {
  void import('@locator/runtime').then(({ default: setupLocatorUI }) => {
    setupLocatorUI({ adapter: 'jsx' });
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
