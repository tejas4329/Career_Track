import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { Outlet, NavLink, useLocation } from 'react-router-dom';
import {
  Search,
  LayoutDashboard,
  Code2,
  Compass,
  Briefcase,
  Menu,
} from 'lucide-react';
import Sidebar from './Sidebar';
import TopHeader from './TopHeader';
import CommandPalette from './CommandPalette';
import NotificationBell from './NotificationBell';
import ProfileMenu from './ProfileMenu';
import { resetViewportScroll } from './common/ScrollToTop';
import { useAuth } from '../context/AuthContext';
import { getDomain } from '../config/domains';
import { preloadRoute, preloadCommonRoutes } from '../utils/routeModules';

const AppLayout = () => {
  const location = useLocation();
  const { user } = useAuth();
  const mainRef = useRef(null);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const activeTab = new URLSearchParams(location.search).get('tab') || '';

  useLayoutEffect(() => {
    if (location.hash) return;
    resetViewportScroll(mainRef.current);
  }, [location.pathname, activeTab, location.hash]);

  const domainLabel = getDomain(
    user?.domain || (user?.targetRole === 'Data Analyst' ? 'data_analyst' : 'mern')
  ).name;

  useEffect(() => {
    const handleKeyDown = (e) => {
      // Ctrl+K or Cmd+K
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    preloadCommonRoutes();
  }, []);

  const mobileNavItems = [
    { to: '/dashboard', label: 'Home', icon: LayoutDashboard },
    { to: '/dsa', label: user?.domain === 'data_analyst' ? 'Practice' : 'DSA', icon: Code2 },
    { to: '/jobs', label: 'Jobs', icon: Compass },
    { to: '/applications', label: 'Apps', icon: Briefcase },
  ];

  return (
    <div className="min-h-screen bg-transparent text-slate-800 dark:text-slate-100 flex flex-col md:flex-row">
      {/* Sidebar for Desktop and Drawer for Mobile */}
      <Sidebar
        isMobileOpen={isMobileOpen}
        setIsMobileOpen={setIsMobileOpen}
        onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Header */}
        <TopHeader
          onMenuClick={() => setIsMobileOpen(true)}
          onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
        />

        {/* Desktop Top Utility & Notification Bar */}
        <header className="hidden md:flex sticky top-0 z-20 bg-white/80 dark:bg-[#0B1120]/85 backdrop-blur-md border-b border-slate-200/70 dark:border-slate-800/80 px-6 lg:px-8 h-14 items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setIsCommandPaletteOpen(true)}
            aria-label="Open quick search"
            className="inline-flex items-center justify-between gap-6 w-full max-w-sm px-3.5 py-1.5 rounded-full bg-slate-50/90 dark:bg-slate-900/85 hover:bg-white dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-700 hover:border-sky-200 dark:hover:border-sky-500/40 text-xs text-slate-500 dark:text-slate-300 transition-all cursor-pointer shadow-2xs"
          >
            <span className="inline-flex items-center gap-2 truncate">
              <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="truncate">Search projects, jobs, schedules, or anything...</span>
            </span>
            <kbd className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-400 dark:text-slate-300 font-mono shrink-0">
              Ctrl K
            </kbd>
          </button>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden lg:inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-sky-50 dark:bg-sky-500/15 text-[#0284C7] dark:text-sky-300 border border-sky-200/70 dark:border-sky-500/30">
              {domainLabel}
            </span>

            <NotificationBell />

            <ProfileMenu />
          </div>
        </header>

        {/* Page Content with smooth transition handled per resolved route */}
        <main ref={mainRef} className="flex-1 min-w-0 overflow-y-auto pb-20 md:pb-0">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Quick Navigation Dock (< 768px) */}
      <nav
        aria-label="Mobile quick navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-[#0E1526]/95 backdrop-blur-md border-t border-slate-200/80 dark:border-slate-800 pb-safe shadow-[0_-4px_20px_-8px_rgba(15,23,42,0.12)]"
      >
        <div className="grid grid-cols-5 h-15 px-1">
          {mobileNavItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onMouseEnter={() => preloadRoute(to)}
              onFocus={() => preloadRoute(to)}
              onTouchStart={() => preloadRoute(to)}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors min-h-[44px] ${
                  isActive
                    ? 'text-[#0284C7] dark:text-sky-400'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={`px-3 py-1 rounded-full transition-colors ${
                      isActive ? 'bg-sky-50 dark:bg-sky-500/15' : ''
                    }`}
                  >
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <span className="truncate max-w-full px-0.5">{label}</span>
                </>
              )}
            </NavLink>
          ))}

          <button
            type="button"
            onClick={() => setIsMobileOpen(true)}
            aria-label="More pages and settings"
            className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors min-h-[44px] cursor-pointer"
          >
            <span className="px-3 py-1 rounded-full">
              <Menu className="w-4 h-4" aria-hidden="true" />
            </span>
            <span>More</span>
          </button>
        </div>
      </nav>

      {/* Command Palette (Ctrl+K) */}
      <CommandPalette
        isOpen={isCommandPaletteOpen}
        setIsOpen={setIsCommandPaletteOpen}
      />
    </div>
  );
};

export default AppLayout;
