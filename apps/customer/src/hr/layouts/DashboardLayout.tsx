import LocationPermissionManager from '../components/LocationPermissionManager';
import ClockReminder from '../components/ClockReminder';
import { useLayoutEffect, useRef } from 'react';
import { SidebarProvider, SidebarInset } from '@stechad/ui/sidebar';
import { AppSidebar } from '../components/app-sidebar';
import { AppNavbar } from '../components/app-navbar';
import { Outlet, useLocation } from 'react-router-dom';
import WorkspaceHeader from '../../workspace/WorkspaceHeader';
import ConsoleRail from '../../workspace/ConsoleRail';
import { ConsoleContext, useCatalog } from '../../workspace/console';

export default function DashboardLayout() {
  const { pathname } = useLocation();
  const catalog = useCatalog();
  const root = useRef<HTMLDivElement>(null), header = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const resize = () => root.current?.style.setProperty('--workspace-header-height', `${header.current?.getBoundingClientRect().height || 0}px`);
    resize();
    const observer = new ResizeObserver(resize);
    if (header.current) observer.observe(header.current);
    return () => observer.disconnect();
  }, []);
  return <ConsoleContext.Provider value={catalog}><div className="hr-workspace" ref={root}>
    <div ref={header} className="hr-shared-header"><WorkspaceHeader assistant /></div>
    <SidebarProvider className="hr-provider"><LocationPermissionManager /><ClockReminder />
      <div className="flex min-w-0 w-full bg-background"><ConsoleRail current="hr" /><AppSidebar /><SidebarInset className="min-w-0"><AppNavbar compact />
        <main id="workspace-main" tabIndex={-1} className={pathname.endsWith('/messages') ? 'min-h-0 p-0' : 'p-0 pb-16 md:pb-8'}><Outlet /></main>
      </SidebarInset></div>
    </SidebarProvider>
  </div></ConsoleContext.Provider>;
}
