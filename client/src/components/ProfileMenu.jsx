import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { getDomain } from '../config/domains';
import {
  User,
  Settings,
  BarChart3,
  LogOut,
  Sun,
  Moon,
  Monitor,
  ChevronRight,
} from 'lucide-react';

const getInitials = (name) => {
  if (!name) return 'CT';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
};

const ProfileMenu = ({ compact = false }) => {
  const { user, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const containerRef = useRef(null);

  const locKey = `${location.pathname}${location.search}`;
  const [openForLocKey, setOpenForLocKey] = useState(null);
  const isOpen = openForLocKey === locKey;

  const domain = getDomain(
    user?.domain || (user?.targetRole === 'Data Analyst' ? 'data_analyst' : 'mern')
  );
  const initials = getInitials(user?.name);

  useEffect(() => {
    if (!isOpen) return undefined;

    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpenForLocKey(null);
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setOpenForLocKey(null);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleNavigate = (to) => {
    setOpenForLocKey(null);
    navigate(to);
  };

  const handleLogout = async () => {
    setOpenForLocKey(null);
    await logout();
    navigate('/login');
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpenForLocKey((prev) => (prev === locKey ? null : locKey))}
        aria-label="Open profile menu"
        aria-expanded={isOpen}
        aria-haspopup="menu"
        title={user?.name || 'Account menu'}
        className={
          compact
            ? 'w-8 h-8 rounded-full overflow-hidden bg-sky-50 dark:bg-sky-500/15 border border-sky-200 dark:border-sky-500/30 flex items-center justify-center text-sky-700 dark:text-sky-300 font-bold text-xs hover:bg-sky-100 dark:hover:bg-sky-500/25 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]'
            : 'w-9 h-9 rounded-full overflow-hidden bg-[#0EA5E9] hover:bg-[#0284C7] text-white font-bold text-xs flex items-center justify-center shadow-xs shadow-sky-500/20 transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]'
        }
      >
        {user?.avatarUrl ? (
          <img
            src={user.avatarUrl}
            alt={user?.name || 'Profile'}
            className="w-full h-full object-cover"
          />
        ) : user ? (
          initials
        ) : (
          <User className="w-4 h-4" aria-hidden="true" />
        )}
      </button>

      {isOpen && (
        <div
          role="menu"
          aria-label="Profile options"
          className="absolute right-0 mt-2.5 w-[min(18rem,calc(100vw-1rem))] rounded-2xl bg-white dark:bg-[#131B2E] border border-slate-200/90 dark:border-slate-800 shadow-[0_18px_40px_-12px_rgba(15,23,42,0.18)] overflow-hidden z-50 ct-panel-reveal"
        >
          {/* User Identity Header */}
          <div className="p-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full overflow-hidden bg-[#0EA5E9] text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-xs">
                {user?.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user?.name || 'Profile'}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  initials
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                  {user?.name || 'Student Account'}
                </p>
                {user?.email && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {user.email}
                  </p>
                )}
                <span className="inline-flex items-center mt-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-50 dark:bg-sky-500/15 text-[#0284C7] dark:text-sky-300 border border-sky-200/80 dark:border-sky-500/30">
                  {domain.name}
                </span>
              </div>
            </div>
          </div>

          {/* Menu Navigation Options */}
          <div className="p-2 space-y-0.5">
            <button
              type="button"
              role="menuitem"
              onClick={() => handleNavigate('/account?tab=profile')}
              className="w-full px-3 py-2.5 rounded-xl flex items-center justify-between gap-3 text-left hover:bg-sky-50/70 dark:hover:bg-slate-800/70 transition-colors cursor-pointer group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-8 h-8 rounded-full bg-sky-50 dark:bg-sky-500/15 text-[#0284C7] dark:text-sky-300 flex items-center justify-center shrink-0">
                  <User className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    My Profile
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    Target role, domain & links
                  </p>
                </div>
              </div>
              <ChevronRight
                className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#0284C7] transition-colors shrink-0"
                aria-hidden="true"
              />
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => handleNavigate('/account?tab=security')}
              className="w-full px-3 py-2.5 rounded-xl flex items-center justify-between gap-3 text-left hover:bg-sky-50/70 dark:hover:bg-slate-800/70 transition-colors cursor-pointer group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0">
                  <Settings className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    Account & Settings
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    Email, password & security
                  </p>
                </div>
              </div>
              <ChevronRight
                className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#0284C7] transition-colors shrink-0"
                aria-hidden="true"
              />
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => handleNavigate('/analytics')}
              className="w-full px-3 py-2.5 rounded-xl flex items-center justify-between gap-3 text-left hover:bg-sky-50/70 dark:hover:bg-slate-800/70 transition-colors cursor-pointer group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-8 h-8 rounded-full bg-teal-50 dark:bg-[#14b8a6]/15 text-[#0f766e] dark:text-[#5eead4] flex items-center justify-center shrink-0">
                  <BarChart3 className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    Analytics & Readiness
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    Trends & conversion breakdown
                  </p>
                </div>
              </div>
              <ChevronRight
                className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#0284C7] transition-colors shrink-0"
                aria-hidden="true"
              />
            </button>
          </div>

          {/* Quick Theme Switcher */}
          <div className="px-3 py-2.5 border-t border-slate-100 dark:border-slate-800">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
              Appearance
            </p>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900/70">
              {[
                { key: 'light', label: 'Light', icon: Sun },
                { key: 'dark', label: 'Dark', icon: Moon },
                { key: 'system', label: 'System', icon: Monitor },
              ].map((opt) => {
                const Icon = opt.icon;
                const active = theme === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setTheme(opt.key)}
                    aria-pressed={active}
                    className={`inline-flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-[#131B2E] text-[#0284C7] dark:text-sky-400 shadow-2xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Icon className="w-3 h-3" aria-hidden="true" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sign Out */}
          <div className="p-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              role="menuitem"
              onClick={handleLogout}
              className="w-full px-3 py-2 rounded-xl flex items-center gap-2.5 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProfileMenu;
