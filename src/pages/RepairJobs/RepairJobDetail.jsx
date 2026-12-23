import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  Wrench, CheckCircle, AlertCircle, Plus, Trash2, ShoppingCart, FileText, Download,
  ShieldCheck, Upload, Clock, ArrowLeft, CreditCard, ClipboardList, Eye,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useMarketplace } from '../../context/MarketplaceContext';
import { marketplaceApi, downloadProtectedPdf, fetchPrivateDocumentUrl } from '../../services/marketplaceApi';

const STATUS_STEPS = [
  'created',
  'inspection',
  'diagnosis',
  'estimate_pending',
  'approved',
  'in_progress',
  'quality_check',
  'completed',
  'invoiced',
  'closed',
];

const NEXT_STATUS_BY_CURRENT = {
  created: ['inspection', 'diagnosis', 'cancelled'],
  inspection: ['diagnosis', 'estimate_pending', 'cancelled'],
  diagnosis: ['estimate_pending', 'approved', 'cancelled'],
  estimate_pending: ['approved', 'diagnosis', 'cancelled'],
  approved: ['in_progress', 'cancelled'],
  in_progress: ['quality_check', 'completed', 'cancelled'],
  quality_check: ['completed', 'in_progress'],
  completed: ['invoiced', 'closed'],
  invoiced: ['closed'],
  closed: [],
  cancelled: [],
};

