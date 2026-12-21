import React from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, ArrowRight } from 'lucide-react';

const EmptyState = ({
  icon: Icon = Sparkles,
  title,
  hint,
  description,
  action,
  actionLabel,
  onAction,
  actionLink,
  className = '',
}) => {
  const message = hint || description;

  return (
    <div
      className={`bg-white/95 dark:bg-[#131B2E] rounded-2xl border border-dashed border-slate-300/90 dark:border-slate-700 p-7 sm:p-12 text-center flex flex-col items-center justify-center space-y-4 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.04)] ct-app-card-enter ${className}`}
    >
      <div className="w-14 h-14 rounded-full bg-sky-50 dark:bg-sky-500/15 border border-sky-100 dark:border-sky-500/30 flex items-center justify-center text-[#0284C7] dark:text-sky-400 shadow-2xs">
        <Icon className="w-6 h-6" />
      </div>

      <div className="max-w-md space-y-1.5">
        <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight">
          {title}
        </h3>
        {message && (
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {message}
          </p>
        )}
      </div>

      {action && <div className="pt-1">{action}</div>}

      {!action && actionLabel && (
        <div className="pt-1">
          {actionLink ? (
            <Link
              to={actionLink}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-xs font-semibold bg-[#0EA5E9] text-white hover:bg-[#0284C7] transition-colors shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9] focus-visible:ring-offset-2"
            >
              <span>{actionLabel}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          ) : (
            <button
              type="button"
              onClick={onAction}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-xs font-semibold bg-[#0EA5E9] text-white hover:bg-[#0284C7] transition-colors shadow-xs cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0EA5E9] focus-visible:ring-offset-2"
            >
              <span>{actionLabel}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default EmptyState;
