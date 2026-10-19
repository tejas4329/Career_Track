import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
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
} from 'lucide-react';

const navSections = [
  {
    title: 'WORKSPACE',
    items: [
      { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
      { name: 'DSA Practice', path: '/dsa', icon: Code2 },
      { name: 'Projects', path: '/projects', icon: FolderGit2 },
      { name: 'Applications', path: '/applications', icon: Briefcase },
    ],
  },
  {
    title: 'DEVELOPMENT',
    items: [
      { name: 'Skills & Evidence', path: '/skills', icon: Sparkles },
      { name: 'Weekly Goals', path: '/goals', icon: Target },
    ],
  },
  {
    title: 'INSIGHTS',
    items: [
      { name: 'Analytics', path: '/analytics', icon: BarChart3 },
    ],
  },
];

const Sidebar = ({ isMobileOpen, setIsMobileOpen }) => {
  const { user, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const closeMobile = () => {
    if (setIsMobileOpen) setIsMobileOpen(false);
  };

  const getInitials = (name) => {
    if (!name) return 'CT';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 select-none">
      {/* Brand Header */}
      <div className="p-5 border-b border-slate-100 flex items-center justify-between">
        <NavLink
          to="/dashboard"
          onClick={closeMobile}
          className="flex items-center gap-3 group focus:outline-none"
        >
          <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-xs shadow-indigo-600/30 group-hover:bg-indigo-700 transition-colors">
            <Compass className="w-5 h-5" />
          </div>
          <div>
            <span className="font-bold text-base text-slate-900 tracking-tight block">CareerTrack</span>
            <p className="text-[11px] text-slate-600 font-medium">
              Plan • Practice • Get Placed
            </p>
          </div>
        </NavLink>

        {/* Mobile close button */}
        {setIsMobileOpen && (
          <button
            onClick={closeMobile}
            className="lg:hidden p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors"
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Navigation Links */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {navSections.map((section) => (
          <div key={section.title} className="space-y-1">
            <div className="px-3 pb-1 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              {section.title}
            </div>
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    onClick={closeMobile}
                    className={({ isActive }) =>
                      `flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                        isActive
                          ? 'bg-indigo-50 text-indigo-700 font-semibold shadow-xs'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                      }`
                    }
                  >
                    <div className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.name}</span>
                    </div>
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}

        {/* Account Section */}
        <div className="space-y-1 pt-2 border-t border-slate-100">
          <div className="px-3 pb-1 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
            ACCOUNT
          </div>
          <div className="space-y-0.5">
            <NavLink
              to="/account"
              onClick={closeMobile}
              className={({ isActive }) =>
                `flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700 font-semibold shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`
              }
            >
              <div className="flex items-center gap-2.5">
                <UserCircle2 className="w-4 h-4 shrink-0" />
                <span>Account</span>
              </div>
            </NavLink>
          </div>
        </div>
      </div>

      {/* User Footer Card & Theme Toggle */}
      <div className="p-3 border-t border-slate-200/80 bg-slate-50/50 space-y-2.5">
        {/* Theme Toggle (Light, Dark, System) */}
        <div className="flex items-center justify-between bg-slate-200/60 p-1 rounded-xl text-xs">
          <button
            type="button"
            onClick={() => setTheme('light')}
            className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg font-medium transition-all cursor-pointer ${
              theme === 'light'
                ? 'bg-white text-amber-600 shadow-xs font-semibold'
                : 'text-slate-500 hover:text-slate-800'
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
                ? 'bg-white text-indigo-600 shadow-xs font-semibold'
                : 'text-slate-500 hover:text-slate-800'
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
                ? 'bg-white text-indigo-600 shadow-xs font-semibold'
                : 'text-slate-500 hover:text-slate-800'
            }`}
            title="System theme"
            aria-label="Switch to system theme"
          >
            <Monitor className="w-3.5 h-3.5" />
            <span className="text-[11px]">System</span>
          </button>
        </div>

        {user && (
          <div className="flex items-center justify-between p-2 rounded-xl bg-white border border-slate-200/70 shadow-xs">
            <NavLink
              to="/account"
              onClick={closeMobile}
              className="flex items-center gap-2.5 min-w-0 flex-1 hover:opacity-80 transition-opacity"
            >
              <div className="w-8 h-8 rounded-full bg-indigo-600 text-white font-semibold text-xs flex items-center justify-center shrink-0 shadow-xs">
                {getInitials(user.name)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-slate-800 truncate leading-tight">
                  {user.name || 'Student'}
                </div>
                <div className="text-[11px] text-slate-500 truncate leading-tight mt-0.5">
                  {user.targetRole || 'Software Developer'}
                </div>
              </div>
            </NavLink>

            <button
              onClick={handleLogout}
              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
              title="Sign Out"
              aria-label="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sticky Sidebar */}
      <aside className="hidden lg:block w-[245px] shrink-0 h-screen sticky top-0 z-30">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Overlay */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity"
            onClick={closeMobile}
          />
          {/* Drawer panel */}
          <div className="fixed inset-y-0 left-0 w-[270px] max-w-[85vw] shadow-2xl z-50">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
};

export default Sidebar;
