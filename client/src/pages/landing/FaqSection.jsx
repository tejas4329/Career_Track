import React, { useState, useRef } from 'react';
import { ChevronDown } from 'lucide-react';

const FAQS = [
  {
    id: 'faq-free',
    question: 'Is it free?',
    answer:
      'Yes. You can create a free account or try the interactive demo workspace right away with no credit card required.',
  },
  {
    id: 'faq-resume',
    question: 'Do I need a resume?',
    answer:
      'No. You can start tracking problems, building project evidence, and practicing interview questions immediately and add a resume link later from your profile.',
  },
  {
    id: 'faq-score',
    question: 'How is the score calculated?',
    answer:
      'Your readiness score blends weighted progress across your domain practice sheet, verified project checklist and technologies, skill evidence, and application activity.',
  },
  {
    id: 'faq-privacy',
    question: 'Is my data private?',
    answer:
      'Yes. Your problems, applications, notes, goals, and test attempts are scoped strictly to your authenticated account and never shared publicly.',
  },
];

const FaqSection = () => {
  const [openIndex, setOpenIndex] = useState(0);
  const triggerRefs = useRef([]);

  const handleKeyDown = (e, idx) => {
    const count = FAQS.length;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      triggerRefs.current[(idx + 1) % count]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      triggerRefs.current[(idx - 1 + count) % count]?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      triggerRefs.current[0]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      triggerRefs.current[count - 1]?.focus();
    }
  };

  return (
    <section
      id="faq"
      aria-labelledby="faq-heading"
      className="py-16 sm:py-20 border-t border-slate-200/70 dark:border-slate-800/80"
    >
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="text-center space-y-2">
          <span className="text-xs font-bold uppercase tracking-wider text-[#4b3fd1] dark:text-[#a29bfe]">
            FAQ
          </span>
          <h2
            id="faq-heading"
            className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white"
          >
            Common questions
          </h2>
        </div>

        <div className="space-y-3">
          {FAQS.map((item, idx) => {
            const isOpen = openIndex === idx;
            const panelId = `${item.id}-panel`;
            const btnId = `${item.id}-button`;

            return (
              <div
                key={item.id}
                className="bg-white dark:bg-[#131B2E] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs"
              >
                <h3>
                  <button
                    ref={(el) => {
                      triggerRefs.current[idx] = el;
                    }}
                    id={btnId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenIndex(isOpen ? -1 : idx)}
                    onKeyDown={(e) => handleKeyDown(e, idx)}
                    className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 text-sm sm:text-base font-semibold text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
                  >
                    <span>{item.question}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                </h3>
                {isOpen && (
                  <div
                    id={panelId}
                    role="region"
                    aria-labelledby={btnId}
                    className="px-5 pb-4 pt-1 text-sm text-slate-600 dark:text-slate-300 leading-relaxed border-t border-slate-100 dark:border-slate-800/80"
                  >
                    {item.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default FaqSection;

