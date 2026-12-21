import React from 'react';
import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';

const CURRENT_YEAR = new Date().getFullYear();

const LandingFooter = () => {
  return (
    <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B0F19]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-full bg-[#0EA5E9] text-white flex items-center justify-center shadow-xs">
            <Compass className="w-4 h-4" aria-hidden="true" />
          </span>
          <span className="font-bold text-base tracking-tight text-slate-900 dark:text-white">
            CareerTrack
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
          <a href="#features" className="hover:text-[#0284C7] dark:hover:text-sky-400 transition-colors">
            Features
          </a>
          <a href="#tracks" className="hover:text-[#0284C7] dark:hover:text-sky-400 transition-colors">
            Tracks
          </a>
          <a href="#demo" className="hover:text-[#0284C7] dark:hover:text-sky-400 transition-colors">
            Product tour
          </a>
          <Link to="/login" className="hover:text-[#0284C7] dark:hover:text-sky-400 transition-colors">
            Sign in
          </Link>
          <a
            href="https://github.com/tejas4329/Career_Track"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-[#0284C7] dark:hover:text-sky-400 transition-colors"
          >
            GitHub
          </a>
        </div>

        <p className="text-xs text-slate-600 dark:text-slate-400">
          © {CURRENT_YEAR} CareerTrack. All rights reserved.
        </p>
      </div>
    </footer>
  );
};

export default LandingFooter;
