import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Menu, Compass, Bell, User, Search } from 'lucide-react';

const PAGE_TITLES = {
  '/dashboard': 'Placement Dashboard',
  '/dsa': 'DSA Practice',
  '/projects': 'Projects & Portfolio',
  '/applications': 'Job Applications',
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

  const getInitials = (name) => {
    if (!name) return 'CT';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  return (
    <header className="md:hidden sticky top-0 z-20 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-4 py-3 flex items-center justify-between">
      <div className="flex items-center gap-3">
        <button
          onClick={onMenuClick}
          className="p-2 -ml-1 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-indigo-600 flex items-center justify-center text-white shadow-xs">
            <Compass className="w-4 h-4" />
          </div>
          <span className="font-bold text-sm text-slate-900 tracking-tight">CareerTrack</span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onOpenCommandPalette}
          className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          title="Command Palette (Ctrl+K)"
          aria-label="Open command palette"
        >
          <Search className="w-4 h-4" />
        </button>
        <span className="text-xs font-semibold text-slate-700 bg-slate-100 px-2.5 py-1 rounded-md">
          {title}
        </span>
        <Link
          to="/account"
          aria-label="View account profile"
          className="w-8 h-8 rounded-full bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-700 font-bold text-xs hover:bg-indigo-100 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          title="View account"
        >
          {user ? getInitials(user.name) : <User className="w-4 h-4" />}
        </Link>
      </div>
    </header>
  );
};

export default TopHeader;
