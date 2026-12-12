import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { wrap } from './styles';


// Internal paths go through the router; anything absolute (the app on another host) is a plain link.
export function SmartLink({ to, className, children, ...rest }: { to: string; className?: string; children: ReactNode; 'aria-label'?: string; 'aria-current'?: 'page' }) {
  return /^https?:/.test(to) ? <a href={to} className={className} {...rest}>{children}</a> : <Link to={to} className={className} {...rest}>{children}</Link>;
}

export function Section({ id, title, lead, tone = 'plain', children, labelledBy }: { id?: string; title?: ReactNode; lead?: ReactNode; tone?: 'plain' | 'muted' | 'brand'; children?: ReactNode; labelledBy?: string }) {
  const headingId = labelledBy || (id ? `${id}-title` : undefined);
  const tones = { plain: 'bg-background', muted: 'bg-muted', brand: 'bg-primary text-white' };
  return <section id={id} aria-labelledby={title ? headingId : undefined} className={tones[tone]}>
    <div className={`${wrap} py-16 md:py-24`}>
      {title && <h2 id={headingId} className={`max-w-3xl font-montserrat text-3xl font-extrabold tracking-tight md:text-4xl ${tone === 'brand' ? 'text-white' : 'text-text-main'}`}>{title}</h2>}
      {lead && <p className={`mt-4 max-w-2xl text-lg leading-relaxed ${tone === 'brand' ? 'text-white/85' : 'text-text-muted'}`}>{lead}</p>}
      {children}
    </div>
  </section>;
}

// A real app screen in a light browser frame.
export function BrowserFrame({ src, alt, address = 'app.stechad.com', priority = false }: { src: string; alt: string; address?: string; priority?: boolean }) {
  return <div className="m-zoom overflow-hidden rounded-xl border border-border bg-background shadow-[0_30px_60px_-30px_rgb(60_0_0/0.35)]">
    <div className="flex items-center gap-2 border-b border-border bg-muted px-4 py-2.5" aria-hidden>
      <span className="h-2.5 w-2.5 rounded-full bg-text-muted/30" /><span className="h-2.5 w-2.5 rounded-full bg-text-muted/30" /><span className="h-2.5 w-2.5 rounded-full bg-text-muted/30" />
      <span className="ml-3 truncate rounded bg-background px-3 py-0.5 text-xs text-text-muted">{address}</span>
    </div>
    <img src={src} alt={alt} width={1440} height={900} loading={priority ? 'eager' : 'lazy'} className="block h-auto w-full" />
  </div>;
}

export function CheckItem({ children, tone = 'plain' }: { children: ReactNode; tone?: 'plain' | 'brand' }) {
  return <li className="flex gap-3"><svg viewBox="0 0 20 20" aria-hidden className={`mt-0.5 h-5 w-5 shrink-0 ${tone === 'brand' ? 'text-white' : 'text-primary'}`}><path fill="currentColor" d="M8.1 13.6 4.5 10l-1.4 1.4 5 5 9-9-1.4-1.4z" /></svg><span>{children}</span></li>;
}
