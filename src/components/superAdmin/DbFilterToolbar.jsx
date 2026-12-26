import React from 'react';
import { ArrowUpDown, Filter, RotateCcw, ChevronLeft, ChevronRight } from 'lucide-react';

export const STATUS_PILL = {
  approved: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  active: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  verified: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  completed: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  confirmed: 'bg-sky-100 text-sky-800 border-sky-200',
  pending: 'bg-amber-100 text-amber-800 border-amber-200',
  draft: 'bg-slate-100 text-slate-700 border-slate-200',
  in_progress: 'bg-sky-100 text-sky-800 border-sky-200',
  reschedule_requested: 'bg-amber-100 text-amber-800 border-amber-200',
  rejected: 'bg-rose-100 text-rose-700 border-rose-200',
  suspended: 'bg-rose-100 text-rose-700 border-rose-200',
  cancelled: 'bg-rose-100 text-rose-700 border-rose-200',
  archived: 'bg-slate-200 text-slate-700 border-slate-300',
};

export function formatRecordDate(val) {
  if (!val) return '—';
  try {
    return new Date(val).toLocaleString();
  } catch {
    return String(val);
  }
}

export function PaginationStrip({ page, totalPages, total, onPageChange }) {
  if (!totalPages || totalPages <= 1) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200 text-xs">
      <span className="text-slate-500 font-medium">
        Page <strong>{page}</strong> of <strong>{totalPages}</strong> ({total} total matching records)
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white font-bold text-[#14213D] hover:bg-slate-50 disabled:opacity-40 inline-flex items-center gap-1"
        >
          <ChevronLeft className="w-3.5 h-3.5" /> Prev
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white font-bold text-[#14213D] hover:bg-slate-50 disabled:opacity-40 inline-flex items-center gap-1"
        >
          Next <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

/**
 * Shared filter + sort strip displayed above CRM record cards.
 */
export default function DbFilterToolbar({
  title,
  totalCount,
  sortOptions = [],
  sortBy,
  sortDir = 'desc',
  onSortByChange,
  onSortDirToggle,
  onClearFilters,
  children,
}) {
  return (
    <div className="bg-white rounded-3xl p-4 sm:p-5 border border-[#AEBBCB]/35 shadow-sm space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <Filter className="w-4 h-4 text-[#C92A2A]" />
          <h2 className="font-heading font-bold text-base text-[#14213D]">{title}</h2>
          <span className="px-2.5 py-0.5 rounded-full bg-[#14213D]/10 text-[#14213D] font-bold text-[11px]">
            {totalCount} matching
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {sortOptions.length > 0 && (
            <select
              value={sortBy}
              onChange={(e) => onSortByChange(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-[#F3F5F8] font-semibold text-[#14213D]"
            >
              {sortOptions.map(([val, label]) => (
                <option key={val} value={val}>Sort: {label}</option>
              ))}
            </select>
          )}
          {onSortDirToggle && (
            <button
              type="button"
              onClick={onSortDirToggle}
              className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white font-bold text-[#14213D] inline-flex items-center gap-1 hover:bg-slate-50"
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
              {sortDir === 'asc' ? 'Asc' : 'Desc'}
            </button>
          )}
          {onClearFilters && (
            <button
              type="button"
              onClick={onClearFilters}
              className="px-2.5 py-1.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 font-bold inline-flex items-center gap-1 hover:bg-rose-100"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Clear Filters
            </button>
          )}
        </div>
      </div>

      {children && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6 gap-2.5 pt-2 border-t border-slate-100">
          {children}
        </div>
      )}
    </div>
  );
}
