import React from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  ArrowRight,
  Loader2,
  Flame,
  CalendarClock,
  Sparkles,
  Code2,
  Briefcase,
  Target,
} from 'lucide-react';

const PREVIEW_BARS = [
  { label: 'Arrays', pct: 84 },
  { label: 'React', pct: 76 },
  { label: 'Node.js', pct: 68 },
  { label: 'SQL', pct: 72 },
  { label: 'REST', pct: 80 },
];

const HeroSection = ({ onTryDemo, demoLoading }) => {
  const ringRadius = 42;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const targetScore = 72;
  const strokeOffset = ringCircumference * (1 - targetScore / 100);

  return (
    <section
      id="top"
      aria-labelledby="hero-heading"
      className="relative overflow-hidden pt-12 pb-16 sm:pt-16 sm:pb-24"
    >
      {/* Soft blurred gradient blobs */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-24 w-72 h-72 sm:w-96 sm:h-96 rounded-full bg-[#6c5ce7]/20 dark:bg-[#6c5ce7]/25 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-16 -right-24 w-72 h-72 sm:w-96 sm:h-96 rounded-full bg-[#14b8a6]/20 dark:bg-[#14b8a6]/15 blur-3xl"
      />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        {/* Left Column */}
        <div className="lg:col-span-6 space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-50 dark:bg-[#6c5ce7]/15 text-[#4b3fd1] dark:text-[#b4abff] border border-indigo-200/80 dark:border-[#6c5ce7]/30">
            <Sparkles className="w-3.5 h-3.5 text-[#14b8a6]" aria-hidden="true" />
            <span>Placement readiness workspace</span>
          </div>

          <h1
            id="hero-heading"
            className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.08]"
          >
            Plan. Practice.{' '}
            <span className="bg-gradient-to-r from-[#4b3fd1] via-[#6c5ce7] to-[#14b8a6] bg-clip-text text-transparent">
              Get placed.
            </span>
          </h1>

          <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
            Organize domain practice sheets, verify project evidence, track applications, and know exactly how ready you are.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              to="/register"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-[#4b3fd1] to-[#6c5ce7] hover:brightness-105 shadow-sm transition-all"
            >
              <span>Start free</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>

            <button
              type="button"
              onClick={onTryDemo}
              disabled={demoLoading}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-60 shadow-xs transition-colors cursor-pointer"
            >
              {demoLoading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              <span>{demoLoading ? 'Signing into demo...' : 'Try demo account'}</span>
            </button>
          </div>

          <ul className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300">
            <li className="inline-flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#14b8a6] shrink-0" aria-hidden="true" />
              <span>No credit card</span>
            </li>
            <li className="inline-flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#14b8a6] shrink-0" aria-hidden="true" />
              <span>Domain-specific plans</span>
            </li>
            <li className="inline-flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#14b8a6] shrink-0" aria-hidden="true" />
              <span>Progress you can see</span>
            </li>
          </ul>
        </div>

        {/* Right Column: Interactive React Product Preview Card */}
        <div className="lg:col-span-6 relative">
          {/* Floating Badge 1 */}
          <div className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white dark:bg-[#131B2E] border border-slate-200 dark:border-slate-700 shadow-md text-xs font-semibold text-slate-800 dark:text-slate-100 absolute -top-4 left-4 z-20">
            <Flame className="w-4 h-4 text-amber-500" aria-hidden="true" />
            <span>6 day streak</span>
          </div>

          {/* Floating Badge 2 */}
          <div className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white dark:bg-[#131B2E] border border-slate-200 dark:border-slate-700 shadow-md text-xs font-semibold text-slate-800 dark:text-slate-100 absolute -bottom-4 right-4 z-20">
            <CalendarClock className="w-4 h-4 text-[#14b8a6]" aria-hidden="true" />
            <span>Interview in 2 days</span>
          </div>

          {/* Main Preview Card */}
          <div className="bg-white dark:bg-[#131B2E] border border-slate-200/90 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-5">
            {/* Top Row: Ring + Headline */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-5 border-b border-slate-100 dark:border-slate-800">
              <div className="relative w-28 h-28 shrink-0 mx-auto sm:mx-0 flex items-center justify-center">
                <svg className="w-28 h-28 -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
                  <defs>
                    <linearGradient id="ctPreviewRing" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#4b3fd1" />
                      <stop offset="60%" stopColor="#6c5ce7" />
                      <stop offset="100%" stopColor="#14b8a6" />
                    </linearGradient>
                  </defs>
                  <circle
                    cx="50"
                    cy="50"
                    r={ringRadius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="9"
                    className="text-slate-100 dark:text-slate-800"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r={ringRadius}
                    fill="none"
                    stroke="url(#ctPreviewRing)"
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={strokeOffset}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-2xl font-extrabold text-slate-900 dark:text-white leading-none">
                    72
                  </span>
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                    Ready
                  </span>
                </div>
              </div>

              <div className="space-y-1.5 text-center sm:text-left">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-teal-50 dark:bg-[#14b8a6]/15 text-teal-800 dark:text-[#5eead4] border border-teal-200 dark:border-[#14b8a6]/30">
                  MERN Developer Track
                </span>
                <p className="text-base font-bold text-slate-900 dark:text-white">
                  Placement Readiness Overview
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Weighted score across DSA sheet completion, verified skills, deployed projects, and applications.
                </p>
              </div>
            </div>

            {/* Three Stat Tiles */}
            <div className="grid grid-cols-3 gap-2.5">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  <Code2 className="w-3.5 h-3.5 text-[#6c5ce7]" aria-hidden="true" />
                  <span>Sheet</span>
                </div>
                <p className="text-base sm:text-lg font-bold text-slate-900 dark:text-white mt-1">
                  48 / 75
                </p>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  <Briefcase className="w-3.5 h-3.5 text-[#14b8a6]" aria-hidden="true" />
                  <span>Pipeline</span>
                </div>
                <p className="text-base sm:text-lg font-bold text-slate-900 dark:text-white mt-1">
                  6 Active
                </p>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  <Target className="w-3.5 h-3.5 text-[#6c5ce7]" aria-hidden="true" />
                  <span>Weekly</span>
                </div>
                <p className="text-base sm:text-lg font-bold text-slate-900 dark:text-white mt-1">
                  4 / 5 Goals
                </p>
              </div>
            </div>

            {/* Compact Bar Chart */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                <span>Topic Accuracy Breakdown</span>
                <span className="text-[#4b3fd1] dark:text-[#a29bfe]">Last 10 mocks</span>
              </div>
              <div className="grid grid-cols-5 gap-2.5 items-end h-24 pt-2 px-2 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800">
                {PREVIEW_BARS.map((bar) => (
                  <div key={bar.label} className="flex flex-col items-center gap-1.5 h-full justify-end pb-1.5">
                    <div className="w-full max-w-[28px] bg-slate-200/70 dark:bg-slate-800 rounded-t-md h-full flex items-end overflow-hidden">
                      <div
                        className="w-full rounded-t-md bg-gradient-to-t from-[#4b3fd1] via-[#6c5ce7] to-[#14b8a6]"
                        style={{ height: `${bar.pct}%` }}
                      />
                    </div>
                    <span className="text-[10px] font-medium text-slate-600 dark:text-slate-400 truncate max-w-full">
                      {bar.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Mobile-only inline badges */}
            <div className="flex sm:hidden flex-wrap items-center gap-2 pt-1">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100">
                <Flame className="w-3.5 h-3.5 text-amber-500" aria-hidden="true" />
                6 day streak
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100">
                <CalendarClock className="w-3.5 h-3.5 text-[#14b8a6]" aria-hidden="true" />
                Interview in 2 days
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;

