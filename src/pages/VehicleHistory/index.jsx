import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Car, Wrench, FileText, ShieldCheck, ArrowLeft, Download, ExternalLink, AlertCircle } from 'lucide-react';
import { marketplaceApi, downloadProtectedPdf } from '../../services/marketplaceApi';
import { useMarketplace } from '../../context/MarketplaceContext';
import { useAuth } from '../../context/AuthContext';

export default function VehicleHistoryPage() {
  const { vehicleId } = useParams();
  const { formatPrice } = useMarketplace();
  const { showToast } = useAuth();
  const [history, setHistory] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    marketplaceApi
      .getVehicleRepairHistory(vehicleId)
      .then((res) => {
        if (mounted && res?.data) setHistory(res.data);
      })
      .catch((err) => {
        if (mounted) setError(err.message || 'Unable to load vehicle repair history.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [vehicleId]);

  if (loading) {
    return <div className="max-w-5xl mx-auto p-10 text-center text-sm text-slate-500">Loading Vehicle Repair Log...</div>;
  }

  if (error || !history) {
    return (
      <div className="max-w-xl mx-auto my-12 bg-white rounded-3xl p-8 border border-rose-200 text-center space-y-4">
        <AlertCircle className="w-10 h-10 text-[#C92A2A] mx-auto" />
        <h2 className="font-heading font-black text-xl text-[#14213D]">{error || 'Vehicle record unavailable'}</h2>
        <Link to="/customer-dashboard?tab=vehicles" className="inline-block px-5 py-2.5 rounded-xl bg-[#14213D] text-white text-xs font-bold">
          Back to Saved Vehicles
        </Link>
      </div>
    );
  }

  const { vehicle, summary, repairs, warranties } = history;

  return (
    <div className="bg-[#F3F5F8] min-h-screen py-8 px-4 sm:px-6 lg:px-8 font-sans text-xs">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="bg-[#14213D] text-white rounded-3xl p-6 sm:p-8 shadow-xl space-y-4">
          <Link to="/customer-dashboard?tab=vehicles" className="inline-flex items-center gap-1.5 text-[#AEBBCB] hover:text-white">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to My Vehicles
          </Link>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#C5A46D] flex items-center gap-1.5">
                <Car className="w-3.5 h-3.5" /> Verified Vehicle Service Logbook
              </span>
              <h1 className="font-heading font-black text-2xl sm:text-3xl mt-1 !text-white">
                {vehicle.brand_name} {vehicle.model_name} ({vehicle.vehicle_year || '-'})
              </h1>
              <p className="text-[#AEBBCB] mt-1">
                Reg: <strong className="text-white">{vehicle.registration_no || 'Unregistered'}</strong> • Fuel: {vehicle.fuel_type}
              </p>
            </div>
            <Link to="/book-service" className="px-4 py-2.5 rounded-xl bg-[#C92A2A] hover:bg-[#A91F1F] text-white font-bold">
              + Book New Workshop Service
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
            <div className="bg-white/10 p-3.5 rounded-2xl">
              <span className="text-[10px] text-[#AEBBCB] uppercase">Total Repairs</span>
              <div className="font-heading font-black text-xl mt-0.5">{summary.totalRepairs}</div>
            </div>
            <div className="bg-white/10 p-3.5 rounded-2xl">
              <span className="text-[10px] text-[#AEBBCB] uppercase">Completed Jobs</span>
              <div className="font-heading font-black text-xl mt-0.5 text-emerald-300">{summary.completedRepairs}</div>
            </div>
            <div className="bg-white/10 p-3.5 rounded-2xl">
              <span className="text-[10px] text-[#AEBBCB] uppercase">Lifetime Spend</span>
              <div className="font-heading font-black text-lg mt-0.5 text-[#C5A46D]">{formatPrice(summary.totalSpend)}</div>
            </div>
            <div className="bg-white/10 p-3.5 rounded-2xl">
              <span className="text-[10px] text-[#AEBBCB] uppercase">Active Warranties</span>
              <div className="font-heading font-black text-xl mt-0.5">{summary.activeWarrantiesCount}</div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-3xl p-6 border border-slate-200 space-y-4">
          <h2 className="font-heading font-black text-lg text-[#14213D] flex items-center gap-2">
            <Wrench className="w-5 h-5 text-[#C92A2A]" /> Complete Chronological Repair Timeline
          </h2>
          {repairs.length === 0 ? (
            <p className="text-slate-400 py-6 text-center">No repair job cards logged for this vehicle yet.</p>
          ) : (
            <div className="space-y-4">
              {repairs.map((r) => (
                <div key={r.id} className="p-5 rounded-2xl border border-slate-200 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-[#14213D]">{r.job_card_number}</span>
                        <span className="px-2.5 py-0.5 rounded-full bg-slate-100 font-bold uppercase text-[10px]">
                          {r.repair_status.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <h3 className="font-bold text-sm text-[#14213D] mt-1">{r.garage_name || 'Verified Workshop'}</h3>
                      {r.diagnosis && <p className="text-slate-600 mt-1"><strong>Diagnosis:</strong> {r.diagnosis}</p>}
                    </div>
                    <div className="flex items-center gap-2">
                      <Link to={`/repair-jobs/${r.id}`} className="px-3 py-1.5 rounded-xl bg-[#14213D] text-white font-bold flex items-center gap-1">
                        Job Card <ExternalLink className="w-3 h-3" />
                      </Link>
                      {r.invoice_number && (
                        <button
                          type="button"
                          onClick={() => downloadProtectedPdf(`/repair-invoices/${encodeURIComponent(r.invoice_id)}/pdf`, `${r.invoice_number}.pdf`).catch((e) => showToast(e.message, 'error'))}
                          className="px-3 py-1.5 rounded-xl border border-slate-200 font-bold text-[#14213D] flex items-center gap-1"
                        >
                          <Download className="w-3 h-3" /> {r.invoice_number}
                        </button>
                      )}
                    </div>
                  </div>
                  {(r.parts?.length > 0 || r.labour?.length > 0) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                      <div>
                        <span className="font-bold text-slate-500 uppercase text-[10px]">Parts Installed ({r.parts.length})</span>
                        <ul className="mt-1 space-y-0.5 text-slate-700">
                          {r.parts.map((p) => (
                            <li key={p.id}>• {p.part_name} × {p.quantity} ({formatPrice(p.total_price)})</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <span className="font-bold text-slate-500 uppercase text-[10px]">Labour Performed ({r.labour.length})</span>
                        <ul className="mt-1 space-y-0.5 text-slate-700">
                          {r.labour.map((l) => (
                            <li key={l.id}>• {l.labour_description} ({formatPrice(l.total_amount)})</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-3xl p-6 border border-slate-200 space-y-3">
          <h2 className="font-heading font-black text-lg text-[#14213D] flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#C92A2A]" /> Vehicle Warranties ({warranties.length})
          </h2>
          {warranties.map((w) => (
            <div key={w.id} className="p-3.5 rounded-2xl border border-slate-200 flex items-center justify-between">
              <div>
                <p className="font-bold text-[#14213D]">{w.warranty_description}</p>
                <p className="text-slate-500">Valid: {String(w.start_date).slice(0, 10)} to {String(w.end_date).slice(0, 10)}</p>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold uppercase text-[10px]">
                {w.warranty_status}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
