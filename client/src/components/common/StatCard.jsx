import React from 'react';

const StatCard = ({
  icon: Icon,
  title,
  value,
  subvalue,
  badge,
  iconColor = 'text-[#0284C7]',
  iconBg = 'bg-sky-50 border-sky-100',
  className = '',
}) => {
  return (
    <div className={`bg-white/95 dark:bg-[#131B2E] rounded-2xl border border-slate-200/80 dark:border-slate-800 px-4 sm:px-5 py-4 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.05)] ct-card-hover flex items-center gap-3.5 ${className}`}>
      {Icon && (
        <div className={`w-10 h-10 rounded-full flex items-center justify-center border shrink-0 ${iconBg} ${iconColor}`}>
          <Icon className="w-[18px] h-[18px]" />
        </div>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
            {title}
          </span>
          {badge && (
            <div className="shrink-0">{badge}</div>
          )}
        </div>
        <div className="text-xl font-bold text-slate-900 dark:text-white tracking-tight leading-tight mt-0.5">
          {value}
        </div>
        {subvalue && (
          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {subvalue}
          </div>
        )}
      </div>
    </div>
  );
};

export default StatCard;
