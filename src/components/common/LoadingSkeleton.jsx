import React from 'react';

export function ProductSkeleton() {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden p-4 animate-pulse">
      <div className="aspect-[4/3] bg-slate-200 rounded-xl mb-4" />
      <div className="h-4 bg-slate-200 rounded w-1/3 mb-2" />
      <div className="h-5 bg-slate-200 rounded w-3/4 mb-4" />
      <div className="h-4 bg-slate-200 rounded w-1/2 mb-4" />
      <div className="flex items-center justify-between pt-3 border-t border-slate-100">
        <div className="h-6 bg-slate-200 rounded w-1/4" />
        <div className="h-8 bg-slate-200 rounded w-1/3" />
      </div>
    </div>
  );
}

export function TableSkeleton({ rows = 5 }) {
  return (
    <div className="space-y-3 animate-pulse">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-12 bg-slate-100 rounded-xl" />
      ))}
    </div>
  );
}
