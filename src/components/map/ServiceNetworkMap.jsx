import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin, Navigation } from 'lucide-react';

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export default function ServiceNetworkMap({
  userLocation = null,
  accuracyMeters = null,
  providers = [],
  providerKind = 'mechanic', // 'mechanic' | 'garage'
  selectedCity = '',
  selectedProviderId = null,
  onSelectProvider = null,
  onOpenProfile = null,
  heightClass = 'h-[320px] sm:h-[380px] lg:h-[420px]',
  emptyHint = '',
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerGroupRef = useRef(null);
  const markersByIdRef = useRef(new Map());

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [23.8103, 90.4125],
      zoom: 7,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    // Ensure proper Leaflet sizing inside flex/grid/tab layouts
    const resizeTimer = setTimeout(() => {
      try {
        map.invalidateSize();
      } catch {
        // ignore unmounted
      }
    }, 150);

    return () => {
      clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
      markersByIdRef.current.clear();
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const t = setTimeout(() => {
      try {
        map.invalidateSize();
      } catch {
        // ignore
      }
    }, 120);
    return () => clearTimeout(t);
  }, [heightClass, providers.length]);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    markersByIdRef.current.clear();
    const bounds = [];

    // 1. Render actual user live GPS marker ONLY when real userLocation is provided
    if (userLocation && Number.isFinite(userLocation.lat) && Number.isFinite(userLocation.lng)) {
      const userPos = [userLocation.lat, userLocation.lng];
      bounds.push(userPos);

      if (accuracyMeters && Number.isFinite(accuracyMeters) && accuracyMeters <= 5000) {
        L.circle(userPos, {
          radius: accuracyMeters,
          color: '#0EA5E9',
          fillColor: '#0EA5E9',
          fillOpacity: 0.12,
          weight: 1.5,
        }).addTo(group);
      }

      const userIcon = L.divIcon({
        className: 'pb-user-gps-icon',
        html: `
          <div data-testid="user-location-marker" style="position:relative;width:24px;height:24px;display:flex;align-items:center;justify-content:center;">
            <span style="position:absolute;width:24px;height:24px;border-radius:9999px;background:rgba(14,165,233,0.28);border:2px solid #0284C7;"></span>
            <span style="width:12px;height:12px;border-radius:9999px;background:#0284C7;border:2px solid #FFFFFF;box-shadow:0 1px 4px rgba(0,0,0,0.4);"></span>
          </div>
        `,
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      });

      const userMarker = L.marker(userPos, { icon: userIcon, zIndexOffset: 1000 }).addTo(group);
      userMarker.bindPopup(
        `<div style="font-family:Inter,sans-serif;font-size:12px;line-height:1.4;">
          <strong style="color:#0369A1;">Your Current Location (Live GPS)</strong><br/>
          <span>Lat: ${userLocation.lat.toFixed(5)}, Lng: ${userLocation.lng.toFixed(5)}</span>
          ${accuracyMeters ? `<br/><span style="color:#64748B;">Accuracy: ~${accuracyMeters}m</span>` : ''}
        </div>`
      );
    }

    // 2. Render approved provider pins with real coordinates, DEMO badge & SPA detail action
    const validProviders = (providers || []).filter(
      (p) =>
        p.latitude !== null &&
        p.latitude !== undefined &&
        p.longitude !== null &&
        p.longitude !== undefined &&
        Number.isFinite(Number(p.latitude)) &&
        Number.isFinite(Number(p.longitude))
    );

    validProviders.forEach((p) => {
      const lat = Number(p.latitude);
      const lng = Number(p.longitude);
      bounds.push([lat, lng]);

      const isSelected = selectedProviderId === p.id;
      const title = providerKind === 'garage' ? p.name : p.fullName;
      const detailUrl =
        providerKind === 'garage'
          ? `/garages/${encodeURIComponent(p.id)}`
          : `/mechanics/${encodeURIComponent(p.id)}`;
      const bg = isSelected
        ? '#C5A46D'
        : providerKind === 'garage'
          ? '#14213D'
          : '#C92A2A';
      const size = isSelected ? 34 : 28;
      const badgeLabel = providerKind === 'garage' ? 'Verified Garage' : 'Verified Mechanic';
      const demoPill = p.isDemo
        ? `<span style="display:inline-block;font-size:9px;font-weight:800;color:#92400E;background:#FEF3C7;border:1px solid #F59E0B;padding:1px 6px;border-radius:999px;margin-left:4px;">DEMO/SAMPLE</span>`
        : '';

      const pinIcon = L.divIcon({
        className: 'pb-provider-pin',
        html: `
          <div data-testid="provider-marker-${escapeHtml(p.id)}" style="width:${size}px;height:${size}px;border-radius:9999px;background:${bg};border:${isSelected ? '3px' : '2.5px'} solid #FFFFFF;color:${isSelected ? '#14213D' : '#FFFFFF'};display:flex;align-items:center;justify-content:center;font-weight:800;font-size:${isSelected ? '13px' : '11px'};box-shadow:0 3px 10px rgba(20,33,61,${isSelected ? '0.55' : '0.35'});transition:transform 0.15s ease;">
            ${providerKind === 'garage' ? 'G' : 'M'}
          </div>
        `,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
      });

      const distanceLine =
        p.distanceKm !== null && p.distanceKm !== undefined
          ? `<div style="margin-top:4px;font-weight:700;color:#C92A2A;">${escapeHtml(p.distanceKm)} km away from you</div>`
          : '';

      const extraLine =
        providerKind === 'mechanic' && p.associatedGarage?.name
          ? `<div style="margin-top:3px;font-size:11px;color:#334155;">Garage: ${escapeHtml(p.associatedGarage.name)}</div>`
          : providerKind === 'garage' && p.openingHours
            ? `<div style="margin-top:3px;font-size:11px;color:#64748B;">${escapeHtml(p.openingHours)}</div>`
            : '';

      const marker = L.marker([lat, lng], {
        icon: pinIcon,
        zIndexOffset: isSelected ? 900 : 100,
      }).addTo(group);

      marker.bindPopup(
        `<div style="font-family:Inter,sans-serif;font-size:12px;min-width:190px;line-height:1.4;">
          <div style="margin-bottom:4px;">
            <span style="display:inline-block;font-size:10px;font-weight:700;color:#047857;background:#ECFDF5;padding:1px 6px;border-radius:999px;">${badgeLabel}</span>
            ${demoPill}
          </div>
          <strong style="color:#14213D;font-size:13px;">${escapeHtml(title)}</strong><br/>
          <span style="color:#475569;">${escapeHtml(p.area)}, ${escapeHtml(p.city)}</span>
          ${extraLine}
          ${distanceLine}
          <div style="margin-top:8px;display:flex;gap:8px;align-items:center;">
            <a href="${detailUrl}" data-pb-open-id="${escapeHtml(p.id)}" style="color:#FFFFFF;background:#14213D;padding:4px 10px;border-radius:8px;font-size:11px;font-weight:700;text-decoration:none;">View Profile →</a>
          </div>
        </div>`
      );

      marker.on('click', () => {
        onSelectProvider?.(p);
      });

      marker.on('popupopen', () => {
        const el = marker.getPopup()?.getElement();
        const link = el?.querySelector(`[data-pb-open-id="${p.id}"]`);
        if (link && onOpenProfile) {
          link.addEventListener('click', (ev) => {
            ev.preventDefault();
            onOpenProfile(p);
          });
        }
      });

      markersByIdRef.current.set(p.id, { marker, lat, lng });
    });

    if (selectedProviderId && markersByIdRef.current.has(selectedProviderId)) {
      const target = markersByIdRef.current.get(selectedProviderId);
      map.panTo([target.lat, target.lng], { animate: true });
      target.marker.openPopup();
    } else if (bounds.length === 1) {
      map.setView(bounds[0], userLocation ? 14 : 13);
    } else if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [44, 44], maxZoom: 14 });
    } else {
      map.setView([23.8103, 90.4125], 7);
    }
  }, [userLocation, accuracyMeters, providers, providerKind, selectedProviderId, onSelectProvider, onOpenProfile]);

  const mappedCount = (providers || []).filter(
    (p) =>
      p.latitude !== null &&
      p.latitude !== undefined &&
      p.longitude !== null &&
      p.longitude !== undefined &&
      Number.isFinite(Number(p.latitude)) &&
      Number.isFinite(Number(p.longitude))
  ).length;

  return (
    <div className="bg-white rounded-3xl p-4 sm:p-5 border border-[#AEBBCB]/35 shadow-sm space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 font-heading font-bold text-[#14213D]">
          {userLocation ? (
            <span className="inline-flex items-center gap-1.5 text-sky-700 bg-sky-50 border border-sky-200 px-2.5 py-1 rounded-full">
              <Navigation className="w-3.5 h-3.5" />
              Live GPS Map ({userLocation.lat.toFixed(4)}, {userLocation.lng.toFixed(4)})
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-slate-700 bg-slate-100 border border-slate-200 px-2.5 py-1 rounded-full">
              <MapPin className="w-3.5 h-3.5 text-[#C92A2A]" />
              {selectedCity
                ? `City-Based View (${selectedCity}) · ${mappedCount} pin(s)`
                : `Bangladesh Service Map · ${mappedCount} pin(s)`}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 text-[11px] font-semibold text-slate-600">
          {userLocation && (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-sky-600 border border-white shadow inline-block" />
              You (GPS)
            </span>
          )}
          <span className="inline-flex items-center gap-1.5">
            <span
              className={`w-3 h-3 rounded-full border border-white shadow inline-block ${
                providerKind === 'garage' ? 'bg-[#14213D]' : 'bg-[#C92A2A]'
              }`}
            />
            {providerKind === 'garage' ? 'Garages' : 'Mechanics'}
          </span>
        </div>
      </div>

      <div className="relative">
        <div
          ref={containerRef}
          data-testid="service-network-map"
          className={`w-full ${heightClass} rounded-2xl overflow-hidden border border-slate-200 z-0`}
        />
        {mappedCount === 0 && (
          <div className="pointer-events-none absolute inset-x-4 bottom-4 z-[400] flex justify-center">
            <div className="bg-[#14213D]/90 text-white text-xs font-semibold px-4 py-2 rounded-xl shadow-lg border border-white/15 text-center">
              {emptyHint ||
                `No ${providerKind === 'garage' ? 'garages' : 'mechanics'} with valid map coordinates match your current filters.`}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
