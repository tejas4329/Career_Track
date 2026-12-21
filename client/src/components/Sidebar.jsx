import React, { useState, useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { getDomain } from '../config/domains';
import { preloadRoute } from '../utils/routeModules';
import {
  Compass,
  LayoutDashboard,
  Code2,
  FolderGit2,
  Briefcase,
  Sparkles,
  Target,
  BarChart3,
  UserCircle2,
  LogOut,
  X,
  Sun,
  Moon,
  Monitor,
  ChevronLeft,
  ChevronRight,
  Search,
  GraduationCap,
  FileText,
} from 'lucide-react';

const navSections = [
  {
    title: 'WORKSPACE',
    items: [
      { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
      { name: 'DSA Practice', path: '/dsa', icon: Code2 },
      { name: 'Projects', path: '/projects', icon: FolderGit2 },
      { name: 'Jobs (Discover)', path: '/jobs', icon: Compass },
      { name: 'Applications', path: '/applications', icon: Briefcase },
      { name: 'Resume Vault', path: '/resumes', icon: FileText },
    ],
  },
  {
    title: 'DEVELOPMENT',
    items: [
      { name: 'Skills & Evidence', path: '/skills', icon: Sparkles },
      { name: 'Weekly Goals', path: '/goals', icon: Target },
      { name: 'Interview Prep', path: '/interview', icon: GraduationCap },
    ],
  },
  {
    title: 'INSIGHTS',
    items: [
      { name: 'Analytics', path: '/analytics', icon: BarChart3 },
    ],
  },
];

const Sidebar = ({ isMobileOpen, setIsMobileOpen, onOpenCommandPalette }) => {
  const { user, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();

  const [isCollapsed, setIsCollapsed] = useState(() => {
    try {
      return localStorage.getItem('careertrack_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const toggleCollapse = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('careertrack_sidebar_collapsed', String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const closeMobile = () => {
    if (setIsMobileOpen) setIsMobileOpen(false);
  };

  useEffect(() => {
    if (!isMobileOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') closeMobile();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  });

  const getInitials = (name) => {
    if (!name) return 'CT';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  const cycleTheme = () => {
    if (theme === 'light') setTheme('dark');
    else if (theme === 'dark') setTheme('system');
    else setTheme('light');
  };

  // Render sidebar content based on desktop collapsed state or mobile drawer
  const renderContent = (isDrawer = false) => {
    const collapsed = !isDrawer && isCollapsed;

    return (
      <div className="flex flex-col h-full bg-white/95 dark:bg-[#0E1526]/95 backdrop-blur-md border-r border-slate-200/80 dark:border-slate-800 select-none transition-all duration-300">
        {/* Brand Header */}
        <div className={`p-4 border-b border-slate-100/90 dark:border-slate-800 flex items-center ${collapsed ? 'flex-col justify-center gap-2' : 'justify-between'}`}>
          <NavLink
            to="/dashboard"
            onClick={closeMobile}
            title={collapsed ? "CareerTrack: Dashboard" : undefined}
            className="flex items-center gap-3 group focus:outline-none"
          >
            <div className="w-9 h-9 rounded-full bg-[#0EA5E9] flex items-center justify-center text-white shadow-xs shadow-sky-500/25 group-hover:bg-[#0284C7] transition-colors shrink-0">
              <Compass className="w-5 h-5" />
            </div>
            {!collapsed && (
              <div>
                <span className="font-bold text-base text-slate-900 dark:text-white tracking-tight block">CareerTrack</span>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                  Plan • Practice • Get Placed
                </p>
              </div>
            )}
          </NavLink>

          {/* Desktop Collapse Toggle Button */}
          {!isDrawer && (
            <button
              type="button"
              onClick={toggleCollapse}
              className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
          )}

          {/* Mobile Close Button */}
          {isDrawer && (
            <button
              onClick={closeMobile}
              className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer min-w-[40px] min-h-[40px] flex items-center justify-center"
              aria-label="Close navigation"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Command Palette Trigger */}
        <div className={`pt-3 pb-1 ${collapsed ? 'px-2 flex justify-center' : 'px-3'}`}>
          <button
            type="button"
            onClick={() => {
              if (isDrawer) closeMobile();
              onOpenCommandPalette();
            }}
            title="Command Palette (Ctrl+K)"
            aria-label="Open command palette"
            className={`flex items-center rounded-full border border-slate-200/80 dark:border-slate-700 bg-slate-50/90 dark:bg-slate-900/90 text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:border-sky-200 dark:hover:border-sky-500/40 transition-all cursor-pointer ${
              collapsed
                ? 'w-9 h-9 justify-center'
                : 'w-full justify-between px-3 py-2 text-xs shadow-2xs min-h-[40px]'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Search className="w-3.5 h-3.5 shrink-0 text-slate-400" />
              {!collapsed && <span className="text-slate-500 dark:text-slate-400 font-medium">Quick Search...</span>}
            </div>
            {!collapsed && (
              <kbd className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-2xs text-slate-400 font-mono">
                Ctrl K
              </kbd>
            )}
          </button>
        </div>

        {/* Navigation Links */}
        <div className={`flex-1 overflow-y-auto py-3 space-y-5 ${collapsed ? 'px-2' : 'px-3'}`}>
          {navSections.map((section) => (
            <div key={section.title} className="space-y-1">
              {!collapsed ? (
                <div className="px-3 pb-1 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  {section.title}
                </div>
              ) : (
                <div className="my-2 border-t border-slate-100 dark:border-slate-800" />
              )}
              <div className="space-y-0.5">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const displayName =
                    item.path === '/dsa'
                      ? user?.domain === 'data_analyst'
                        ? 'Practice (SQL/Python)'
                        : 'DSA Practice'
                      : item.name;
                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      onClick={closeMobile}
                      onMouseEnter={() => preloadRoute(item.path)}
                      onFocus={() => preloadRoute(item.path)}
                      onTouchStart={() => preloadRoute(item.path)}
                      title={collapsed ? displayName : undefined}
                      className={({ isActive }) =>
                        `flex items-center rounded-full text-sm font-medium ct-nav-item ${
                          collapsed
                            ? 'justify-center p-1.5'
                            : 'justify-between px-2.5 py-1.5 hover:translate-x-0.5 min-h-[42px] md:min-h-0'
                        } ${
                          isActive
                            ? 'bg-sky-50/90 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 font-semibold shadow-2xs border border-sky-100 dark:border-sky-500/30'
                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800/70 border border-transparent'
                        }`
                      }
                    >
                      {({ isActive }) => (
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                              isActive
                                ? 'bg-[#0EA5E9] text-white shadow-xs shadow-sky-500/25'
                                : 'text-slate-400 dark:text-slate-500'
                            }`}
                          >
                            <Icon className="w-4 h-4 shrink-0" />
                          </span>
                          {!collapsed && <span>{displayName}</span>}
                        </div>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}

          {/* Account Section */}
          <div className="space-y-1 pt-2 border-t border-slate-100 dark:border-slate-800">
            {!collapsed && (
              <div className="px-3 pb-1 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                ACCOUNT
              </div>
            )}
            <div className="space-y-0.5">
              <NavLink
                to="/account"
                onClick={closeMobile}
                onMouseEnter={() => preloadRoute('/account')}
                onFocus={() => preloadRoute('/account')}
                onTouchStart={() => preloadRoute('/account')}
                title={collapsed ? 'Account' : undefined}
                className={({ isActive }) =>
                  `flex items-center rounded-full text-sm font-medium ct-nav-item ${
                    collapsed
                      ? 'justify-center p-1.5'
                      : 'justify-between px-2.5 py-1.5 hover:translate-x-0.5 min-h-[42px] md:min-h-0'
                  } ${
                    isActive
                      ? 'bg-sky-50/90 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 font-semibold shadow-2xs border border-sky-100 dark:border-sky-500/30'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800/70 border border-transparent'
                  }`
                }
              >
                {({ isActive }) => (
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                        isActive
                          ? 'bg-[#0EA5E9] text-white shadow-xs shadow-sky-500/25'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      <UserCircle2 className="w-4 h-4 shrink-0" />
                    </span>
                    {!collapsed && <span>Account</span>}
                  </div>
                )}
              </NavLink>
            </div>
          </div>
        </div>

        {/* User Footer Card & Theme Toggle */}
        <div className={`border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/60 pb-safe ${collapsed ? 'p-2 space-y-2' : 'p-3 space-y-2.5'}`}>
          {/* Theme Toggle */}
          {!collapsed ? (
            <div className="flex items-center justify-between bg-slate-200/60 dark:bg-slate-800/80 p-1 rounded-xl text-xs">
              <button
                type="button"
                onClick={() => setTheme('light')}
                className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg font-medium transition-all cursor-pointer ${
                  theme === 'light'
                    ? 'bg-white dark:bg-[#131B2E] text-amber-600 shadow-xs font-semibold'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
                }`}
                title="Light theme"
                aria-label="Switch to light theme"
              >
                <Sun className="w-3.5 h-3.5" />
                <span className="text-[11px]">Light</span>
              </button>
              <button
                type="button"
                onClick={() => setTheme('dark')}
                className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg font-medium transition-all cursor-pointer ${
                  theme === 'dark'
                    ? 'bg-white dark:bg-[#131B2E] text-[#0284C7] dark:text-sky-400 shadow-xs font-semibold'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
                }`}
                title="Dark theme"
                aria-label="Switch to dark theme"
              >
                <Moon className="w-3.5 h-3.5" />
                <span className="text-[11px]">Dark</span>
              </button>
              <button
                type="button"
                onClick={() => setTheme('system')}
                className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg font-medium transition-all cursor-pointer ${
                  theme === 'system'
                    ? 'bg-white dark:bg-[#131B2E] text-[#0284C7] dark:text-sky-400 shadow-xs font-semibold'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
                }`}
                title="System theme"
                aria-label="Switch to system theme"
              >
                <Monitor className="w-3.5 h-3.5" />
                <span className="text-[11px]">System</span>
              </button>
            </div>
          ) : (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={cycleTheme}
                className="w-9 h-9 flex items-center justify-center rounded-xl bg-slate-200/60 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                title={`Theme: ${theme.toUpperCase()} (click to cycle)`}
                aria-label="Cycle theme"
              >
                {theme === 'light' && <Sun className="w-4 h-4 text-amber-600" />}
                {theme === 'dark' && <Moon className="w-4 h-4 text-[#0284C7] dark:text-sky-400" />}
                {theme === 'system' && <Monitor className="w-4 h-4 text-slate-600 dark:text-slate-300" />}
              </button>
            </div>
          )}

          {/* User profile card */}
          {user && (() => {
            const domainRoleLabel = getDomain(
              user.domain || (user.targetRole === 'Data Analyst' ? 'data_analyst' : 'mern')
            ).name;
            return (
              <div className={`flex items-center rounded-2xl bg-white dark:bg-[#131B2E] border border-slate-200/70 dark:border-slate-800 shadow-2xs ${
                collapsed ? 'flex-col p-1.5 gap-1.5' : 'justify-between p-2'
              }`}>
                <NavLink
                  to="/account"
                  onClick={closeMobile}
                  title={`${user.name || 'Student'} (${domainRoleLabel})`}
                  className={`flex items-center gap-2.5 min-w-0 hover:opacity-80 transition-opacity ${
                    collapsed ? 'justify-center' : 'flex-1'
                  }`}
                >
                  <div className="w-8 h-8 rounded-full overflow-hidden bg-[#0EA5E9] text-white font-semibold text-xs flex items-center justify-center shrink-0 shadow-xs">
                    {user.avatarUrl ? (
                      <img
                        src={user.avatarUrl}
                        alt={user.name || 'Student'}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      getInitials(user.name)
                    )}
                  </div>
                  {!collapsed && (
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-slate-800 dark:text-white truncate leading-tight">
                        {user.name || 'Student'}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate leading-tight mt-0.5">
                        {domainRoleLabel}
                      </div>
                    </div>
                  )}
                </NavLink>

                <button
                  onClick={handleLogout}
                  className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/15 rounded-lg transition-colors cursor-pointer"
                  title="Sign Out"
                  aria-label="Sign out"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            );
          })()}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Sticky Sidebar (>= 768px) */}
      <aside
        className={`hidden md:block shrink-0 h-screen sticky top-0 z-30 transition-all duration-300 ${
          isCollapsed ? 'w-[72px]' : 'w-[245px]'
        }`}
      >
        {renderContent(false)}
      </aside>

      {/* Mobile Slide-Over Drawer (< 768px) */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs ct-backdrop-fade"
            onClick={closeMobile}
          />
          {/* Slide-over Drawer Panel */}
          <div className="fixed inset-y-0 left-0 w-[270px] max-w-[85vw] shadow-2xl z-50 ct-drawer-slide">
            {renderContent(true)}
          </div>
        </div>
      )}
    </>
  );
};

export default Sidebar;
