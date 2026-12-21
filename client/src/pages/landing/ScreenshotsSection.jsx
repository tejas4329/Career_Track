import React, { useState, useRef } from 'react';
import {
  LayoutDashboard,
  Code2,
  FolderGit2,
  Briefcase,
  GraduationCap,
  ChevronRight,
  ChevronDown,
  Sparkles,
  ArrowRight,
  Bell,
  Compass,
  Clock,
  CheckCircle2,
  BookOpen,
  Play,
  Award,
  TrendingUp,
} from 'lucide-react';
import RevealOnScroll from './RevealOnScroll';

const TOUR_ITEMS = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: LayoutDashboard,
    caption:
      'Unified Azure dashboard with the 4-pillar Readiness Breakdown, milestone callout, score ring, and live notification reminders.',
  },
  {
    id: 'dsa',
    label: 'DSA Concepts',
    icon: Code2,
    caption:
      'Collapsed-by-default Core 75 & SQL 30 concept accordions — click Arrays or Strings below to preview how problems appear on demand.',
  },
  {
    id: 'projects-jobs',
    label: 'Projects & Jobs',
    icon: FolderGit2,
    caption:
      'Portfolio showcase with checklist tracking alongside Jobs Discover match cards powered by your domain skills.',
  },
  {
    id: 'applications',
    label: 'Applications',
    icon: Briefcase,
    caption:
      'CRM-style placement pipeline filtering Saved, Applied, OA, Interview, and Selected stages with scheduled round alerts.',
  },
  {
    id: 'interview',
    label: 'Interview Prep',
    icon: GraduationCap,
    caption:
      'Mode-first Prep Hub launching directly into Question Bank drills, 5-question Daily Quizzes, or autosaved Mock Exams.',
  },
];

const MINI_CONCEPTS = [
  {
    topic: 'Arrays',
    solved: 4,
    total: 9,
    pct: 44,
    problems: [
      { title: 'Two Sum', diff: 'Easy', status: 'Solved' },
      { title: 'Product of Array Except Self', diff: 'Medium', status: 'Solved' },
      { title: 'Maximum Subarray', diff: 'Medium', status: 'Attempted' },
    ],
  },
  {
    topic: 'Strings',
    solved: 3,
    total: 6,
    pct: 50,
    problems: [
      { title: 'Valid Anagram', diff: 'Easy', status: 'Solved' },
      { title: 'Longest Substring Without Repeating Characters', diff: 'Medium', status: 'Revisit' },
    ],
  },
  {
    topic: 'Linked List',
    solved: 3,
    total: 7,
    pct: 43,
    problems: [
      { title: 'Reverse Linked List', diff: 'Easy', status: 'Solved' },
      { title: 'Merge Two Sorted Lists', diff: 'Easy', status: 'Solved' },
    ],
  },
  {
    topic: 'Trees',
    solved: 3,
    total: 10,
    pct: 30,
    problems: [
      { title: 'Invert Binary Tree', diff: 'Easy', status: 'Solved' },
      { title: 'Level Order Traversal', diff: 'Medium', status: 'Not Started' },
    ],
  },
];

