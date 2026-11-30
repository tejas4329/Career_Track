import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getDomain } from '../config/domains';
import {
  Compass,
  Code,
  Layers,
  Briefcase,
  User as UserIcon,
  LayoutDashboard,
  LogOut,
  Target,
  Sparkles,
  BarChart2,
  Settings,
} from 'lucide-react';

const Navbar = () => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const isActive = (path) => location.pathname === path;

  return (
    <header className="bg-slate-900/90 backdrop-blur border-b border-slate-800 sticky top-0 z-40 px-4 lg:px-8 py-3">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        {/* Brand Logo & Tagline */}
        <div className="flex items-center gap-6">
          <Link to={user ? '/dashboard' : '/'} className="flex items-center gap-3 group">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-lg shadow-indigo-600/30 group-hover:scale-105 transition-transform">
              <Compass className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-xl text-white tracking-tight">CareerTrack</span>
              </div>
              <p className="text-[11px] text-slate-400 font-medium tracking-wide">
                Plan • Practice • Get Placed
              </p>
            </div>
          </Link>

          {/* Navigation Links for Authenticated User */}
          {user && (
            <nav className="hidden lg:flex items-center gap-1 bg-slate-950/60 p-1 border border-slate-800/80 rounded-xl">
              <Link
                to="/dashboard"
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  isActive('/dashboard')
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                <span>Dashboard</span>
              </Link>

              <Link
                to="/dsa"
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  isActive('/dsa')
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                <Code className="w-3.5 h-3.5" />
                <span>{user?.domain === 'data_analyst' ? 'Practice' : 'DSA'}</span>
              </Link>

              <Link
                to="/projects"
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  isActive('/projects')
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Projects</span>
              </Link>

              <Link
                to="/applications"
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  isActive('/applications')
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                <Briefcase className="w-3.5 h-3.5" />
                <span>Apps</span>
              </Link>

              <Link
                to="/skills"
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  isActive('/skills')
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Skills</span>
              </Link>

              <Link
                to="/goals"
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  isActive('/goals')
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                <Target className="w-3.5 h-3.5" />
                <span>Goals</span>
              </Link>

              <Link
                to="/analytics"
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  isActive('/analytics')
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                <BarChart2 className="w-3.5 h-3.5" />
                <span>Analytics</span>
              </Link>

              <Link
                to="/profile"
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  isActive('/profile')
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                <UserIcon className="w-3.5 h-3.5" />
                <span>Profile</span>
              </Link>

              <Link
                to="/settings"
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  isActive('/settings')
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                <Settings className="w-3.5 h-3.5" />
                <span>Settings</span>
              </Link>
            </nav>
          )}
        </div>

        {/* User Status / Actions */}
        {user ? (
          <div className="flex items-center gap-4">
            <Link
              to="/profile"
              className="hidden sm:flex flex-col text-right hover:opacity-80 transition-opacity"
            >
              <span className="text-sm font-semibold text-slate-100">{user.name}</span>
              <div className="flex items-center gap-1 justify-end text-xs text-indigo-400 font-medium">
                <Target className="w-3.5 h-3.5" />
                <span>{getDomain(user.domain || (user.targetRole === 'Data Analyst' ? 'data_analyst' : 'mern')).name}</span>
              </div>
            </Link>

            <Link
              to="/profile"
              className="w-9 h-9 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-indigo-400 font-bold hover:border-indigo-500 transition-colors"
            >
              {user.name ? user.name.charAt(0).toUpperCase() : <UserIcon className="w-4 h-4" />}
            </Link>

            <button
              onClick={handleLogout}
              className="flex items-center gap-2 text-xs font-semibold text-slate-400 hover:text-rose-400 bg-slate-800/80 hover:bg-rose-500/10 border border-slate-700/60 hover:border-rose-500/30 px-3 py-2 rounded-lg transition-all cursor-pointer"
              title="Logout of CareerTrack"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <Link
              to="/login"
              className="text-sm font-medium text-slate-300 hover:text-white px-3 py-2 transition-colors"
            >
              Sign In
            </Link>
            <Link
              to="/register"
              className="text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 px-4 py-2 rounded-lg shadow-md shadow-indigo-600/20 transition-all"
            >
              Get Started
            </Link>
          </div>
        )}
      </div>

      {/* Mobile Navigation Bar */}
      {user && (
        <div className="flex lg:hidden items-center justify-around bg-slate-950 border-t border-slate-800/80 mt-2 pt-2 pb-1">
          <Link
            to="/dashboard"
            className={`flex flex-col items-center gap-0.5 text-[10px] font-medium ${
              isActive('/dashboard') ? 'text-indigo-400 font-bold' : 'text-slate-400'
            }`}
          >
            <LayoutDashboard className="w-4 h-4" />
            <span>Dashboard</span>
          </Link>

          <Link
            to="/dsa"
            className={`flex flex-col items-center gap-0.5 text-[10px] font-medium ${
              isActive('/dsa') ? 'text-indigo-400 font-bold' : 'text-slate-400'
            }`}
          >
            <Code className="w-4 h-4" />
            <span>{user?.domain === 'data_analyst' ? 'Practice' : 'DSA'}</span>
          </Link>

          <Link
            to="/projects"
            className={`flex flex-col items-center gap-0.5 text-[10px] font-medium ${
              isActive('/projects') ? 'text-indigo-400 font-bold' : 'text-slate-400'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Projects</span>
          </Link>

          <Link
            to="/applications"
            className={`flex flex-col items-center gap-0.5 text-[10px] font-medium ${
              isActive('/applications') ? 'text-indigo-400 font-bold' : 'text-slate-400'
            }`}
          >
            <Briefcase className="w-4 h-4" />
            <span>Apps</span>
          </Link>

          <Link
            to="/skills"
            className={`flex flex-col items-center gap-0.5 text-[10px] font-medium ${
              isActive('/skills') ? 'text-indigo-400 font-bold' : 'text-slate-400'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>Skills</span>
          </Link>

          <Link
            to="/goals"
            className={`flex flex-col items-center gap-0.5 text-[10px] font-medium ${
              isActive('/goals') ? 'text-indigo-400 font-bold' : 'text-slate-400'
            }`}
          >
            <Target className="w-4 h-4" />
            <span>Goals</span>
          </Link>

          <Link
            to="/analytics"
            className={`flex flex-col items-center gap-0.5 text-[10px] font-medium ${
              isActive('/analytics') ? 'text-indigo-400 font-bold' : 'text-slate-400'
            }`}
          >
            <BarChart2 className="w-4 h-4" />
            <span>Analytics</span>
          </Link>

          <Link
            to="/profile"
            className={`flex flex-col items-center gap-0.5 text-[10px] font-medium ${
              isActive('/profile') ? 'text-indigo-400 font-bold' : 'text-slate-400'
            }`}
          >
            <UserIcon className="w-4 h-4" />
            <span>Profile</span>
          </Link>

          <Link
            to="/settings"
            className={`flex flex-col items-center gap-0.5 text-[10px] font-medium ${
              isActive('/settings') ? 'text-indigo-400 font-bold' : 'text-slate-400'
            }`}
          >
            <Settings className="w-4 h-4" />
            <span>Settings</span>
          </Link>
        </div>
      )}
    </header>
  );
};

export default Navbar;
