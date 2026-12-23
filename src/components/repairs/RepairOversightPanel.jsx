import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Wrench, FileText, ShieldCheck, RefreshCw, Download, ExternalLink, Check, X } from 'lucide-react';
import { marketplaceApi, downloadProtectedPdf } from '../../services/marketplaceApi';
import { useAuth } from '../../context/AuthContext';
import { useMarketplace } from '../../context/MarketplaceContext';

export default function RepairOversightPanel({ mode = 'admin' }) {
  const { showToast } = useAuth();
  const { formatPrice } = useMarketplace();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res =
        mode === 'super_admin'
          ? await marketplaceApi.getSuperAdminRepairOverview()
          : await marketplaceApi.getAdminRepairOverview();
      if (res?.data) setData(res.data);
    } catch (err) {
      showToast(err.message || 'Failed to load repair oversight.', 'error');
    } finally {
      setLoading(false);
    }
  }, [mode, showToast]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleReviewClaim = async (claimId, claimStatus) => {
    const resolutionNotes =
      claimStatus === 'rejected' ? 'Reviewed and rejected after inspection audit.' : 'Approved under workshop warranty guarantee.';
    try {
      await marketplaceApi.reviewWarrantyClaim(claimId, { claimStatus, resolutionNotes });
      showToast(`Warranty claim marked ${claimStatus}.`);
      loadOverview();
    } catch (err) {
      showToast(err.message || 'Unable to update warranty claim.', 'error');
    }
  };

  const jobSummary = data?.jobSummary || {};
  const invoiceSummary = data?.invoiceSummary || {};
  const warrantySummary = data?.warrantySummary || {};

  return (
    <div className="space-y-6 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-heading font-black text-xl text-[#14213D] flex items-center gap-2">
            <Wrench className="w-5 h-5 text-[#C92A2A]" /> Repair Jobs, Invoices &amp; Warranty Oversight
          </h2>
          <p className="text-slate-500">Live Phase 6 workshop operations, digital invoices, and warranty claims monitoring.</p>
        </div>
        <button
          type="button"
          onClick={loadOverview}
          className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white font-bold text-[#14213D] flex items-center gap-1.5"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <span className="text-[10px] font-bold uppercase text-slate-400">Total Job Cards</span>
          <div className="font-heading font-black text-xl text-[#14213D] mt-1">{Number(jobSummary.total_jobs || 0)}</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <span className="text-[10px] font-bold uppercase text-slate-400">In Workshop</span>
          <div className="font-heading font-black text-xl text-sky-700 mt-1">{Number(jobSummary.in_workshop || 0)}</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <span className="text-[10px] font-bold uppercase text-slate-400">Total Billed</span>
          <div className="font-heading font-black text-lg text-[#14213D] mt-1">{formatPrice(invoiceSummary.total_billed || 0)}</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <span className="text-[10px] font-bold uppercase text-slate-400">Collected</span>
          <div className="font-heading font-black text-lg text-emerald-700 mt-1">{formatPrice(invoiceSummary.total_collected || 0)}</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <span className="text-[10px] font-bold uppercase text-slate-400">Outstanding Due</span>
          <div className="font-heading font-black text-lg text-[#C92A2A] mt-1">{formatPrice(invoiceSummary.total_outstanding || 0)}</div>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <span className="text-[10px] font-bold uppercase text-slate-400">Open Claims</span>
          <div className="font-heading font-black text-xl text-amber-600 mt-1">{Number(warrantySummary.open_claims || 0)}</div>
        </div>
      </div>

      {/* Recent Job Cards & Invoices */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 space-y-4">
        <h3 className="font-heading font-black text-base text-[#14213D] flex items-center gap-2">
          <FileText className="w-4 h-4 text-[#C92A2A]" /> Recent Digital Job Cards &amp; Invoices
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50 text-slate-500 uppercase font-bold">
              <tr>
                <th className="py-2.5 px-3">Job Card #</th>
                <th className="py-2.5 px-3">Customer / Garage</th>
                <th className="py-2.5 px-3">Repair Status</th>
                <th className="py-2.5 px-3">Invoice / Payment</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(data?.recentJobs || []).map((j) => (
                <tr key={j.id}>
                  <td className="py-2.5 px-3 font-mono font-bold text-[#14213D]">{j.job_card_number}</td>
                  <td className="py-2.5 px-3">
                    <span className="font-bold text-[#14213D] block">{j.customer_name}</span>
                    <span className="text-slate-500">{j.garage_name || 'Independent'} {j.mechanic_name ? `• ${j.mechanic_name}` : ''}</span>
                  </td>
                  <td className="py-2.5 px-3 uppercase font-bold">{String(j.repair_status).replace(/_/g, ' ')}</td>
                  <td className="py-2.5 px-3">
                    {j.invoice_number ? (
                      <span>
                        <strong className="font-mono">{j.invoice_number}</strong> • {formatPrice(j.total_amount)} ({j.payment_status})
                      </span>
                    ) : (
                      <span className="text-slate-400">Not invoiced</span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-right space-x-2">
                    <Link
                      to={`/repair-jobs/${j.id}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#14213D] text-white font-bold"
                    >
                      <span>Open</span>
                      <ExternalLink className="w-3 h-3" />
                    </Link>
                    {j.invoice_number && (
                      <button
                        type="button"
                        onClick={() => downloadProtectedPdf(`/repair-invoices/${encodeURIComponent(j.invoice_number)}/pdf`, `${j.invoice_number}.pdf`).catch((e) => showToast(e.message, 'error'))}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 font-bold text-[#14213D]"
                      >
                        <Download className="w-3 h-3" /> PDF
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {(data?.recentJobs || []).length === 0 && (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-400">No repair job cards found yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Warranty Claims Moderation */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 space-y-4">
        <h3 className="font-heading font-black text-base text-[#14213D] flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#C92A2A]" /> Warranty Claims Review ({data?.warrantyClaims?.length || 0})
        </h3>
        <div className="space-y-3">
          {(data?.warrantyClaims || []).map((c) => (
            <div key={c.id} className="p-4 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono font-bold text-[#14213D]">{c.job_card_number}</span>
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 font-bold uppercase text-[10px]">{c.claim_status}</span>
                </div>
                <p className="font-bold text-[#14213D] mt-1">{c.warranty_description} — {c.customer_name}</p>
                <p className="text-slate-600 mt-0.5">{c.issue_description}</p>
              </div>
              {['submitted', 'under_review'].includes(c.claim_status) && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleReviewClaim(c.id, 'approved')}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-bold flex items-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" /> Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReviewClaim(c.id, 'rejected')}
                    className="px-3 py-1.5 rounded-xl bg-rose-600 text-white font-bold flex items-center gap-1"
                  >
                    <X className="w-3.5 h-3.5" /> Reject
                  </button>
                </div>
              )}
            </div>
          ))}
          {(data?.warrantyClaims || []).length === 0 && (
            <p className="text-slate-400 text-center py-4">No warranty claims filed yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}
