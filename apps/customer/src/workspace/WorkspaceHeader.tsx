import { Link } from 'react-router-dom';
import { ChevronDown, UserRound } from 'lucide-react';
import { settingsPath } from '../hr/lib/permissions';
import { useAuthContext } from '../hooks/useAuthContext';
import OrganizationSwitcher from '../components/OrganizationSwitcher';
import AssistantPanel from '../components/AssistantPanel';
import STECHADLogo from '@stechad/ui/STECHADLogo';
import { Button } from '@stechad/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@stechad/ui/dropdown-menu';
import './workspace.css';

// Common chrome for the console and HR: brand, organization choice and account. Navigation lives in the
// console sidebar, or in HR's icon rail and sidebar.
// `assistant`: HR passes it, and its "My settings" stays in HR; the console stays free of HR traffic, so it never loads the assistant.
export default function WorkspaceHeader({ assistant = false }: { assistant?: boolean }) {
  const { user, logout } = useAuthContext();
  return <div className="workspace-chrome">
    <a className="workspace-skip" href="#workspace-main">Skip to content</a>
    <header className="workspace-header">
      <Link to="/workspace" className="workspace-brand" aria-label="Stechad workspace"><STECHADLogo size={48} className="object-contain" /><span>STECHAD</span></Link>
      <div className="workspace-selectors"><OrganizationSwitcher /></div>
      <div className="workspace-account">{assistant && <AssistantPanel />}<DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" aria-label="Account menu"><UserRound aria-hidden="true" /><span>{user?.first_name || 'Account'}</span><ChevronDown aria-hidden="true" size={14} /></Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem asChild><Link to={assistant ? settingsPath(user) : "/settings"}>My settings</Link></DropdownMenuItem><DropdownMenuItem onSelect={() => void logout()}>Sign out</DropdownMenuItem></DropdownMenuContent></DropdownMenu><Button variant="outline" className="workspace-signout" onClick={() => void logout()}>Sign out</Button></div>
    </header>
  </div>;
}
