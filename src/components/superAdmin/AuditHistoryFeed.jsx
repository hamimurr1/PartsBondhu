import React from 'react';
import { ShieldCheck, Lock, User, ArrowRight, Image as ImageIcon, CheckCircle2, AlertTriangle } from 'lucide-react';
import DbFilterToolbar, { PaginationStrip, formatRecordDate } from './DbFilterToolbar';

function renderFieldChanges(details) {
  if (!details || typeof details !== 'object') return null;
  const prev = details.previousValues || {};
  const next = details.newValues || {};
  const keys = Array.from(new Set([...Object.keys(prev), ...Object.keys(next)])).filter((k) => k !== 'image');

  if (keys.length === 0) return null;
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1.5">
      {keys.map((k) => (
        <div key={k} className="px-3 py-2 rounded-xl bg-[#F3F5F8] border border-slate-200 text-[11px] space-y-0.5">
          <span className="uppercase font-bold text-[10px] text-slate-500 block">{k}</span>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="line-through text-rose-600 break-all">{String(prev[k] ?? '—')}</span>
            <ArrowRight className="w-3 h-3 text-slate-400 shrink-0" />
            <span className="font-bold text-emerald-700 break-all">{String(next[k] ?? '—')}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Append-only chronological activity feed for Super Admin Audit History.
 * Intentionally contains NO Edit, Delete, or Clear History actions.
 */
export default function AuditHistoryFeed({
  auditData,
  admins = [],
  filters,
  onChangeFilters,
  onClearFilters,
  page,
  onPageChange,
}) {
  const items = auditData?.items || [];
  const pagination = auditData?.pagination || { page: 1, totalPages: 1, total: items.length };

  return (
    <div className="space-y-4">
      <div className="bg-[#14213D] text-white rounded-3xl p-4 sm:p-5 border border-[#AEBBCB]/25 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#C5A46D]/20 border border-[#C5A46D]/40 flex items-center justify-center shrink-0">
            <Lock className="w-5 h-5 text-[#C5A46D]" />
          </div>
          <div>
            <h2 className="font-heading font-bold text-base !text-white flex items-center gap-2">
              Permanent Immutable Audit History
            </h2>
            <p className="text-[11px] text-[#AEBBCB]">
              Append-only database log enforced by MariaDB triggers and read-only Super Admin APIs. Entries cannot be altered or deleted.
            </p>
          </div>
        </div>
        <span className="px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-[11px] font-bold inline-flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5" /> Append-Only Verified
        </span>
      </div>

      <DbFilterToolbar
        title="Audit Activity Feed"
        totalCount={pagination.total}
        sortDir={filters.sortDir}
        onSortDirToggle={() => onChangeFilters({ ...filters, sortDir: filters.sortDir === 'asc' ? 'desc' : 'asc' })}
        onClearFilters={onClearFilters}
      >
        <select
          value={filters.actorUserId}
          onChange={(e) => { onChangeFilters({ ...filters, actorUserId: e.target.value }); onPageChange(1); }}
          className="px-3 py-2 rounded-xl border border-slate-200 bg-white"
        >
          <option value="">All Admin Accounts</option>
          {admins.map((a) => (
            <option key={a.id} value={a.id}>{a.name} ({a.email})</option>
          ))}
        </select>

        <select
          value={filters.entityType}
          onChange={(e) => { onChangeFilters({ ...filters, entityType: e.target.value }); onPageChange(1); }}
          className="px-3 py-2 rounded-xl border border-slate-200 bg-white"
        >
          <option value="">All Entity Categories</option>
          <option value="product">Product</option>
          <option value="garage">Garage</option>
          <option value="mechanic">Mechanic</option>
          <option value="merchant">Merchant</option>
          <option value="user">User Account</option>
          <option value="service_booking">Booking</option>
          <option value="order">Order</option>
          <option value="platform_settings">System Settings</option>
          <option value="audit_logs">Audit Security</option>
        </select>

        <select
          value={filters.action}
          onChange={(e) => { onChangeFilters({ ...filters, action: e.target.value }); onPageChange(1); }}
          className="px-3 py-2 rounded-xl border border-slate-200 bg-white"
        >
          <option value="">All Action Types</option>
          <option value="UPDATE">UPDATE</option>
          <option value="IMAGE_UPDATE">IMAGE_UPDATE</option>
          <option value="STATUS_UPDATE">STATUS_UPDATE</option>
          <option value="SUPER_ADMIN">SUPER_ADMIN</option>
          <option value="AUTH_LOGIN">AUTH_LOGIN</option>
          <option value="FAILED">FAILED</option>
          <option value="IMMUTABLE">IMMUTABLE_BLOCK</option>
        </select>

        <input
          type="text"
          value={filters.recordId}
          onChange={(e) => { onChangeFilters({ ...filters, recordId: e.target.value }); onPageChange(1); }}
          placeholder="Filter by Record ID..."
          className="px-3 py-2 rounded-xl border border-slate-200 bg-white"
        />

        <label className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-[#F3F5F8] font-semibold text-slate-700 cursor-pointer sm:col-span-2">
          <input
            type="checkbox"
            checked={filters.securityOnly}
            onChange={(e) => { onChangeFilters({ ...filters, securityOnly: e.target.checked }); onPageChange(1); }}
          />
          <span>Security, Auth &amp; Immutability Events Only</span>
        </label>
      </DbFilterToolbar>

      {items.length === 0 ? (
        <div className="bg-white rounded-3xl p-8 text-center text-xs text-slate-400 border border-slate-200">
          No audit events matched the selected filters.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((log) => {
            const det = log.details || {};
            const isFailed = det.status === 'failed' || det.status === 'blocked' || log.action.includes('FAILED') || log.action.includes('BLOCKED');
            const imgChg = det.imageChanges;

            return (
              <div
                key={log.id}
                className="bg-white rounded-2xl p-4 sm:p-5 border border-[#AEBBCB]/35 shadow-sm space-y-2.5 text-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-500">
                      #{log.id}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full font-bold uppercase text-[10px] border ${
                        isFailed
                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                          : log.action === 'IMAGE_UPDATE'
                            ? 'bg-sky-50 text-sky-800 border-sky-200'
                            : 'bg-[#14213D]/10 text-[#14213D] border-[#14213D]/20'
                      }`}
                    >
                      {log.action}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-900 border border-amber-200 font-bold text-[10px] uppercase">
                      {log.entityType}
                    </span>
                    <span className="font-bold text-[#14213D]">
                      {det.recordName || log.entityId || 'Platform Operation'}
                    </span>
                    {log.entityId && (
                      <span className="font-mono text-[11px] text-slate-400">ID: {log.entityId}</span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 text-[11px] text-slate-500">
                    {isFailed ? (
                      <span className="inline-flex items-center gap-1 text-rose-600 font-bold">
                        <AlertTriangle className="w-3.5 h-3.5" /> {det.status || 'failed'}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Recorded
                      </span>
                    )}
                    <span>•</span>
                    <span>{formatRecordDate(log.createdAt)}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
                  <span className="inline-flex items-center gap-1 font-semibold text-[#14213D]">
                    <User className="w-3.5 h-3.5 text-[#C92A2A]" />
                    {log.actorName || log.actorUserId || 'System'}
                    {log.actorEmail && <span className="text-slate-400 font-normal">({log.actorEmail})</span>}
                  </span>
                  <span className="uppercase font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                    {log.actorRole || 'system'}
                  </span>
                  {log.ipAddress && <span className="font-mono text-slate-400">IP: {log.ipAddress}</span>}
                </div>

                {det.reason && (
                  <p className="text-[11px] text-rose-700 bg-rose-50 px-3 py-1.5 rounded-xl border border-rose-200">
                    <strong>Reason:</strong> {det.reason}
                  </p>
                )}

                {renderFieldChanges(det)}

                {imgChg && (
                  <div className="flex flex-wrap items-center gap-3 p-2.5 rounded-xl bg-sky-50 border border-sky-200 text-[11px]">
                    <ImageIcon className="w-4 h-4 text-sky-700 shrink-0" />
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-600">Previous:</span>
                      <span className="font-mono text-slate-500 max-w-[180px] truncate">{imgChg.previousImage || 'none'}</span>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-sky-600" />
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sky-900">New Image:</span>
                      <span className="font-mono text-sky-800 max-w-[200px] truncate">{imgChg.newImage}</span>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <PaginationStrip
        page={pagination.page || page}
        totalPages={pagination.totalPages || 1}
        total={pagination.total || items.length}
        onPageChange={onPageChange}
      />
    </div>
  );
}
