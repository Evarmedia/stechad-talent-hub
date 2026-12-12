import { wrap } from './styles';

// Clients of STECHAD's consulting work, shown as one greyscale strip supplied by STECHAD.
// They are not customers of the STECHAD products, so the strip belongs on About, never on a product page.
const clients = ['Sephora', 'Reckitt Benckiser', 'Salesforce', 'Johnson & Johnson'];

export default function LogoStrip() {
  return <section aria-labelledby="clients-title" className={`${wrap} py-14 md:py-16`}>
    <h2 id="clients-title" className="text-center text-sm font-semibold uppercase tracking-[0.14em] text-text-muted">Companies our consulting team has worked with</h2>
    <img src="/marketing/consulting-clients.png" alt={clients.join(', ')} width={960} height={150} loading="lazy" className="mx-auto mt-8 h-auto w-full max-w-3xl opacity-80 grayscale" />
  </section>;
}
