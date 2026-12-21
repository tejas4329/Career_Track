import React, { useState } from 'react';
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

const TRACK_PREVIEWS = {
  mern: {
    badge: 'MERN Developer Track',
    score: 72,
    sheetValue: '48 / 75',
    pipelineValue: '6 Active',
    weeklyValue: '4 / 5 Goals',
    description:
      'Weighted score across DSA concepts, deployed full-stack projects, verified skills, and applications.',
    bars: [
      { label: 'Arrays', pct: 84 },
      { label: 'React', pct: 76 },
      { label: 'Node.js', pct: 68 },
      { label: 'Mongo', pct: 74 },
      { label: 'REST', pct: 80 },
    ],
  },
  data_analyst: {
    badge: 'Data Analyst Track',
    score: 68,
    sheetValue: '22 / 30',
    pipelineValue: '5 Active',
    weeklyValue: '4 / 5 Goals',
    description:
      'Weighted score across SQL & Python practice, analytics dashboards, statistics evidence, and applications.',
    bars: [
      { label: 'SQL', pct: 86 },
      { label: 'Python', pct: 72 },
      { label: 'Stats', pct: 66 },
      { label: 'Excel', pct: 78 },
      { label: 'BI', pct: 70 },
    ],
  },
};

const HeroSection = ({ onTryDemo, demoLoading }) => {
  const [previewTrack, setPreviewTrack] = useState('mern');
  const preview = TRACK_PREVIEWS[previewTrack];

  const ringRadius = 42;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const strokeOffset = ringCircumference * (1 - preview.score / 100);

  return (
    <section
      id="top"
      aria-labelledby="hero-heading"
      className="relative overflow-hidden pt-12 pb-16 sm:pt-16 sm:pb-24"
    >
      {/* Soft blurred gradient blobs */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-24 w-72 h-72 sm:w-96 sm:h-96 rounded-full bg-sky-400/20 dark:bg-sky-500/20 blur-3xl ct-blob-drift"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-16 -right-24 w-72 h-72 sm:w-96 sm:h-96 rounded-full bg-cyan-400/20 dark:bg-cyan-500/15 blur-3xl ct-blob-drift"
      />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        {/* Left Column */}
        <div className="lg:col-span-6 space-y-6">
          <div
            style={{ animationDelay: '40ms' }}
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-sky-50 dark:bg-sky-500/15 text-[#0284C7] dark:text-sky-300 border border-sky-200/80 dark:border-sky-500/30 ct-app-card-enter"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#0EA5E9]" aria-hidden="true" />
            <span>Placement readiness workspace</span>
          </div>

          <h1
            id="hero-heading"
            style={{ animationDelay: '90ms' }}
            className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.08] ct-app-card-enter"
          >
            Plan. Practice.{' '}
            <span className="bg-gradient-to-r from-[#0369A1] via-[#0EA5E9] to-[#14b8a6] bg-clip-text text-transparent">
              Get placed.
            </span>
          </h1>

          <p
            style={{ animationDelay: '140ms' }}
            className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl ct-app-card-enter"
          >
            Organize domain practice concepts, verify project evidence, track applications with round reminders, and measure true interview readiness.
          </p>

          <div
            style={{ animationDelay: '190ms' }}
            className="flex flex-wrap items-center gap-3 pt-1 ct-app-card-enter"
          >
            <Link
              to="/register"
              className="group inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full text-sm font-semibold text-white bg-[#0EA5E9] hover:bg-[#0284C7] shadow-sm shadow-sky-500/25 hover:-translate-y-0.5 transition-all"
            >
              <span>Start free</span>
              <ArrowRight
                className="w-4 h-4 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>

            <button
              type="button"
              onClick={onTryDemo}
              disabled={demoLoading}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full text-sm font-semibold bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 hover:-translate-y-0.5 disabled:opacity-60 shadow-xs transition-all cursor-pointer"
            >
              {demoLoading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              <span>{demoLoading ? 'Signing into demo...' : 'Try demo account'}</span>
            </button>
          </div>

          <ul
            style={{ animationDelay: '240ms' }}
            className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300 ct-app-card-enter"
          >
            <li className="inline-flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#14b8a6] shrink-0" aria-hidden="true" />
              <span>No credit card</span>
            </li>
            <li className="inline-flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#14b8a6] shrink-0" aria-hidden="true" />
              <span>MERN & Data Analyst tracks</span>
            </li>
            <li className="inline-flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#14b8a6] shrink-0" aria-hidden="true" />
              <span>Live demo ready</span>
            </li>
          </ul>
        </div>

        {/* Right Column: Interactive React Product Preview Card */}
        <div
          style={{ animationDelay: '160ms' }}
          className="lg:col-span-6 relative ct-app-card-enter"
        >
          {/* Floating Badge 1 */}
          <div className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white dark:bg-[#131B2E] border border-slate-200 dark:border-slate-700 shadow-md text-xs font-semibold text-slate-800 dark:text-slate-100 absolute -top-4 left-4 z-20 ct-float-badge">
            <Flame className="w-4 h-4 text-amber-500" aria-hidden="true" />
            <span>6 day streak</span>
          </div>

          {/* Floating Badge 2 */}
          <div className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white dark:bg-[#131B2E] border border-slate-200 dark:border-slate-700 shadow-md text-xs font-semibold text-slate-800 dark:text-slate-100 absolute -bottom-4 right-4 z-20 ct-float-badge-delayed">
            <CalendarClock className="w-4 h-4 text-[#0EA5E9]" aria-hidden="true" />
            <span>Interview in 2 days</span>
          </div>

          {/* Main Preview Card */}
          <div className="bg-white/95 dark:bg-[#131B2E] border border-slate-200/90 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-5">
            {/* Track Switcher Header */}
            <div className="flex items-center justify-between gap-2 pb-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Interactive Preview
              </span>
              <div className="inline-flex items-center p-0.5 rounded-full bg-slate-100 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setPreviewTrack('mern')}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer ${
                    previewTrack === 'mern'
                      ? 'bg-[#0EA5E9] text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                  }`}
                >
                  MERN
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewTrack('data_analyst')}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer ${
                    previewTrack === 'data_analyst'
                      ? 'bg-[#0EA5E9] text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                  }`}
                >
                  Data Analyst
                </button>
              </div>
            </div>

            {/* Top Row: Ring + Headline */}
            <div
              key={previewTrack}
              className="flex flex-col sm:flex-row sm:items-center gap-5 pb-5 border-b border-slate-100 dark:border-slate-800 ct-tour-fade"
            >
              <div className="relative w-28 h-28 shrink-0 mx-auto sm:mx-0 flex items-center justify-center">
                <svg className="w-28 h-28 -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
                  <defs>
                    <linearGradient id="ctPreviewRing" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#0284C7" />
                      <stop offset="60%" stopColor="#0EA5E9" />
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
                    style={{
                      '--ct-ring-circ': ringCircumference,
                      '--ct-ring-offset': strokeOffset,
                    }}
                    className="ct-ring-fill"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-2xl font-extrabold text-slate-900 dark:text-white leading-none">
                    {preview.score}
                  </span>
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                    Ready
                  </span>
                </div>
              </div>

              <div className="space-y-1.5 text-center sm:text-left">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-sky-50 dark:bg-sky-500/15 text-[#0284C7] dark:text-sky-300 border border-sky-200 dark:border-sky-500/30">
                  {preview.badge}
                </span>
                <p className="text-base font-bold text-slate-900 dark:text-white">
                  Placement Readiness Overview
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {preview.description}
                </p>
              </div>
            </div>

            {/* Three Stat Tiles */}
            <div className="grid grid-cols-3 gap-2.5">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 ct-card-hover">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  <Code2 className="w-3.5 h-3.5 text-[#0EA5E9]" aria-hidden="true" />
                  <span>Sheet</span>
                </div>
                <p className="text-base sm:text-lg font-bold text-slate-900 dark:text-white mt-1">
                  {preview.sheetValue}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 ct-card-hover">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  <Briefcase className="w-3.5 h-3.5 text-[#14b8a6]" aria-hidden="true" />
                  <span>Pipeline</span>
                </div>
                <p className="text-base sm:text-lg font-bold text-slate-900 dark:text-white mt-1">
                  {preview.pipelineValue}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 ct-card-hover">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  <Target className="w-3.5 h-3.5 text-[#0EA5E9]" aria-hidden="true" />
                  <span>Weekly</span>
                </div>
                <p className="text-base sm:text-lg font-bold text-slate-900 dark:text-white mt-1">
                  {preview.weeklyValue}
                </p>
              </div>
            </div>

            {/* Compact Bar Chart */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                <span>Topic Accuracy Breakdown</span>
                <span className="text-[#0284C7] dark:text-sky-400">Last 10 mocks</span>
              </div>
              <div className="grid grid-cols-5 gap-2.5 items-end h-24 pt-2 px-2 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800">
                {preview.bars.map((bar, idx) => (
                  <div
                    key={`${previewTrack}-${bar.label}`}
                    className="flex flex-col items-center gap-1.5 h-full justify-end pb-1.5"
                  >
                    <div className="w-full max-w-[28px] bg-slate-200/70 dark:bg-slate-800 rounded-t-md h-full flex items-end overflow-hidden">
                      <div
                        className="w-full rounded-t-md bg-gradient-to-t from-[#0284C7] via-[#0EA5E9] to-[#14b8a6] ct-bar-rise"
                        style={{
                          height: `${bar.pct}%`,
                          animationDelay: `${idx * 70}ms`,
                        }}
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
                <CalendarClock className="w-3.5 h-3.5 text-[#0EA5E9]" aria-hidden="true" />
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
