import React, { useState } from 'react';
import { LayoutDashboard, Code2, Briefcase, GraduationCap, Image as ImageIcon } from 'lucide-react';

const SCREENSHOT_TABS = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: LayoutDashboard,
    src: '/landing/dashboard.png',
    alt: 'CareerTrack placement dashboard showing readiness score breakdown, heatmap, and weekly goals',
    caption: 'Unified placement overview with readiness ring, 90-day streak heatmap, and next-step actions.',
  },
  {
    id: 'dsa',
    label: 'DSA Practice',
    icon: Code2,
    src: '/landing/dsa-practice.png',
    alt: 'CareerTrack DSA Practice curated problem sheet and topic progress tracker',
    caption: 'Curated Core 75 & SQL 30 problem sheets with difficulty breakdown, status tracking, and notes.',
  },
  {
    id: 'applications',
    label: 'Applications',
    icon: Briefcase,
    src: '/landing/applications.png',
    alt: 'CareerTrack job application pipeline and interview round scheduler',
    caption: 'Visual pipeline across Saved, Applied, OA, Interview, and Selected stages with round reminders.',
  },
  {
    id: 'interview',
    label: 'Interview Prep',
    icon: GraduationCap,
    src: '/landing/interview-prep.png',
    alt: 'CareerTrack Interview Prep question bank, timed mock test runner, and accuracy trends',
    caption: 'Domain question bank, timed mock exams with autosave, and topic accuracy trends.',
  },
];

const ScreenshotsSection = () => {
  const [activeTab, setActiveTab] = useState(SCREENSHOT_TABS[0].id);
  const [failedImages, setFailedImages] = useState({});

  const current = SCREENSHOT_TABS.find((t) => t.id === activeTab) || SCREENSHOT_TABS[0];
  const hasFailed = Boolean(failedImages[current.id]);

  return (
    <section
      id="demo"
      aria-labelledby="demo-heading"
      className="py-16 sm:py-20 bg-slate-100/70 dark:bg-slate-900/40 border-t border-slate-200/70 dark:border-slate-800/80"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="max-w-2xl space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#0f766e] dark:text-[#5eead4]">
              Product tour
            </span>
            <h2
              id="demo-heading"
              className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white"
            >
              Inside the CareerTrack workspace
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
              Explore every module designed around consistent weekly execution.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Workspace screenshots"
            className="inline-flex flex-wrap gap-1.5 p-1 rounded-xl bg-white dark:bg-[#131B2E] border border-slate-200 dark:border-slate-800 self-start"
          >
            {SCREENSHOT_TABS.map((tab) => {
              const Icon = tab.icon;
              const isSelected = tab.id === activeTab;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  id={`tab-${tab.id}`}
                  aria-selected={isSelected}
                  aria-controls={`panel-${tab.id}`}
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#4b3fd1] text-white shadow-xs'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div
          role="tabpanel"
          id={`panel-${current.id}`}
          aria-labelledby={`tab-${current.id}`}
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
              {current.label}
            </span>
            <span className="w-10" aria-hidden="true" />
          </div>

          <div className="bg-slate-50 dark:bg-[#0B0F19] relative">
            {!hasFailed ? (
              <img
                src={current.src}
                alt={current.alt}
                width={1280}
                height={720}
                loading="lazy"
                onError={() =>
                  setFailedImages((prev) => ({ ...prev, [current.id]: true }))
                }
                className="w-full h-auto block object-cover max-h-[540px]"
              />
            ) : (
              <div className="aspect-[16/9] max-h-[480px] w-full flex flex-col items-center justify-center p-6 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-[#6c5ce7]/15 text-[#4b3fd1] dark:text-[#a29bfe] flex items-center justify-center">
                  <ImageIcon className="w-6 h-6" aria-hidden="true" />
                </div>
                <div className="space-y-1 max-w-md">
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    {current.label} Screenshot Preview
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Place <code className="px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 font-mono">{current.src.replace('/', 'client/public/')}</code> to display your static screenshot here.
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="px-5 py-3.5 border-t border-slate-200/80 dark:border-slate-800 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
            {current.caption}
          </div>
        </div>
      </div>
    </section>
  );
};

export default ScreenshotsSection;

