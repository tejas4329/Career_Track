import React, { useState, useEffect, useRef } from 'react';
import {
  LayoutDashboard,
  Code2,
  Briefcase,
  GraduationCap,
  Maximize2,
  X,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

const TOUR_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, src: '/landing/dashboard.png', caption: 'Unified placement overview with readiness ring, 90-day streak heatmap, and next-step actions.', width: 1280, height: 720 },
  { id: 'dsa', label: 'DSA Practice', icon: Code2, src: '/landing/dsa-practice.png', caption: 'Curated Core 75 & SQL 30 problem sheets with difficulty breakdown, status tracking, and notes.', width: 1280, height: 720 },
  { id: 'applications', label: 'Applications', icon: Briefcase, src: '/landing/applications.png', caption: 'Visual pipeline across Saved, Applied, OA, Interview, and Selected stages with round reminders.', width: 1280, height: 720 },
  { id: 'interview', label: 'Interview Prep', icon: GraduationCap, src: '/landing/interview-prep.png', caption: 'Domain question bank, timed mock exams with autosave, and topic accuracy trends.', width: 1280, height: 720 },
];

const getDarkVariantSrc = (src) => src.replace(/\.[^/.]+$/, '-dark.webp');

const ScreenshotsSection = () => {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  const [activeTab, setActiveTab] = useState(TOUR_ITEMS[0].id);
  const [loadedSrcs, setLoadedSrcs] = useState({});
  const [failedSrcs, setFailedSrcs] = useState({});
  const [darkFailedSrcs, setDarkFailedSrcs] = useState({});
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const tabRefs = useRef([]);
  const triggerBtnRef = useRef(null);
  const closeBtnRef = useRef(null);

  const current = TOUR_ITEMS.find((t) => t.id === activeTab) || TOUR_ITEMS[0];
  const CurrentIcon = current.icon;

  const darkSrc = getDarkVariantSrc(current.src);
  const useDarkVariant = isDark && !darkFailedSrcs[darkSrc];
  const activeSrc = useDarkVariant ? darkSrc : current.src;
  const hasFailed = Boolean(failedSrcs[activeSrc]);
  const isLoaded = Boolean(loadedSrcs[activeSrc]);

  // Preload the first tab's image
  const firstItem = TOUR_ITEMS[0];
  const firstDarkSrc = getDarkVariantSrc(firstItem.src);
  const firstPreloadSrc =
    isDark && !darkFailedSrcs[firstDarkSrc] ? firstDarkSrc : firstItem.src;

  useEffect(() => {
    const link = document.createElement('link');
    link.rel = 'preload';
    link.as = 'image';
    link.href = firstPreloadSrc;
    document.head.appendChild(link);
    return () => {
      link.remove();
    };
  }, [firstPreloadSrc]);

  // Lightbox Escape handling, focus management, and scroll lock
  useEffect(() => {
    if (!lightboxOpen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeBtnRef.current?.focus();

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setLightboxOpen(false);
        triggerBtnRef.current?.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [lightboxOpen]);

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

  const handleImageLoad = (src) => {
    setLoadedSrcs((prev) => (prev[src] ? prev : { ...prev, [src]: true }));
  };

  const handleImageError = () => {
    if (useDarkVariant) {
      setDarkFailedSrcs((prev) => ({ ...prev, [darkSrc]: true }));
      return;
    }
    setFailedSrcs((prev) => ({ ...prev, [activeSrc]: true }));
  };

  const closeLightbox = () => {
    setLightboxOpen(false);
    triggerBtnRef.current?.focus();
  };

  const altText = `CareerTrack ${current.label} workspace screenshot`;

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
            aria-orientation="horizontal"
            className="inline-flex flex-wrap gap-1.5 p-1 rounded-xl bg-white dark:bg-[#131B2E] border border-slate-200 dark:border-slate-800 self-start"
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
              {current.label}
            </span>
            <span className="w-10" aria-hidden="true" />
          </div>

          <div
            key={current.id}
            className="bg-slate-50 dark:bg-[#0B0F19] relative ct-tour-fade"
          >
            {!hasFailed ? (
              <div
                style={{ aspectRatio: `${current.width} / ${current.height}` }}
                className="relative w-full max-h-[540px] overflow-hidden"
              >
                {/* Skeleton Shimmer */}
                {!isLoaded && (
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-slate-200/70 dark:bg-slate-800/70 overflow-hidden"
                  >
                    <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/50 dark:via-white/10 to-transparent ct-shimmer-sweep" />
                  </div>
                )}

                <button
                  ref={triggerBtnRef}
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  aria-label={`Open larger preview of ${current.label}`}
                  className="group relative block w-full h-full cursor-zoom-in focus:outline-none"
                >
                  <img
                    key={activeSrc}
                    src={activeSrc}
                    alt={altText}
                    width={current.width}
                    height={current.height}
                    loading="lazy"
                    decoding="async"
                    onLoad={() => handleImageLoad(activeSrc)}
                    onError={handleImageError}
                    className={`w-full h-full object-cover object-top transition-opacity duration-200 motion-reduce:transition-none ${
                      isLoaded ? 'opacity-100' : 'opacity-0'
                    }`}
                  />
                  {isLoaded && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900/75 text-white text-xs font-medium opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity motion-reduce:transition-none"
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                      Expand
                    </span>
                  )}
                </button>
              </div>
            ) : (
              <div
                style={{ aspectRatio: `${current.width} / ${current.height}` }}
                className="w-full max-h-[540px] flex flex-col items-center justify-center p-6 sm:p-10 text-center space-y-3"
              >
                <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-[#6c5ce7]/15 text-[#4b3fd1] dark:text-[#a29bfe] flex items-center justify-center">
                  <CurrentIcon className="w-6 h-6" aria-hidden="true" />
                </div>
                <div className="space-y-1.5 max-w-md">
                  <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                    {current.label}
                  </p>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                    {current.caption}
                  </p>
                  {import.meta.env.DEV && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 pt-1">
                      Place{' '}
                      <code className="px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 font-mono">
                        {current.src.replace(/^\//, 'client/public/')}
                      </code>{' '}
                      to display your static screenshot here.
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="px-5 py-3.5 border-t border-slate-200/80 dark:border-slate-800 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
            {current.caption}
          </div>
        </div>
      </div>

      {/* Lightbox Modal */}
      {lightboxOpen && !hasFailed && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${current.label} enlarged preview`}
          onClick={closeLightbox}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-950/80 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-6xl bg-white dark:bg-[#131B2E] border border-slate-200 dark:border-slate-700 rounded-2xl overflow-hidden shadow-2xl ct-tour-fade"
          >
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2 min-w-0">
                <CurrentIcon className="w-4 h-4 text-[#4b3fd1] dark:text-[#a29bfe] shrink-0" aria-hidden="true" />
                <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                  {current.label}
                </span>
              </div>
              <button
                ref={closeBtnRef}
                type="button"
                onClick={closeLightbox}
                aria-label="Close preview"
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="bg-slate-50 dark:bg-[#0B0F19] flex items-center justify-center p-2 sm:p-4">
              <img
                src={activeSrc}
                alt={altText}
                width={current.width}
                height={current.height}
                className="w-full h-auto max-h-[80vh] object-contain rounded-lg"
              />
            </div>

            <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              {current.caption}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

export default ScreenshotsSection;
