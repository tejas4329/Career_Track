import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Loader2 } from 'lucide-react';

const CtaBanner = ({ onTryDemo, demoLoading }) => {
  return (
    <section aria-labelledby="cta-heading" className="py-14 sm:py-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#4b3fd1] via-[#6c5ce7] to-[#14b8a6] p-8 sm:p-12 text-white shadow-xl">
          <div className="relative z-10 max-w-2xl space-y-4">
            <h2
              id="cta-heading"
              className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight"
            >
              Ready to measure your placement prep clearly?
            </h2>
            <p className="text-sm sm:text-base text-indigo-50 leading-relaxed">
              Create your workspace in seconds or explore a pre-filled demo account right now.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to="/register"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold bg-white text-[#4b3fd1] hover:bg-indigo-50 shadow-sm transition-colors"
              >
                <span>Start free</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={onTryDemo}
                disabled={demoLoading}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold bg-slate-950/25 hover:bg-slate-950/35 text-white border border-white/30 disabled:opacity-60 transition-colors cursor-pointer"
              >
                {demoLoading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                <span>{demoLoading ? 'Opening demo...' : 'Try demo account'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default CtaBanner;

