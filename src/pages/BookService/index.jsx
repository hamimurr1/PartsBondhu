import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import {
  Calendar, Car, Wrench, Camera, ShieldCheck, ArrowRight, Upload, Trash2, Building2, UserCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useMarketplace } from '../../context/MarketplaceContext';
import { marketplaceApi } from '../../services/marketplaceApi';

const TIME_SLOTS = [
  '09:30 AM',
  '11:00 AM',
  '01:00 PM',
  '03:00 PM',
  '05:00 PM',
  '07:00 PM',
];

export default function BookServicePage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, isLoggedIn, authSource, showToast } = useAuth();
  const { formatPrice } = useMarketplace();

  const initialType = searchParams.get('providerType') === 'mechanic' ? 'mechanic' : 'garage';
  const initialGarageId = searchParams.get('garageId') || '';
  const initialMechanicId = searchParams.get('mechanicId') || '';
  const initialServiceId = searchParams.get('serviceId') || '';
  const initialSkillId = searchParams.get('skillId') || '';

  const [providerType, setProviderType] = useState(initialType);
  const [garages, setGarages] = useState([]);
  const [mechanics, setMechanics] = useState([]);
  const [savedVehicles, setSavedVehicles] = useState([]);

  const [selectedGarageId, setSelectedGarageId] = useState(initialGarageId);
  const [selectedMechanicId, setSelectedMechanicId] = useState(initialMechanicId);
  const [garageServiceId, setGarageServiceId] = useState(initialServiceId);
  const [mechanicSkillId, setMechanicSkillId] = useState(initialSkillId);
  const [customServiceName, setCustomServiceName] = useState('');

  const [vehicleMode, setVehicleMode] = useState('saved'); // 'saved' | 'manual'
  const [selectedVehicleId, setSelectedVehicleId] = useState('');
  const [manualVehicle, setManualVehicle] = useState({
    vehicleType: 'motorcycles',
    vehicleBrand: '',
    vehicleModel: '',
    vehicleYear: '2020',
    vehicleRegNo: '',
  });

  const [preferredDate, setPreferredDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split('T')[0];
  });
  const [preferredTimeSlot, setPreferredTimeSlot] = useState(TIME_SLOTS[1]);
  const [serviceLocation, setServiceLocation] = useState(user?.location || 'Dhaka');
  const [problemDescription, setProblemDescription] = useState('');
  const [photoFiles, setPhotoFiles] = useState([]);
  const [photoPreviews, setPhotoPreviews] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    Promise.allSettled([marketplaceApi.getGarages(), marketplaceApi.getMechanics()]).then(([gRes, mRes]) => {
      if (gRes.status === 'fulfilled') {
        const list = gRes.value?.data?.garages || [];
        setGarages(list);
        if (!selectedGarageId && list[0]) setSelectedGarageId(list[0].id);
      }
      if (mRes.status === 'fulfilled') {
        const list = mRes.value?.data?.mechanics || [];
        setMechanics(list);
        if (!selectedMechanicId && list[0]) setSelectedMechanicId(list[0].id);
      }
    });
  }, []);

  useEffect(() => {
    if (!isLoggedIn || authSource !== 'api') return;
    marketplaceApi.getCustomerVehicles()
      .then((res) => {
        const list = res?.data?.vehicles || [];
        setSavedVehicles(list);
        if (list.length > 0) {
          const def = list.find((v) => v.isDefault) || list[0];
          setSelectedVehicleId(def.id);
          setVehicleMode('saved');
        } else {
          setVehicleMode('manual');
        }
      })
      .catch(() => setVehicleMode('manual'));
  }, [isLoggedIn, authSource]);

  const activeGarage = garages.find((g) => g.id === selectedGarageId) || null;
  const activeMechanic = mechanics.find((m) => m.id === selectedMechanicId) || null;

  const handlePhotoSelect = (e) => {
    const picked = Array.from(e.target.files || []).slice(0, 4);
    photoPreviews.forEach((u) => URL.revokeObjectURL(u));
    setPhotoFiles(picked);
    setPhotoPreviews(picked.map((f) => URL.createObjectURL(f)));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isLoggedIn || authSource !== 'api') {
      showToast('Please sign in with your PartsBondhu account to submit a booking.', 'error');
      navigate('/login?redirect=/book-service');
      return;
    }

    if (vehicleMode === 'manual' && (!manualVehicle.vehicleBrand.trim() || !manualVehicle.vehicleModel.trim())) {
      showToast('Please enter your vehicle brand and model.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('providerType', providerType);
      if (providerType === 'garage') {
        fd.append('garageId', selectedGarageId);
        if (garageServiceId) fd.append('garageServiceId', garageServiceId);
      } else {
        fd.append('mechanicId', selectedMechanicId);
        if (mechanicSkillId) fd.append('mechanicSkillId', mechanicSkillId);
      }
      if (customServiceName.trim()) fd.append('serviceName', customServiceName.trim());

      if (vehicleMode === 'saved' && selectedVehicleId) {
        fd.append('customerVehicleId', selectedVehicleId);
      } else {
        fd.append('vehicleType', manualVehicle.vehicleType);
        fd.append('vehicleBrand', manualVehicle.vehicleBrand.trim());
        fd.append('vehicleModel', manualVehicle.vehicleModel.trim());
        if (manualVehicle.vehicleYear) fd.append('vehicleYear', manualVehicle.vehicleYear);
        if (manualVehicle.vehicleRegNo) fd.append('vehicleRegNo', manualVehicle.vehicleRegNo);
      }

      fd.append('preferredDate', preferredDate);
      fd.append('preferredTimeSlot', preferredTimeSlot);
      fd.append('serviceLocation', serviceLocation);
      fd.append('problemDescription', problemDescription);
      photoFiles.forEach((f) => fd.append('photos', f));

      await marketplaceApi.createServiceBooking(fd);
      showToast('Service booking submitted! Track updates from your Customer Dashboard.');
      navigate('/customer-dashboard?tab=bookings');
    } catch (err) {
      showToast(err.message || 'Unable to submit booking request.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-[#F3F5F8] min-h-screen py-10">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="bg-[#14213D] text-white rounded-3xl p-6 sm:p-8 border border-[#AEBBCB]/20 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#C5A46D]">
              <ShieldCheck className="w-3.5 h-3.5" /> PartsBondhu Service Scheduling
            </span>
            <h1 className="font-heading font-bold text-2xl sm:text-3xl mt-1">
              Book a Verified Garage or Mechanic
            </h1>
            <p className="text-xs text-[#AEBBCB] mt-1">
              Request an appointment slot, attach vehicle details or problem photos, and receive instant confirmation notifications.
            </p>
          </div>
          {!isLoggedIn && (
            <Link to="/login?redirect=/book-service" className="px-4 py-2 rounded-xl bg-[#C92A2A] text-white text-xs font-bold shrink-0">
              Sign In to Book
            </Link>
          )}
        </div>

        <form onSubmit={handleSubmit} className="bg-white rounded-3xl p-6 sm:p-8 border border-[#AEBBCB]/35 shadow-sm space-y-6">
          {/* Step 1: Choose Provider */}
          <div className="space-y-4">
            <h2 className="font-heading font-bold text-base text-[#14213D] flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-[#14213D] text-white text-xs flex items-center justify-center">1</span>
              Select Garage Workshop or Specialist Mechanic
            </h2>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <button
                type="button"
                onClick={() => setProviderType('garage')}
                className={`p-3.5 rounded-2xl border font-bold flex items-center justify-center gap-2 transition-all ${
                  providerType === 'garage'
                    ? 'border-[#C92A2A] bg-red-50 text-[#14213D] ring-2 ring-[#C92A2A]/20'
                    : 'border-slate-200 text-slate-600'
                }`}
              >
                <Building2 className="w-4 h-4 text-[#C92A2A]" /> Verified Garage Workshop
              </button>
              <button
                type="button"
                onClick={() => setProviderType('mechanic')}
                className={`p-3.5 rounded-2xl border font-bold flex items-center justify-center gap-2 transition-all ${
                  providerType === 'mechanic'
                    ? 'border-[#C92A2A] bg-red-50 text-[#14213D] ring-2 ring-[#C92A2A]/20'
                    : 'border-slate-200 text-slate-600'
                }`}
              >
                <UserCheck className="w-4 h-4 text-[#C92A2A]" /> Individual / Mobile Mechanic
              </button>
            </div>

            {providerType === 'garage' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-bold text-slate-600 mb-1">Garage *</label>
                  <select
                    required
                    value={selectedGarageId}
                    onChange={(e) => { setSelectedGarageId(e.target.value); setGarageServiceId(''); }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="">Choose Verified Garage...</option>
                    {garages.map((g) => (
                      <option key={g.id} value={g.id}>{g.name} — {g.area}, {g.city}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-600 mb-1">Garage Service Package</label>
                  <select
                    value={garageServiceId}
                    onChange={(e) => setGarageServiceId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="">Custom Inspection / General Repair</option>
                    {(activeGarage?.services || []).map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.serviceName} ({s.pricingType === 'quotation' ? 'Quote' : formatPrice(s.price)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-bold text-slate-600 mb-1">Mechanic *</label>
                  <select
                    required
                    value={selectedMechanicId}
                    onChange={(e) => { setSelectedMechanicId(e.target.value); setMechanicSkillId(''); }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="">Choose Verified Mechanic...</option>
                    {mechanics.map((m) => (
                      <option key={m.id} value={m.id}>{m.fullName} — {m.area}, {m.city}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-600 mb-1">Specialty / Service</label>
                  <select
                    value={mechanicSkillId}
                    onChange={(e) => setMechanicSkillId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="">General Troubleshooting / Custom Issue</option>
                    {(activeMechanic?.skills || []).map((sk) => (
                      <option key={sk.id} value={sk.id}>
                        {sk.skillName} ({sk.pricingType === 'quotation' ? 'Quote' : formatPrice(sk.baseFee)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {((providerType === 'garage' && !garageServiceId) || (providerType === 'mechanic' && !mechanicSkillId)) && (
              <input
                type="text"
                value={customServiceName}
                onChange={(e) => setCustomServiceName(e.target.value)}
                placeholder="Optional custom service title (e.g. Clutch Cable & Brake Bleed)"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs"
              />
            )}
          </div>

          {/* Step 2: Vehicle Details */}
          <div className="space-y-4 pt-4 border-t border-slate-100">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h2 className="font-heading font-bold text-base text-[#14213D] flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-[#14213D] text-white text-xs flex items-center justify-center">2</span>
                Vehicle Details
              </h2>
              {savedVehicles.length > 0 && (
                <div className="flex gap-2 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setVehicleMode('saved')}
                    className={`px-3 py-1 rounded-lg border ${vehicleMode === 'saved' ? 'bg-[#14213D] text-white border-[#14213D]' : 'border-slate-200 text-slate-600'}`}
                  >
                    Saved Vehicle ({savedVehicles.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setVehicleMode('manual')}
                    className={`px-3 py-1 rounded-lg border ${vehicleMode === 'manual' ? 'bg-[#14213D] text-white border-[#14213D]' : 'border-slate-200 text-slate-600'}`}
                  >
                    Enter Manually
                  </button>
                </div>
              )}
            </div>

            {vehicleMode === 'saved' && savedVehicles.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {savedVehicles.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSelectedVehicleId(v.id)}
                    className={`p-3.5 rounded-2xl border text-left transition-all ${
                      selectedVehicleId === v.id
                        ? 'border-[#C92A2A] bg-red-50/50 ring-2 ring-[#C92A2A]/20'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-bold text-[#14213D]">
                      <span className="flex items-center gap-1.5"><Car className="w-3.5 h-3.5 text-[#C92A2A]" /> {v.brandName} {v.modelName}</span>
                      <span className="text-[10px] text-slate-500">{v.vehicleYear}</span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">{v.registrationNo || v.fuelType}</p>
                  </button>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                <select
                  value={manualVehicle.vehicleType}
                  onChange={(e) => setManualVehicle({ ...manualVehicle, vehicleType: e.target.value })}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white"
                >
                  <option value="motorcycles">Motorcycle / Scooter</option>
                  <option value="cars">Car / Sedan / SUV</option>
                  <option value="commercial">Truck / Pickup / Van</option>
                  <option value="tractors">Tractor / Agri Vehicle</option>
                  <option value="power_tillers">Power Tiller / Industrial</option>
                </select>
                <input
                  required
                  placeholder="Vehicle Brand * (e.g. Yamaha, Toyota)"
                  value={manualVehicle.vehicleBrand}
                  onChange={(e) => setManualVehicle({ ...manualVehicle, vehicleBrand: e.target.value })}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200"
                />
                <input
                  required
                  placeholder="Model * (e.g. FZ-S V3, Axio)"
                  value={manualVehicle.vehicleModel}
                  onChange={(e) => setManualVehicle({ ...manualVehicle, vehicleModel: e.target.value })}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200"
                />
                <input
                  type="number"
                  placeholder="Model Year (e.g. 2019)"
                  value={manualVehicle.vehicleYear}
                  onChange={(e) => setManualVehicle({ ...manualVehicle, vehicleYear: e.target.value })}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200"
                />
                <input
                  placeholder="Registration No. (Optional)"
                  value={manualVehicle.vehicleRegNo}
                  onChange={(e) => setManualVehicle({ ...manualVehicle, vehicleRegNo: e.target.value })}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 sm:col-span-2"
                />
              </div>
            )}
          </div>

          {/* Step 3: Schedule, Problem & Photos */}
          <div className="space-y-4 pt-4 border-t border-slate-100">
            <h2 className="font-heading font-bold text-base text-[#14213D] flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-[#14213D] text-white text-xs flex items-center justify-center">3</span>
              Schedule &amp; Issue Description
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block font-bold text-slate-600 mb-1">Preferred Date *</label>
                <input
                  type="date"
                  required
                  min={new Date().toISOString().split('T')[0]}
                  value={preferredDate}
                  onChange={(e) => setPreferredDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 mb-1">Preferred Time Slot *</label>
                <select
                  value={preferredTimeSlot}
                  onChange={(e) => setPreferredTimeSlot(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white"
                >
                  {TIME_SLOTS.map((slot) => (
                    <option key={slot} value={slot}>{slot}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-600 mb-1">Service Location / Area</label>
                <input
                  type="text"
                  value={serviceLocation}
                  onChange={(e) => setServiceLocation(e.target.value)}
                  placeholder="e.g. Mirpur 10, Dhaka"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200"
                />
              </div>
            </div>

            <textarea
              required
              minLength={8}
              rows={3}
              value={problemDescription}
              onChange={(e) => setProblemDescription(e.target.value)}
              placeholder="Describe symptoms clearly (e.g., grinding sound on front brake, engine stalling in traffic, AC blowing warm air)..."
              className="w-full px-4 py-3 rounded-2xl border border-slate-200 text-xs focus:outline-none focus:border-[#14213D]"
            />

            <div className="p-4 rounded-2xl bg-[#F3F5F8] border border-slate-200 space-y-2">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="text-xs font-bold text-[#14213D] flex items-center gap-1.5">
                  <Camera className="w-4 h-4 text-[#C92A2A]" /> Optional Problem Photos (Up to 4 JPG/PNG/WebP images)
                </span>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-xs font-bold text-[#14213D] cursor-pointer hover:bg-slate-50">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Choose Photos</span>
                  <input type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={handlePhotoSelect} className="hidden" />
                </label>
              </div>
              {photoPreviews.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-2">
                  {photoPreviews.map((url, idx) => (
                    <div key={url} className="relative w-16 h-16 rounded-xl overflow-hidden border border-slate-200">
                      <img src={url} alt={`Issue ${idx + 1}`} className="w-full h-full object-cover" />
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => { setPhotoFiles([]); setPhotoPreviews([]); }}
                    className="text-[11px] font-bold text-rose-600 flex items-center gap-1 px-2"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Clear
                  </button>
                </div>
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 rounded-2xl bg-[#C92A2A] hover:bg-[#A91F1F] disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors shadow-lg"
          >
            <Calendar className="w-4 h-4" />
            <span>{submitting ? 'Submitting Booking Request...' : 'Submit Service Booking Request'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
