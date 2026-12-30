
import React from "react";
import { Link, Outlet } from "react-router-dom";
import STECHADLogo from "@stechad/ui/STECHADLogo";
import { siteHome } from "../lib/hosts";
import { useAuthContext } from "../hooks/useAuthContext";

const PublicLayout: React.FC = () => {
  const { user, logout } = useAuthContext();

  return (
    <div className="min-h-screen flex flex-col bg-white">
      <header className="w-full shadow-sm bg-white">
        <div className="container flex items-center justify-between py-3 px-2 md:px-8">
          <a href={siteHome()} aria-label="STECHAD home" className="flex shrink-0 items-center gap-2">
            <STECHADLogo size={36} />
            <span className="ml-2 hidden font-inter text-2xl font-bold tracking-wide text-primary sm:inline">STECHAD</span>
          </a>
          
          {/* Signed in: the way back into the app and out of the account; signed out: sign-up and sign-in. */}
          <nav aria-label="Account" className="flex items-center gap-4 whitespace-nowrap text-sm sm:gap-6 sm:text-base">
            {user ? <>
              <Link to="/workspace" className="flex min-h-11 items-center font-medium text-primary hover:underline">Go to workspace</Link>
              <button type="button" onClick={() => void logout()} className="min-h-11 border-0 bg-transparent p-0 font-medium text-text-main shadow-none hover:underline">Sign out</button>
            </> : <>
              <Link to="/talent-signup" className="flex min-h-11 items-center font-medium text-primary hover:underline">Join as talent</Link>
              <Link to="/login" className="flex min-h-11 items-center font-medium text-text-main hover:underline">Sign in</Link>
            </>}
          </nav>

        </div>
      </header>
      <main className="flex-grow">
        <Outlet />
      </main>
      <footer className="w-full bg-muted py-7 text-center text-sm text-text-muted mt-12">
        <span>© {new Date().getFullYear()} STECHAD | <a href="mailto:contact@stechad.com" className="text-primary underline hover:text-primary-faint">Contact</a></span>
      </footer>
    </div>
  );
};

export default PublicLayout;
