import React from 'react';

const STATUS_STYLES = {
  // Application statuses
  Saved: 'bg-slate-100 text-slate-700 border-slate-200',
  Applied: 'bg-blue-50 text-blue-700 border-blue-200',
  'Online Assessment': 'bg-purple-50 text-purple-700 border-purple-200',
  Interview: 'bg-amber-50 text-amber-700 border-amber-200',
  Selected: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Rejected: 'bg-rose-50 text-rose-700 border-rose-200',
  Withdrawn: 'bg-slate-100 text-slate-600 border-slate-200',

  // Project statuses
  Planning: 'bg-slate-100 text-slate-700 border-slate-200',
  'In Progress': 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',

  // DSA Difficulty
  Easy: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Medium: 'bg-amber-50 text-amber-700 border-amber-200',
  Hard: 'bg-rose-50 text-rose-700 border-rose-200',

  // DSA / Goal Status
  Solved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  solved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Attempted: 'bg-amber-50 text-amber-700 border-amber-200',
  attempted: 'bg-amber-50 text-amber-700 border-amber-200',
  Revisit: 'bg-purple-50 text-purple-700 border-purple-200',
  revisit: 'bg-purple-50 text-purple-700 border-purple-200',
  Todo: 'bg-slate-100 text-slate-600 border-slate-200',
  todo: 'bg-slate-100 text-slate-600 border-slate-200',

  // Priorities
  High: 'bg-rose-50 text-rose-700 border-rose-200',
  'High Priority': 'bg-rose-50 text-rose-700 border-rose-200',
  Moderate: 'bg-amber-50 text-amber-700 border-amber-200',
  'Moderate Gap': 'bg-amber-50 text-amber-700 border-amber-200',
  Low: 'bg-slate-100 text-slate-600 border-slate-200',
  Strong: 'bg-emerald-50 text-emerald-700 border-emerald-200',

  // Interview rounds
  Upcoming: 'bg-blue-50 text-blue-700 border-blue-200',
  Passed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Failed: 'bg-rose-50 text-rose-700 border-rose-200',
  Cancelled: 'bg-slate-100 text-slate-600 border-slate-200',
};

const StatusBadge = ({ status, className = '' }) => {
  const style = STATUS_STYLES[status] || 'bg-slate-100 text-slate-700 border-slate-200';

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-medium border ${style} ${className}`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current opacity-70" />
      <span>{status}</span>
    </span>
  );
};

export default StatusBadge;
