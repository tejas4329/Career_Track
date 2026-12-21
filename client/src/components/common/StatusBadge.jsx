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
  'In Progress': 'bg-sky-50 text-sky-700 border-sky-200',
  Completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',

  // DSA Difficulty
  Easy: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  easy: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Medium: 'bg-amber-50 text-amber-700 border-amber-200',
  medium: 'bg-amber-50 text-amber-700 border-amber-200',
  Hard: 'bg-rose-50 text-rose-700 border-rose-200',
  hard: 'bg-rose-50 text-rose-700 border-rose-200',

  // DSA / Goal Status
  'Not Started': 'bg-slate-100 text-slate-600 border-slate-200',
  'Not started': 'bg-slate-100 text-slate-600 border-slate-200',
  'not started': 'bg-slate-100 text-slate-600 border-slate-200',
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

  // Goal / Lifecycle status
  Expired: 'bg-rose-50 text-rose-700 border-rose-200',

  // Interview question progress
  not_started: 'bg-slate-100 text-slate-600 border-slate-200',
  practiced: 'bg-blue-50 text-blue-700 border-blue-200',
  mastered: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'needs revision': 'bg-rose-50 text-rose-700 border-rose-200',

  // Interview rounds
  Upcoming: 'bg-blue-50 text-blue-700 border-blue-200',
  Scheduled: 'bg-blue-50 text-blue-700 border-blue-200',
  'Needs update': 'bg-amber-50 text-amber-800 border-amber-300',
  Passed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Failed: 'bg-rose-50 text-rose-700 border-rose-200',
  Cancelled: 'bg-slate-100 text-slate-600 border-slate-200',
};

const DISPLAY_LABELS = {
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
  'not started': 'Not Started',
  not_started: 'Not Started',
  practiced: 'Practiced',
  mastered: 'Mastered',
  'needs revision': 'Needs Revision',
};

const StatusBadge = ({ status, className = '' }) => {
  const style = STATUS_STYLES[status] || 'bg-slate-100 text-slate-700 border-slate-200';
  const label = DISPLAY_LABELS[status] || status;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap ${style} ${className}`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current opacity-80 shrink-0" />
      <span>{label}</span>
    </span>
  );
};

export default StatusBadge;