const PreviewChrome = ({ title, children }) => (
  <div className="bg-slate-50/90 dark:bg-[#0B1120] p-4 sm:p-6">
    {/* Mini App Shell */}
    <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-[#F4F7FB] dark:bg-[#0F172A] overflow-hidden shadow-inner">
      {/* Top App Bar */}
      <div className="h-11 px-4 bg-white/90 dark:bg-[#131B2E] border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 rounded-full bg-[#0EA5E9] text-white flex items-center justify-center">
            <Compass className="w-3.5 h-3.5" aria-hidden="true" />
          </span>
          <span className="text-xs font-bold text-slate-900 dark:text-white">CareerTrack</span>
          <span className="hidden sm:inline text-slate-300 dark:text-slate-700">/</span>
          <span className="hidden sm:inline text-xs font-medium text-slate-500 dark:text-slate-400">
            {title}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-sky-50 dark:bg-sky-500/15 text-[#0284C7] dark:text-sky-300 border border-sky-200/70 dark:border-sky-500/30">
            MERN Developer
          </span>
          <span className="relative p-1.5 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300">
            <Bell className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center">
              4
            </span>
          </span>
        </div>
      </div>

      {/* Screen Content */}
      <div className="p-4 sm:p-5">{children}</div>
    </div>
  </div>
);

const ScreenshotsSection = () => {
  const [activeTab, setActiveTab] = useState(TOUR_ITEMS[0].id);
  const [openConcept, setOpenConcept] = useState(null);
  const tabRefs = useRef([]);

  const current = TOUR_ITEMS.find((t) => t.id === activeTab) || TOUR_ITEMS[0];

  const handleTabKeyDown = (e, index) => {
    let nextIndex = null;
    if (e.key === 'ArrowRight') {
      nextIndex = (index + 1) % TOUR_ITEMS.length;
    } else if (e.key === 'ArrowLeft') {
      nextIndex = (index - 1 + TOUR_ITEMS.length) % TOUR_ITEMS.length;
    } else if (e.key === 'Home') {
      nextIndex = 0;
    } else if (e.key === 'End') {
      nextIndex = TOUR_ITEMS.length - 1;
    }

    if (nextIndex !== null) {
      e.preventDefault();
      const nextItem = TOUR_ITEMS[nextIndex];
      setActiveTab(nextItem.id);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const renderTourScreen = () => {
    if (activeTab === 'dashboard') {
      return (
        <PreviewChrome title="Dashboard">
          <div className="bg-white dark:bg-[#131B2E] rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 flex flex-col lg:flex-row items-stretch justify-between gap-5">
            <div className="flex-1 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-sky-50 dark:bg-sky-500/15 text-[#0284C7] dark:text-sky-300 border border-sky-200/80 dark:border-sky-500/30">
                  <TrendingUp className="w-3 h-3" aria-hidden="true" />
                  Placement Readiness Engine
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-500/30">
                  <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                  Good Progress — On Track
                </span>
              </div>

              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  Placement Readiness Assessment
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Evaluated across DSA concepts, verified projects, active applications, and core skills.
                </p>
              </div>

              {/* 4-Pillar Mini Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {[
                  { name: 'DSA Practice', weight: '30%', score: 74, pts: '+22.2' },
                  { name: 'Projects', weight: '25%', score: 80, pts: '+20.0' },
                  { name: 'Core Skills', weight: '25%', score: 66, pts: '+16.5' },
                  { name: 'Applications', weight: '20%', score: 45, pts: '+9.0' },
                ].map((pillar) => (
                  <div
                    key={pillar.name}
                    className="rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 p-2.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-slate-600 dark:text-slate-300 truncate">
                        {pillar.name}
                      </span>
                      <span className="text-slate-400">{pillar.weight}</span>
                    </div>
                    <div className="flex items-baseline justify-between">
                      <span className="text-sm font-bold text-slate-900 dark:text-white">
                        {pillar.score}%
                      </span>
                      <span className="text-[11px] font-semibold text-[#0284C7] dark:text-sky-400">
                        {pillar.pts} pts
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-200/80 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          pillar.score >= 70 ? 'bg-emerald-500' : pillar.score >= 50 ? 'bg-[#0EA5E9]' : 'bg-amber-500'
                        }`}
                        style={{ width: `${pillar.score}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* Milestone Callout */}
              <div className="rounded-xl bg-sky-50/80 dark:bg-sky-500/10 border border-sky-200/80 dark:border-sky-500/30 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-3.5 h-3.5 text-[#0284C7] shrink-0" aria-hidden="true" />
                  <span className="font-bold text-slate-900 dark:text-white">
                    7 pts to Placement Ready (75+)
                  </span>
                  <span className="text-slate-600 dark:text-slate-300 hidden sm:inline">
                    · Next: Solve 3 Graph problems or add an OA round
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white dark:bg-slate-800 border border-sky-200 dark:border-sky-700 text-[#0284C7] dark:text-sky-300 font-semibold">
                  Boost Score
                  <ArrowRight className="w-3 h-3" aria-hidden="true" />
                </span>
              </div>
            </div>

            {/* Score Ring Box */}
            <div className="lg:w-44 rounded-2xl bg-slate-50/80 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 p-4 flex flex-col items-center justify-center text-center shrink-0">
              <div className="relative w-24 h-24 flex items-center justify-center">
                <svg className="w-24 h-24 -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
                  <circle
                    cx="50"
                    cy="50"
                    r="40"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="9"
                    className="text-slate-200 dark:text-slate-800"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r="40"
                    fill="none"
                    stroke="#0EA5E9"
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={251.3}
                    strokeDashoffset={251.3 * 0.32}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-2xl font-extrabold text-slate-900 dark:text-white leading-none">
                    68
                  </span>
                  <span className="text-[10px] font-semibold text-slate-400 mt-0.5">/ 100</span>
                </div>
              </div>
              <span className="mt-2 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-sky-50 dark:bg-sky-500/15 text-[#0284C7] dark:text-sky-300 border border-sky-100 dark:border-sky-500/30">
                +6 this week
              </span>
            </div>
          </div>
        </PreviewChrome>
      );
    }

    if (activeTab === 'dsa') {
      return (
        <PreviewChrome title="DSA Practice · Core 75 Concepts">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between px-1 text-xs text-slate-500 dark:text-slate-400">
              <span>Click any concept below to expand or collapse its problems</span>
              <span className="font-semibold text-[#0284C7] dark:text-sky-400">Core 75 Sheet</span>
            </div>

            {MINI_CONCEPTS.map((concept) => {
              const isOpen = openConcept === concept.topic;
              return (
                <div
                  key={concept.topic}
                  className={`bg-white dark:bg-[#131B2E] rounded-2xl border overflow-hidden transition-colors ${
                    isOpen
                      ? 'border-sky-200 dark:border-sky-700'
                      : 'border-slate-200/80 dark:border-slate-800'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setOpenConcept(isOpen ? null : concept.topic)}
                    aria-expanded={isOpen}
                    className={`w-full px-4 py-3 flex items-center justify-between gap-3 text-left cursor-pointer transition-colors ${
                      isOpen ? 'bg-sky-50/50 dark:bg-sky-500/10' : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      {isOpen ? (
                        <ChevronDown className="w-4 h-4 text-[#0284C7]" aria-hidden="true" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-slate-400" aria-hidden="true" />
                      )}
                      <span className="font-bold text-sm text-slate-900 dark:text-white">
                        {concept.topic}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-sky-50 dark:bg-sky-500/15 text-[#0284C7] dark:text-sky-300 border border-sky-100 dark:border-sky-500/30">
                        {concept.topic} {concept.solved} / {concept.total}
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <div className="hidden sm:block w-24 h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#0EA5E9] rounded-full"
                          style={{ width: `${concept.pct}%` }}
                        />
                      </div>
                      <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 w-8 text-right">
                        {concept.pct}%
                      </span>
                    </div>
                  </button>

                  {isOpen && (
                    <div className="border-t border-slate-100 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 ct-panel-reveal">
                      {concept.problems.map((prob) => (
                        <div
                          key={prob.title}
                          className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs"
                        >
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            {prob.title}
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium">
                              {prob.diff}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full font-semibold ${
                                prob.status === 'Solved'
                                  ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                  : prob.status === 'Revisit'
                                  ? 'bg-purple-50 dark:bg-purple-500/15 text-purple-700 dark:text-purple-300'
                                  : 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300'
                              }`}
                            >
                              {prob.status}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </PreviewChrome>
      );
    }

    if (activeTab === 'projects-jobs') {
      return (
        <PreviewChrome title="Projects Portfolio & Jobs Discover">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Portfolio Card Preview */}
            <div className="bg-white dark:bg-[#131B2E] rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-sky-50 dark:bg-sky-500/15 text-[#0284C7] dark:text-sky-300">
                  Projects Portfolio
                </span>
                <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  4 / 4 Completed
                </span>
              </div>
              <div className="rounded-xl bg-gradient-to-br from-[#0284C7] to-[#0EA5E9] p-3.5 text-white">
                <p className="text-sm font-bold">CareerTrack Placement Platform</p>
                <p className="text-[11px] text-sky-100 mt-0.5">
                  React · Express · MongoDB · JWT Auth
                </p>
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600 dark:text-slate-300">Verification Checklist</span>
                  <span className="font-bold text-slate-900 dark:text-white">100%</span>
                </div>
                <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div className="h-full bg-emerald-500 rounded-full w-full" />
                </div>
              </div>
            </div>

            {/* Jobs Discover Card Preview */}
            <div className="bg-white dark:bg-[#131B2E] rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-teal-50 dark:bg-[#14b8a6]/15 text-[#0f766e] dark:text-[#5eead4]">
                  Jobs Discover Match
                </span>
                <span className="text-xs font-bold text-[#0284C7] dark:text-sky-400">95% Match</span>
              </div>
              <div className="rounded-xl bg-sky-50/75 dark:bg-sky-500/10 border border-sky-200/80 dark:border-sky-500/30 p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Bengaluru · Full Time
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                    2 days ago
                  </span>
                </div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  Software Engineer — Full Stack
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {['React', 'Node.js', 'MongoDB', 'REST'].map((tag) => (
                    <span
                      key={tag}
                      className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </PreviewChrome>
      );
    }

    if (activeTab === 'applications') {
      return (
        <PreviewChrome title="Applications Pipeline">
          <div className="bg-white dark:bg-[#131B2E] rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {[
                { label: 'All 8', active: true },
                { label: 'Applied 3', active: false },
                { label: 'OA 2', active: false },
                { label: 'Interview 2', active: false },
                { label: 'Selected 1', active: false },
              ].map((pill) => (
                <span
                  key={pill.label}
                  className={`px-3 py-1 rounded-full text-xs font-semibold ${
                    pill.active
                      ? 'bg-[#0EA5E9] text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {pill.label}
                </span>
              ))}
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {[
                {
                  company: 'Razorpay',
                  role: 'SDE Intern (Backend)',
                  stage: 'Interview',
                  next: 'Technical Round 2 · Tomorrow 4:00 PM',
                  tone: 'bg-sky-50 dark:bg-sky-500/15 text-[#0284C7] dark:text-sky-300',
                },
                {
                  company: 'Atlassian',
                  role: 'Frontend Engineer — New Grad',
                  stage: 'Online Assessment',
                  next: 'OA Due · In 3 days',
                  tone: 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300',
                },
                {
                  company: 'Freshworks',
                  role: 'Full Stack Developer',
                  stage: 'Selected',
                  next: 'Offer Received',
                  tone: 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
                },
              ].map((row) => (
                <div
                  key={row.company}
                  className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white">
                      {row.company} · <span className="font-medium text-slate-600 dark:text-slate-300">{row.role}</span>
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{row.next}</p>
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-full font-semibold self-start sm:self-center ${row.tone}`}>
                    {row.stage}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </PreviewChrome>
      );
    }

    // Interview Prep Hub preview
    return (
      <PreviewChrome title="Interview Prep · Prep Hub">
        <div className="space-y-3">
          <div className="bg-white dark:bg-[#131B2E] rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#0284C7] dark:text-sky-400">
                Prep Hub
              </span>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                Choose your practice mode before jumping into questions
              </h3>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-sky-50 dark:bg-sky-500/15 text-[#0284C7] dark:text-sky-300">
              78% Topic Mastery
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              {
                title: 'Topic Question Bank',
                desc: 'Filter by React, Node, MongoDB, or SQL with answer reveal & confidence rating.',
                badge: '40+ Questions',
                icon: BookOpen,
              },
              {
                title: 'Daily 5 Quick Quiz',
                desc: 'Focused 5-question sprint targeting weak topics and overdue revision cards.',
                badge: '5 mins',
                icon: Clock,
              },
              {
                title: 'Full Mock Exam',
                desc: 'Timed realistic placement assessment with autosave and topic breakdown.',
                badge: 'Timed · Graded',
                icon: Award,
              },
            ].map((mode) => {
              const Icon = mode.icon;
              return (
                <div
                  key={mode.title}
                  className="bg-white dark:bg-[#131B2E] rounded-2xl border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="w-8 h-8 rounded-full bg-sky-50 dark:bg-sky-500/15 text-[#0284C7] dark:text-sky-300 flex items-center justify-center">
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {mode.badge}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white">{mode.title}</p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                    {mode.desc}
                  </p>
                  <div className="pt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[#0284C7] dark:text-sky-400">
                    <Play className="w-3 h-3" aria-hidden="true" />
                    <span>Launch mode</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </PreviewChrome>
    );
  };

  return (
    <section
      id="demo"
      aria-labelledby="demo-heading"
      className="py-16 sm:py-20 bg-slate-100/70 dark:bg-slate-900/40 border-t border-slate-200/70 dark:border-slate-800/80"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <RevealOnScroll className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-2xl space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#0f766e] dark:text-[#5eead4]">
              Product tour
            </span>
            <h2
              id="demo-heading"
              className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white"
            >
              Explore the redesigned CareerTrack workspace
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
              Preview every updated screen — from the 4-pillar dashboard to collapsed DSA concepts and the Prep Hub.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Workspace screenshots"
            aria-orientation="horizontal"
            className="inline-flex flex-wrap gap-1.5 p-1 rounded-full bg-white dark:bg-[#131B2E] border border-slate-200 dark:border-slate-800 self-start"
          >
            {TOUR_ITEMS.map((tab, index) => {
              const Icon = tab.icon;
              const isSelected = tab.id === activeTab;
              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabRefs.current[index] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`tab-${tab.id}`}
                  aria-selected={isSelected}
                  aria-controls={`panel-${tab.id}`}
                  tabIndex={isSelected ? 0 : -1}
                  onClick={() => setActiveTab(tab.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, index)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#0EA5E9] text-white shadow-xs'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </RevealOnScroll>

        <RevealOnScroll delay={80}>
          <div
            role="tabpanel"
            id={`panel-${current.id}`}
            aria-labelledby={`tab-${current.id}`}
            tabIndex={0}
            className="bg-white dark:bg-[#131B2E] border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden shadow-lg"
          >
            {/* Browser Chrome Bar */}
            <div className="px-4 py-3 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-900/70">
              <div className="flex items-center gap-1.5" aria-hidden="true">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-400/80" />
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80" />
              </div>
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400 truncate">
                CareerTrack — {current.label}
              </span>
              <span className="w-10" aria-hidden="true" />
            </div>

            <div key={current.id} className="ct-tour-fade">
              {renderTourScreen()}
            </div>

            <div className="px-5 py-4 border-t border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#131B2E]">
              <p className="text-sm text-slate-600 dark:text-slate-300">{current.caption}</p>
            </div>
          </div>
        </RevealOnScroll>
      </div>
    </section>
  );
};

export default ScreenshotsSection;
