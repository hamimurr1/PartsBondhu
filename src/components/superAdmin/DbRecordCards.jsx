import React from 'react';
import {
  Eye, Edit3, Package, Building2, Wrench, Users, Store, Calendar, ShoppingBag, MapPin, Phone, Download,
} from 'lucide-react';
import { STATUS_PILL, PaginationStrip, formatRecordDate } from './DbFilterToolbar';

export function AllRecordsFeed({ recordsData, onSelectCategory, onViewDetail, formatPrice }) {
  const items = recordsData?.items || [];
  const counts = recordsData?.counts || {};

  const badgeColors = {
    product: 'bg-red-50 text-[#C92A2A] border-red-200',
    garage: 'bg-sky-50 text-sky-800 border-sky-200',
    mechanic: 'bg-amber-50 text-amber-800 border-amber-200',
    user: 'bg-slate-100 text-slate-800 border-slate-200',
    merchant: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    service_booking: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    order: 'bg-purple-50 text-purple-800 border-purple-200',
  };

  return (
    <div className="space-y-4 text-xs">
      {/* Compact category quick-jump strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
        {[
          ['products', 'Products', counts.products ?? 0, Package],
          ['garages', 'Garages', counts.garages ?? 0, Building2],
          ['mechanics', 'Mechanics', counts.mechanics ?? 0, Wrench],
          ['users', 'Users', counts.users ?? 0, Users],
          ['merchants', 'Merchants', counts.merchants ?? 0, Store],
          ['bookings', 'Bookings', counts.bookings ?? 0, Calendar],
          ['orders', 'Orders', counts.orders ?? 0, ShoppingBag],
        ].map(([tabId, label, cnt, Icon]) => (
          <button
            key={tabId}
            type="button"
            onClick={() => onSelectCategory(tabId)}
            className="p-3 rounded-2xl bg-white border border-[#AEBBCB]/35 hover:border-[#C92A2A] text-left transition-all flex items-center gap-2.5 shadow-sm"
          >
            <div className="w-8 h-8 rounded-xl bg-[#14213D]/10 text-[#14213D] flex items-center justify-center shrink-0">
              <Icon className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="font-bold text-[#14213D] block truncate">{label}</span>
              <span className="text-[10px] text-slate-500">Latest {cnt}</span>
            </div>
          </button>
        ))}
      </div>

      {/* Unified Record Panels */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {items.map((rec) => {
          const canOpenDetail = ['product', 'garage', 'mechanic', 'user', 'order'].includes(rec.entityType);
          return (
            <div
              key={`${rec.entityType}-${rec.id}`}
              onClick={() => canOpenDetail && onViewDetail(rec.entityType, rec.id)}
              className={`bg-white rounded-2xl p-4 border border-[#AEBBCB]/35 shadow-sm flex items-center justify-between gap-3 ${
                canOpenDetail ? 'cursor-pointer hover:border-[#14213D]/50 transition-colors' : ''
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                {rec.imageUrl ? (
                  <img src={rec.imageUrl} alt={rec.name} className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0" />
                ) : (
                  <div className="w-12 h-12 rounded-xl bg-[#F3F5F8] border border-slate-200 flex items-center justify-center font-bold text-[#14213D] shrink-0">
                    {rec.categoryLabel?.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${badgeColors[rec.entityType] || 'bg-slate-100'}`}>
                      {rec.categoryLabel}
                    </span>
                    <span className="font-mono text-[10px] text-slate-400 truncate">{rec.id}</span>
                  </div>
                  <h4 className="font-bold text-sm text-[#14213D] truncate">{rec.name}</h4>
                  <p className="text-[11px] text-slate-500 truncate">
                    {rec.ownerName ? `${rec.ownerName} • ` : ''}
                    {rec.subLabel || ''}
                    {rec.price !== undefined ? ` • ${formatPrice(rec.price)}` : ''}
                  </p>
                </div>
              </div>

              <div className="text-right shrink-0 space-y-1">
                <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${STATUS_PILL[rec.status] || 'bg-slate-100 text-slate-700'}`}>
                  {String(rec.status || 'active').replace(/_/g, ' ')}
                </span>
                <span className="block text-[10px] text-slate-400">
                  {rec.updated_at ? new Date(rec.updated_at).toLocaleDateString() : '—'}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function ProductRecordCards({ items = [], pagination, page, onPageChange, onView, onEdit, formatPrice }) {
  if (items.length === 0) {
    return (
      <div className="bg-white rounded-3xl p-8 text-center text-xs text-slate-400 border border-slate-200">
        No product records match the active filters.
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5 text-xs">
        {items.map((p) => (
          <div
            key={p.id}
            onClick={() => onView(p.id)}
            className="bg-white rounded-2xl p-4 border border-[#AEBBCB]/40 hover:border-[#14213D]/60 shadow-sm transition-all cursor-pointer flex flex-col sm:flex-row gap-4 justify-between"
          >
            <div className="flex gap-3.5 min-w-0">
              {p.primaryImage ? (
                <img
                  src={p.primaryImage}
                  alt={p.name}
                  className="w-20 h-20 rounded-2xl object-cover border border-slate-200 shrink-0"
                />
              ) : (
                <div className="w-20 h-20 rounded-2xl bg-[#F3F5F8] border border-slate-200 flex items-center justify-center text-slate-400 shrink-0">
                  <Package className="w-6 h-6" />
                </div>
              )}

              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${STATUS_PILL[p.approvalStatus] || 'bg-slate-100'}`}>
                    {p.approvalStatus}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#F3F5F8] text-slate-600 border border-slate-200">
                    {p.categoryName}
                  </span>
                  <span className="font-mono text-[10px] text-slate-400">{p.id}</span>
                </div>

                <h3 className="font-heading font-bold text-sm text-[#14213D] truncate">{p.name}</h3>

                <p className="text-[11px] text-slate-600">
                  Brand: <strong>{p.brandName || '—'}</strong> • Owner: <strong>{p.ownerName || '—'}</strong>
                </p>

                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  {p.compatibility?.length > 0 ? (
                    p.compatibility.slice(0, 2).map((c, idx) => (
                      <span key={idx} className="px-2 py-0.5 rounded-lg bg-slate-100 text-[10px] font-semibold text-slate-700">
                        {c.brandName} {c.modelName}
                      </span>
                    ))
                  ) : (
                    <span className="text-[10px] text-slate-400">Model: {p.primaryModel || 'Universal'}</span>
                  )}
                  {p.compatibility?.length > 2 && (
                    <span className="text-[10px] font-bold text-slate-500">+{p.compatibility.length - 2} more</span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0 border-t sm:border-t-0 pt-2 sm:pt-0 border-slate-100">
              <div className="sm:text-right">
                <div className="font-heading font-black text-base text-[#14213D]">{formatPrice(p.price)}</div>
                <span className={`text-[11px] font-bold ${p.stockCount <= 0 ? 'text-rose-600' : p.isLowStock ? 'text-amber-700' : 'text-emerald-700'}`}>
                  Stock: {p.stockCount} pcs
                </span>
                <span className="block text-[10px] text-slate-400">Updated: {formatRecordDate(p.updatedAt)}</span>
              </div>

              <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  onClick={() => onView(p.id)}
                  className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 font-bold text-[#14213D] inline-flex items-center gap-1"
                >
                  <Eye className="w-3.5 h-3.5" /> View
                </button>
                <button
                  type="button"
                  onClick={() => onEdit(p)}
                  className="px-3 py-1.5 rounded-xl bg-[#14213D] hover:bg-[#C92A2A] text-white font-bold inline-flex items-center gap-1 transition-colors"
                >
                  <Edit3 className="w-3.5 h-3.5" /> Edit
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
      <PaginationStrip
        page={pagination?.page || page}
        totalPages={pagination?.totalPages || 1}
        total={pagination?.total || items.length}
        onPageChange={onPageChange}
      />
    </div>
  );
}

export function GarageRecordCards({ items = [], pagination, page, onPageChange, onView, onEdit }) {
  if (items.length === 0) {
    return (
      <div className="bg-white rounded-3xl p-8 text-center text-xs text-slate-400 border border-slate-200">
        No garage records match the active filters.
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5 text-xs">
        {items.map((g) => (
          <div
            key={g.id}
            onClick={() => onView(g.id)}
            className="bg-white rounded-2xl p-4 border border-[#AEBBCB]/40 hover:border-[#14213D]/60 shadow-sm transition-all cursor-pointer flex flex-col sm:flex-row gap-4 justify-between"
          >
            <div className="flex gap-3.5 min-w-0">
              {g.logoUrl ? (
                <img src={g.logoUrl} alt={g.name} className="w-20 h-20 rounded-2xl object-cover border border-slate-200 shrink-0" />
              ) : (
                <div className="w-20 h-20 rounded-2xl bg-[#F3F5F8] border border-slate-200 flex items-center justify-center text-slate-400 shrink-0">
                  <Building2 className="w-6 h-6" />
                </div>
              )}

              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${STATUS_PILL[g.verificationStatus] || 'bg-slate-100'}`}>
                    {g.verificationStatus === 'approved' ? 'Verified' : g.verificationStatus}
                  </span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${g.isActive ? STATUS_PILL.active : STATUS_PILL.suspended}`}>
                    {g.isActive ? 'Active' : 'Inactive'}
                  </span>
                  <span className="font-mono text-[10px] text-slate-400">{g.id}</span>
                </div>

                <h3 className="font-heading font-bold text-sm text-[#14213D] truncate">{g.name}</h3>

                <p className="text-[11px] text-slate-600">
                  Owner: <strong>{g.ownerName}</strong> • <Phone className="w-3 h-3 inline text-slate-400" /> {g.contactPhone}
                </p>
                <p className="text-[11px] text-slate-500 truncate">
                  <MapPin className="w-3 h-3 inline text-[#C92A2A] mr-0.5" /> {g.area}, {g.city} — {g.address}
                </p>

                <div className="flex flex-wrap gap-1 pt-0.5">
                  {(g.services || []).slice(0, 2).map((s) => (
                    <span key={s.id} className="px-2 py-0.5 rounded-lg bg-slate-100 text-[10px] font-semibold text-slate-700">
                      {s.serviceName}
                    </span>
                  ))}
                  {g.services?.length > 2 && (
                    <span className="text-[10px] font-bold text-slate-500">+{g.services.length - 2} services</span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0 border-t sm:border-t-0 pt-2 sm:pt-0 border-slate-100">
              <div className="sm:text-right">
                <span className="font-bold text-[#14213D] block">{g.services?.length || 0} Services</span>
                <span className="text-[10px] text-slate-400 block">Updated: {formatRecordDate(g.updatedAt)}</span>
              </div>
              <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  onClick={() => onView(g.id)}
                  className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 font-bold text-[#14213D] inline-flex items-center gap-1"
                >
                  <Eye className="w-3.5 h-3.5" /> View
                </button>
                <button
                  type="button"
                  onClick={() => onEdit(g)}
                  className="px-3 py-1.5 rounded-xl bg-[#14213D] hover:bg-[#C92A2A] text-white font-bold inline-flex items-center gap-1 transition-colors"
                >
                  <Edit3 className="w-3.5 h-3.5" /> Edit
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
      <PaginationStrip
        page={pagination?.page || page}
        totalPages={pagination?.totalPages || 1}
        total={pagination?.total || items.length}
        onPageChange={onPageChange}
      />
    </div>
  );
}

export function MechanicRecordCards({ items = [], pagination, page, onPageChange, onView, onEdit }) {
  if (items.length === 0) {
    return (
      <div className="bg-white rounded-3xl p-8 text-center text-xs text-slate-400 border border-slate-200">
        No mechanic records match the active filters.
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5 text-xs">
        {items.map((m) => (
          <div
            key={m.id}
            onClick={() => onView(m.id)}
            className="bg-white rounded-2xl p-4 border border-[#AEBBCB]/40 hover:border-[#14213D]/60 shadow-sm transition-all cursor-pointer flex flex-col sm:flex-row gap-4 justify-between"
          >
            <div className="flex gap-3.5 min-w-0">
              {m.profilePhotoUrl ? (
                <img src={m.profilePhotoUrl} alt={m.fullName} className="w-20 h-20 rounded-2xl object-cover border border-slate-200 shrink-0" />
              ) : (
                <div className="w-20 h-20 rounded-2xl bg-[#F3F5F8] border border-slate-200 flex items-center justify-center text-slate-400 shrink-0">
                  <Wrench className="w-6 h-6" />
                </div>
              )}

              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${STATUS_PILL[m.verificationStatus] || 'bg-slate-100'}`}>
                    {m.verificationStatus === 'approved' ? 'Verified' : m.verificationStatus}
                  </span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${m.isAvailable ? STATUS_PILL.active : STATUS_PILL.suspended}`}>
                    {m.isAvailable ? 'Available' : 'Unavailable'}
                  </span>
                  <span className="font-mono text-[10px] text-slate-400">{m.id}</span>
                </div>

                <h3 className="font-heading font-bold text-sm text-[#14213D] truncate">{m.fullName}</h3>

                <p className="text-[11px] text-slate-600 truncate">
                  Account: <strong>{m.accountName}</strong> • Garage: <strong>{m.associatedGarageName || 'Independent'}</strong>
                </p>
                <p className="text-[11px] text-slate-500 truncate">
                  {m.experienceYears} yrs exp • {m.area}, {m.city} {m.headline ? `• ${m.headline}` : ''}
                </p>

                <div className="flex flex-wrap gap-1 pt-0.5">
                  {(m.skills || []).slice(0, 3).map((s) => (
                    <span key={s.id} className="px-2 py-0.5 rounded-lg bg-slate-100 text-[10px] font-semibold text-slate-700">
                      {s.skillName}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0 border-t sm:border-t-0 pt-2 sm:pt-0 border-slate-100">
              <div className="sm:text-right">
                <span className="font-bold text-[#14213D] block">{m.experienceYears} Years</span>
                <span className="text-[10px] text-slate-400 block">Updated: {formatRecordDate(m.updatedAt)}</span>
              </div>
              <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  onClick={() => onView(m.id)}
                  className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 font-bold text-[#14213D] inline-flex items-center gap-1"
                >
                  <Eye className="w-3.5 h-3.5" /> View
                </button>
                <button
                  type="button"
                  onClick={() => onEdit(m)}
                  className="px-3 py-1.5 rounded-xl bg-[#14213D] hover:bg-[#C92A2A] text-white font-bold inline-flex items-center gap-1 transition-colors"
                >
                  <Edit3 className="w-3.5 h-3.5" /> Edit
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
      <PaginationStrip
        page={pagination?.page || page}
        totalPages={pagination?.totalPages || 1}
        total={pagination?.total || items.length}
        onPageChange={onPageChange}
      />
    </div>
  );
}

export function UserRecordCards({ items = [], pagination, page, onPageChange, currentUserId, onInspect, onToggleSuspend }) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        {items.map((u) => (
          <div key={u.id} className="bg-white rounded-2xl p-4 border border-[#AEBBCB]/35 shadow-sm flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {u.avatar ? (
                <img src={u.avatar} alt={u.name} className="w-12 h-12 rounded-2xl object-cover border border-slate-200 shrink-0" />
              ) : (
                <div className="w-12 h-12 rounded-2xl bg-[#F3F5F8] flex items-center justify-center font-bold text-[#14213D] shrink-0">
                  {u.name?.slice(0, 2).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="px-2 py-0.5 rounded-full bg-[#14213D]/10 text-[#14213D] font-bold uppercase text-[10px]">
                    {u.role.replace(/_/g, ' ')}
                  </span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${u.isActive ? STATUS_PILL.active : STATUS_PILL.suspended}`}>
                    {u.isActive ? 'Active' : 'Suspended'}
                  </span>
                </div>
                <h4 className="font-bold text-sm text-[#14213D] truncate">{u.name}</h4>
                <p className="text-[11px] text-slate-500 truncate">{u.email} • {u.phone || '—'}</p>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-1.5 shrink-0">
              <button type="button" onClick={() => onInspect(u.id)} className="px-2.5 py-1.5 rounded-xl border border-slate-200 font-bold text-[#14213D]">Inspect</button>
              {u.id !== currentUserId && (
                <button
                  type="button"
                  onClick={() => onToggleSuspend(u)}
                  className={`px-2.5 py-1.5 rounded-xl font-bold ${u.isActive ? 'bg-rose-50 text-rose-700 border border-rose-200' : 'bg-emerald-600 text-white'}`}
                >
                  {u.isActive ? 'Suspend' : 'Reactivate'}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
      <PaginationStrip page={page} totalPages={pagination?.totalPages || 1} total={pagination?.total || items.length} onPageChange={onPageChange} />
    </div>
  );
}

export function MerchantRecordCards({ items = [], pagination, page, onPageChange, onEdit }) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-xs">
        {items.map((m) => (
          <div key={m.id} className="bg-white rounded-2xl p-4 border border-[#AEBBCB]/35 shadow-sm flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {m.imageUrl ? (
                <img src={m.imageUrl} alt={m.shopName} className="w-16 h-16 rounded-2xl object-cover border border-slate-200 shrink-0" />
              ) : (
                <div className="w-16 h-16 rounded-2xl bg-[#F3F5F8] flex items-center justify-center text-slate-400 shrink-0">
                  <Store className="w-6 h-6" />
                </div>
              )}
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${STATUS_PILL[m.approvalStatus] || 'bg-slate-100'}`}>
                    {m.approvalStatus}
                  </span>
                  <span className="text-[10px] font-bold text-slate-500">{m.productCount} products</span>
                </div>
                <h4 className="font-bold text-sm text-[#14213D] truncate">{m.shopName}</h4>
                <p className="text-[11px] text-slate-600 truncate">Owner: <strong>{m.ownerName}</strong> ({m.city})</p>
                <p className="text-[11px] text-slate-400 truncate">{m.specialty}</p>
              </div>
            </div>
            <button type="button" onClick={() => onEdit(m)} className="px-3 py-1.5 rounded-xl bg-[#14213D] text-white font-bold shrink-0 inline-flex items-center gap-1">
              <Edit3 className="w-3.5 h-3.5" /> Edit
            </button>
          </div>
        ))}
      </div>
      <PaginationStrip page={page} totalPages={pagination?.totalPages || 1} total={pagination?.total || items.length} onPageChange={onPageChange} />
    </div>
  );
}

export function BookingAndOrderCards({ mode, items = [], pagination, page, onPageChange, onInspectOrder, onExportCsv, formatPrice }) {
  if (mode === 'bookings') {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        {items.map((b) => (
          <div key={b.id} className="bg-white rounded-2xl p-4 border border-[#AEBBCB]/35 shadow-sm space-y-1.5">
            <div className="flex justify-between items-center gap-2">
              <span className="font-mono font-bold text-[#14213D]">#{b.bookingCode}</span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${STATUS_PILL[b.status] || 'bg-slate-100'}`}>
                {String(b.status).replace(/_/g, ' ')}
              </span>
            </div>
            <h4 className="font-bold text-sm text-[#14213D]">{b.serviceName}</h4>
            <p className="text-[11px] text-slate-600">
              Customer: <strong>{b.customerName}</strong> • Provider: <strong>{b.garageName || b.mechanicName}</strong>
            </p>
            <p className="text-[11px] text-slate-500">
              Vehicle: {b.vehicleBrand} {b.vehicleModel} • Slot: {String(b.scheduledDate || b.preferredDate).slice(0, 10)} ({b.scheduledTimeSlot || b.preferredTimeSlot})
            </p>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-3 text-xs">
      <div className="flex justify-end">
        <button type="button" onClick={onExportCsv} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#14213D] text-white font-bold">
          <Download className="w-3.5 h-3.5" /> Export Orders CSV
        </button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {items.map((o) => (
          <div key={o.id} className="bg-white rounded-2xl p-4 border border-[#AEBBCB]/35 shadow-sm flex justify-between items-center gap-3">
            <div className="min-w-0 space-y-0.5">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-mono font-bold text-[#14213D]">{o.id}</span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${STATUS_PILL[o.status] || 'bg-slate-100'}`}>
                  {o.status}
                </span>
              </div>
              <p className="font-bold text-[#14213D]">{formatPrice(o.total)} <span className="text-slate-400 font-normal">({o.paymentMethod} • {o.paymentStatus})</span></p>
              <p className="text-[11px] text-slate-500 truncate">{o.customerName} • {o.shippingCity} • {o.courierName || 'Unassigned'}</p>
            </div>
            <button type="button" onClick={() => onInspectOrder(o.id)} className="px-3 py-1.5 rounded-xl border border-slate-200 font-bold text-[#14213D] shrink-0">
              View
            </button>
          </div>
        ))}
      </div>
      <PaginationStrip page={page} totalPages={pagination?.totalPages || 1} total={pagination?.total || items.length} onPageChange={onPageChange} />
    </div>
  );
}
