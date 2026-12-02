import React from 'react';

const STEPS = [
  {
    number: '01',
    title: 'Choose your target domain',
    description:
      'Pick MERN Developer or Data Analyst to tailor your skill weights, practice sheets, job matches, and interview question bank.',
  },
  {
    number: '02',
    title: 'Execute weekly goals & log proof',
    description:
      'Solve sheet problems, add deployed projects, take timed mock tests, and let the readiness engine update your skill scores automatically.',
  },
  {
    number: '03',
    title: 'Track rounds & fix weak spots',
    description:
      'Schedule OA and technical rounds, drill flagged questions in your revision queue, and measure progress on your analytics timeline.',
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
        <div className="max-w-2xl space-y-2">
          <span className="text-xs font-bold uppercase tracking-wider text-[#0f766e] dark:text-[#5eead4]">
            How it works
          </span>
          <h2
            id="how-it-works-heading"
            className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white"
          >
            Three clear steps every week
          </h2>
        </div>

        <ol className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {STEPS.map((step) => (
            <li
              key={step.number}
              className="bg-white dark:bg-[#131B2E] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 shadow-xs space-y-3"
            >
              <span className="inline-flex items-center justify-center px-3 py-1 rounded-lg text-xs font-extrabold tracking-wide bg-gradient-to-r from-[#4b3fd1] to-[#6c5ce7] text-white">
                Step {step.number}
              </span>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {step.title}
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {step.description}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
};

export default HowItWorksSection;

