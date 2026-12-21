import React from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import NotificationBell from './NotificationBell';
import ProfileMenu from './ProfileMenu';
import { Menu, Compass, Search } from 'lucide-react';

const PAGE_TITLES = {
  '/dashboard': 'Placement Dashboard',
  '/dsa': 'DSA Practice',
  '/projects': 'Projects & Portfolio',
  '/applications': 'Job Applications',
  '/resumes': 'Resume Vault',
  '/jobs': 'Jobs (Discover)',
  '/skills': 'Skills & Evidence',
  '/goals': 'Weekly Goals',
  '/interview': 'Interview Prep',
  '/analytics': 'Performance Analytics',
  '/account': 'Account & Profile',
  '/profile': 'Profile & Certifications',
  '/settings': 'Account Settings',
};

const TopHeader = ({ onMenuClick, onOpenCommandPalette }) => {
  const { user } = useAuth();
  const location = useLocation();

  const practiceTitle = user?.domain === 'data_analyst' ? 'SQL & Python Practice' : 'DSA Practice';
  const pageTitles = {
    ...PAGE_TITLES,
    '/dsa': practiceTitle,
  };

  const title = pageTitles[location.pathname] || 'CareerTrack';

  return (
    <header className="md:hidden sticky top-0 z-20 pt-safe bg-white/95 dark:bg-[#0B1120]/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 px-3 sm:px-4 py-2.5 flex items-center justify-between gap-2">
      <div className="flex items-center gap-2 min-w-0">
        <button
          onClick={onMenuClick}
          className="p-2.5 -ml-1 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors cursor-pointer min-w-[40px] min-h-[40px] flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9]"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-full bg-[#0EA5E9] flex items-center justify-center text-white shadow-xs shrink-0">
            <Compass className="w-4 h-4" />
          </div>
          <span className="font-bold text-sm text-slate-900 dark:text-white tracking-tight truncate">
            {title === 'CareerTrack' ? 'CareerTrack' : title}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenCommandPalette}
          className="w-9 h-9 flex items-center justify-center text-slate-500 dark:text-slate-300 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors cursor-pointer"
          title="Command Palette (Ctrl+K)"
          aria-label="Open command palette"
        >
          <Search className="w-4 h-4" />
        </button>
        <NotificationBell />
        <ProfileMenu compact />
      </div>
    </header>
  );
};

export default TopHeader;
