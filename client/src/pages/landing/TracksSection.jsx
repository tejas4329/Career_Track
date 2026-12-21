import React from 'react';
import { Link } from 'react-router-dom';
import { Code2, BarChart3, ArrowRight, CheckCircle2 } from 'lucide-react';
import RevealOnScroll from './RevealOnScroll';

const TRACKS = [
  {
    key: 'mern',
    name: 'MERN Developer',
    focus: 'Core 75 DSA · React · Node.js · Express · MongoDB',
    highlights: [
      '15 DSA concept accordions (Arrays, Trees, Graphs, DP)',
      'Project stack checks across frontend, backend & auth',
      'Full-stack interview Prep Hub & mock tests',
    ],
    icon: Code2,
  },
  {
    key: 'data_analyst',
    name: 'Data Analyst',
    focus: 'SQL 30 · Python · Statistics · Excel · Power BI',
    highlights: [
      'Curated SQL 30 & Python analytics practice sheets',
      'Case-study & dashboard checklist portfolio verification',
      'SQL window functions, metrics & case interview drills',
    ],
    icon: BarChart3,
  },
];

const TracksSection = () => {
  return (
    <section
      id="tracks"
      aria-labelledby="tracks-heading"
      className="py-16 sm:py-20 border-t border-slate-200/70 dark:border-slate-800/80"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <RevealOnScroll className="max-w-2xl space-y-2">
          <span className="text-xs font-bold uppercase tracking-wider text-[#0284C7] dark:text-sky-400">
            Domain tracks
          </span>
          <h2
            id="tracks-heading"
            className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white"
          >
            Role-aligned sheets, skills, and Prep Hubs
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
            Switch tracks anytime in Account Settings without losing your saved history.
          </p>
        </RevealOnScroll>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {TRACKS.map((track, idx) => {
            const Icon = track.icon;
            return (
              <RevealOnScroll key={track.key} delay={idx * 90}>
                <div className="h-full bg-white dark:bg-[#131B2E] border border-slate-200/90 dark:border-slate-800 rounded-3xl p-6 sm:p-7 shadow-xs flex flex-col justify-between gap-5 ct-card-hover">
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3.5">
                        <span className="w-11 h-11 rounded-2xl bg-sky-50 dark:bg-sky-500/15 text-[#0284C7] dark:text-sky-400 border border-sky-200/80 dark:border-sky-500/30 flex items-center justify-center shrink-0">
                          <Icon className="w-5 h-5" aria-hidden="true" />
                        </span>
                        <div>
                          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                            {track.name}
                          </h3>
                          <p className="text-xs font-medium text-[#0284C7] dark:text-sky-400 mt-0.5">
                            {track.focus}
                          </p>
                        </div>
                      </div>
                    </div>

                    <ul className="space-y-2.5 pt-1">
                      {track.highlights.map((item) => (
                        <li
                          key={item}
                          className="flex items-start gap-2.5 text-sm text-slate-600 dark:text-slate-300"
                        >
                          <CheckCircle2
                            className="w-4 h-4 text-[#14b8a6] shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                    <Link
                      to={`/register?domain=${track.key}`}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0284C7] dark:text-sky-400 hover:text-[#0369A1] dark:hover:text-sky-300 transition-colors group"
                    >
                      <span>Start {track.name} track</span>
                      <ArrowRight
                        className="w-4 h-4 transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </Link>
                  </div>
                </div>
              </RevealOnScroll>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default TracksSection;
