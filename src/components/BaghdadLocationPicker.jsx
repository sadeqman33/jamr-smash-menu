import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Crosshair,
  Link as LinkIcon,
  MagnifyingGlass,
  MapPin,
  MapTrifold,
  NavigationArrow,
  X,
  Check,
} from '@phosphor-icons/react';
import { cn } from '../lib/cn';
import { apiRequest, formatIQD, haversineKmClient } from '../lib/api';
import { Button } from './ui/primitives';

function createCustomPinIcon(accentColor = '#C8281D') {
  const safeHex = /^#[0-9A-Fa-f]{6}$/.test(accentColor) ? accentColor : '#C8281D';
  return L.divIcon({
    className: 'maazab-map-pin',
    html: `<div style="position:relative;width:36px;height:44px;display:flex;align-items:center;justify-content:center;">
      <svg width="36" height="44" viewBox="0 0 36 44" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter:drop-shadow(0 4px 8px rgba(0,0,0,0.35))">
        <path d="M18 2C9.163 2 2 9.163 2 18C2 29.25 18 42 18 42C18 42 34 29.25 34 18C34 9.163 26.837 2 18 2Z" fill="${safeHex}" stroke="#FFFFFF" stroke-width="2.5"/>
        <circle cx="18" cy="17.5" r="6" fill="#FFFFFF"/>
      </svg>
    </div>`,
    iconSize: [36, 44],
    iconAnchor: [18, 42],
  });
}

function findNearestAreaClient(coords, areas) {
  if (!coords || !Array.isArray(areas) || !areas.length) return null;
  let best = null;
  let minD = Infinity;
  for (const a of areas) {
    const d = haversineKmClient(coords, a);
    if (d !== null && d < minD) {
      minD = d;
      best = a;
    }
  }
  return minD <= 25 ? best : null;
}

