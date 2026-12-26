import React, { useState, useEffect } from 'react';
import { X, Upload, CheckCircle, AlertCircle, Plus, Trash2, Edit3, Clock, Image as ImageIcon } from 'lucide-react';
import { STATUS_PILL, formatRecordDate } from './DbFilterToolbar';

/**
 * View Record Details Modal showing complete record metadata + recent audit activity + Edit button.
 */
export function RecordDetailModal({ detailState, onClose, onStartEdit, formatPrice }) {
  if (!detailState) return null;
  const { type, data, audit = [] } = detailState;

  const title =
    type === 'product'
      ? data.name
      : type === 'garage'
        ? data.name
        : type === 'mechanic'
          ? data.fullName
          : data.name || data.shopName || data.id;

  const imgSrc =
    data.primaryImage || data.logoUrl || data.profilePhotoUrl || data.imageUrl || data.avatar;

  return (
    <div className="fixed inset-0 z-50 bg-[#14213D]/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 text-xs shadow-2xl border border-slate-200">
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-3">
            {imgSrc && (
              <img src={imgSrc} alt={title} className="w-16 h-16 rounded-2xl object-cover border border-slate-200 shrink-0" />
            )}
            <div>
              <span className="text-[10px] font-bold uppercase text-[#C92A2A] tracking-wider">{type} Record Details</span>
              <h3 className="font-heading font-bold text-lg text-[#14213D]">{title}</h3>
              <span className="font-mono text-[11px] text-slate-400">ID: {data.id}</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {onStartEdit && (
              <button
                type="button"
                onClick={onStartEdit}
                className="px-3.5 py-2 rounded-xl bg-[#C92A2A] hover:bg-[#A91F1F] text-white font-bold inline-flex items-center gap-1.5"
              >
                <Edit3 className="w-3.5 h-3.5" /> Edit Record
              </button>
            )}
            <button type="button" onClick={onClose} className="p-2 rounded-xl hover:bg-slate-100 text-slate-500">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {type === 'product' && (
            <>
              <div className="p-3 rounded-2xl bg-[#F3F5F8] space-y-1">
                <span className="text-[10px] font-bold uppercase text-slate-400">Catalog &amp; Price</span>
                <p><strong>Category:</strong> {data.categoryName}</p>
                <p><strong>Brand:</strong> {data.brandName}</p>
                <p><strong>Price:</strong> {formatPrice(data.price)} • <strong>Stock:</strong> {data.stockCount} pcs</p>
                <p><strong>Part No:</strong> {data.partNumber || '—'}</p>
              </div>
              <div className="p-3 rounded-2xl bg-[#F3F5F8] space-y-1">
                <span className="text-[10px] font-bold uppercase text-slate-400">Owner &amp; Status</span>
                <p><strong>Merchant/Owner:</strong> {data.ownerName || '—'}</p>
                <p><strong>Owner Email:</strong> {data.ownerEmail || '—'}</p>
                <p><strong>Approval:</strong> <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${STATUS_PILL[data.approvalStatus] || ''}`}>{data.approvalStatus}</span></p>
                <p><strong>Updated:</strong> {formatRecordDate(data.updatedAt)}</p>
              </div>
              {data.description && (
                <div className="sm:col-span-2 p-3 rounded-2xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Description</span>
                  <p className="text-slate-700 leading-relaxed">{data.description}</p>
                </div>
              )}
              {data.compatibility?.length > 0 && (
                <div className="sm:col-span-2 p-3 rounded-2xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1.5">Compatible Vehicles ({data.compatibility.length})</span>
                  <div className="flex flex-wrap gap-1.5">
                    {data.compatibility.map((c, idx) => (
                      <span key={idx} className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 font-semibold">
                        {c.brandName} {c.modelName} ({c.yearFrom || 'All'}–{c.yearTo || 'Now'})
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {type === 'garage' && (
            <>
              <div className="p-3 rounded-2xl bg-[#F3F5F8] space-y-1">
                <span className="text-[10px] font-bold uppercase text-slate-400">Workshop &amp; Location</span>
                <p><strong>Address:</strong> {data.address}</p>
                <p><strong>City / Area:</strong> {data.city} — {data.area}</p>
                <p><strong>Coordinates:</strong> {data.latitude ?? '—'}, {data.longitude ?? '—'}</p>
                <p><strong>Hours:</strong> {data.openingHours || '—'}</p>
              </div>
              <div className="p-3 rounded-2xl bg-[#F3F5F8] space-y-1">
                <span className="text-[10px] font-bold uppercase text-slate-400">Owner &amp; Verification</span>
                <p><strong>Owner:</strong> {data.ownerName} ({data.ownerEmail})</p>
                <p><strong>Contact Phone:</strong> {data.contactPhone}</p>
                <p><strong>Verification:</strong> <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${STATUS_PILL[data.verificationStatus] || ''}`}>{data.verificationStatus}</span></p>
                <p><strong>Updated:</strong> {formatRecordDate(data.updatedAt)}</p>
              </div>
              {data.services?.length > 0 && (
                <div className="sm:col-span-2 p-3 rounded-2xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1.5">Garage Services ({data.services.length})</span>
                  <div className="flex flex-wrap gap-1.5">
                    {data.services.map((s) => (
                      <span key={s.id} className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 font-semibold">
                        {s.serviceName} {s.price ? `(${formatPrice(s.price)})` : ''}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {type === 'mechanic' && (
            <>
              <div className="p-3 rounded-2xl bg-[#F3F5F8] space-y-1">
                <span className="text-[10px] font-bold uppercase text-slate-400">Technician Profile</span>
                <p><strong>Account:</strong> {data.accountName} ({data.accountEmail})</p>
                <p><strong>Garage:</strong> {data.associatedGarageName || 'Independent'}</p>
                <p><strong>Location:</strong> {data.area}, {data.city}</p>
                <p><strong>Experience:</strong> {data.experienceYears} years</p>
              </div>
              <div className="p-3 rounded-2xl bg-[#F3F5F8] space-y-1">
                <span className="text-[10px] font-bold uppercase text-slate-400">Availability &amp; Verification</span>
                <p><strong>Phone:</strong> {data.phone}</p>
                <p><strong>Availability:</strong> {data.isAvailable ? 'Available' : 'Unavailable'}</p>
                <p><strong>Verification:</strong> <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${STATUS_PILL[data.verificationStatus] || ''}`}>{data.verificationStatus}</span></p>
                <p><strong>Updated:</strong> {formatRecordDate(data.updatedAt)}</p>
              </div>
              {data.skills?.length > 0 && (
                <div className="sm:col-span-2 p-3 rounded-2xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1.5">Technical Skills</span>
                  <div className="flex flex-wrap gap-1.5">
                    {data.skills.map((s) => (
                      <span key={s.id} className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 font-semibold">
                        {s.skillName} ({s.proficiencyLevel})
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        <div className="space-y-2 pt-2 border-t border-slate-100">
          <h4 className="font-bold text-[#14213D] flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[#C92A2A]" /> Recent Immutable Activity ({audit.length})
          </h4>
          {audit.length === 0 ? (
            <p className="text-slate-400">No edit history recorded for this item yet.</p>
          ) : (
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {audit.map((a) => (
                <div key={a.id} className="p-2.5 rounded-xl bg-[#F3F5F8] border border-slate-200 flex flex-wrap justify-between gap-2">
                  <div>
                    <span className="font-bold text-[#14213D]">{a.action}</span> by <strong>{a.actorName || a.actorEmail || 'Super Admin'}</strong>
                    {a.details?.newValues && (
                      <span className="block text-[11px] text-slate-500">
                        Updated: {Object.keys(a.details.newValues).join(', ')}
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] text-slate-400">{formatRecordDate(a.createdAt)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function buildInitialFormState(editState) {
  if (!editState?.data) return { form: {}, compatList: [], servicesList: [] };
  const { type, data } = editState;
  if (type === 'product') {
    return {
      form: {
        name: data.name || '',
        description: data.description || '',
        brandId: data.brandId || '',
        categoryId: data.categoryId || '',
        price: String(data.price ?? 0),
        stockCount: String(data.stockCount ?? 0),
        approvalStatus: data.approvalStatus || 'pending',
        status: data.status || 'active',
      },
      compatList: Array.isArray(data.compatibility) ? data.compatibility.map((c) => ({ ...c })) : [],
      servicesList: [],
    };
  }
  if (type === 'garage') {
    return {
      form: {
        name: data.name || '',
        ownerName: data.ownerName || '',
        ownerPhone: data.ownerPhone || '',
        contactPhone: data.contactPhone || '',
        contactEmail: data.contactEmail || '',
        address: data.address || '',
        city: data.city || '',
        area: data.area || '',
        latitude: String(data.latitude ?? ''),
        longitude: String(data.longitude ?? ''),
        openingHours: data.openingHours || '',
        verificationStatus: data.verificationStatus || 'pending',
        verificationNotes: data.verificationNotes || '',
        isActive: Boolean(data.isActive),
      },
      compatList: [],
      servicesList: Array.isArray(data.services) ? data.services.map((s) => ({ ...s })) : [],
    };
  }
  if (type === 'mechanic') {
    return {
      form: {
        fullName: data.fullName || '',
        headline: data.headline || '',
        bio: data.bio || '',
        phone: data.phone || '',
        city: data.city || '',
        area: data.area || '',
        experienceYears: String(data.experienceYears ?? 0),
        isAvailable: Boolean(data.isAvailable),
        verificationStatus: data.verificationStatus || 'pending',
        verificationNotes: data.verificationNotes || '',
        associatedGarageId: data.associatedGarageId || '',
        skillsText: (data.skills || []).map((s) => s.skillName).join(', '),
        supportedBrands: (data.supportedBrands || []).join(', '),
      },
      compatList: [],
      servicesList: [],
    };
  }
  return {
    form: {
      shopName: data.shopName || '',
      city: data.city || '',
      specialty: data.specialty || '',
      approvalStatus: data.approvalStatus || 'pending',
    },
    compatList: [],
    servicesList: [],
  };
}

/**
 * Shared Edit & Confirmation Modal for Product, Garage, Mechanic, and Merchant records.
 * Includes real JPG/image preview before saving and change confirmation summary.
 */
export function RecordEditModal({ editState, meta, onClose, onSave, saving }) {
  if (!editState) return null;
  return (
    <RecordEditModalInner
      key={`${editState.type}-${editState.data?.id}`}
      editState={editState}
      meta={meta}
      onClose={onClose}
      onSave={onSave}
      saving={saving}
    />
  );
}

function RecordEditModalInner({ editState, meta, onClose, onSave, saving }) {
  const init = buildInitialFormState(editState);
  const [form, setForm] = useState(init.form);
  const [compatList, setCompatList] = useState(init.compatList);
  const [servicesList, setServicesList] = useState(init.servicesList);
  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [confirmStep, setConfirmStep] = useState(false);
  const [validationError, setValidationError] = useState('');

  useEffect(() => {
    const next = buildInitialFormState(editState);
    setImageFile(null);
    setPreviewUrl('');
    setConfirmStep(false);
    setValidationError('');
    setForm(next.form);
    setCompatList(next.compatList);
    setServicesList(next.servicesList);
  }, [editState]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  if (!editState) return null;
  const { type, data } = editState;
  const currentImage = data.primaryImage || data.logoUrl || data.profilePhotoUrl || data.imageUrl || null;

  const handleImagePick = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setValidationError('');

    if (type === 'product' && !/^image\/(jpeg|jpg)$/i.test(file.type) && !/\.jpe?g$/i.test(file.name)) {
      setValidationError('Product image uploads must be JPG or JPEG format.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setValidationError('Uploaded image must be smaller than 5 MB.');
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setImageFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleCancelImage = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setImageFile(null);
    setPreviewUrl('');
  };

  const buildChangesSummary = () => {
    const diffs = [];
    if (type === 'product') {
      if (form.name !== data.name) diffs.push(`Product Name: "${data.name}" -> "${form.name}"`);
      if (Number(form.price) !== Number(data.price)) diffs.push(`Price: ৳${data.price} -> ৳${form.price}`);
      if (Number(form.stockCount) !== Number(data.stockCount)) diffs.push(`Stock: ${data.stockCount} -> ${form.stockCount}`);
      if (form.categoryId !== data.categoryId) diffs.push(`Category updated`);
      if (form.brandId !== data.brandId) diffs.push(`Brand updated`);
      if (form.approvalStatus !== data.approvalStatus) diffs.push(`Approval: ${data.approvalStatus} -> ${form.approvalStatus}`);
      if (imageFile) diffs.push(`Product Image replaced (${imageFile.name})`);
    } else if (type === 'garage') {
      if (form.name !== data.name) diffs.push(`Garage Name: "${data.name}" -> "${form.name}"`);
      if (form.verificationStatus !== data.verificationStatus) diffs.push(`Verification: ${data.verificationStatus} -> ${form.verificationStatus}`);
      if (Boolean(form.isActive) !== Boolean(data.isActive)) diffs.push(`Active Status: ${data.isActive} -> ${form.isActive}`);
      if (form.address !== data.address || form.city !== data.city) diffs.push(`Location/Address updated`);
      if (imageFile) diffs.push(`Garage Image replaced (${imageFile.name})`);
    } else if (type === 'mechanic') {
      if (form.fullName !== data.fullName) diffs.push(`Name: "${data.fullName}" -> "${form.fullName}"`);
      if (Number(form.experienceYears) !== Number(data.experienceYears)) diffs.push(`Experience: ${data.experienceYears}y -> ${form.experienceYears}y`);
      if (form.verificationStatus !== data.verificationStatus) diffs.push(`Verification: ${data.verificationStatus} -> ${form.verificationStatus}`);
      if (Boolean(form.isAvailable) !== Boolean(data.isAvailable)) diffs.push(`Availability updated`);
      if (form.associatedGarageId !== (data.associatedGarageId || '')) diffs.push(`Associated Garage updated`);
      if (imageFile) diffs.push(`Profile Photo replaced (${imageFile.name})`);
    } else if (type === 'merchant') {
      if (form.shopName !== data.shopName) diffs.push(`Shop Name: "${data.shopName}" -> "${form.shopName}"`);
      if (form.approvalStatus !== data.approvalStatus) diffs.push(`Approval: ${data.approvalStatus} -> ${form.approvalStatus}`);
    }
    return diffs.length > 0 ? diffs : ['Updated details will be persisted and audit-logged.'];
  };

  const handleRequestConfirm = (e) => {
    e.preventDefault();
    setValidationError('');
    if (type === 'product' && (!form.name.trim() || Number(form.price) < 0 || Number(form.stockCount) < 0)) {
      setValidationError('Enter valid product name, non-negative price, and non-negative stock.');
      return;
    }
    if (type === 'garage' && !form.name.trim()) {
      setValidationError('Garage name is required.');
      return;
    }
    if (type === 'mechanic' && !form.fullName.trim()) {
      setValidationError('Mechanic full name is required.');
      return;
    }
    setConfirmStep(true);
  };

  const handleFinalSave = () => {
    if (type === 'merchant') {
      onSave(type, data.id, form);
      return;
    }
    const fd = new FormData();
    Object.entries(form).forEach(([k, v]) => {
      if (v !== undefined && v !== null) fd.append(k, String(v));
    });
    if (type === 'product') fd.append('compatibility', JSON.stringify(compatList));
    if (type === 'garage') fd.append('services', JSON.stringify(servicesList));
    if (imageFile) fd.append('image', imageFile);
    onSave(type, data.id, fd);
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#14213D]/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 text-xs shadow-2xl border border-slate-200">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <span className="text-[10px] font-bold uppercase text-[#C92A2A]">Database Record Editor • {type}</span>
            <h3 className="font-heading font-bold text-lg text-[#14213D]">
              {data.name || data.fullName || data.shopName}
            </h3>
            <span className="font-mono text-[10px] text-slate-400">Record ID: {data.id}</span>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-xl hover:bg-slate-100 text-slate-500">
            <X className="w-4 h-4" />
          </button>
        </div>

        {validationError && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{validationError}</span>
          </div>
        )}

        {confirmStep ? (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-2">
              <p className="font-bold text-amber-950 flex items-center gap-1.5">
                <CheckCircle className="w-4 h-4 text-amber-700" />
                Confirm Database Changes (Will Be Permanently Audit-Logged)
              </p>
              <ul className="list-disc pl-5 space-y-1 text-amber-900">
                {buildChangesSummary().map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => setConfirmStep(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 font-bold"
              >
                Back to Edit
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleFinalSave}
                className="px-5 py-2 rounded-xl bg-[#C92A2A] hover:bg-[#A91F1F] text-white font-bold disabled:opacity-50"
              >
                {saving ? 'Saving to Database...' : 'Confirm & Save Changes'}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleRequestConfirm} className="space-y-4">
            {/* Image Replacement Section */}
            {type !== 'merchant' && (
              <div className="p-4 rounded-2xl bg-[#F3F5F8] border border-slate-200 space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="font-bold text-[#14213D] flex items-center gap-1.5">
                    <ImageIcon className="w-4 h-4 text-[#C92A2A]" />
                    {type === 'product' ? 'Product Image (JPG / JPEG Only)' : 'Profile / Workshop Image'}
                  </span>
                  <div className="flex items-center gap-2">
                    <label className="px-3 py-1.5 rounded-xl bg-[#14213D] text-white font-bold cursor-pointer inline-flex items-center gap-1.5 hover:bg-[#252D3A]">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload {type === 'product' ? 'JPG/JPEG' : 'Image'}</span>
                      <input
                        type="file"
                        accept={type === 'product' ? '.jpg,.jpeg,image/jpeg' : 'image/jpeg,image/jpg,image/png,image/webp'}
                        onChange={handleImagePick}
                        className="hidden"
                      />
                    </label>
                    {imageFile && (
                      <button
                        type="button"
                        onClick={handleCancelImage}
                        className="px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 font-bold"
                      >
                        Remove New Image
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-2.5 rounded-xl bg-white border border-slate-200 flex items-center gap-3">
                    {currentImage ? (
                      <img src={currentImage} alt="Current" className="w-16 h-16 rounded-xl object-cover shrink-0 border border-slate-200" />
                    ) : (
                      <div className="w-16 h-16 rounded-xl bg-slate-100 flex items-center justify-center text-slate-400">None</div>
                    )}
                    <div className="min-w-0">
                      <span className="text-[10px] font-bold uppercase text-slate-400 block">Current Saved Image</span>
                      <span className="font-mono text-[10px] text-slate-600 block truncate">{currentImage || 'No image'}</span>
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white border border-dashed border-sky-300 flex items-center gap-3">
                    {previewUrl ? (
                      <img src={previewUrl} alt="New preview" className="w-16 h-16 rounded-xl object-cover shrink-0 border border-sky-300" />
                    ) : (
                      <div className="w-16 h-16 rounded-xl bg-slate-50 flex items-center justify-center text-[10px] text-slate-400 text-center px-1">
                        Preview
                      </div>
                    )}
                    <div className="min-w-0">
                      <span className="text-[10px] font-bold uppercase text-sky-700 block">Replacement Preview</span>
                      <span className="text-[11px] text-slate-600 block truncate">{imageFile ? imageFile.name : 'Existing image will be kept'}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* PRODUCT FIELDS */}
            {type === 'product' && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block sm:col-span-2">
                    <span className="font-bold text-slate-700 block mb-1">Product Name *</span>
                    <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                  </label>
                  <label className="block">
                    <span className="font-bold text-slate-700 block mb-1">Category *</span>
                    <select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
                      {(meta.categories || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </label>
                  <label className="block">
                    <span className="font-bold text-slate-700 block mb-1">Brand *</span>
                    <select value={form.brandId} onChange={(e) => setForm({ ...form, brandId: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
                      {(meta.brands || []).map((b) => <option key={b.id} value={b.id}>{b.name} ({b.machineCategoryId})</option>)}
                    </select>
                  </label>
                  <label className="block">
                    <span className="font-bold text-slate-700 block mb-1">Price (BDT) *</span>
                    <input type="number" min="0" step="1" required value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                  </label>
                  <label className="block">
                    <span className="font-bold text-slate-700 block mb-1">Available Stock *</span>
                    <input type="number" min="0" step="1" required value={form.stockCount} onChange={(e) => setForm({ ...form, stockCount: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                  </label>
                  <label className="block">
                    <span className="font-bold text-slate-700 block mb-1">Approval Status</span>
                    <select value={form.approvalStatus} onChange={(e) => setForm({ ...form, approvalStatus: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
                      <option value="pending">Pending</option>
                      <option value="approved">Approved</option>
                      <option value="rejected">Rejected</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="font-bold text-slate-700 block mb-1">Listing Status</span>
                    <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
                      <option value="active">Active</option>
                      <option value="draft">Draft</option>
                      <option value="archived">Archived</option>
                    </select>
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="font-bold text-slate-700 block mb-1">Description</span>
                    <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                  </label>
                </div>

                {/* Vehicle Compatibility Editor */}
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#14213D]">Vehicle Compatibility ({compatList.length})</span>
                    <button
                      type="button"
                      onClick={() => setCompatList([...compatList, { brandName: 'Toyota', modelName: 'Axio', yearFrom: 2012, yearTo: 2022, fitmentNotes: '' }])}
                      className="px-2.5 py-1 rounded-lg bg-[#14213D] text-white font-bold inline-flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" /> Add Vehicle
                    </button>
                  </div>
                  {compatList.map((c, idx) => (
                    <div key={idx} className="grid grid-cols-2 sm:grid-cols-6 gap-1.5 items-center">
                      <input placeholder="Brand" value={c.brandName} onChange={(e) => setCompatList(compatList.map((r, i) => (i === idx ? { ...r, brandName: e.target.value } : r)))} className="px-2 py-1.5 rounded-lg border border-slate-200 bg-white" />
                      <input placeholder="Model" value={c.modelName} onChange={(e) => setCompatList(compatList.map((r, i) => (i === idx ? { ...r, modelName: e.target.value } : r)))} className="px-2 py-1.5 rounded-lg border border-slate-200 bg-white" />
                      <input type="number" placeholder="From" value={c.yearFrom || ''} onChange={(e) => setCompatList(compatList.map((r, i) => (i === idx ? { ...r, yearFrom: e.target.value } : r)))} className="px-2 py-1.5 rounded-lg border border-slate-200 bg-white" />
                      <input type="number" placeholder="To" value={c.yearTo || ''} onChange={(e) => setCompatList(compatList.map((r, i) => (i === idx ? { ...r, yearTo: e.target.value } : r)))} className="px-2 py-1.5 rounded-lg border border-slate-200 bg-white" />
                      <input placeholder="Notes" value={c.fitmentNotes || ''} onChange={(e) => setCompatList(compatList.map((r, i) => (i === idx ? { ...r, fitmentNotes: e.target.value } : r)))} className="px-2 py-1.5 rounded-lg border border-slate-200 bg-white" />
                      <button type="button" onClick={() => setCompatList(compatList.filter((_, i) => i !== idx))} className="p-1.5 rounded-lg bg-rose-50 text-rose-600 justify-self-end">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* GARAGE FIELDS */}
            {type === 'garage' && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block sm:col-span-2">
                    <span className="font-bold text-slate-700 block mb-1">Garage Name *</span>
                    <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                  </label>
                  <label className="block">
                    <span className="font-bold text-slate-700 block mb-1">Owner Name</span>
                    <input value={form.ownerName} onChange={(e) => setForm({ ...form, ownerName: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                  </label>
                  <label className="block">
                    <span className="font-bold text-slate-700 block mb-1">Contact Phone</span>
                    <input value={form.contactPhone} onChange={(e) => setForm({ ...form, contactPhone: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                  </label>
                  <label className="block">
                    <span className="font-bold text-slate-700 block mb-1">City</span>
                    <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                  </label>
                  <label className="block">
                    <span className="font-bold text-slate-700 block mb-1">Area</span>
                    <input value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="font-bold text-slate-700 block mb-1">Street Address</span>
                    <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                  </label>
                  <label className="block">
                    <span className="font-bold text-slate-700 block mb-1">Latitude</span>
                    <input type="number" step="0.000001" value={form.latitude} onChange={(e) => setForm({ ...form, latitude: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                  </label>
                  <label className="block">
                    <span className="font-bold text-slate-700 block mb-1">Longitude</span>
                    <input type="number" step="0.000001" value={form.longitude} onChange={(e) => setForm({ ...form, longitude: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                  </label>
                  <label className="block">
                    <span className="font-bold text-slate-700 block mb-1">Opening Hours</span>
                    <input value={form.openingHours} onChange={(e) => setForm({ ...form, openingHours: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                  </label>
                  <label className="block">
                    <span className="font-bold text-slate-700 block mb-1">Verification Status</span>
                    <select value={form.verificationStatus} onChange={(e) => setForm({ ...form, verificationStatus: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
                      <option value="approved">Verified / Approved</option>
                      <option value="pending">Pending</option>
                      <option value="rejected">Rejected</option>
                      <option value="suspended">Suspended</option>
                    </select>
                  </label>
                  <label className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200 sm:col-span-2">
                    <span className="font-bold text-[#14213D]">Active in Public Discovery</span>
                    <input type="checkbox" checked={Boolean(form.isActive)} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
                  </label>
                </div>

                {/* Garage Services Quick Editor */}
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#14213D]">Services Offered ({servicesList.length})</span>
                    <button
                      type="button"
                      onClick={() => setServicesList([...servicesList, { serviceName: 'General Inspection', price: 1000, isAvailable: true }])}
                      className="px-2.5 py-1 rounded-lg bg-[#14213D] text-white font-bold inline-flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" /> Add Service
                    </button>
                  </div>
                  {servicesList.map((s, idx) => (
                    <div key={s.id || idx} className="grid grid-cols-1 sm:grid-cols-4 gap-1.5 items-center">
                      <input value={s.serviceName} onChange={(e) => setServicesList(servicesList.map((r, i) => (i === idx ? { ...r, serviceName: e.target.value } : r)))} className="sm:col-span-2 px-2 py-1.5 rounded-lg border border-slate-200 bg-white" />
                      <input type="number" value={s.price ?? ''} placeholder="BDT" onChange={(e) => setServicesList(servicesList.map((r, i) => (i === idx ? { ...r, price: e.target.value } : r)))} className="px-2 py-1.5 rounded-lg border border-slate-200 bg-white" />
                      <label className="flex items-center gap-1.5 px-2">
                        <input type="checkbox" checked={Boolean(s.isAvailable)} onChange={(e) => setServicesList(servicesList.map((r, i) => (i === idx ? { ...r, isAvailable: e.target.checked } : r)))} />
                        <span>Active</span>
                      </label>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* MECHANIC FIELDS */}
            {type === 'mechanic' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block sm:col-span-2">
                  <span className="font-bold text-slate-700 block mb-1">Full Name *</span>
                  <input required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                </label>
                <label className="block sm:col-span-2">
                  <span className="font-bold text-slate-700 block mb-1">Headline / Specialty</span>
                  <input value={form.headline} onChange={(e) => setForm({ ...form, headline: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                </label>
                <label className="block">
                  <span className="font-bold text-slate-700 block mb-1">Associated Garage</span>
                  <select value={form.associatedGarageId} onChange={(e) => setForm({ ...form, associatedGarageId: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
                    <option value="">Independent (No Garage)</option>
                    {(meta.garages || []).map((g) => <option key={g.id} value={g.id}>{g.name} ({g.city})</option>)}
                  </select>
                </label>
                <label className="block">
                  <span className="font-bold text-slate-700 block mb-1">Experience (Years)</span>
                  <input type="number" min="0" max="70" value={form.experienceYears} onChange={(e) => setForm({ ...form, experienceYears: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                </label>
                <label className="block">
                  <span className="font-bold text-slate-700 block mb-1">City</span>
                  <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                </label>
                <label className="block">
                  <span className="font-bold text-slate-700 block mb-1">Area</span>
                  <input value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                </label>
                <label className="block sm:col-span-2">
                  <span className="font-bold text-slate-700 block mb-1">Skills (comma-separated)</span>
                  <input value={form.skillsText} onChange={(e) => setForm({ ...form, skillsText: e.target.value })} placeholder="e.g. OBD-II EFI Scan, Hybrid Battery Check, Brake Overhaul" className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                </label>
                <label className="block">
                  <span className="font-bold text-slate-700 block mb-1">Verification Status</span>
                  <select value={form.verificationStatus} onChange={(e) => setForm({ ...form, verificationStatus: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
                    <option value="approved">Verified / Approved</option>
                    <option value="pending">Pending</option>
                    <option value="rejected">Rejected</option>
                    <option value="suspended">Suspended</option>
                  </select>
                </label>
                <label className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200 mt-5">
                  <span className="font-bold text-[#14213D]">Available for Bookings</span>
                  <input type="checkbox" checked={Boolean(form.isAvailable)} onChange={(e) => setForm({ ...form, isAvailable: e.target.checked })} />
                </label>
              </div>
            )}

            {/* MERCHANT FIELDS */}
            {type === 'merchant' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block sm:col-span-2">
                  <span className="font-bold text-slate-700 block mb-1">Shop Name *</span>
                  <input required value={form.shopName} onChange={(e) => setForm({ ...form, shopName: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                </label>
                <label className="block">
                  <span className="font-bold text-slate-700 block mb-1">City</span>
                  <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                </label>
                <label className="block">
                  <span className="font-bold text-slate-700 block mb-1">Approval Status</span>
                  <select value={form.approvalStatus} onChange={(e) => setForm({ ...form, approvalStatus: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
                    <option value="pending">Pending</option>
                    <option value="approved">Approved</option>
                    <option value="rejected">Rejected</option>
                  </select>
                </label>
                <label className="block sm:col-span-2">
                  <span className="font-bold text-slate-700 block mb-1">Specialty</span>
                  <input value={form.specialty} onChange={(e) => setForm({ ...form, specialty: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                </label>
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-slate-100">
              <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-slate-200 font-bold">
                Cancel
              </button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-[#14213D] hover:bg-[#252D3A] text-white font-bold">
                Review &amp; Confirm Changes
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
