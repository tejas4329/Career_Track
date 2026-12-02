import React from 'react';
import { Gauge, Code2, Briefcase, CalendarCheck } from 'lucide-react';

const FEATURES = [
  {
    title: 'Readiness score',
    description:
      'See an evidence-weighted score combining practice sheets, deployed projects, verified skills, and active applications.',
    icon: Gauge,
    accent: 'text-[#6c5ce7] bg-indigo-50 dark:bg-[#6c5ce7]/15 border-indigo-200 dark:border-[#6c5ce7]/30',
  },
  {
    title: 'Practice sheets',
    description:
      'Work through curated DSA Core 75 or SQL 30 topic sheets with status tracking, revision notes, and custom problems.',
    icon: Code2,
    accent: 'text-[#14b8a6] bg-teal-50 dark:bg-[#14b8a6]/15 border-teal-200 dark:border-[#14b8a6]/30',
  },
  {
    title: 'Jobs and tracker',
    description:
      'Discover domain-matched roles, save openings with one click, track application stages, and prep before technical rounds.',
    icon: Briefcase,
    accent: 'text-[#6c5ce7] bg-indigo-50 dark:bg-[#6c5ce7]/15 border-indigo-200 dark:border-[#6c5ce7]/30',
  },
  {
    title: 'Weekly plan',
    description:
      'Get suggested weekly targets calibrated to your pace, weakest skills, upcoming rounds, and carry-over priorities.',
    icon: CalendarCheck,
    accent: 'text-[#14b8a6] bg-teal-50 dark:bg-[#14b8a6]/15 border-teal-200 dark:border-[#14b8a6]/30',
  },
];

const FeaturesSection = () => {
  return (
    <section
      id="features"
      aria-labelledby="features-heading"
      className="py-16 sm:py-20 border-t border-slate-200/70 dark:border-slate-800/80"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="max-w-2xl space-y-2">
          <span className="text-xs font-bold uppercase tracking-wider text-[#4b3fd1] dark:text-[#a29bfe]">
            Built for focus
          </span>
          <h2
            id="features-heading"
            className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white"
          >
            Everything you need to go from prep to offer
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
            Replace scattered spreadsheets and bookmark folders with one connected workflow.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <article
                key={feature.title}
                className="bg-white dark:bg-[#131B2E] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 shadow-xs space-y-4"
              >
                <div
                  className={`w-11 h-11 rounded-xl border flex items-center justify-center ${feature.accent}`}
                >
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {feature.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {feature.description}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default FeaturesSection;

