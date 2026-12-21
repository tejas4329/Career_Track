import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Loader2 } from 'lucide-react';
import RevealOnScroll from './RevealOnScroll';

const CtaBanner = ({ onTryDemo, demoLoading }) => {
  return (
    <section aria-labelledby="cta-heading" className="py-14 sm:py-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <RevealOnScroll>
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#0369A1] via-[#0284C7] to-[#0EA5E9] p-8 sm:p-12 text-white shadow-xl">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-12 -top-12 w-64 h-64 rounded-full bg-white/15 blur-3xl ct-blob-drift"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 -bottom-16 w-72 h-72 rounded-full bg-teal-300/15 blur-3xl"
            />

            <div className="relative z-10 max-w-2xl space-y-4">
              <h2
                id="cta-heading"
                className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight"
              >
                Ready to measure your placement prep clearly?
              </h2>
              <p className="text-sm sm:text-base text-sky-50 leading-relaxed">
                Create your workspace in seconds or explore a pre-filled demo account right now.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  to="/register"
                  className="group inline-flex items-center gap-2 px-5 py-3 rounded-full text-sm font-semibold bg-white text-[#0369A1] hover:bg-sky-50 hover:-translate-y-0.5 shadow-sm transition-all"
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
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-full text-sm font-semibold bg-slate-950/20 hover:bg-slate-950/30 hover:-translate-y-0.5 text-white border border-white/35 disabled:opacity-60 transition-all cursor-pointer"
                >
                  {demoLoading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                  <span>{demoLoading ? 'Opening demo...' : 'Try demo account'}</span>
                </button>
              </div>
            </div>
          </div>
        </RevealOnScroll>
      </div>
    </section>
  );
};

export default CtaBanner;
