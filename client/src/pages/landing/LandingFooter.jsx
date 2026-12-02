import React from 'react';
import { Compass } from 'lucide-react';

const CURRENT_YEAR = new Date().getFullYear();

const LandingFooter = () => {
  return (
    <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B0F19]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#4b3fd1] to-[#6c5ce7] text-white flex items-center justify-center">
            <Compass className="w-4 h-4" aria-hidden="true" />
          </span>
          <span className="font-bold text-base tracking-tight text-slate-900 dark:text-white">
            CareerTrack
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
          <a
            href="https://github.com/your-username"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-[#4b3fd1] dark:hover:text-[#a29bfe] transition-colors"
          >
            GitHub
          </a>
          <a
            href="https://linkedin.com/in/your-profile"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-[#4b3fd1] dark:hover:text-[#a29bfe] transition-colors"
          >
            LinkedIn
          </a>
          <a
            href="mailto:contact@careertrack.example.com"
            className="hover:text-[#4b3fd1] dark:hover:text-[#a29bfe] transition-colors"
          >
            Contact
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
