import React from 'react';

export const Skeleton = ({ className = '' }) => (
  <div className={`animate-pulse bg-slate-200/80 rounded-lg ${className}`} />
);

export const SkeletonStatCard = () => (
  <div className="bg-white rounded-xl border border-slate-200/80 p-5 shadow-xs space-y-3">
    <div className="flex items-center justify-between">
      <Skeleton className="h-3 w-24" />
      <Skeleton className="h-8 w-8 rounded-lg" />
    </div>
    <Skeleton className="h-7 w-20" />
    <Skeleton className="h-3 w-32 pt-2 border-t border-slate-100" />
  </div>
);

export const SkeletonCard = ({ rows = 3 }) => (
  <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-4">
    <div className="flex items-center justify-between pb-3 border-b border-slate-100">
      <div className="space-y-1.5 flex-1">
        <Skeleton className="h-4 w-36" />
        <Skeleton className="h-3 w-48" />
      </div>
      <Skeleton className="h-6 w-16 rounded-full" />
    </div>
    <div className="space-y-2">
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-3 w-full" />
      ))}
    </div>
    <div className="pt-2 flex items-center justify-between">
      <Skeleton className="h-3 w-20" />
      <Skeleton className="h-6 w-20 rounded-lg" />
    </div>
  </div>
);

export const SkeletonTableRow = ({ columns = 5 }) => (
  <tr className="border-b border-slate-100 animate-pulse">
    {Array.from({ length: columns }).map((_, i) => (
      <td key={i} className="py-4 px-4">
        <div className="h-4 bg-slate-200 rounded w-full max-w-[120px]" />
      </td>
    ))}
  </tr>
);

export const SkeletonTable = ({ rows = 5, columns = 5 }) => (
  <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
    <div className="p-4 border-b border-slate-100 flex items-center justify-between">
      <Skeleton className="h-5 w-40" />
      <Skeleton className="h-8 w-24 rounded-lg" />
    </div>
    <table className="w-full">
      <thead className="bg-slate-50 border-b border-slate-200/80">
        <tr>
          {Array.from({ length: columns }).map((_, i) => (
            <th key={i} className="py-3 px-4">
              <Skeleton className="h-3 w-16" />
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
        {Array.from({ length: rows }).map((_, i) => (
          <SkeletonTableRow key={i} columns={columns} />
        ))}
      </tbody>
    </table>
  </div>
);

export default Skeleton;
