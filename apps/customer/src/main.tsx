import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { appHostRedirect } from './lib/hosts'
import '@stechad/ui/styles.css'

const redirect = appHostRedirect(window.location);
if (redirect) window.location.replace(redirect);
else createRoot(document.getElementById("root")!).render(<App />);
