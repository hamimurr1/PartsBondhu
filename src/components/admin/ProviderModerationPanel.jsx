import React, { useState, useEffect, useCallback } from 'react';
import {
  Building2, Wrench, ShieldCheck, FileText, Calendar, RefreshCw, Check, X, AlertTriangle, Search,
} from 'lucide-react';
import { marketplaceApi, fetchPrivateDocumentUrl } from '../../services/marketplaceApi';
import { useAuth } from '../../context/AuthContext';
import { useMarketplace } from '../../context/MarketplaceContext';

export default function ProviderModerationPanel({ mode = 'admin' }) {
  const { showToast } = useAuth();
  const { formatPrice } = useMarketplace();
  const isSuper = mode === 'super_admin';

  const [providers, setProviders] = useState({ garages: [], mechanics: [] });
  const [bookings, setBookings] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const fetchProviders = isSuper
        ? marketplaceApi.getSuperAdminProviders({ status: statusFilter, search })
        : marketplaceApi.getAdminProviders({ status: statusFilter, search });
      const fetchBookings = isSuper
        ? marketplaceApi.getSuperAdminServiceBookings({ search })
        : marketplaceApi.getAdminServiceBookings({ search });

      const [pRes, bRes] = await Promise.allSettled([fetchProviders, fetchBookings]);
      if (pRes.status === 'fulfilled' && pRes.value?.data) setProviders(pRes.value.data);
      if (bRes.status === 'fulfilled' && bRes.value?.data?.bookings) setBookings(bRes.value.data.bookings);
    } finally {
      setLoading(false);
    }
  }, [isSuper, statusFilter, search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleGarageStatus = async (garageId, verificationStatus, label) => {
    const notes = verificationStatus === 'rejected' || verificationStatus === 'suspended'
      ? window.prompt(`Optional admin note for "${label}" (${verificationStatus}):`, '') || ''
      : 'Verified by PartsBondhu administration.';
    try {
      if (isSuper) {
        await marketplaceApi.updateGarageVerificationSuperAdmin(garageId, { verificationStatus, notes });
      } else {
        await marketplaceApi.updateGarageVerificationAdmin(garageId, { verificationStatus, notes });
      }
      showToast(`Garage "${label}" updated to ${verificationStatus}.`);
      loadData();
    } catch (err) {
      showToast(err.message || 'Verification action failed.', 'error');
    }
  };

  const handleMechanicStatus = async (mechanicId, verificationStatus, label) => {
    const notes = verificationStatus === 'rejected' || verificationStatus === 'suspended'
      ? window.prompt(`Optional admin note for "${label}" (${verificationStatus}):`, '') || ''
      : 'Verified by PartsBondhu administration.';
    try {
      if (isSuper) {
        await marketplaceApi.updateMechanicVerificationSuperAdmin(mechanicId, { verificationStatus, notes });
      } else {
        await marketplaceApi.updateMechanicVerificationAdmin(mechanicId, { verificationStatus, notes });
      }
      showToast(`Mechanic "${label}" updated to ${verificationStatus}.`);
      loadData();
    } catch (err) {
      showToast(err.message || 'Verification action failed.', 'error');
    }
  };

  const handleDocReview = async (kind, docId, status) => {
    try {
      if (isSuper) {
        await marketplaceApi.reviewProviderDocSuperAdmin(kind, docId, { status });
      } else {
        await marketplaceApi.reviewProviderDocAdmin(kind, docId, { status });
      }
      showToast(`Document marked ${status}.`);
      loadData();
    } catch (err) {
      showToast(err.message || 'Document update failed.', 'error');
    }
  };

  const openDoc = async (viewPath) => {
    try {
      const url = await fetchPrivateDocumentUrl(viewPath);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      showToast(err.message || 'Unable to preview private document.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Filter Toolbar */}
      <div className="bg-white rounded-3xl p-5 border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search garage, mechanic, city, or owner..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 bg-white"
          >
            <option value="">All Verification States</option>
            <option value="pending">Pending Review</option>
            <option value="approved">Approved / Verified</option>
            <option value="draft">Draft</option>
            <option value="rejected">Rejected</option>
            <option value="suspended">Suspended</option>
          </select>
        </div>
        <button
          type="button"
          onClick={loadData}
          className="px-4 py-2 rounded-xl bg-[#14213D] text-white font-bold flex items-center gap-1.5"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh Queue
        </button>
      </div>

      {/* Garages Queue */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 space-y-4">
        <h2 className="font-heading font-bold text-lg text-[#14213D] flex items-center gap-2">
          <Building2 className="w-5 h-5 text-[#C92A2A]" /> Registered Garages ({providers.garages?.length || 0})
        </h2>

        {(providers.garages || []).length === 0 ? (
          <p className="text-xs text-slate-500">No garages matched your current filter.</p>
        ) : (
          <div className="space-y-3">
            {providers.garages.map((g) => (
              <div key={g.id} className="p-4 rounded-2xl border border-slate-200 space-y-3 text-xs">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm text-[#14213D]">{g.name}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        g.verificationStatus === 'approved'
                          ? 'bg-emerald-50 text-emerald-700'
                          : g.verificationStatus === 'pending'
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-rose-50 text-rose-700'
                      }`}>
                        {g.verificationStatus}
                      </span>
                    </div>
                    <p className="text-slate-500 mt-0.5">
                      Owner: {g.ownerName} ({g.ownerEmail}) • {g.area}, {g.city} • {g.servicesCount} services, {g.teamCount} mechanics
                    </p>
                    {g.verificationNotes && (
                      <p className="text-[11px] text-slate-600 mt-1">
                        <strong>Note:</strong> {g.verificationNotes}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button type="button" onClick={() => handleGarageStatus(g.id, 'approved', g.name)} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold flex items-center gap-1"><Check className="w-3 h-3" /> Approve</button>
                    <button type="button" onClick={() => handleGarageStatus(g.id, 'rejected', g.name)} className="px-3 py-1.5 rounded-lg bg-amber-500 text-white font-bold">Reject</button>
                    <button type="button" onClick={() => handleGarageStatus(g.id, 'suspended', g.name)} className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-bold">Suspend</button>
                  </div>
                </div>

                {g.documents?.length > 0 && (
                  <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-2">
                    {g.documents.map((d) => (
                      <div key={d.id} className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200">
                        <FileText className="w-3.5 h-3.5 text-[#C92A2A]" />
                        <span className="font-semibold">{d.title} ({d.status})</span>
                        <button type="button" onClick={() => openDoc(d.viewPath)} className="text-[#14213D] font-bold underline">View</button>
                        {d.status === 'submitted' && (
                          <>
                            <button type="button" onClick={() => handleDocReview('garage', d.id, 'verified')} className="text-emerald-700 font-bold">✓</button>
                            <button type="button" onClick={() => handleDocReview('garage', d.id, 'rejected')} className="text-rose-600 font-bold">✕</button>
                          </>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Mechanics Queue */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 space-y-4">
        <h2 className="font-heading font-bold text-lg text-[#14213D] flex items-center gap-2">
          <Wrench className="w-5 h-5 text-[#C92A2A]" /> Registered Mechanics ({providers.mechanics?.length || 0})
        </h2>

        {(providers.mechanics || []).length === 0 ? (
          <p className="text-xs text-slate-500">No mechanics matched your current filter.</p>
        ) : (
          <div className="space-y-3">
            {providers.mechanics.map((m) => (
              <div key={m.id} className="p-4 rounded-2xl border border-slate-200 space-y-3 text-xs">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm text-[#14213D]">{m.fullName}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        m.verificationStatus === 'approved'
                          ? 'bg-emerald-50 text-emerald-700'
                          : m.verificationStatus === 'pending'
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-rose-50 text-rose-700'
                      }`}>
                        {m.verificationStatus}
                      </span>
                    </div>
                    <p className="text-slate-500 mt-0.5">
                      {m.email} • {m.phone} • {m.area}, {m.city} • {m.experienceYears} yrs exp • {m.skillsCount} skills
                    </p>
                    {m.verificationNotes && (
                      <p className="text-[11px] text-slate-600 mt-1">
                        <strong>Note:</strong> {m.verificationNotes}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button type="button" onClick={() => handleMechanicStatus(m.id, 'approved', m.fullName)} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold flex items-center gap-1"><Check className="w-3 h-3" /> Approve</button>
                    <button type="button" onClick={() => handleMechanicStatus(m.id, 'rejected', m.fullName)} className="px-3 py-1.5 rounded-lg bg-amber-500 text-white font-bold">Reject</button>
                    <button type="button" onClick={() => handleMechanicStatus(m.id, 'suspended', m.fullName)} className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-bold">Suspend</button>
                  </div>
                </div>

                {m.documents?.length > 0 && (
                  <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-2">
                    {m.documents.map((d) => (
                      <div key={d.id} className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200">
                        <FileText className="w-3.5 h-3.5 text-[#C92A2A]" />
                        <span className="font-semibold">{d.title} ({d.status})</span>
                        <button type="button" onClick={() => openDoc(d.viewPath)} className="text-[#14213D] font-bold underline">View</button>
                        {d.status === 'submitted' && (
                          <>
                            <button type="button" onClick={() => handleDocReview('mechanic', d.id, 'verified')} className="text-emerald-700 font-bold">✓</button>
                            <button type="button" onClick={() => handleDocReview('mechanic', d.id, 'rejected')} className="text-rose-600 font-bold">✕</button>
                          </>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Live Service Bookings Oversight */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 space-y-4 text-xs">
        <h2 className="font-heading font-bold text-lg text-[#14213D] flex items-center gap-2">
          <Calendar className="w-5 h-5 text-[#C92A2A]" /> Service Bookings Monitor ({bookings.length})
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50 text-slate-500 uppercase font-bold">
              <tr>
                <th className="py-2.5 px-3">Booking</th>
                <th className="py-2.5 px-3">Customer</th>
                <th className="py-2.5 px-3">Provider</th>
                <th className="py-2.5 px-3">Vehicle &amp; Service</th>
                <th className="py-2.5 px-3">Schedule</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Est. Quote</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {bookings.map((bk) => (
                <tr key={bk.id}>
                  <td className="py-2.5 px-3 font-mono font-bold text-[#14213D]">#{bk.bookingCode}</td>
                  <td className="py-2.5 px-3">{bk.customerName}</td>
                  <td className="py-2.5 px-3">
                    {bk.providerName || '-'}
                    {bk.assignedMechanicName && <span className="block text-[10px] text-slate-500">Assigned: {bk.assignedMechanicName}</span>}
                  </td>
                  <td className="py-2.5 px-3">
                    <strong>{bk.serviceName}</strong>
                    <span className="block text-[10px] text-slate-500">{bk.vehicle}</span>
                  </td>
                  <td className="py-2.5 px-3">{String(bk.scheduledDate).slice(0, 10)} {bk.scheduledTimeSlot}</td>
                  <td className="py-2.5 px-3 uppercase font-bold">{bk.status}</td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold">
                    {bk.quotedPrice ? formatPrice(bk.quotedPrice) : 'Quote'}
                  </td>
                </tr>
              ))}
              {bookings.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-slate-400">No service bookings recorded yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
