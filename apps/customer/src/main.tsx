import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { appHostRedirect } from './lib/hosts'
import '@stechad/ui/styles.css'
import { listenForInstallPrompt } from './pwa/installPrompt'
import { registerServiceWorker } from './pwa/registerServiceWorker'

const redirect = appHostRedirect(window.location);
if (redirect) window.location.replace(redirect);
else {
  listenForInstallPrompt();
  registerServiceWorker();
  createRoot(document.getElementById("root")!).render(<App />);
}
