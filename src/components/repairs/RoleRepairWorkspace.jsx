import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Wrench, FileText, ShieldCheck, Download, ExternalLink, RefreshCw } from 'lucide-react';
import { marketplaceApi, downloadProtectedPdf } from '../../services/marketplaceApi';
import { useAuth } from '../../context/AuthContext';
import { useMarketplace } from '../../context/MarketplaceContext';

export default function RoleRepairWorkspace({ roleMode = 'customer', bookings = [] }) {
  const { showToast } = useAuth();
  const { formatPrice } = useMarketplace();
  const navigate = useNavigate();

  const [jobCards, setJobCards] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [warranties, setWarranties] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const calls = [
        marketplaceApi.getRepairJobs(),
        marketplaceApi.getRepairInvoices(),
        marketplaceApi.getRepairWarranties(),
      ];
      if (roleMode === 'garage_owner') {
        calls.push(marketplaceApi.getGarageRepairAnalytics());
      }
      const [jcRes, invRes, warRes, anaRes] = await Promise.allSettled(calls);
      if (jcRes.status === 'fulfilled' && jcRes.value?.data?.jobCards) setJobCards(jcRes.value.data.jobCards);
      if (invRes.status === 'fulfilled' && invRes.value?.data?.invoices) setInvoices(invRes.value.data.invoices);
      if (warRes.status === 'fulfilled' && warRes.value?.data?.warranties) setWarranties(warRes.value.data.warranties);
      if (anaRes?.status === 'fulfilled' && anaRes.value?.data?.analytics) setAnalytics(anaRes.value.data.analytics);
    } finally {
      setLoading(false);
    }
  }, [roleMode]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const existingByBooking = new Map(jobCards.map((j) => [j.bookingId, j]));
  const eligibleBookings = bookings.filter(
    (b) => ['accepted', 'confirmed', 'in_progress', 'completed'].includes(b.status) && !existingByBooking.has(b.id)
  );

  const handleCreateJobFromBooking = async (booking) => {
    try {
      const res = await marketplaceApi.createRepairJob({
        bookingId: booking.id,
        assignedMechanicId: booking.assignedMechanicId || booking.mechanicId || null,
      });
      const created = res?.data?.jobCard;
      showToast(`Digital job card ${created?.jobCardNumber || ''} created!`);
      if (created?.id) navigate(`/repair-jobs/${created.id}`);
      else loadData();
    } catch (err) {
      showToast(err.message || 'Unable to create job card.', 'error');
    }
  };

  return (
    <div className="space-y-6 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-heading font-black text-xl text-[#14213D] flex items-center gap-2">
            <Wrench className="w-5 h-5 text-[#C92A2A]" />
            {roleMode === 'customer'
              ? 'Repair Job Cards, Invoices & Warranties'
              : roleMode === 'garage_owner'
                ? 'Workshop Job Cards, Invoicing & Analytics'
                : 'Assigned Repair Job Cards'}
          </h2>
          <p className="text-slate-500">Live MySQL-backed repair workflow, cost estimates, digital invoices, and warranties.</p>
        </div>
        <button type="button" onClick={loadData} className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white font-bold text-[#14213D] flex items-center gap-1.5">
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {roleMode === 'garage_owner' && analytics && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-white p-4 rounded-2xl border border-slate-200">
            <span className="text-[10px] font-bold uppercase text-slate-400">Active Repairs</span>
            <div className="font-heading font-black text-xl text-[#14213D] mt-1">{Number(analytics.active_repairs || 0)}</div>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-slate-200">
            <span className="text-[10px] font-bold uppercase text-slate-400">Completed Jobs</span>
            <div className="font-heading font-black text-xl text-emerald-700 mt-1">{Number(analytics.finished_repairs || 0)}</div>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-slate-200">
            <span className="text-[10px] font-bold uppercase text-slate-400">Revenue Collected</span>
            <div className="font-heading font-black text-lg text-[#14213D] mt-1">{formatPrice(analytics.revenue_collected || 0)}</div>
          </div>
          <div className="bg-white p-4 rounded-2xl border border-slate-200">
            <span className="text-[10px] font-bold uppercase text-slate-400">Open Warranty Claims</span>
            <div className="font-heading font-black text-xl text-[#C92A2A] mt-1">{Number(analytics.open_claims || 0)}</div>
          </div>
        </div>
      )}

      {roleMode !== 'customer' && eligibleBookings.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-3xl p-5 space-y-3">
          <p className="font-bold text-amber-900">Ready to Start Workshop Intake ({eligibleBookings.length} booking without Job Card)</p>
          <div className="space-y-2">
            {eligibleBookings.map((bk) => (
              <div key={bk.id} className="p-3 rounded-2xl bg-white border border-amber-200 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono font-bold text-[#14213D]">#{bk.bookingCode}</span> • <strong>{bk.serviceName}</strong> — {bk.customerName} ({bk.vehicleBrand} {bk.vehicleModel})
                </div>
                <button
                  type="button"
                  onClick={() => handleCreateJobFromBooking(bk)}
                  className="px-3.5 py-1.5 rounded-xl bg-[#C92A2A] text-white font-bold"
                >
                  + Create Digital Job Card
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Job Cards */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 space-y-3">
        <h3 className="font-heading font-black text-base text-[#14213D]">Digital Job Cards ({jobCards.length})</h3>
        {jobCards.length === 0 ? (
          <p className="text-slate-400 py-4 text-center">No digital job cards found yet.</p>
        ) : (
          jobCards.map((j) => (
            <div key={j.id} className="p-4 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono font-bold text-[#14213D]">{j.jobCardNumber}</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-slate-100 font-bold uppercase text-[10px]">
                    {String(j.repairStatus || '').replace(/_/g, ' ')}
                  </span>
                  {j.approvalStatus === 'pending' && (
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold uppercase text-[10px]">
                      Estimate Pending Approval
                    </span>
                  )}
                </div>
                <p className="font-bold text-[#14213D] mt-1">
                  {j.vehicleSummary || 'Service Repair'} — {j.garageName || 'Workshop'}
                </p>
                <p className="text-slate-500">Customer: {j.customerName} {j.assignedMechanicName ? `• Mechanic: ${j.assignedMechanicName}` : ''}</p>
              </div>
              <div className="flex items-center gap-2">
                {j.vehicleId && roleMode === 'customer' && (
                  <Link to={`/vehicles/${j.vehicleId}/history`} className="px-3 py-1.5 rounded-xl border border-slate-200 font-bold text-[#14213D]">
                    Vehicle History
                  </Link>
                )}
                <Link to={`/repair-jobs/${j.id}`} className="px-3.5 py-1.5 rounded-xl bg-[#14213D] text-white font-bold flex items-center gap-1">
                  <span>Open Job Card</span>
                  <ExternalLink className="w-3 h-3" />
                </Link>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Invoices */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 space-y-3">
        <h3 className="font-heading font-black text-base text-[#14213D] flex items-center gap-2">
          <FileText className="w-4 h-4 text-[#C92A2A]" /> Digital Invoices ({invoices.length})
        </h3>
        {invoices.length === 0 ? (
          <p className="text-slate-400">No invoices issued yet.</p>
        ) : (
          invoices.map((inv) => (
            <div key={inv.id} className="p-4 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-[#14213D]">{inv.invoice_number}</span>
                  <span className={`px-2 py-0.5 rounded-full font-bold uppercase text-[10px] ${inv.payment_status === 'paid' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                    {inv.payment_status}
                  </span>
                </div>
                <p className="text-slate-600 mt-1">
                  Job: {inv.job_card_number} • Total: <strong>{formatPrice(inv.total_amount)}</strong> • Due: <strong>{formatPrice(inv.amount_due)}</strong>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Link to={`/repair-jobs/${inv.job_card_id}`} className="px-3 py-1.5 rounded-xl border border-slate-200 font-bold text-[#14213D]">
                  {Number(inv.amount_due) > 0 && roleMode === 'customer' ? 'Pay / Details' : 'Details'}
                </Link>
                <button
                  type="button"
                  onClick={() => downloadProtectedPdf(`/repair-invoices/${encodeURIComponent(inv.id)}/pdf`, `${inv.invoice_number}.pdf`).catch((e) => showToast(e.message, 'error'))}
                  className="px-3.5 py-1.5 rounded-xl bg-[#C92A2A] text-white font-bold flex items-center gap-1"
                >
                  <Download className="w-3 h-3" /> PDF
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Warranties */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 space-y-3">
        <h3 className="font-heading font-black text-base text-[#14213D] flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#C92A2A]" /> Repair &amp; Spare Part Warranties ({warranties.length})
        </h3>
        {warranties.length === 0 ? (
          <p className="text-slate-400">No active repair warranties yet.</p>
        ) : (
          warranties.map((w) => (
            <div key={w.id} className="p-4 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-bold text-[#14213D]">{w.warranty_description}</p>
                <p className="text-slate-500">Job {w.job_card_number} • Ends {String(w.end_date).slice(0, 10)} ({w.warranty_status})</p>
              </div>
              <Link to={`/repair-jobs/${w.job_card_id}`} className="px-3 py-1.5 rounded-xl border border-slate-200 font-bold text-[#14213D]">
                Manage Warranty
              </Link>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