export default function BaghdadLocationPicker({
  tenantSlug,
  deliveryArea,
  onChangeArea,
  gpsLocation,
  onChangeGps,
  baghdadAreas = [],
  deliveryEstimate,
  tone = 'light',
  accentColor = '#C8281D',
}) {
  const isTwoGuys = tone === 'forest';
  const isJoe = tone === 'cream';

  const [areaSearch, setAreaSearch] = useState('');
  const [gpsStatus, setGpsStatus] = useState('');
  const [gpsError, setGpsError] = useState('');
  const [mapModalOpen, setMapModalOpen] = useState(false);
  const [mapTab, setMapTab] = useState('map'); // 'map' | 'link'

  const [draftCoords, setDraftCoords] = useState(
    gpsLocation || { lat: 33.3152, lng: 44.3661 }
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searchingPlace, setSearchingPlace] = useState(false);

  const [mapLinkInput, setMapLinkInput] = useState('');
  const [resolvingLink, setResolvingLink] = useState(false);
  const [linkError, setLinkError] = useState('');

  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markerRef = useRef(null);

  const filteredAreas = useMemo(() => {
    const q = areaSearch.trim();
    if (!q) return baghdadAreas.slice(0, 12);
    return baghdadAreas.filter(
      (a) => a.nameAr.includes(q) || a.side.includes(q)
    );
  }, [areaSearch, baghdadAreas]);

  // Mount Leaflet map cleanly when modal opens on 'map' tab
  useEffect(() => {
    if (!mapModalOpen || mapTab !== 'map' || !mapContainerRef.current) return;

    const start = draftCoords || { lat: 33.3152, lng: 44.3661 };
    const map = L.map(mapContainerRef.current, {
      center: [start.lat, start.lng],
      zoom: 14,
      zoomControl: true,
      attributionControl: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
    }).addTo(map);

    const marker = L.marker([start.lat, start.lng], {
      draggable: true,
      icon: createCustomPinIcon(accentColor),
    }).addTo(map);

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      setDraftCoords({
        lat: Number(pos.lat.toFixed(6)),
        lng: Number(pos.lng.toFixed(6)),
      });
    });

    map.on('click', (ev) => {
      const next = {
        lat: Number(ev.latlng.lat.toFixed(6)),
        lng: Number(ev.latlng.lng.toFixed(6)),
      };
      marker.setLatLng([next.lat, next.lng]);
      setDraftCoords(next);
    });

    mapInstanceRef.current = map;
    markerRef.current = marker;

    const t = setTimeout(() => map.invalidateSize(), 220);

    return () => {
      clearTimeout(t);
      map.remove();
      mapInstanceRef.current = null;
      markerRef.current = null;
    };
  }, [mapModalOpen, mapTab, accentColor]);

  useEffect(() => {
    if (!mapModalOpen) return;
    const onKey = (ev) => {
      if (ev.key === 'Escape') setMapModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mapModalOpen]);

  function moveMapTo(coords) {
    setDraftCoords(coords);
    if (mapInstanceRef.current && markerRef.current) {
      mapInstanceRef.current.setView([coords.lat, coords.lng], 15, { animate: true });
      markerRef.current.setLatLng([coords.lat, coords.lng]);
    }
  }

  function handleLocateGps(alsoCenterMap = false) {
    setGpsError('');
    setGpsStatus('جاري تحديد موقعك...');
    if (!navigator.geolocation) {
      setGpsStatus('');
      setGpsError('المتصفح لا يدعم GPS — اختر موقعك من الخريطة أو الصق رابط خرائط Google');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        };
        const nearest = findNearestAreaClient(coords, baghdadAreas);
        if (alsoCenterMap) {
          moveMapTo(coords);
        } else {
          onChangeGps(coords);
          if (nearest) onChangeArea(nearest.nameAr);
        }
        setGpsStatus(nearest ? `تم التحديد: ${nearest.nameAr}` : 'تم تثبيت موقعك بالـ GPS');
      },
      () => {
        setGpsStatus('');
        setGpsError('تعذّر الوصول للـ GPS — اضغط «الخريطة» لتثبيت الدبوس أو الصق رابط Google Maps');
      },
      { enableHighAccuracy: true, timeout: 7000 }
    );
  }

  async function handleSearchPlace(e) {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    setSearchingPlace(true);
    setSearchResults([]);
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=5&accept-language=ar&viewbox=44.15,33.48,44.58,33.18&bounded=1&q=${encodeURIComponent(
        `${q} بغداد`
      )}`;
      const res = await fetch(url);
      const data = await res.json();
      setSearchResults(Array.isArray(data) ? data : []);
    } catch {
      setSearchResults([]);
    } finally {
      setSearchingPlace(false);
    }
  }

  async function handleResolveLink(e) {
    e.preventDefault();
    setLinkError('');
    const raw = mapLinkInput.trim();
    if (!raw) return;
    setResolvingLink(true);
    try {
      const res = await apiRequest(`/api/s/${tenantSlug}/resolve-map-link`, {
        method: 'POST',
        body: JSON.stringify({ url: raw }),
      });
      if (res.coords) {
        onChangeGps(res.coords);
        setDraftCoords(res.coords);
        if (res.nearestArea) onChangeArea(res.nearestArea);
        setGpsStatus(
          res.nearestArea
            ? `تم تحديد الموقع: ${res.nearestArea}${res.distanceKm ? ` (${res.distanceKm} كم)` : ''}`
            : 'تم استخراج الموقع من الرابط بنجاح'
        );
        setMapModalOpen(false);
        setMapLinkInput('');
      }
    } catch (err) {
      setLinkError(err.message || 'تعذّر قراءة الرابط');
    } finally {
      setResolvingLink(false);
    }
  }

  function handleConfirmMapPin() {
    onChangeGps(draftCoords);
    const nearest = findNearestAreaClient(draftCoords, baghdadAreas);
    if (nearest) onChangeArea(nearest.nameAr);
    setGpsStatus(nearest ? `دبوس الخريطة: ${nearest.nameAr}` : 'تم تثبيت دبوس الخريطة');
    setGpsError('');
    setMapModalOpen(false);
  }

  const inputCls = isTwoGuys
    ? 'h-10 w-full rounded-[12px] border border-[#F6EFE4]/15 bg-[#22503F] px-3 text-xs text-[#F6EFE4] placeholder:text-[#F6EFE4]/40 outline-none focus:border-[#F6EFE4]/60'
    : isJoe
    ? 'h-10 w-full rounded-xl border border-[#EAE3DE] bg-white px-3 text-xs text-[#1A0E0C] placeholder:text-[#6E605B]/60 outline-none focus:border-[var(--brand-accent)]'
    : 'h-10 w-full rounded-xl border border-[#E7E4DE] bg-white px-3 text-xs text-[#141413] outline-none focus:border-[#141413]';

  const chipCls = (active) =>
    cn(
      'h-8 rounded-lg border px-2.5 text-[11.5px] font-semibold transition-colors whitespace-nowrap',
      isTwoGuys
        ? active
          ? 'border-[#F6EFE4] bg-[#F6EFE4] text-[#193F32]'
          : 'border-[#F6EFE4]/15 bg-[#22503F] text-[#F6EFE4]/85'
        : isJoe
        ? active
          ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)] text-white'
          : 'border-[#EAE3DE] bg-white text-[#6E605B]'
        : active
        ? 'border-[#141413] bg-[#141413] text-white'
        : 'border-[#E7E4DE] bg-white text-[#625E58]'
    );

  const actionBtnCls = isTwoGuys
    ? 'inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-[#F6EFE4]/18 bg-[#22503F] px-2.5 text-[11.5px] font-bold text-[#F6EFE4] transition-colors hover:bg-[#285A48]'
    : isJoe
    ? 'inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-[#EAE3DE] bg-white px-2.5 text-[11.5px] font-bold text-[#1A0E0C] hover:bg-[#FAF0E8]'
    : 'inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-[#E7E4DE] bg-white px-2.5 text-[11.5px] font-bold text-[#141413] hover:bg-[#F6F5F3]';

  const draftNearest = useMemo(
    () => findNearestAreaClient(draftCoords, baghdadAreas),
    [draftCoords, baghdadAreas]
  );

  return (
    <div className="space-y-2.5">
      {/* 3-Path Baghdad Location Actions */}
      <div className="grid grid-cols-3 gap-1.5">
        <button type="button" onClick={() => handleLocateGps(false)} className={actionBtnCls}>
          <NavigationArrow size={14} weight="fill" className="text-[var(--brand-accent)]" />
          <span>موقعي GPS</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setMapTab('map');
            if (gpsLocation) setDraftCoords(gpsLocation);
            setMapModalOpen(true);
          }}
          className={actionBtnCls}
        >
          <MapTrifold size={14} weight="fill" className="text-[var(--brand-accent)]" />
          <span>الخريطة</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setMapTab('link');
            setMapModalOpen(true);
          }}
          className={actionBtnCls}
        >
          <LinkIcon size={14} weight="bold" className="text-[var(--brand-accent)]" />
          <span>رابط موقع</span>
        </button>
      </div>

      {/* Status / Distance Feedback */}
      {(gpsStatus || gpsLocation || deliveryEstimate?.distanceKm !== null) && (
        <div
          className={cn(
            'flex flex-wrap items-center justify-between gap-1.5 rounded-xl px-3 py-2 text-[11.5px] font-semibold',
            isTwoGuys
              ? 'bg-[#22503F] text-[#F6EFE4]'
              : isJoe
              ? 'bg-[#FFE6D2]/60 text-[#1A0E0C]'
              : 'bg-[#EEFBF3] text-[#15803D]'
          )}
        >
          <span className="inline-flex items-center gap-1">
            <MapPin size={13} weight="fill" className="text-[var(--brand-accent)]" />
            <span>
              {gpsStatus ||
                (gpsLocation
                  ? `موقع GPS مرفق (${deliveryArea || 'بغداد'})`
                  : `توصيل إلى ${deliveryArea}`)}
            </span>
          </span>
          {deliveryEstimate?.distanceKm !== null && (
            <span className="tabular opacity-85">
              {deliveryEstimate.distanceKm} كم ·{' '}
              {deliveryEstimate.deliveryFee === 0
                ? 'مجاني'
                : formatIQD(deliveryEstimate.deliveryFee)}
            </span>
          )}
        </div>
      )}

      {gpsError && (
        <div className="rounded-xl border border-[#FECACA] bg-[#FDF2F1] px-3 py-2 text-[11.5px] font-semibold text-[#C8281D]">
          {gpsError}
        </div>
      )}

      {/* Searchable 32 Baghdad Neighborhoods */}
      <div className="relative">
        <MagnifyingGlass
          size={14}
          className={cn(
            'pointer-events-none absolute top-1/2 right-3 -translate-y-1/2',
            isTwoGuys ? 'text-[#F6EFE4]/50' : 'text-[#8E8980]'
          )}
        />
        <input
          value={areaSearch}
          onChange={(e) => setAreaSearch(e.target.value)}
          placeholder="ابحث عن منطقتك ببغداد (المنصور، الكرادة، السيدية، زيونة...)"
          className={cn(inputCls, 'pr-8')}
        />
      </div>

      <div className="no-scrollbar flex flex-wrap gap-1.5 max-h-[108px] overflow-y-auto">
        {filteredAreas.map((area) => (
          <button
            key={area.nameAr}
            type="button"
            onClick={() => {
              onChangeArea(area.nameAr);
              setAreaSearch('');
              if (!gpsLocation) {
                setDraftCoords({ lat: area.lat, lng: area.lng });
              }
            }}
            className={chipCls(deliveryArea === area.nameAr)}
          >
            {area.nameAr}
          </button>
        ))}
      </div>

      {/* Manual area input fallback */}
      <input
        required
        placeholder="اسم المنطقة (أو اكتب منطقة أخرى)..."
        value={deliveryArea}
        onChange={(e) => onChangeArea(e.target.value)}
        className={inputCls}
      />

      {/* ==================== RTL-SAFE INTERACTIVE MAP & LINK MODAL (PORTAL) ==================== */}
      {mapModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            dir="rtl"
            className="fixed inset-0 z-[100] flex items-end justify-center bg-black/60 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
          >
            <div className="flex max-h-[92dvh] w-full max-w-[520px] flex-col overflow-hidden rounded-t-[26px] bg-white text-[#141413] shadow-2xl sm:rounded-[26px]">
              {/* Clean RTL Header — Title right, Close button cleanly left with gap-3 */}
              <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#ECEAE4] px-4 py-3.5">
                <div className="min-w-0 flex-1">
                  <h3 className="m-0 truncate text-[15px] font-extrabold text-[#141413]">
                    حدد موقع التوصيل في بغداد
                  </h3>
                  <p className="m-0 truncate text-[11px] text-[#8E8980]">
                    حرّك الدبوس على موقع بيتك أو الصق رابط خرائط Google / Waze
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="إغلاق الخريطة"
                  onClick={() => setMapModalOpen(false)}
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#F6F5F3] text-[#625E58] hover:bg-[#ECEAE4]"
                >
                  <X size={18} weight="bold" />
                </button>
              </div>

              {/* Mode Switcher Tabs */}
              <div className="grid shrink-0 grid-cols-2 gap-1.5 border-b border-[#ECEAE4] bg-[#FAF9F7] p-2">
                <button
                  type="button"
                  onClick={() => setMapTab('map')}
                  className={cn(
                    'inline-flex h-9 items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition-colors',
                    mapTab === 'map'
                      ? 'bg-[#141413] text-white'
                      : 'border border-[#E7E4DE] bg-white text-[#625E58]'
                  )}
                >
                  <MapTrifold size={15} weight="bold" />
                  <span>الخريطة التفاعلية</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMapTab('link')}
                  className={cn(
                    'inline-flex h-9 items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition-colors',
                    mapTab === 'link'
                      ? 'bg-[#141413] text-white'
                      : 'border border-[#E7E4DE] bg-white text-[#625E58]'
                  )}
                >
                  <LinkIcon size={15} weight="bold" />
                  <span>الصق رابط Maps / Waze</span>
                </button>
              </div>

              {mapTab === 'map' ? (
                <div className="flex flex-col overflow-y-auto">
                  {/* Place Search */}
                  <form
                    onSubmit={handleSearchPlace}
                    className="flex shrink-0 items-center gap-2 border-b border-[#ECEAE4] px-3 py-2.5"
                  >
                    <input
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="ابحث عن شارع أو مول أو منطقة (مثلاً مول المنصور)..."
                      className="h-9 min-w-0 flex-1 rounded-xl border border-[#E7E4DE] bg-[#FAF9F7] px-3 text-xs outline-none focus:border-[#141413]"
                    />
                    <Button type="submit" variant="primary" size="sm" disabled={searchingPlace}>
                      {searchingPlace ? '...' : 'بحث'}
                    </Button>
                  </form>

                  {searchResults.length > 0 && (
                    <div className="max-h-32 shrink-0 divide-y divide-[#ECEAE4] overflow-y-auto border-b border-[#ECEAE4] bg-white px-3">
                      {searchResults.map((r) => (
                        <button
                          key={r.place_id}
                          type="button"
                          onClick={() => {
                            moveMapTo({ lat: Number(r.lat), lng: Number(r.lon) });
                            setSearchResults([]);
                          }}
                          className="block w-full py-2 text-right text-xs font-medium text-[#141413] hover:text-[var(--brand-accent)]"
                        >
                          {r.display_name}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Leaflet Map Canvas — explicit non-shrinking height so flex never collapses it */}
                  <div className="relative h-[320px] min-h-[320px] w-full shrink-0 bg-[#F1EFEA]">
                    <div
                      ref={mapContainerRef}
                      style={{ height: '320px', width: '100%' }}
                      className="z-0"
                    />
                    <button
                      type="button"
                      onClick={() => handleLocateGps(true)}
                      title="تحديد موقعي الحالي"
                      className="absolute bottom-3 left-3 z-[400] inline-flex h-10 items-center gap-1.5 rounded-full border border-[#E7E4DE] bg-white px-3.5 text-xs font-bold text-[#141413] shadow-md"
                    >
                      <Crosshair size={16} weight="bold" className="text-[var(--brand-accent)]" />
                      <span>موقعي</span>
                    </button>
                  </div>

                  {/* Confirm Pin Footer */}
                  <div className="shrink-0 space-y-2.5 border-t border-[#ECEAE4] bg-white px-4 pt-3 pb-safe">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#141413]">
                        أقرب منطقة: {draftNearest?.nameAr || 'بغداد'}
                      </span>
                      <span className="ltr-num font-mono text-[11px] text-[#8E8980]">
                        {draftCoords.lat}, {draftCoords.lng}
                      </span>
                    </div>
                    <Button
                      type="button"
                      variant="brand"
                      size="lg"
                      className="w-full"
                      onClick={handleConfirmMapPin}
                    >
                      <Check size={17} weight="bold" />
                      <span>تأكيد هذا الموقع</span>
                    </Button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleResolveLink} className="space-y-3 p-4 pb-safe">
                  <div className="rounded-xl bg-[#FAF9F7] p-3 text-xs leading-relaxed text-[#625E58]">
                    افتح خرائط <strong>Google Maps</strong> أو <strong>Waze</strong>، اضغط «مشاركة /
                    Share» على موقع بيتك، ثم الصق الرابط هنا مباشرة لنحدد موقعك وأجرة التوصيل
                    تلقائياً.
                  </div>
                  <input
                    required
                    dir="ltr"
                    placeholder="https://maps.app.goo.gl/... or 33.3152, 44.3468"
                    value={mapLinkInput}
                    onChange={(e) => setMapLinkInput(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[#E7E4DE] px-3 font-mono text-xs outline-none focus:border-[#141413]"
                  />
                  {linkError && (
                    <div className="rounded-xl border border-[#FECACA] bg-[#FDF2F1] px-3 py-2 text-xs font-semibold text-[#C8281D]">
                      {linkError}
                    </div>
                  )}
                  <Button
                    type="submit"
                    variant="brand"
                    size="lg"
                    className="w-full"
                    disabled={resolvingLink}
                  >
                    {resolvingLink ? 'جاري فك الرابط...' : 'استخراج وتثبيت الموقع'}
                  </Button>
                </form>
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
