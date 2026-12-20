import WorkspaceHeader from "./workspace/WorkspaceHeader";
import OrganizationConsole from "./workspace/OrganizationConsole";
import { isWorkspacePath } from "./workspace/navigation";
import { useLocation, Navigate } from "react-router-dom";
import { useAuthContext } from "./hooks/useAuthContext";
import type { ReactNode } from "react";
import OrganizationBoundary from "./components/OrganizationBoundary";
import { Toaster as Sonner } from "@stechad/ui/sonner";
import LoadingScreen from "@stechad/ui/LoadingScreen";
import { Toaster } from "@stechad/ui/toaster";
import { TooltipProvider } from "@stechad/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./hooks/useAuthContext";
import PublicLayout from "./layouts/PublicLayout";
import AcceptInvite from "./pages/AcceptInvites";
import TalentSignup from "./pages/TalentSignup";
import ForgotPassword from "./pages/ForgotPassword";
import GoogleAuthHandler from "./pages/GoogleAuthHandler";
import Index from "./pages/Index";
import GetStarted from "./pages/GetStarted";
import Login from "./pages/Login";
import ResetPassword from "./pages/ResetPassword";
import VerifyOTP from "./pages/VerifyOTP";
import { lazy, Suspense } from "react";
import InstallPrompt from "./pwa/InstallPrompt";

const queryClient = new QueryClient();

function ProductSurface({ children }: { children: ReactNode }) {
  const location = useLocation(); const { pathname } = location;
  const { user } = useAuthContext();
  if (isWorkspacePath(pathname)) {
    if (!user) return <Navigate to="/login" state={{ from: location }} replace />;
    return <TooltipProvider><Toaster /><Sonner /><WorkspaceHeader /><OrganizationConsole /></TooltipProvider>;
  }
  return <>{children}</>;
}

const HRApplication = lazy(() => import('./hr/HRApplication'));
// Organization talent pages are public and drawn in the organization's own theme, outside the STECHAD layout.
const TalentPageScreen = lazy(() => import('./talentPage/TalentPageRoutes').then((module) => ({ default: module.TalentPageScreen })));
const TalentJobScreen = lazy(() => import('./talentPage/TalentPageRoutes').then((module) => ({ default: module.TalentJobScreen })));
const App = () => (
  <BrowserRouter><QueryClientProvider client={queryClient}><AuthProvider><OrganizationBoundary><ProductSurface>
    <TooltipProvider><Toaster /><Sonner /><Suspense fallback={<LoadingScreen label="Loading" detail="Getting your workspace ready…" />}>
<Routes>
                  <Route path="/" element={<Index />} />
                  <Route path="/talent/:slug" element={<TalentPageScreen />} />
                  <Route path="/talent/:slug/jobs/:jobId" element={<TalentJobScreen />} />
                  <Route element={<PublicLayout />}>
                    <Route path="/get-started" element={<GetStarted />} />
                    <Route path="/talent-signup" element={<TalentSignup />} />
                    <Route path="/login" element={<Login />} />
                    <Route path="/forgot-password" element={<ForgotPassword />} />
                    <Route path="/verify-otp" element={<VerifyOTP />} />
                  <Route path="/reset-password" element={<ResetPassword />} />
                  <Route path="/accept-invite" element={<AcceptInvite />} />
                      <Route path="/google-auth" element={<GoogleAuthHandler />} />
                      <Route path="/google-auth/account" element={<GoogleAuthHandler />} />
                  </Route>

<Route path="*" element={<HRApplication />} /></Routes>
    </Suspense></TooltipProvider>
  </ProductSurface></OrganizationBoundary><InstallPrompt /></AuthProvider></QueryClientProvider></BrowserRouter>
);
export default App;
