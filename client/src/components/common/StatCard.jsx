import React from 'react';

const StatCard = ({
  icon: Icon,
  title,
  value,
  subvalue,
  badge,
  iconColor = 'text-indigo-600',
  iconBg = 'bg-indigo-50 border-indigo-100',
  className = '',
}) => {
  return (
    <div className={`bg-white rounded-xl border border-slate-200/80 p-5 shadow-xs transition-shadow hover:shadow-sm ${className}`}>
      <div className="flex items-center justify-between gap-3 mb-3">
        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider truncate">
          {title}
        </span>
        {Icon && (
          <div className={`w-9 h-9 rounded-lg flex items-center justify-center border shrink-0 ${iconBg} ${iconColor}`}>
            <Icon className="w-4 h-4" />
          </div>
        )}
      </div>
      <div className="flex items-baseline justify-between gap-2">
        <div className="text-2xl font-bold text-slate-900 tracking-tight">
          {value}
        </div>
        {badge && (
          <div>{badge}</div>
        )}
      </div>
      {subvalue && (
        <div className="mt-1 text-xs text-slate-500 truncate">
          {subvalue}
        </div>
      )}
    </div>
  );
};

export default StatCard;
