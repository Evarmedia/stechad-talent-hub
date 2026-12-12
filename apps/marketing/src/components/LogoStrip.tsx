import { wrap } from './styles';

// Logos of organizations that agreed to be shown. Empty until each one is confirmed.
type Logo = { name: string; src: string; width: number; height: number };
const logos: Logo[] = [];

export default function LogoStrip({ title = 'Trusted by teams at' }: { title?: string }) {
  if (!logos.length) return null;
  return <div className={`${wrap} pb-4 pt-14`}>
    <p className="text-center text-sm font-semibold uppercase tracking-[0.14em] text-text-muted">{title}</p>
    <ul className="mt-8 flex flex-wrap items-center justify-center gap-x-14 gap-y-8">{logos.map((logo) => <li key={logo.name}><img src={logo.src} alt={logo.name} width={logo.width} height={logo.height} loading="lazy" className="h-10 w-auto opacity-70 grayscale transition hover:opacity-100 md:h-12" /></li>)}</ul>
  </div>;
}
