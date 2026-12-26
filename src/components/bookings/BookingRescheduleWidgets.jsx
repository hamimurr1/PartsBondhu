import React, { useState } from 'react';
import { Calendar, Clock, AlertCircle, CheckCircle2, XCircle, History, ChevronDown, ChevronUp } from 'lucide-react';

export const BOOKING_TIME_SLOTS = [
  '09:30 AM',
  '11:00 AM',
  '01:00 PM',
  '03:00 PM',
  '05:00 PM',
  '07:00 PM',
];

export function getDhakaTodayDate() {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export function formatShortDate(val) {
  if (!val) return '';
  if (val instanceof Date) {
    if (Number.isNaN(val.getTime())) return '';
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(val);
  }
  const s = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  if (s.includes('T')) {
    const parsed = new Date(s);
    if (!Number.isNaN(parsed.getTime())) {
      return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(parsed);
    }
  }
  const match = s.match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : s.slice(0, 10);
}

/**
 * Displays consistent pending, accepted, and rejected reschedule summaries
 * tailored to Customer, Garage Owner, or Mechanic perspective.
 */
export function RescheduleStatusBanner({ booking, viewerRole = 'customer' }) {
  const info = booking?.rescheduleInfo;
  if (!info && booking?.status !== 'reschedule_requested') return null;

  const state = booking?.status === 'reschedule_requested' ? 'pending' : info?.state;
  if (!state) return null;

  const origDate = formatShortDate(info?.originalDate || booking.preferredDate);
  const origSlot = info?.originalTimeSlot || booking.preferredTimeSlot;
  const reqDate = formatShortDate(info?.requestedDate || booking.proposedDate);
  const reqSlot = info?.requestedTimeSlot || booking.proposedTimeSlot;
  const activeDate = formatShortDate(booking.scheduledDate || booking.preferredDate);
  const activeSlot = booking.scheduledTimeSlot || booking.preferredTimeSlot;
  const initiatorIsCustomer = info?.initiatorRole === 'customer';

  if (state === 'pending') {
    const headline =
      viewerRole === 'garage_owner'
        ? initiatorIsCustomer
          ? 'Incoming Customer Reschedule Request'
          : 'Awaiting Customer Confirmation on Proposal'
        : viewerRole === 'mechanic'
          ? 'Pending Schedule Change (Unconfirmed)'
          : initiatorIsCustomer
            ? 'Reschedule Request Pending Garage Approval'
            : 'Garage Proposed New Appointment Time';

    return (
      <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-bold text-amber-900">
            <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            {headline}
          </span>
          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-bold uppercase">
            Pending Review
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-amber-900">
          <div>
            <span className="font-semibold text-amber-700">Original / Current Schedule:</span>{' '}
            <span className="font-bold">{activeDate} ({activeSlot})</span>
          </div>
          {reqDate && (
            <div>
              <span className="font-semibold text-amber-700">Requested New Time:</span>{' '}
              <span className="font-bold">{reqDate} ({reqSlot})</span>
            </div>
          )}
        </div>
        {info?.reason && (
          <p className="text-[11px] text-amber-800">
            <strong>Reason:</strong> {info.reason}
          </p>
        )}
        {viewerRole === 'mechanic' && (
          <p className="text-[11px] text-amber-900 font-semibold">
            Keep current confirmed bay schedule until the schedule change is approved.
          </p>
        )}
      </div>
    );
  }

  if (state === 'accepted') {
    return (
      <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-bold text-emerald-900">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            {viewerRole === 'mechanic'
              ? 'Confirmed Schedule Change (Garage Approved)'
              : 'Reschedule Accepted — Updated Schedule Active'}
          </span>
          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 text-[10px] font-bold uppercase">
            Confirmed Update
          </span>
        </div>
        <div className="text-[11px] text-emerald-800 flex flex-wrap gap-x-4 gap-y-1">
          <span>
            <strong>Confirmed Schedule:</strong> {activeDate} ({activeSlot})
          </span>
          {origDate && (origDate !== activeDate || origSlot !== activeSlot) && (
            <span className="text-emerald-700">
              Previous Slot: {origDate} ({origSlot})
            </span>
          )}
        </div>
        {info?.decisionNote && (
          <p className="text-[11px] text-emerald-800">
            <strong>Note:</strong> {info.decisionNote}
          </p>
        )}
      </div>
    );
  }

  if (state === 'rejected') {
    return (
      <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-bold text-rose-900">
            <XCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
            Reschedule Request Declined
          </span>
          <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-300 text-[10px] font-bold uppercase">
            Reschedule Rejected
          </span>
        </div>
        <div className="text-[11px] text-rose-800 flex flex-wrap gap-x-4 gap-y-1">
          {reqDate && (
            <span>
              <strong>Requested Slot:</strong> {reqDate} ({reqSlot})
            </span>
          )}
          {booking.status !== 'rejected' && (
            <span>
              <strong>Retained Schedule:</strong> {activeDate} ({activeSlot})
            </span>
          )}
        </div>
        {(info?.decisionNote || booking.cancellationReason) && (
          <p className="text-[11px] text-rose-800">
            <strong>Reason:</strong> {info?.decisionNote || booking.cancellationReason}
          </p>
        )}
      </div>
    );
  }

  return null;
}

