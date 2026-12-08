import React, { useState } from 'react';
import { 
  Users, Store, ShieldCheck, Package, ShoppingBag, 
  DollarSign, Check, X, Search, Filter, AlertCircle, 
  Settings, Layers, ArrowUpRight, BarChart3, Database 
} from 'lucide-react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, 
  Tooltip, ResponsiveContainer, PieChart, Pie, Cell 
} from 'recharts';
import { SHOPS } from '../../data/mockData';
import { useMarketplace } from '../../context/MarketplaceContext';
import { useAuth } from '../../context/AuthContext';

export default function AdminDashboard() {
  const { products } = useMarketplace();
  const { showToast } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');

  // Verification requests state
  const [pendingMerchants, setPendingMerchants] = useState([
    {
      id: 'VM-101',
      shopName: 'Dholairkhal Gearbox Specialists',
      ownerName: 'Nazrul Islam',
      city: 'Dhaka',
      tradeLicense: 'TR-DH-8849201',
      category: 'Cars & Pickups Reconditioned',
      date: '2026-11-28',
      status: 'pending'
    },
    {
      id: 'VM-102',
      shopName: 'Kaderia Agro Diesel Spares',
      ownerName: 'Abdul Kader',
      city: 'Bogura',
      tradeLicense: 'TR-BG-331092',
      category: 'Tractors & Power Tillers',
      date: '2026-11-27',
      status: 'pending'
    }
  ]);

  const handleApprove = (id, name) => {
    setPendingMerchants((prev) => prev.filter(m => m.id !== id));
    showToast(`Merchant "${name}" has been VERIFIED and published!`);
  };

  const handleReject = (id, name) => {
    setPendingMerchants((prev) => prev.filter(m => m.id !== id));
    showToast(`Merchant "${name}" application rejected.`, 'info');
  };

  const categoryShareData = [
    { name: 'Motorcycles', value: 45, color: '#FF873D' },
    { name: 'Cars', value: 30, color: '#315CFF' },
    { name: 'Tractors', value: 15, color: '#20BFA9' },
    { name: 'Industrial', value: 10, color: '#F59E0B' }
  ];

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 font-sans">
      
      {/* Admin Top Header */}
      <div className="bg-[#111827] text-white rounded-3xl p-6 sm:p-8 border border-white/10 shadow-2xl flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#20BFA9] animate-pulse" />
            <span className="text-xs font-bold uppercase tracking-wider text-[#FF873D]">
              PartsBondhu Central Command
            </span>
          </div>
          <h1 className="font-heading font-black text-2xl sm:text-3xl text-white mt-1">
            System Administration & Merchant Oversight
          </h1>
          <p className="text-xs text-[#8792A5] mt-1">
            Platform governance, KYC verification, and transaction analytics
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab('overview')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'overview' ? 'bg-[#FF873D] text-white shadow-md' : 'bg-[#18243A] text-slate-300 hover:text-white'
            }`}
          >
            Overview
          </button>
          <button
            onClick={() => setActiveTab('verifications')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'verifications' ? 'bg-[#FF873D] text-white shadow-md' : 'bg-[#18243A] text-slate-300 hover:text-white'
            }`}
          >
            Verifications ({pendingMerchants.length})
          </button>
          <button
            onClick={() => setActiveTab('catalog')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'catalog' ? 'bg-[#FF873D] text-white shadow-md' : 'bg-[#18243A] text-slate-300 hover:text-white'
            }`}
          >
            Catalog ({products.length})
          </button>
        </div>
      </div>

      {/* METRICS ROW */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-[#E2E8F0] shadow-card">
          <span className="text-[10px] font-bold uppercase text-[#8792A5]">Total Users</span>
          <div className="font-heading font-black text-xl text-[#111827] mt-1">48,500+</div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-[#E2E8F0] shadow-card">
          <span className="text-[10px] font-bold uppercase text-[#8792A5]">Verified Shops</span>
          <div className="font-heading font-black text-xl text-[#FF873D] mt-1">1,280</div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-[#E2E8F0] shadow-card">
          <span className="text-[10px] font-bold uppercase text-[#8792A5]">Used Sellers</span>
          <div className="font-heading font-black text-xl text-[#315CFF] mt-1">640</div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-[#E2E8F0] shadow-card">
          <span className="text-[10px] font-bold uppercase text-[#8792A5]">Listed Parts</span>
          <div className="font-heading font-black text-xl text-[#20BFA9] mt-1">85,420</div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-[#E2E8F0] shadow-card">
          <span className="text-[10px] font-bold uppercase text-[#8792A5]">Orders Processed</span>
          <div className="font-heading font-black text-xl text-purple-600 mt-1">142,000</div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-[#E2E8F0] shadow-card">
          <span className="text-[10px] font-bold uppercase text-[#8792A5]">Platform GMV</span>
          <div className="font-heading font-black text-xl text-[#111827] mt-1">৳18.4M</div>
        </div>
      </div>

      {/* TAB 1: OVERVIEW & ANALYTICS CHARTS */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 bg-white rounded-3xl p-6 border border-[#E2E8F0] shadow-card space-y-4">
            <h3 className="font-heading font-bold text-base text-[#111827]">
              National Spare Parts Category Distribution
            </h3>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryShareData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="name" fontSize={11} stroke="#64748b" />
                  <YAxis fontSize={11} stroke="#64748b" />
                  <Tooltip />
                  <Bar dataKey="value" fill="#315CFF" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="lg:col-span-4 bg-white rounded-3xl p-6 border border-[#E2E8F0] shadow-card space-y-4">
            <h3 className="font-heading font-bold text-base text-[#111827]">
              Courier Partner Allocation
            </h3>
            <div className="space-y-3 text-xs">
              <div className="flex justify-between items-center p-3 rounded-xl bg-[#F4F6FB] border border-[#E2E8F0]">
                <span className="font-semibold text-slate-700">Sundarban Courier</span>
                <span className="font-bold text-[#111827]">48% (All Districts)</span>
              </div>
              <div className="flex justify-between items-center p-3 rounded-xl bg-[#F4F6FB] border border-[#E2E8F0]">
                <span className="font-semibold text-slate-700">Steadfast Logistics</span>
                <span className="font-bold text-[#111827]">32% (Dhaka City Express)</span>
              </div>
              <div className="flex justify-between items-center p-3 rounded-xl bg-[#F4F6FB] border border-[#E2E8F0]">
                <span className="font-semibold text-slate-700">SA Paribahan</span>
                <span className="font-bold text-[#111827]">20% (Heavy Machinery)</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SELLER VERIFICATION QUEUE */}
      {activeTab === 'verifications' && (
        <div className="bg-white rounded-3xl p-6 border border-[#E2E8F0] shadow-card space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h2 className="font-heading font-black text-xl text-[#111827]">Pending Merchant Verification Applications</h2>
              <p className="text-xs text-[#8792A5]">Review trade license documents and approve merchant status</p>
            </div>
          </div>

          {pendingMerchants.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F4F6FB] text-[#8792A5] uppercase tracking-wider font-bold">
                  <tr>
                    <th className="py-3 px-4">Shop Name</th>
                    <th className="py-3 px-3">Proprietor</th>
                    <th className="py-3 px-3">City</th>
                    <th className="py-3 px-3">Trade License #</th>
                    <th className="py-3 px-3">Category Focus</th>
                    <th className="py-3 px-4 text-right">Approve / Reject</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pendingMerchants.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-bold text-[#111827]">{m.shopName}</td>
                      <td className="py-3 px-3 text-slate-700">{m.ownerName}</td>
                      <td className="py-3 px-3 text-slate-600">{m.city}</td>
                      <td className="py-3 px-3 font-mono text-[#FF873D] font-bold">{m.tradeLicense}</td>
                      <td className="py-3 px-3 text-slate-600">{m.category}</td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleApprove(m.id, m.shopName)}
                            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#20BFA9] hover:bg-teal-600 text-white font-bold"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Verify</span>
                          </button>
                          <button
                            onClick={() => handleReject(m.id, m.shopName)}
                            className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600"
                            title="Reject"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-8 text-center text-xs text-[#8792A5]">
              All merchant applications are up to date!
            </div>
          )}
        </div>
      )}

      {/* TAB 3: CATALOG MODERATION */}
      {activeTab === 'catalog' && (
        <div className="bg-white rounded-3xl p-6 border border-[#E2E8F0] shadow-card space-y-4">
          <h2 className="font-heading font-black text-xl text-[#111827]">Live Catalog Database ({products.length} Items)</h2>
          <p className="text-xs text-[#8792A5]">Admin oversight of all listed vehicle spare parts across Bangladesh</p>
        </div>
      )}

    </div>
  );
}
