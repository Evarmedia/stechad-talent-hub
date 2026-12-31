
import React from 'react';
import { can, canAny, adminRedirectForPath, isCustomEmployee, personalBasePath, managedPermissions, canUseHRSurface, canVisitHRPath, tracksAttendance } from '../lib/permissions';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuthContext } from '../../hooks/useAuthContext';

const personaAreas = ['/admin', '/dashboard/staff', '/dashboard/pm', '/dashboard/talent'];

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredRole?: string | string[];
  requiredPermission?: string;
  anyPermissions?: string[];
  allowCustomEmployee?: boolean;
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children, requiredRole, requiredPermission, anyPermissions, allowCustomEmployee }) => {
  const { user, loading, organizations } = useAuthContext();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p>Loading...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (organizations != null && !user.role && location.pathname !== "/settings") {
    return <div role="alert" className="p-8"><h1 className="text-xl font-semibold">HR access unavailable</h1><p className="mt-2 text-muted-foreground">Your membership does not have an HR profile in this organization. Choose another organization or contact your organization administrator.</p></div>;
  }

  const adminRedirect = adminRedirectForPath(user, location.pathname, location.search);
  if (adminRedirect) return <Navigate to={adminRedirect} replace />;

  const permittedRoles = requiredRole ? (Array.isArray(requiredRole) ? requiredRole : [requiredRole]) : [];
  const roleAllowed = canUseHRSurface(user, permittedRoles) || (!managedPermissions(user) && allowCustomEmployee && isCustomEmployee(user) && permittedRoles.includes("staff"));
  // Another persona's page (often the previous account's page, kept as the sign-in destination) sends the
  // user to their own HR home. Inside their own area a missing capability still reads Access denied,
  // because redirecting there would loop.
  const home = personalBasePath(user);
  if (location.pathname === "/attendance" && !tracksAttendance(user)) return <Navigate to={home} replace />;
  const area = personaAreas.find(prefix => location.pathname === prefix || location.pathname.startsWith(`${prefix}/`));
  // "You are paid" notices carry the staff address for everyone, so admins and project managers go on to their own payslips.
  const ownPayslips = location.pathname === "/dashboard/staff/payslips" && home !== "/dashboard/talent";
  if (requiredRole && !roleAllowed && area && area !== home) return <Navigate to={ownPayslips ? `${home}/payslips` : home} replace />;
  if (managedPermissions(user) && ((requiredRole && !roleAllowed) || !canVisitHRPath(user, location.pathname))) return <div role="alert" className="p-8"><h1 className="text-xl font-semibold">Access denied</h1><p className="mt-2 text-muted-foreground">Your role does not include the permissions for this feature.</p></div>;
  if (requiredRole && !roleAllowed) {
    return <Navigate to={personalBasePath(user)} replace />;
  }

  if ((requiredPermission && !can(user, requiredPermission)) || (anyPermissions && !canAny(user, anyPermissions))) {
    return <div role="alert" className="p-8"><h1 className="text-xl font-semibold">Access denied</h1><p className="mt-2 text-muted-foreground">Your account does not have permission to use this feature.</p></div>;
  }
  if (location.pathname === '/settings') return <>{children}</>;

  // Check if talent has completed onboarding
  if (user.role === 'talent' && !user.talent?.is_onboarded) {
    // Allow access to onboarding page itself
    if (location.pathname === '/onboarding') {
      return <>{children}</>;
    }
    // Redirect to onboarding for all other talent routes
    return <Navigate to="/onboarding" replace />;
  }

  // If talent is onboarded but trying to access onboarding page, redirect to dashboard
  if (user.role === 'talent' && user.talent?.is_onboarded && location.pathname === '/onboarding') {
    return <Navigate to="/dashboard/talent" replace />;
  }

  if (location.pathname === '/dashboard') {
    return <Navigate to={personalBasePath(user)} replace />;
  }

  return <>{children}</>;
};

export default ProtectedRoute;
