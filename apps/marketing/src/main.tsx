import { createRoot } from 'react-dom/client';
import MarketingApp from './MarketingApp';
import { hostConfig, hostRedirect } from './hosts';
import '@stechad/ui/styles.css';
const redirect = hostRedirect(window.location, hostConfig());
if (redirect) window.location.replace(redirect);
else createRoot(document.getElementById('root')!).render(<MarketingApp />);
