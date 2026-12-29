import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Check,
  ClipboardText,
  Crosshair,
  Link as LinkIcon,
  MagnifyingGlass,
  MapPin,
  MapTrifold,
  NavigationArrow,
  SpinnerGap,
  X,
} from '@phosphor-icons/react';
import { cn } from '../lib/cn';
import { apiRequest, formatIQD, haversineKmClient } from '../lib/api';
import {
  extractCoordsClientSide,
  locateFastGps,
  reverseGeocodeStreetAr,
} from '../lib/gps';
import { Button } from './ui/primitives';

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
  onSuggestLandmark,
  baghdadAreas = [],
  deliveryEstimate,
  tone = 'light',
  accentColor = '#C8281D',
}) {
  const isTwoGuys = tone === 'forest';
  const isJoe = tone === 'cream';
  const safePinColor = /^#[0-9A-Fa-f]{6}$/.test(accentColor) ? accentColor : '#C8281D';

  const [areaSearch, setAreaSearch] = useState('');
  const [locatingGps, setLocatingGps] = useState(false);
  const [gpsAccuracy, setGpsAccuracy] = useState(null);
  const [gpsStatus, setGpsStatus] = useState('');
  const [gpsError, setGpsError] = useState('');
  const [streetHint, setStreetHint] = useState('');

  const [mapModalOpen, setMapModalOpen] = useState(false);
  const [mapTab, setMapTab] = useState('map'); // 'map' | 'link'
  const [isMapMoving, setIsMapMoving] = useState(false);

  const [draftCoords, setDraftCoords] = useState(
    gpsLocation || { lat: 33.3152, lng: 44.3661 }
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searchingPlace, setSearchingPlace] = useState(false);

  const [mapLinkInput, setMapLinkInput] = useState('');
  const [resolvingLink, setResolvingLink] = useState(false);
  const [linkError, setLinkError] = useState('');

  const [mapContainerEl, setMapContainerEl] = useState(null);
  const mapInstanceRef = useRef(null);
  const accuracyCircleRef = useRef(null);
  const gpsCancelRef = useRef(null);
  const userMovedMapRef = useRef(false);

  useEffect(() => () => gpsCancelRef.current?.(), []);

  const filteredAreas = useMemo(() => {
    const q = areaSearch.trim();
    if (!q) return baghdadAreas.slice(0, 12);
    return baghdadAreas.filter((a) => a.nameAr.includes(q) || a.side.includes(q));
  }, [areaSearch, baghdadAreas]);

  // Mount Careem/Toters-style Center-Pin Leaflet map on clean OpenStreetMap Retina tiles
  useEffect(() => {
    if (!mapModalOpen || mapTab !== 'map' || !mapContainerEl) return;

    const start = draftCoords || { lat: 33.3152, lng: 44.3661 };
    const map = L.map(mapContainerEl, {
      center: [start.lat, start.lng],
      zoom: 15,
      zoomControl: true,
      attributionControl: false,
      tapTolerance: 20,
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      detectRetina: true,
      updateWhenIdle: false,
      keepBuffer: 4,
    }).addTo(map);

    map.on('dragstart', () => {
      userMovedMapRef.current = true;
    });
    map.on('movestart', () => setIsMapMoving(true));
    map.on('moveend', () => {
      setIsMapMoving(false);
      const center = map.getCenter();
      setDraftCoords({
        lat: Number(center.lat.toFixed(6)),
        lng: Number(center.lng.toFixed(6)),
      });
    });

    // Single tap anywhere on the map pans that spot smoothly under the Center Pin
    map.on('click', (ev) => {
      map.panTo(ev.latlng, { animate: true, duration: 0.35 });
    });

    mapInstanceRef.current = map;

    const t = setTimeout(() => map.invalidateSize(), 180);

    return () => {
      clearTimeout(t);
      accuracyCircleRef.current = null;
      map.remove();
      mapInstanceRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapModalOpen, mapTab, mapContainerEl]);

  function flyMapTo(coords, accuracy = null) {
    setDraftCoords(coords);
    const map = mapInstanceRef.current;
    if (!map) return;
    map.flyTo([coords.lat, coords.lng], 16, { animate: true, duration: 0.55 });
    if (accuracy && accuracy <= 250) {
      if (accuracyCircleRef.current) {
        accuracyCircleRef.current.setLatLng([coords.lat, coords.lng]).setRadius(accuracy);
      } else {
        accuracyCircleRef.current = L.circle([coords.lat, coords.lng], {
          radius: accuracy,
          color: safePinColor,
          fillColor: safePinColor,
          fillOpacity: 0.14,
          weight: 1.5,
        }).addTo(map);
      }
    }
  }

  function fetchStreetHintAsync(coords) {
    reverseGeocodeStreetAr(coords)
      .then((hint) => {
        if (!hint) return;
        setStreetHint(hint);
        onSuggestLandmark?.(hint);
      })
      .catch(() => {});
  }

  function handleLocateGps(alsoCenterMap = false) {
    gpsCancelRef.current?.();
    if (alsoCenterMap) userMovedMapRef.current = false;
    setGpsError('');
    setLocatingGps(true);
    setGpsStatus('جاري التحديد السريع ⚡...');

    gpsCancelRef.current = locateFastGps({
      onFix: (fix) => {
        const coords = { lat: fix.lat, lng: fix.lng };
        const nearest = findNearestAreaClient(coords, baghdadAreas);
        setGpsAccuracy(fix.accuracy);
        setLocatingGps(false);

        if (alsoCenterMap) {
          if (!userMovedMapRef.current) flyMapTo(coords, fix.accuracy);
        } else {
          onChangeGps(coords);
          setDraftCoords(coords);
          if (nearest) onChangeArea(nearest.nameAr);
          fetchStreetHintAsync(coords);
        }

        const accLabel = fix.accuracy ? ` (±${fix.accuracy}م)` : '';
        setGpsStatus(
          nearest
            ? `تم التحديد: ${nearest.nameAr}${accLabel}`
            : `تم تثبيت موقعك بالـ GPS${accLabel}`
        );
      },
      onError: (msg) => {
        setLocatingGps(false);
        setGpsStatus('');
        setGpsError(msg);
      },
    });
  }

  async function handleSearchPlace(e) {
    e?.preventDefault?.();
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

  async function resolveLinkValue(rawVal) {
    setLinkError('');
    const raw = String(rawVal || '').trim();
    if (!raw) return;

    // 0ms Instant Client-Side Coordinate Extraction (Google Maps, Waze, WhatsApp coords)
    const instantCoords = extractCoordsClientSide(raw);
    if (instantCoords) {
      const nearest = findNearestAreaClient(instantCoords, baghdadAreas);
      onChangeGps(instantCoords);
      setDraftCoords(instantCoords);
      if (nearest) onChangeArea(nearest.nameAr);
      fetchStreetHintAsync(instantCoords);
      setGpsStatus(
        nearest ? `تم استخراج الموقع فوراً: ${nearest.nameAr} ⚡` : 'تم استخراج الإحداثيات فوراً ⚡'
      );
      setGpsError('');
      setMapModalOpen(false);
      setMapLinkInput('');
      return;
    }

    // Fallback to server resolver only for shortened redirect URLs (maps.app.goo.gl, ul.waze.com)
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
        fetchStreetHintAsync(res.coords);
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

  async function handleResolveLink(e) {
    e?.preventDefault?.();
    await resolveLinkValue(mapLinkInput);
  }

  async function handlePasteFromClipboard() {
    setLinkError('');
    try {
      const text = await navigator.clipboard.readText();
      if (!text || !text.trim()) {
        setLinkError('الحافظة فارغة — انسخ رابط الموقع من خرائط Google أولاً');
        return;
      }
      setMapLinkInput(text.trim());
      await resolveLinkValue(text.trim());
    } catch {
      setLinkError('الصق الرابط يدوياً في الحقل أعلاه ثم اضغط استخراج');
    }
  }

  function handleConfirmMapPin() {
    onChangeGps(draftCoords);
    const nearest = findNearestAreaClient(draftCoords, baghdadAreas);
    if (nearest) onChangeArea(nearest.nameAr);
    fetchStreetHintAsync(draftCoords);
    setGpsStatus(nearest ? `دبوس الخريطة: ${nearest.nameAr} ✓` : 'تم تثبيت دبوس الخريطة ✓');
    setGpsError('');
    setMapModalOpen(false);
  }

  const inputCls = isTwoGuys
    ? 'h-10 w-full rounded-[12px] border border-[var(--stage-text,#F6EFE4)]/18 bg-[var(--stage-card,#22503F)] px-3 text-xs text-[var(--stage-text,#F6EFE4)] placeholder:text-[var(--stage-text,#F6EFE4)]/45 outline-none focus:border-[var(--stage-text,#F6EFE4)]/65'
    : isJoe
    ? 'h-10 w-full rounded-xl border border-[#EAE3DE] bg-white px-3 text-xs text-[#1A0E0C] placeholder:text-[#6E605B]/60 outline-none focus:border-[var(--brand-accent)]'
    : 'h-10 w-full rounded-xl border border-[#E7E4DE] bg-white px-3 text-xs text-[#141413] outline-none focus:border-[#141413]';

  const chipCls = (active) =>
    cn(
      'h-8 rounded-lg border px-2.5 text-[11.5px] font-semibold transition-colors whitespace-nowrap',
      isTwoGuys
        ? active
          ? 'border-[var(--stage-text,#F6EFE4)] bg-[var(--stage-text,#F6EFE4)] text-[var(--stage-bg,#193F32)]'
          : 'border-[var(--stage-text,#F6EFE4)]/18 bg-[var(--stage-card,#22503F)] text-[var(--stage-text,#F6EFE4)]/90'
        : isJoe
        ? active
          ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)] text-white'
          : 'border-[#EAE3DE] bg-white text-[#6E605B]'
        : active
        ? 'border-[#141413] bg-[#141413] text-white'
        : 'border-[#E7E4DE] bg-white text-[#625E58]'
    );

  const actionBtnCls = isTwoGuys
    ? 'inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[var(--stage-text,#F6EFE4)]/20 bg-[var(--stage-card,#22503F)] px-2 text-[11.5px] font-bold text-[var(--stage-text,#F6EFE4)] transition-colors hover:bg-[var(--stage-card-hover,#285A48)]'
    : isJoe
    ? 'inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#EAE3DE] bg-white px-2 text-[11.5px] font-bold text-[#1A0E0C] hover:bg-[#FAF0E8]'
    : 'inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#E7E4DE] bg-white px-2 text-[11.5px] font-bold text-[#141413] hover:bg-[#F6F5F3]';

  const draftNearest = useMemo(
    () => findNearestAreaClient(draftCoords, baghdadAreas),
    [draftCoords, baghdadAreas]
  );

  return (
    <div className="space-y-2.5">
      {/* 3-Path Fast Baghdad Location Actions */}
      <div className="grid grid-cols-3 gap-1.5">
        <button
          type="button"
          onClick={() => handleLocateGps(false)}
          className={cn(
            actionBtnCls,
            locatingGps && 'ring-2 ring-[var(--brand-accent)]/50'
          )}
        >
          {locatingGps ? (
            <SpinnerGap size={15} weight="bold" className="animate-spin text-[var(--brand-accent)]" />
          ) : (
            <NavigationArrow size={14} weight="fill" className="text-[var(--brand-accent)]" />
          )}
          <span>{locatingGps ? 'تحديد...' : 'موقعي GPS'}</span>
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

      {/* Live GPS Status / Distance / Accuracy Bar */}
      {(gpsStatus || gpsLocation || deliveryEstimate?.distanceKm !== null) && (
        <div
          className={cn(
            'flex flex-wrap items-center justify-between gap-1.5 rounded-xl px-3 py-2 text-[11.5px] font-semibold',
            isTwoGuys
              ? 'bg-[var(--stage-card,#22503F)] text-[var(--stage-text,#F6EFE4)]'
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
                  ? `موقع GPS مرفق (${deliveryArea || 'بغداد'}${gpsAccuracy ? ` · ±${gpsAccuracy}م` : ''})`
                  : `توصيل إلى ${deliveryArea}`)}
            </span>
          </span>
          <div className="flex items-center gap-2">
            {deliveryEstimate?.distanceKm !== null && (
              <span className="tabular opacity-90">
                {deliveryEstimate.distanceKm} كم ·{' '}
                {deliveryEstimate.deliveryFee === 0
                  ? 'مجاني'
                  : formatIQD(deliveryEstimate.deliveryFee)}
              </span>
            )}
            {gpsLocation && (
              <button
                type="button"
                onClick={() => {
                  onChangeGps(null);
                  setGpsStatus('');
                  setGpsAccuracy(null);
                  setStreetHint('');
                }}
                aria-label="إلغاء دبوس GPS"
                className={cn(
                  'inline-flex h-5 items-center gap-0.5 rounded-full px-1.5 text-[10px] font-bold',
                  isTwoGuys
                    ? 'bg-black/25 text-[var(--stage-text,#F6EFE4)]/85 hover:bg-black/40'
                    : 'bg-black/8 text-current hover:bg-black/15'
                )}
              >
                <X size={10} weight="bold" />
                <span>إلغاء GPS</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Non-Blocking Detected Arabic Street Hint */}
      {streetHint && (
        <button
          type="button"
          onClick={() => onSuggestLandmark?.(streetHint)}
          className={cn(
            'flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-right text-[11px] font-bold transition-opacity active:opacity-80',
            isTwoGuys
              ? 'border-[var(--stage-text,#F6EFE4)]/20 bg-[var(--stage-card,#22503F)]/70 text-[var(--stage-text,#F6EFE4)]'
              : 'border-[#E7E4DE] bg-white text-[#141413]'
          )}
        >
          <span className="truncate">📍 أقرب شارع: {streetHint}</span>
          <span className="shrink-0 text-[10px] opacity-75">تعبئة تلقائية</span>
        </button>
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
            isTwoGuys ? 'text-[var(--stage-text,#F6EFE4)]/55' : 'text-[#8E8980]'
          )}
        />
        <input
          value={areaSearch}
          onChange={(e) => setAreaSearch(e.target.value)}
          placeholder="ابحث عن منطقتك ببغداد (المنصور، الكرادة، السيدية، زيونة...)"
          className={cn(inputCls, 'pr-8')}
        />
      </div>

      <div className="no-scrollbar flex max-h-[108px] flex-wrap gap-1.5 overflow-y-auto">
        {filteredAreas.map((area) => (
          <button
            key={area.nameAr}
            type="button"
            onClick={() => {
              onChangeArea(area.nameAr);
              setAreaSearch('');
              onChangeGps(null);
              setGpsStatus('');
              setGpsAccuracy(null);
              setStreetHint('');
              setDraftCoords({ lat: area.lat, lng: area.lng });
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

      {/* ==================== RTL-SAFE CAREEM/TOTERS CENTER-PIN MAP & LINK MODAL ==================== */}
      <DialogPrimitive.Root open={mapModalOpen} onOpenChange={setMapModalOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            className="pointer-events-auto fixed inset-0 z-[100] bg-black/65 backdrop-blur-[2px]"
          />
          <DialogPrimitive.Content
            dir="rtl"
            onPointerDown={(e) => e.stopPropagation()}
            onPointerMove={(e) => e.stopPropagation()}
            onPointerUp={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            className="pointer-events-auto fixed inset-x-0 bottom-0 z-[101] mx-auto flex max-h-[92dvh] w-full max-w-[520px] flex-col overflow-hidden rounded-t-[26px] bg-white text-[#141413] shadow-2xl outline-none sm:inset-auto sm:top-1/2 sm:left-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[26px]"
          >
            {/* Clean RTL Header */}
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#ECEAE4] px-4 py-3.5">
              <div className="min-w-0 flex-1">
                <DialogPrimitive.Title className="m-0 truncate text-[15px] font-extrabold text-[#141413]">
                  حدد موقع التوصيل في بغداد
                </DialogPrimitive.Title>
                <DialogPrimitive.Description className="m-0 truncate text-[11px] text-[#8E8980]">
                  حرّك الخريطة بإصبع واحد تحت الدبوس أو الصق رابط Google Maps
                </DialogPrimitive.Description>
              </div>
              <DialogPrimitive.Close asChild>
                <button
                  type="button"
                  aria-label="إغلاق الخريطة"
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#F6F5F3] text-[#625E58] hover:bg-[#ECEAE4]"
                >
                  <X size={18} weight="bold" />
                </button>
              </DialogPrimitive.Close>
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
                  {/* Place Search (div instead of nested <form> inside Checkout form) */}
                  <div className="flex shrink-0 items-center gap-2 border-b border-[#ECEAE4] px-3 py-2.5">
                    <input
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleSearchPlace(e);
                        }
                      }}
                      placeholder="ابحث عن شارع أو مول أو منطقة (مثلاً مول المنصور)..."
                      className="h-9 min-w-0 flex-1 rounded-xl border border-[#E7E4DE] bg-[#FAF9F7] px-3 text-xs outline-none focus:border-[#141413]"
                    />
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      disabled={searchingPlace}
                      onClick={handleSearchPlace}
                    >
                      {searchingPlace ? '...' : 'بحث'}
                    </Button>
                  </div>

                  {searchResults.length > 0 && (
                    <div className="max-h-32 shrink-0 divide-y divide-[#ECEAE4] overflow-y-auto border-b border-[#ECEAE4] bg-white px-3">
                      {searchResults.map((r) => (
                        <button
                          key={r.place_id}
                          type="button"
                          onClick={() => {
                            flyMapTo({ lat: Number(r.lat), lng: Number(r.lon) });
                            setSearchResults([]);
                          }}
                          className="block w-full py-2 text-right text-xs font-medium text-[#141413] hover:text-[#C8281D]"
                        >
                          {r.display_name}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Leaflet Map Canvas + Careem/Toters Floating Center-Pin Overlay */}
                  <div className="relative h-[320px] min-h-[320px] w-full shrink-0 bg-[#F1EFEA]">
                    <div
                      ref={setMapContainerEl}
                      style={{ height: '320px', width: '100%' }}
                      className="z-0"
                    />

                    {/* Fixed Center Pin that lifts smoothly while panning the map */}
                    <div className="pointer-events-none absolute top-1/2 left-1/2 z-[400] -translate-x-1/2 -translate-y-full">
                      <div
                        className={cn(
                          'flex flex-col items-center transition-transform duration-200 ease-out',
                          isMapMoving ? '-translate-y-3 scale-105' : 'translate-y-0 scale-100'
                        )}
                      >
                        <div className="mb-1 rounded-full bg-[#141413]/90 px-2.5 py-0.5 text-[10px] font-bold text-white shadow-sm whitespace-nowrap">
                          {isMapMoving ? 'أفلت لتثبيت الموقع' : draftNearest?.nameAr || 'موقع التوصيل'}
                        </div>
                        <svg
                          width="38"
                          height="46"
                          viewBox="0 0 36 44"
                          fill="none"
                          xmlns="http://www.w3.org/2000/svg"
                          style={{ filter: 'drop-shadow(0 6px 10px rgba(0,0,0,0.38))' }}
                        >
                          <path
                            d="M18 2C9.163 2 2 9.163 2 18C2 29.25 18 42 18 42C18 42 34 29.25 34 18C34 9.163 26.837 2 18 2Z"
                            fill={safePinColor}
                            stroke="#FFFFFF"
                            strokeWidth="2.5"
                          />
                          <circle cx="18" cy="17.5" r="6" fill="#FFFFFF" />
                        </svg>
                      </div>
                      <span
                        className={cn(
                          'mx-auto -mt-1.5 block h-2 rounded-full bg-black/45 blur-[2px] transition-all duration-200',
                          isMapMoving ? 'w-3 opacity-35' : 'w-5 opacity-65'
                        )}
                      />
                    </div>

                    {/* Fast GPS Fly-To Button */}
                    <button
                      type="button"
                      onClick={() => handleLocateGps(true)}
                      title="تحديد موقعي الحالي بسرعة"
                      className="absolute bottom-3 left-3 z-[400] inline-flex h-10 items-center gap-1.5 rounded-full border border-[#E7E4DE] bg-white px-3.5 text-xs font-extrabold text-[#141413] shadow-lg active:scale-95"
                    >
                      {locatingGps ? (
                        <SpinnerGap size={16} weight="bold" className="animate-spin text-[#C8281D]" />
                      ) : (
                        <Crosshair size={16} weight="bold" className="text-[#C8281D]" />
                      )}
                      <span>{locatingGps ? 'جاري التحديد...' : 'موقعي الحالي ⚡'}</span>
                    </button>
                  </div>

                  {/* Confirm Pin Footer */}
                  <div className="shrink-0 space-y-2.5 border-t border-[#ECEAE4] bg-white px-4 pt-3 pb-safe">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-extrabold text-[#141413]">
                        أقرب منطقة: {draftNearest?.nameAr || 'بغداد'}
                      </span>
                      <span className="ltr-num font-mono text-[11px] text-[#8E8980]">
                        {draftCoords.lat}, {draftCoords.lng}
                      </span>
                    </div>
                    <Button
                      type="button"
                      variant="primary"
                      size="lg"
                      className="w-full"
                      style={{ backgroundColor: safePinColor, color: '#FFFFFF' }}
                      onClick={handleConfirmMapPin}
                    >
                      <Check size={17} weight="bold" />
                      <span>تأكيد هذا الموقع</span>
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3 p-4 pb-safe">
                  <div className="rounded-xl bg-[#FAF9F7] p-3 text-xs leading-relaxed text-[#625E58]">
                    افتح خرائط <strong>Google Maps</strong> أو <strong>Waze</strong>، اضغط «مشاركة /
                    Share» على موقع بيتك، ثم اضغط <strong>لصق من الحافظة</strong> أو الصق الرابط
                    مباشرة.
                  </div>

                  <div className="flex gap-2">
                    <input
                      dir="ltr"
                      placeholder="https://maps.app.goo.gl/... or 33.3152, 44.3468"
                      value={mapLinkInput}
                      onChange={(e) => setMapLinkInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleResolveLink(e);
                        }
                      }}
                      className="h-11 min-w-0 flex-1 rounded-xl border border-[#E7E4DE] px-3 font-mono text-xs outline-none focus:border-[#141413]"
                    />
                    <button
                      type="button"
                      onClick={handlePasteFromClipboard}
                      className="inline-flex h-11 shrink-0 items-center gap-1 rounded-xl border border-[#E7E4DE] bg-[#FAF9F7] px-3 text-xs font-bold text-[#141413] hover:bg-[#F1EFEA]"
                    >
                      <ClipboardText size={16} weight="bold" className="text-[#C8281D]" />
                      <span>لصق</span>
                    </button>
                  </div>

                  {linkError && (
                    <div className="rounded-xl border border-[#FECACA] bg-[#FDF2F1] px-3 py-2 text-xs font-semibold text-[#C8281D]">
                      {linkError}
                    </div>
                  )}
                  <Button
                    type="button"
                    variant="primary"
                    size="lg"
                    className="w-full"
                    style={{ backgroundColor: safePinColor, color: '#FFFFFF' }}
                    disabled={resolvingLink}
                    onClick={handleResolveLink}
                  >
                    {resolvingLink ? 'جاري فك الرابط...' : 'استخراج وتثبيت الموقع ⚡'}
                  </Button>
                </div>
              )}
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </div>
  );
}