export default function RepairJobDetailPage() {
  const { id } = useParams();
  const { user, showToast } = useAuth();
  const { products, formatPrice } = useMarketplace();

  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Provider Forms
  const [diagForm, setDiagForm] = useState({
    diagnosis: '',
    inspectionNotes: '',
    repairRecommendations: '',
    diagnosticFeeAuthorized: false,
  });
  const [taskForm, setTaskForm] = useState({ taskTitle: '', taskDescription: '' });
  const [partForm, setPartForm] = useState({ sourceType: 'partsbondhu_marketplace', productId: '', partName: '', quantity: 1, unitPrice: '' });
  const [labourForm, setLabourForm] = useState({ labourDescription: '', hours: '1', rate: '500' });
  const [estForm, setEstForm] = useState({ additionalCharges: '0', discount: '0', tax: '0', notes: '', sendToCustomer: true });
  const [warrantyForm, setWarrantyForm] = useState({ warrantyType: 'repair_service', description: '', durationDays: '90' });
  const [attachFile, setAttachFile] = useState(null);
  const [attachMeta, setAttachMeta] = useState({ fileType: 'inspection', description: '' });

  // Customer Forms
  const [estimateResponseNote, setEstimateResponseNote] = useState('');
  const [paymentForm, setPaymentForm] = useState({ paymentMethod: 'bkash', amount: '', accountNumber: '01711000000', transactionReference: '' });
  const [claimDraft, setClaimDraft] = useState({ warrantyId: '', issueDescription: '' });

  const loadJob = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await marketplaceApi.getRepairJobById(id);
      const d = res?.data;
      setDetail(d);
      if (d?.jobCard) {
        setDiagForm({
          diagnosis: d.jobCard.diagnosis || '',
          inspectionNotes: d.jobCard.inspectionNotes || '',
          repairRecommendations: d.jobCard.repairRecommendations || '',
          diagnosticFeeAuthorized: Boolean(d.jobCard.diagnosticFeeAuthorized),
        });
      }
      if (d?.invoice?.amountDue) {
        setPaymentForm((p) => ({ ...p, amount: String(d.invoice.amountDue) }));
      }
    } catch (err) {
      setError(err.message || 'Unable to load repair job card.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadJob();
  }, [loadJob]);

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto p-8 text-center text-sm text-slate-500">Loading Digital Repair Job Card...</div>
    );
  }

  const job = detail?.jobCard;
  if (error || !job) {
    return (
      <div className="max-w-2xl mx-auto my-12 bg-white rounded-3xl p-8 border border-rose-200 text-center space-y-4">
        <AlertCircle className="w-10 h-10 text-[#C92A2A] mx-auto" />
        <h2 className="font-heading font-black text-xl text-[#14213D]">{error || 'Job card not accessible'}</h2>
        <Link to="/" className="inline-block px-5 py-2.5 rounded-xl bg-[#14213D] text-white text-xs font-bold">
          Back to Home
        </Link>
      </div>
    );
  }

  const tasks = detail.tasks || [];
  const parts = detail.parts || [];
  const labourCharges = detail.labourCharges || [];
  const estimates = detail.estimates || [];
  const invoice = detail.invoice || null;
  const warranties = detail.warranties || [];
  const attachments = detail.attachments || [];

  const isProvider = ['garage_owner', 'mechanic', 'admin', 'super_admin'].includes(user?.role);
  const isCustomerOwner = Boolean(user?.id === job.customerId);
  const isGarageOrAdmin = ['garage_owner', 'admin', 'super_admin'].includes(user?.role);

  const nextTransitions = NEXT_STATUS_BY_CURRENT[job.repairStatus] || [];
  const pendingCatalogParts = parts.filter(
    (p) => p.sourceType === 'partsbondhu_marketplace' && p.productId && !p.marketplaceOrderItemId
  );
  const latestEstimate = estimates.find((e) => e.approvalStatus !== 'superseded') || estimates[0];

  const handleSaveDiagnosis = async (e) => {
    e.preventDefault();
    try {
      await marketplaceApi.updateRepairDiagnosis(job.id, diagForm);
      showToast('Inspection & diagnosis saved.');
      loadJob();
    } catch (err) {
      showToast(err.message || 'Failed to save diagnosis.', 'error');
    }
  };

  const handleStatusTransition = async (nextStatus) => {
    try {
      await marketplaceApi.transitionRepairJobStatus(job.id, nextStatus, 'Updated via Job Card workspace');
      showToast(`Job status updated to ${nextStatus.replace(/_/g, ' ')}.`);
      loadJob();
    } catch (err) {
      showToast(err.message || 'Status transition blocked.', 'error');
    }
  };

  const handleAddTask = async (e) => {
    e.preventDefault();
    try {
      await marketplaceApi.addRepairTask(job.id, taskForm);
      setTaskForm({ taskTitle: '', taskDescription: '' });
      showToast('Repair task added.');
      loadJob();
    } catch (err) {
      showToast(err.message || 'Failed to add task.', 'error');
    }
  };

  const handleTaskStatus = async (taskId, taskStatus) => {
    try {
      await marketplaceApi.updateRepairTask(job.id, taskId, { taskStatus });
      showToast(`Task updated to ${taskStatus}.`);
      loadJob();
    } catch (err) {
      showToast(err.message || 'Task update failed.', 'error');
    }
  };

  const handleAddPart = async (e) => {
    e.preventDefault();
    try {
      await marketplaceApi.addRepairPart(job.id, partForm);
      setPartForm({ sourceType: 'partsbondhu_marketplace', productId: '', partName: '', quantity: 1, unitPrice: '' });
      showToast('Part added to job card estimate.');
      loadJob();
    } catch (err) {
      showToast(err.message || 'Failed to add part.', 'error');
    }
  };

  const handleOrderCatalogParts = async () => {
    try {
      const res = await marketplaceApi.orderRepairParts(job.id, {
        deliveryAddress: job.garageArea ? `${job.garageName}, ${job.garageArea}, ${job.garageCity}` : 'Dhaka Workshop',
        paymentMethod: 'cod',
      });
      showToast(res?.message || 'Marketplace spare parts ordered cleanly!');
      loadJob();
    } catch (err) {
      showToast(err.message || 'Unable to order job parts.', 'error');
    }
  };

  const handleAddLabour = async (e) => {
    e.preventDefault();
    try {
      await marketplaceApi.addRepairLabour(job.id, labourForm);
      setLabourForm({ labourDescription: '', hours: '1', rate: '500' });
      showToast('Labour charge added.');
      loadJob();
    } catch (err) {
      showToast(err.message || 'Failed to add labour.', 'error');
    }
  };

  const handleCreateEstimate = async (e) => {
    e.preventDefault();
    try {
      await marketplaceApi.createRepairEstimate(job.id, estForm);
      showToast('Estimate computed & sent to customer!');
      loadJob();
    } catch (err) {
      showToast(err.message || 'Failed to build estimate.', 'error');
    }
  };

  const handleRespondEstimate = async (estimateId, decision) => {
    try {
      await marketplaceApi.respondRepairEstimate(estimateId, { decision, note: estimateResponseNote });
      setEstimateResponseNote('');
      showToast(`Estimate ${decision === 'approve' ? 'approved' : 'updated'}!`);
      loadJob();
    } catch (err) {
      showToast(err.message || 'Unable to submit estimate response.', 'error');
    }
  };

  const handleGenerateInvoice = async () => {
    try {
      await marketplaceApi.generateRepairInvoice(job.id, {});
      showToast('Digital repair invoice issued!');
      loadJob();
    } catch (err) {
      showToast(err.message || 'Cannot issue invoice yet.', 'error');
    }
  };

  const handlePayInvoice = async (e) => {
    e.preventDefault();
    try {
      await marketplaceApi.payRepairInvoice(invoice.id, {
        paymentMethod: paymentForm.paymentMethod,
        amount: Number(paymentForm.amount) || invoice.amountDue,
        accountNumber: paymentForm.accountNumber,
        transactionReference: paymentForm.transactionReference || undefined,
      });
      setPaymentForm((p) => ({ ...p, transactionReference: '' }));
      showToast('Payment recorded cleanly!');
      loadJob();
    } catch (err) {
      showToast(err.message || 'Payment failed.', 'error');
    }
  };

  const handleIssueWarranty = async (e) => {
    e.preventDefault();
    try {
      await marketplaceApi.issueRepairWarranty(job.id, warrantyForm);
      setWarrantyForm({ warrantyType: 'repair_service', description: '', durationDays: '90' });
      showToast('Repair warranty issued.');
      loadJob();
    } catch (err) {
      showToast(err.message || 'Unable to issue warranty.', 'error');
    }
  };

  const handleUploadAttachment = async (e) => {
    e.preventDefault();
    if (!attachFile) return showToast('Select a file first.', 'error');
    try {
      const fd = new FormData();
      fd.append('file', attachFile);
      fd.append('fileType', attachMeta.fileType);
      fd.append('description', attachMeta.description);
      await marketplaceApi.uploadRepairAttachment(job.id, fd);
      setAttachFile(null);
      setAttachMeta({ fileType: 'inspection', description: '' });
      showToast('Attachment uploaded securely.');
      loadJob();
    } catch (err) {
      showToast(err.message || 'Attachment upload failed.', 'error');
    }
  };

  const handleSubmitClaim = async (e) => {
    e.preventDefault();
    try {
      await marketplaceApi.submitWarrantyClaim(claimDraft.warrantyId, { issueDescription: claimDraft.issueDescription });
      setClaimDraft({ warrantyId: '', issueDescription: '' });
      showToast('Warranty claim submitted!');
      loadJob();
    } catch (err) {
      showToast(err.message || 'Failed to submit warranty claim.', 'error');
    }
  };

  return (
    <div className="bg-[#F3F5F8] min-h-screen py-8 px-4 sm:px-6 lg:px-8 font-sans">
      <div className="max-w-7xl mx-auto space-y-6 text-xs">
        {/* Top Motorsport Navy Banner */}
        <div className="bg-[#14213D] text-white rounded-3xl p-6 sm:p-8 shadow-xl border border-[#AEBBCB]/20 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <Link
                to={isProvider ? (user?.role === 'mechanic' ? '/mechanic-dashboard' : '/garage-dashboard') : '/customer-dashboard?tab=repairs'}
                className="inline-flex items-center gap-1.5 text-[#AEBBCB] hover:text-white mb-2"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Dashboard
              </Link>
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-mono font-black text-lg text-[#C5A46D]">{job.jobCardNumber}</span>
                <span className="px-3 py-0.5 rounded-full bg-[#C92A2A] text-white font-bold uppercase text-[10px]">
                  {job.repairStatus.replace(/_/g, ' ')}
                </span>
                <span className="px-3 py-0.5 rounded-full bg-white/10 text-slate-200 font-bold uppercase text-[10px]">
                  Estimate: {job.approvalStatus.replace(/_/g, ' ')}
                </span>
              </div>
              <h1 className="font-heading font-black text-2xl sm:text-3xl mt-1 !text-white">
                {job.vehicleSummary || 'Vehicle Service Job Card'}
              </h1>
              <p className="text-[#AEBBCB] mt-1">
                Garage: <strong className="text-white">{job.garageName || 'Verified Workshop'}</strong> • Customer: <strong className="text-white">{job.customerName}</strong> ({job.customerPhone || 'N/A'})
                {job.assignedMechanicName ? ` • Assigned Mechanic: ${job.assignedMechanicName}` : ''}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {job.vehicleId && isCustomerOwner && (
                <Link
                  to={`/vehicles/${job.vehicleId}/history`}
                  className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold flex items-center gap-1.5"
                >
                  <Clock className="w-3.5 h-3.5" /> Full Vehicle History
                </Link>
              )}
              {isProvider && nextTransitions.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {nextTransitions.map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => handleStatusTransition(st)}
                      className={`px-3 py-2 rounded-xl font-bold capitalize ${
                        st === 'cancelled'
                          ? 'bg-rose-900/60 text-rose-200 hover:bg-rose-800'
                          : 'bg-[#C92A2A] hover:bg-[#A91F1F] text-white'
                      }`}
                    >
                      Move to {st.replace(/_/g, ' ')}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {STATUS_STEPS.map((st) => {
              const currentIndex = STATUS_STEPS.indexOf(job.repairStatus);
              const idx = STATUS_STEPS.indexOf(st);
              const done = idx <= currentIndex && job.repairStatus !== 'cancelled';
              return (
                <div
                  key={st}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase whitespace-nowrap border ${
                    st === job.repairStatus
                      ? 'bg-[#C92A2A] border-[#C92A2A] text-white'
                      : done
                        ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                        : 'bg-white/5 border-white/10 text-slate-400'
                  }`}
                >
                  {st.replace(/_/g, ' ')}
                </div>
              );
            })}
          </div>
        </div>

        {/* Main Workspace Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT 7 COLS */}
          <div className="lg:col-span-7 space-y-6">
            <form onSubmit={handleSaveDiagnosis} className="bg-white rounded-3xl p-6 border border-slate-200 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-heading font-black text-lg text-[#14213D] flex items-center gap-2">
                  <ClipboardList className="w-5 h-5 text-[#C92A2A]" /> Customer Issue, Inspection &amp; Diagnosis
                </h2>
                {isProvider && (
                  <button type="submit" className="px-4 py-2 rounded-xl bg-[#14213D] text-white font-bold">
                    Save Inspection
                  </button>
                )}
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <span className="font-bold text-slate-500 uppercase text-[10px] block mb-1">Customer Reported Problem</span>
                <p className="text-[#14213D] font-semibold">{job.customerReportedProblem}</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-600 block mb-1">Mechanic Diagnosis</label>
                  <textarea
                    rows={3}
                    disabled={!isProvider}
                    placeholder="Verified root cause..."
                    value={diagForm.diagnosis}
                    onChange={(e) => setDiagForm({ ...diagForm, diagnosis: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-600 block mb-1">Repair Recommendations</label>
                  <textarea
                    rows={3}
                    disabled={!isProvider}
                    placeholder="Recommended parts & work..."
                    value={diagForm.repairRecommendations}
                    onChange={(e) => setDiagForm({ ...diagForm, repairRecommendations: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200"
                  />
                </div>
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">Inspection Notes</label>
                <input
                  disabled={!isProvider}
                  value={diagForm.inspectionNotes}
                  onChange={(e) => setDiagForm({ ...diagForm, inspectionNotes: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200"
                />
              </div>
            </form>

            {/* Repair Tasks */}
            <div className="bg-white rounded-3xl p-6 border border-slate-200 space-y-4">
              <h2 className="font-heading font-black text-lg text-[#14213D] flex items-center gap-2">
                <Wrench className="w-5 h-5 text-[#C92A2A]" /> Workshop Repair Tasks ({tasks.length})
              </h2>

              {isProvider && (
                <form onSubmit={handleAddTask} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <input
                    required
                    placeholder="Task title (e.g. Bleed front brake line)"
                    value={taskForm.taskTitle}
                    onChange={(e) => setTaskForm({ ...taskForm, taskTitle: e.target.value })}
                    className="sm:col-span-5 px-3 py-2 rounded-xl border border-slate-200"
                  />
                  <input
                    placeholder="Short instructions"
                    value={taskForm.taskDescription}
                    onChange={(e) => setTaskForm({ ...taskForm, taskDescription: e.target.value })}
                    className="sm:col-span-5 px-3 py-2 rounded-xl border border-slate-200"
                  />
                  <button type="submit" className="sm:col-span-2 px-3 py-2 rounded-xl bg-[#C92A2A] text-white font-bold flex items-center justify-center gap-1">
                    <Plus className="w-3.5 h-3.5" /> Add
                  </button>
                </form>
              )}

              <div className="space-y-2">
                {tasks.map((t) => (
                  <div key={t.id} className="p-3.5 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-[#14213D]">{t.taskTitle}</p>
                      {t.taskDescription && <p className="text-slate-500">{t.taskDescription}</p>}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-slate-100 font-bold uppercase text-[10px]">
                        {t.taskStatus.replace(/_/g, ' ')}
                      </span>
                      {isProvider && t.taskStatus === 'pending' && (
                        <button type="button" onClick={() => handleTaskStatus(t.id, 'in_progress')} className="px-2.5 py-1 rounded-lg bg-sky-600 text-white font-bold">
                          Start
                        </button>
                      )}
                      {isProvider && t.taskStatus !== 'completed' && (
                        <button type="button" onClick={() => handleTaskStatus(t.id, 'completed')} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold">
                          Complete
                        </button>
                      )}
                    </div>
                  </div>
                ))}
                {tasks.length === 0 && <p className="text-slate-400">No tasks added yet.</p>}
              </div>
            </div>

            {/* Required Spare Parts & Labour */}
            <div className="bg-white rounded-3xl p-6 border border-slate-200 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-heading font-black text-lg text-[#14213D] flex items-center gap-2">
                  <ShoppingCart className="w-5 h-5 text-[#C92A2A]" /> Spare Parts &amp; Labour Charges
                </h2>
                {pendingCatalogParts.length > 0 && (isProvider || isCustomerOwner) && (
                  <button
                    type="button"
                    onClick={handleOrderCatalogParts}
                    className="px-4 py-2 rounded-xl bg-[#C92A2A] text-white font-bold flex items-center gap-1.5"
                  >
                    <ShoppingCart className="w-3.5 h-3.5" />
                    Order {pendingCatalogParts.length} Marketplace Part(s)
                  </button>
                )}
              </div>

              {isProvider && (
                <form onSubmit={handleAddPart} className="p-4 rounded-2xl bg-[#F3F5F8] border border-slate-200 space-y-2">
                  <p className="font-bold text-[#14213D]">Add Part to Job Card (Estimate only — no premature stock cut)</p>
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <select
                      value={partForm.sourceType}
                      onChange={(e) => setPartForm({ ...partForm, sourceType: e.target.value })}
                      className="sm:col-span-3 px-2.5 py-2 rounded-xl border border-slate-200 bg-white"
                    >
                      <option value="partsbondhu_marketplace">Marketplace Catalog</option>
                      <option value="external_supplier">External Supplier</option>
                      <option value="customer_supplied">Customer Supplied</option>
                    </select>
                    {partForm.sourceType === 'partsbondhu_marketplace' ? (
                      <select
                        required
                        value={partForm.productId}
                        onChange={(e) => setPartForm({ ...partForm, productId: e.target.value })}
                        className="sm:col-span-5 px-2.5 py-2 rounded-xl border border-slate-200 bg-white"
                      >
                        <option value="">Select Verified Catalog Part...</option>
                        {products.slice(0, 40).map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} — {formatPrice(p.price)}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <>
                        <input
                          required
                          placeholder="Part Name *"
                          value={partForm.partName}
                          onChange={(e) => setPartForm({ ...partForm, partName: e.target.value })}
                          className="sm:col-span-3 px-2.5 py-2 rounded-xl border border-slate-200 bg-white"
                        />
                        <input
                          type="number"
                          min="0"
                          placeholder="Unit BDT"
                          value={partForm.unitPrice}
                          onChange={(e) => setPartForm({ ...partForm, unitPrice: e.target.value })}
                          className="sm:col-span-2 px-2.5 py-2 rounded-xl border border-slate-200 bg-white"
                        />
                      </>
                    )}
                    <input
                      type="number"
                      min="1"
                      value={partForm.quantity}
                      onChange={(e) => setPartForm({ ...partForm, quantity: Number(e.target.value) })}
                      className="sm:col-span-2 px-2.5 py-2 rounded-xl border border-slate-200 bg-white"
                    />
                    <button type="submit" className="sm:col-span-2 px-3 py-2 rounded-xl bg-[#14213D] text-white font-bold">
                      + Part
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-2">
                {parts.map((p) => (
                  <div key={p.id} className="p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-2">
                    <div>
                      <span className="font-bold text-[#14213D] block">{p.partName}</span>
                      <span className="text-slate-500">
                        {p.quantity} × {formatPrice(p.unitPrice)} • {p.sourceType.replace(/_/g, ' ')} • Status: <strong>{p.arrivalStatus}</strong>
                        {p.marketplaceOrderId ? ` • Order #${p.marketplaceOrderId}` : ''}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-[#14213D]">{formatPrice(p.totalPrice)}</span>
                      {isProvider && !p.marketplaceOrderItemId && (
                        <button
                          type="button"
                          onClick={() => marketplaceApi.deleteRepairPart(job.id, p.id).then(loadJob).catch((e) => showToast(e.message, 'error'))}
                          className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {isProvider && (
                <form onSubmit={handleAddLabour} className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-2 border-t border-slate-100">
                  <input
                    required
                    placeholder="Labour description (e.g. Brake overhaul & bleed)"
                    value={labourForm.labourDescription}
                    onChange={(e) => setLabourForm({ ...labourForm, labourDescription: e.target.value })}
                    className="sm:col-span-6 px-3 py-2 rounded-xl border border-slate-200"
                  />
                  <input
                    type="number"
                    step="0.25"
                    min="0.25"
                    placeholder="Hrs"
                    value={labourForm.hours}
                    onChange={(e) => setLabourForm({ ...labourForm, hours: e.target.value })}
                    className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-200"
                  />
                  <input
                    type="number"
                    min="0"
                    placeholder="Rate BDT"
                    value={labourForm.rate}
                    onChange={(e) => setLabourForm({ ...labourForm, rate: e.target.value })}
                    className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-200"
                  />
                  <button type="submit" className="sm:col-span-2 px-3 py-2 rounded-xl bg-[#14213D] text-white font-bold">
                    + Labour
                  </button>
                </form>
              )}

              {labourCharges.map((l) => (
                <div key={l.id} className="p-3 rounded-xl border border-slate-200 flex items-center justify-between">
                  <div>
                    <span className="font-bold text-[#14213D] block">{l.labourDescription}</span>
                    <span className="text-slate-500">{l.hours} hr(s) × {formatPrice(l.rate)}/hr</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-[#14213D]">{formatPrice(l.totalAmount)}</span>
                    {isProvider && (
                      <button
                        type="button"
                        onClick={() => marketplaceApi.deleteRepairLabour(job.id, l.id).then(loadJob).catch((e) => showToast(e.message, 'error'))}
                        className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Inspection & Before/After Photos */}
            <div className="bg-white rounded-3xl p-6 border border-slate-200 space-y-4">
              <h2 className="font-heading font-black text-lg text-[#14213D] flex items-center gap-2">
                <Upload className="w-5 h-5 text-[#C92A2A]" /> Private Inspection &amp; Repair Photos ({attachments.length})
              </h2>
              {isProvider && (
                <form onSubmit={handleUploadAttachment} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <select
                    value={attachMeta.fileType}
                    onChange={(e) => setAttachMeta({ ...attachMeta, fileType: e.target.value })}
                    className="sm:col-span-3 px-2.5 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="before_repair">Before Repair</option>
                    <option value="inspection">Inspection</option>
                    <option value="after_repair">After Repair</option>
                    <option value="diagnostic_report">Diagnostic Report</option>
                  </select>
                  <input
                    placeholder="Caption..."
                    value={attachMeta.description}
                    onChange={(e) => setAttachMeta({ ...attachMeta, description: e.target.value })}
                    className="sm:col-span-4 px-3 py-2 rounded-xl border border-slate-200"
                  />
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    onChange={(e) => setAttachFile(e.target.files?.[0] || null)}
                    className="sm:col-span-3 px-2 py-1.5 rounded-xl border border-slate-200"
                  />
                  <button type="submit" className="sm:col-span-2 px-3 py-2 rounded-xl bg-[#14213D] text-white font-bold">
                    Upload
                  </button>
                </form>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {attachments.map((a) => (
                  <div key={a.id} className="p-3 rounded-2xl border border-slate-200 flex items-center justify-between">
                    <div>
                      <span className="font-bold text-[#14213D] uppercase text-[10px] block">{a.fileType.replace(/_/g, ' ')}</span>
                      <span className="text-slate-600">{a.description || 'Protected inspection media'}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => fetchPrivateDocumentUrl(a.viewPath).then((u) => window.open(u, '_blank', 'noopener,noreferrer')).catch((e) => showToast(e.message, 'error'))}
                      className="px-3 py-1.5 rounded-lg bg-[#14213D] text-white font-bold flex items-center gap-1"
                    >
                      <Eye className="w-3.5 h-3.5" /> View
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* RIGHT 5 COLS */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white rounded-3xl p-6 border border-slate-200 space-y-4">
              <h2 className="font-heading font-black text-lg text-[#14213D] flex items-center gap-2">
                <CheckCircle className="w-5 h-5 text-[#C92A2A]" /> Repair Estimate &amp; Customer Approval
              </h2>

              {isProvider && !invoice && (
                <form onSubmit={handleCreateEstimate} className="p-4 rounded-2xl bg-[#F3F5F8] border border-slate-200 space-y-3">
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="text-[10px] font-bold text-slate-500 uppercase">Extra / Diag Fee</label>
                      <input type="number" min="0" value={estForm.additionalCharges} onChange={(e) => setEstForm({ ...estForm, additionalCharges: e.target.value })} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white" />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-500 uppercase">Discount</label>
                      <input type="number" min="0" value={estForm.discount} onChange={(e) => setEstForm({ ...estForm, discount: e.target.value })} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white" />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-500 uppercase">Tax</label>
                      <input type="number" min="0" value={estForm.tax} onChange={(e) => setEstForm({ ...estForm, tax: e.target.value })} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white" />
                    </div>
                  </div>
                  <input
                    placeholder="Estimate notes for customer..."
                    value={estForm.notes}
                    onChange={(e) => setEstForm({ ...estForm, notes: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  />
                  <button type="submit" className="w-full py-2.5 rounded-xl bg-[#14213D] text-white font-bold">
                    Compute Server Estimate &amp; Send to Customer
                  </button>
                </form>
              )}

              {latestEstimate ? (
                <div className="p-4 rounded-2xl border border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-[#14213D]">{latestEstimate.estimateNumber} (Rev {latestEstimate.revisionNumber})</span>
                    <span className="px-2.5 py-0.5 rounded-full bg-slate-100 font-bold uppercase text-[10px]">
                      {latestEstimate.approvalStatus.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <div className="space-y-1 text-slate-600">
                    <div className="flex justify-between"><span>Parts Total</span><span>{formatPrice(latestEstimate.partsTotal)}</span></div>
                    <div className="flex justify-between"><span>Labour Total</span><span>{formatPrice(latestEstimate.labourTotal)}</span></div>
                    <div className="flex justify-between"><span>Diagnostic / Extra</span><span>{formatPrice(latestEstimate.additionalCharges)}</span></div>
                    <div className="flex justify-between"><span>Discount</span><span>- {formatPrice(latestEstimate.discount)}</span></div>
                    <div className="flex justify-between font-heading font-black text-base text-[#14213D] pt-1.5 border-t border-slate-100">
                      <span>Estimated Total</span>
                      <span className="text-[#C92A2A]">{formatPrice(latestEstimate.grandTotal)}</span>
                    </div>
                  </div>

                  {isCustomerOwner && latestEstimate.approvalStatus === 'pending_approval' && (
                    <div className="pt-3 border-t border-slate-100 space-y-2">
                      <input
                        placeholder="Optional note (required if rejecting or asking clarification)..."
                        value={estimateResponseNote}
                        onChange={(e) => setEstimateResponseNote(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200"
                      />
                      <div className="grid grid-cols-3 gap-2">
                        <button type="button" onClick={() => handleRespondEstimate(latestEstimate.id, 'approve')} className="py-2 rounded-xl bg-emerald-600 text-white font-bold">
                          Approve
                        </button>
                        <button type="button" onClick={() => handleRespondEstimate(latestEstimate.id, 'clarify')} className="py-2 rounded-xl bg-amber-500 text-white font-bold">
                          Clarify
                        </button>
                        <button type="button" onClick={() => handleRespondEstimate(latestEstimate.id, 'reject')} className="py-2 rounded-xl bg-rose-600 text-white font-bold">
                          Reject
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-slate-400">No repair estimate created yet.</p>
              )}
            </div>

            {/* Digital Invoice & Payment Panel */}
            <div className="bg-white rounded-3xl p-6 border border-slate-200 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-heading font-black text-lg text-[#14213D] flex items-center gap-2">
                  <FileText className="w-5 h-5 text-[#C92A2A]" /> Digital Repair Invoice
                </h2>
                {!invoice && isProvider && (
                  <button type="button" onClick={handleGenerateInvoice} className="px-4 py-2 rounded-xl bg-[#C92A2A] text-white font-bold">
                    Issue Invoice
                  </button>
                )}
              </div>

              {invoice ? (
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-[#14213D] text-white space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="font-mono font-bold text-[#C5A46D]">{invoice.invoiceNumber}</span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#C92A2A] text-white font-bold uppercase text-[10px]">
                        {invoice.paymentStatus.replace(/_/g, ' ')}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/10">
                      <div><span className="text-[10px] text-[#AEBBCB] block">Total</span><strong>{formatPrice(invoice.totalAmount)}</strong></div>
                      <div><span className="text-[10px] text-[#AEBBCB] block">Paid</span><strong className="text-emerald-300">{formatPrice(invoice.amountPaid)}</strong></div>
                      <div><span className="text-[10px] text-[#AEBBCB] block">Due</span><strong className="text-rose-300">{formatPrice(invoice.amountDue)}</strong></div>
                    </div>
                    <button
                      type="button"
                      onClick={() => downloadProtectedPdf(`/repair-invoices/${encodeURIComponent(invoice.id)}/pdf`, `${invoice.invoiceNumber}.pdf`).catch((e) => showToast(e.message, 'error'))}
                      className="w-full mt-2 py-2 rounded-xl bg-white text-[#14213D] font-bold flex items-center justify-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" /> Download PDF Invoice
                    </button>
                  </div>

                  {Number(invoice.amountDue) > 0 && (
                    <form onSubmit={handlePayInvoice} className="p-4 rounded-2xl bg-[#F3F5F8] border border-slate-200 space-y-2.5">
                      <p className="font-bold text-[#14213D] flex items-center gap-1.5">
                        <CreditCard className="w-4 h-4 text-[#C92A2A]" /> Record or Pay Invoice Balance
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={paymentForm.paymentMethod}
                          onChange={(e) => setPaymentForm({ ...paymentForm, paymentMethod: e.target.value })}
                          className="px-2.5 py-2 rounded-xl border border-slate-200 bg-white"
                        >
                          <option value="bkash">bKash (Sandbox Demo)</option>
                          <option value="nagad">Nagad (Sandbox Demo)</option>
                          <option value="online_card">Online Card (Sandbox)</option>
                          <option value="cod">Cash on Delivery / Workshop</option>
                          {isGarageOrAdmin && <option value="cash">Cash Counter Collected</option>}
                        </select>
                        <input
                          type="number"
                          step="0.01"
                          min="1"
                          max={invoice.amountDue}
                          value={paymentForm.amount}
                          onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })}
                          className="px-2.5 py-2 rounded-xl border border-slate-200 bg-white"
                        />
                      </div>
                      <input
                        placeholder="Account / Wallet Mask Ref (No PIN/OTP)"
                        value={paymentForm.accountNumber}
                        onChange={(e) => setPaymentForm({ ...paymentForm, accountNumber: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                      />
                      <button type="submit" className="w-full py-2.5 rounded-xl bg-[#C92A2A] text-white font-bold">
                        Submit Payment ({formatPrice(paymentForm.amount || invoice.amountDue)})
                      </button>
                    </form>
                  )}

                  {(invoice.payments || []).map((pay) => (
                    <div key={pay.id} className="p-3 rounded-xl border border-slate-200 flex items-center justify-between">
                      <div>
                        <span className="font-bold text-[#14213D] uppercase block">{pay.paymentMethod} ({pay.paymentStatus})</span>
                        <span className="text-slate-500 font-mono text-[11px]">{pay.transactionReference}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-[#14213D]">{formatPrice(pay.amount)}</span>
                        {isGarageOrAdmin && pay.paymentStatus === 'pending_verification' && (
                          <button
                            type="button"
                            onClick={() => marketplaceApi.verifyRepairPayment(pay.id).then(loadJob).catch((e) => showToast(e.message, 'error'))}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold"
                          >
                            Verify
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-slate-400">Invoice will be generated once repair completes or diagnostic fee is authorized.</p>
              )}
            </div>

            {/* Warranties & Claims */}
            <div className="bg-white rounded-3xl p-6 border border-slate-200 space-y-4">
              <h2 className="font-heading font-black text-lg text-[#14213D] flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#C92A2A]" /> Repair &amp; Spare Part Warranties ({warranties.length})
              </h2>

              {isProvider && (
                <form onSubmit={handleIssueWarranty} className="p-4 rounded-2xl bg-[#F3F5F8] border border-slate-200 space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <select value={warrantyForm.warrantyType} onChange={(e) => setWarrantyForm({ ...warrantyForm, warrantyType: e.target.value })} className="px-2.5 py-2 rounded-xl border border-slate-200 bg-white">
                      <option value="repair_service">Repair Service Warranty</option>
                      <option value="spare_part">Spare Part Warranty</option>
                      <option value="combined">Combined Coverage</option>
                    </select>
                    <input type="number" min="7" placeholder="Days" value={warrantyForm.durationDays} onChange={(e) => setWarrantyForm({ ...warrantyForm, durationDays: e.target.value })} className="px-2.5 py-2 rounded-xl border border-slate-200 bg-white" />
                  </div>
                  <input required placeholder="Coverage description *" value={warrantyForm.description} onChange={(e) => setWarrantyForm({ ...warrantyForm, description: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white" />
                  <button type="submit" className="w-full py-2 rounded-xl bg-[#14213D] text-white font-bold">Issue Warranty Certificate</button>
                </form>
              )}

              {warranties.map((w) => (
                <div key={w.id} className="p-3.5 rounded-2xl border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#14213D]">{w.warrantyDescription}</span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold uppercase text-[10px]">
                      {w.warrantyStatus}
                    </span>
                  </div>
                  <p className="text-slate-500">Valid until: <strong>{String(w.endDate).slice(0, 10)}</strong> • {w.terms}</p>
                  {isCustomerOwner && w.warrantyStatus === 'active' && (
                    <button
                      type="button"
                      onClick={() => setClaimDraft({ warrantyId: w.id, issueDescription: '' })}
                      className="px-3 py-1 rounded-lg border border-[#C92A2A] text-[#C92A2A] font-bold"
                    >
                      Report Warranty Issue
                    </button>
                  )}
                </div>
              ))}

              {claimDraft.warrantyId && (
                <form onSubmit={handleSubmitClaim} className="p-4 rounded-2xl bg-rose-50 border border-rose-200 space-y-2">
                  <p className="font-bold text-[#C92A2A]">File Warranty Claim</p>
                  <textarea
                    required
                    rows={2}
                    placeholder="Describe recurring defect or symptom..."
                    value={claimDraft.issueDescription}
                    onChange={(e) => setClaimDraft({ ...claimDraft, issueDescription: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-rose-200 bg-white"
                  />
                  <div className="flex gap-2">
                    <button type="submit" className="px-4 py-1.5 rounded-xl bg-[#C92A2A] text-white font-bold">Submit Claim</button>
                    <button type="button" onClick={() => setClaimDraft({ warrantyId: '', issueDescription: '' })} className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white font-bold">Cancel</button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
