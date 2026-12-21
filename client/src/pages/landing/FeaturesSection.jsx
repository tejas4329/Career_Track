import React from 'react';
import { Gauge, Code2, Briefcase, GraduationCap } from 'lucide-react';
import RevealOnScroll from './RevealOnScroll';

const FEATURES = [
  {
    title: '4-Pillar Readiness Engine',
    description:
      'See your exact readiness score, pillar weights, and shortest path to Placement Ready (75+) backed by real evidence.',
    icon: Gauge,
    accent: 'text-[#0284C7] bg-sky-50 dark:bg-sky-500/15 border-sky-200 dark:border-sky-500/30',
  },
  {
    title: 'Concept-Grouped Practice',
    description:
      'Browse Core 75 DSA or SQL 30 organized by concept — click Arrays, Linked Lists, or Joins to reveal curated problems and notes.',
    icon: Code2,
    accent: 'text-[#14b8a6] bg-teal-50 dark:bg-[#14b8a6]/15 border-teal-200 dark:border-[#14b8a6]/30',
  },
  {
    title: 'Jobs Discover & Round Alerts',
    description:
      'Discover domain-matched roles, manage your CRM application pipeline, and receive notification reminders before technical rounds.',
    icon: Briefcase,
    accent: 'text-[#0284C7] bg-sky-50 dark:bg-sky-500/15 border-sky-200 dark:border-sky-500/30',
  },
  {
    title: 'Prep Hub & Mock Exams',
    description:
      'Start from a mode-first Prep Hub with timed 5-question quizzes, autosaved mock exams, topic drills, and a revision queue.',
    icon: GraduationCap,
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
        <RevealOnScroll className="max-w-2xl space-y-2">
          <span className="text-xs font-bold uppercase tracking-wider text-[#0284C7] dark:text-sky-400">
            Built for focus
          </span>
          <h2
            id="features-heading"
            className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white"
          >
            Everything you need to go from prep to offer
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
            Replace scattered spreadsheets and bookmark folders with one connected Azure workspace.
          </p>
        </RevealOnScroll>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {FEATURES.map((feature, idx) => {
            const Icon = feature.icon;
            return (
              <RevealOnScroll key={feature.title} delay={idx * 75} className="h-full">
                <article className="h-full bg-white dark:bg-[#131B2E] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 shadow-xs space-y-4 ct-card-hover">
                  <div
                    className={`w-11 h-11 rounded-full border flex items-center justify-center ${feature.accent}`}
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
              </RevealOnScroll>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default FeaturesSection;
