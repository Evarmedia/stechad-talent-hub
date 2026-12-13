import { Link, useLocation } from 'react-router-dom';
import { Tooltip, TooltipContent, TooltipTrigger } from '@stechad/ui/tooltip';
import { consoleLinks, useConsole, type ConsoleLink } from './console';

// Inside a product (HR today), the console shrinks to a dark icon rail so the product keeps its own sidebar.
// The current product is highlighted; every item opens the matching console page.
function RailLink({ link, current }: { link: ConsoleLink; current?: string }) {
  const Icon = link.icon;
  const name = `${link.fullLabel || link.label}${link.note ? ` (${link.note === 'Soon' ? 'coming soon' : 'unavailable'})` : ''}${link.count ? `, ${link.count} ${link.countLabel}` : ''}`;
  const { pathname } = useLocation();
  const here = Boolean(current && link.product === current) || pathname === link.to || pathname.startsWith(`${link.to}/`);
  return <Tooltip><TooltipTrigger asChild>
    <Link to={link.to} aria-label={name} aria-current={here ? 'page' : undefined} className={`console-rail-link${here ? ' active' : ''}${link.note ? ' muted' : ''}`}>
      <Icon aria-hidden="true" />{link.count ? <span className="console-rail-count" aria-hidden="true">{link.count}</span> : null}
    </Link>
  </TooltipTrigger><TooltipContent side="right">{name}</TooltipContent></Tooltip>;
}

export default function ConsoleRail({ current }: { current?: string }) {
  const links = consoleLinks(useConsole());
  return <nav className="console-rail" aria-label="Products and organization">
    {links.products.map(link => <RailLink key={link.to} link={link} current={current} />)}
    <span className="console-rail-divider" aria-hidden="true" />
    {links.organization.map(link => <RailLink key={link.to} link={link} />)}
  </nav>;
}