/**
 * Shared validation-hardened reschedule request panel used by Customer, Garage, and Mechanic dashboards.
 */
export function RescheduleRequestForm({
  title = 'Reschedule Service Booking',
  booking,
  formState,
  onChange,
  onSubmit,
  onCancel,
  submitLabel = 'Submit Reschedule Request',
  submitting = false,
}) {
  const [clientError, setClientError] = useState('');
  const minDate = getDhakaTodayDate();
  const currentDate = formatShortDate(booking?.scheduledDate || booking?.preferredDate);
  const currentSlot = booking?.scheduledTimeSlot || booking?.preferredTimeSlot || '';

  const slots = BOOKING_TIME_SLOTS.includes(formState.proposedTimeSlot)
    ? BOOKING_TIME_SLOTS
    : [formState.proposedTimeSlot, ...BOOKING_TIME_SLOTS].filter(Boolean);

  const handleLocalSubmit = (e) => {
    e.preventDefault();
    setClientError('');
    const pDate = String(formState.proposedDate || '').trim();
    const pSlot = String(formState.proposedTimeSlot || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(pDate) || !pSlot) {
      setClientError('Please choose both a valid date and time slot.');
      return;
    }
    if (pDate < minDate) {
      setClientError('Reschedule date cannot be in the past.');
      return;
    }
    if (currentDate && pDate === currentDate && pSlot.toLowerCase() === currentSlot.toLowerCase()) {
      setClientError('Choose a different date or time slot from the current schedule.');
      return;
    }
    onSubmit();
  };

  return (
    <form onSubmit={handleLocalSubmit} className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-bold text-amber-950 flex items-center gap-1.5">
          <Calendar className="w-4 h-4 text-amber-700" /> {title} (#{booking?.bookingCode})
        </p>
        {currentDate && (
          <span className="text-[11px] font-semibold text-amber-800">
            Current: {currentDate} ({currentSlot})
          </span>
        )}
      </div>

      {clientError && (
        <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold flex items-center gap-1.5">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{clientError}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div>
          <label className="block text-[10px] font-bold uppercase text-amber-800 mb-1">New Date *</label>
          <input
            type="date"
            required
            min={minDate}
            value={formState.proposedDate}
            onChange={(e) => {
              setClientError('');
              onChange({ ...formState, proposedDate: e.target.value });
            }}
            className="w-full px-3 py-2 rounded-xl border border-amber-300 bg-white text-slate-800"
          />
        </div>
        <div>
          <label className="block text-[10px] font-bold uppercase text-amber-800 mb-1">New Time Slot *</label>
          <select
            required
            value={formState.proposedTimeSlot}
            onChange={(e) => {
              setClientError('');
              onChange({ ...formState, proposedTimeSlot: e.target.value });
            }}
            className="w-full px-3 py-2 rounded-xl border border-amber-300 bg-white text-slate-800"
          >
            {slots.map((slot) => (
              <option key={slot} value={slot}>{slot}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[10px] font-bold uppercase text-amber-800 mb-1">Reason (Optional)</label>
          <input
            type="text"
            maxLength={250}
            value={formState.note}
            onChange={(e) => onChange({ ...formState, note: e.target.value })}
            placeholder="e.g. Traffic delay or preferred time"
            className="w-full px-3 py-2 rounded-xl border border-amber-300 bg-white text-slate-800"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={submitting}
          className="px-4 py-2 rounded-xl bg-[#14213D] text-white font-bold disabled:opacity-60"
        >
          {submitting ? 'Submitting...' : submitLabel}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 font-bold"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

/**
 * Collapsible timeline of booking & reschedule status transitions preserved in MariaDB.
 */
export function BookingHistoryAccordion({ booking }) {
  const [open, setOpen] = useState(false);
  const history = Array.isArray(booking?.history) ? booking.history : [];
  if (history.length === 0) return null;

  return (
    <div className="pt-2 border-t border-slate-100">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="text-[11px] font-bold text-slate-500 hover:text-[#14213D] flex items-center gap-1.5"
      >
        <History className="w-3.5 h-3.5" />
        <span>Booking &amp; Reschedule History ({history.length})</span>
        {open ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
      </button>

      {open && (
        <div className="mt-2 space-y-1.5 pl-3 border-l-2 border-slate-200">
          {history.map((h) => (
            <div key={h.id} className="text-[11px] text-slate-600">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-bold text-[#14213D] uppercase text-[10px]">
                  {h.fromStatus ? `${h.fromStatus.replace(/_/g, ' ')} → ` : ''}
                  {String(h.toStatus || '').replace(/_/g, ' ')}
                </span>
                <span className="text-slate-400">
                  ({h.actorRole?.replace(/_/g, ' ') || 'system'})
                </span>
                {h.createdAt && (
                  <span className="text-[10px] text-slate-400 ml-auto">
                    {new Date(h.createdAt).toLocaleString()}
                  </span>
                )}
              </div>
              {h.note && <p className="text-slate-500">{h.note}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
