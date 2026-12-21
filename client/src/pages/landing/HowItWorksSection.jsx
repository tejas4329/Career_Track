import React from 'react';
import RevealOnScroll from './RevealOnScroll';

const STEPS = [
  {
    number: '01',
    title: 'Choose your target domain',
    description:
      'Pick MERN Developer or Data Analyst to tailor your readiness weights, practice concepts, job feed, and interview Prep Hub.',
  },
  {
    number: '02',
    title: 'Execute weekly goals & log proof',
    description:
      'Expand concept sheets, complete project checklists, take timed mock exams, and watch all 4 readiness pillars update live.',
  },
  {
    number: '03',
    title: 'Track rounds & fix weak spots',
    description:
      'Manage OA and technical rounds, get schedule alerts in the notification bell, and drill flagged topics in your revision queue.',
  },
];

const HowItWorksSection = () => {
  return (
    <section
      id="how-it-works"
      aria-labelledby="how-it-works-heading"
      className="py-16 sm:py-20 bg-slate-100/70 dark:bg-slate-900/40 border-t border-slate-200/70 dark:border-slate-800/80"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <RevealOnScroll className="max-w-2xl space-y-2">
          <span className="text-xs font-bold uppercase tracking-wider text-[#0f766e] dark:text-[#5eead4]">
            How it works
          </span>
          <h2
            id="how-it-works-heading"
            className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white"
          >
            Three clear steps every week
          </h2>
        </RevealOnScroll>

        <ol className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {STEPS.map((step, idx) => (
            <RevealOnScroll key={step.number} delay={idx * 90} className="h-full">
              <li className="h-full bg-white dark:bg-[#131B2E] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 shadow-xs space-y-3 ct-card-hover">
                <span className="inline-flex items-center justify-center px-3 py-1 rounded-full text-xs font-extrabold tracking-wide bg-[#0EA5E9] text-white shadow-2xs">
                  Step {step.number}
                </span>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  {step.title}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {step.description}
                </p>
              </li>
            </RevealOnScroll>
          ))}
        </ol>
      </div>
    </section>
  );
};

export default HowItWorksSection;
