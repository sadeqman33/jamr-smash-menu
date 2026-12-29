import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bell,
  BellRinging,
  Car,
  CheckCircle,
  Clock,
  Flame,
  Gift,
  MapPin,
  NavigationArrow,
  Phone,
  SpeakerHigh,
  SpeakerSlash,
  Storefront,
  WhatsappLogo,
} from '@phosphor-icons/react';
import { toast } from 'sonner';
import { Button } from './ui/primitives';
import { LoyaltyStampCard } from './LoyaltyStampCard';
import { cn } from '../lib/cn';
import {
  apiRequest,
  formatClock,
  haversineKmClient,
  isValidIraqiMobileClient,
  normalizeIraqiPhoneClient,
  ORDER_STATUS_META,
  playPagerAlert,
  toWhatsappLink,
  unlockAudioContext,
} from '../lib/api';

const PAGER_STEPS = [
  { key: 'new', label: 'تم الاستلام' },
  { key: 'preparing', label: 'قيد التحضير 🔥' },
  { key: 'ready', label: 'جاهز للاستلام ✅' },
];

export function QrPagerView({ tenantSlug = 'jamr', pagerCode = '', bootData, onOpenMenu }) {
  const storeInfo = bootData?.storeInfo || {};
  const settings = bootData?.settings || {};
  const features = bootData?.tenant?.features || {};
  const menu = bootData?.menu || [];
  const accent = storeInfo.accentColor || '#C8281D';

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Sound, Wake Lock & Flashing Alert
  const [soundUnlocked, setSoundUnlocked] = useState(false);
  const [alertFlashing, setAlertFlashing] = useState(false);
  const [wakeLockOn, setWakeLockOn] = useState(false);

  // 1-Line Phone Capture & Loyalty Stamp Card
  const [phoneInput, setPhoneInput] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('maazab_customer_v1') || '{}');
      return saved.customerPhone || '';
    } catch {
      return '';
    }
  });
  const [linkingPhone, setLinkingPhone] = useState(false);
  const [phoneLinked, setPhoneLinked] = useState(false);
  const [loyaltyStatus, setLoyaltyStatus] = useState(null);

  // Car Arrival Radar (<= 300m)
  const [radarActive, setRadarActive] = useState(false);
  const [radarDistanceM, setRadarDistanceM] = useState(null);
  const [radarError, setRadarError] = useState('');
  const [sendingArrival, setSendingArrival] = useState(false);
  const watchIdRef = useRef(null);

  const prevStatusRef = useRef(null);
  const prevRingCountRef = useRef(null);
  const wakeLockRef = useRef(null);
  const flashTimerRef = useRef(null);

  const triggerPagerBuzz = useCallback(() => {
    playPagerAlert();
    setAlertFlashing(true);
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    flashTimerRef.current = setTimeout(() => {
      // keep glowing until user taps acknowledge when status is ready
    }, 12000);
  }, []);

  const handleUnlockAudio = useCallback(async () => {
    const ok = await unlockAudioContext();
    setSoundUnlocked(ok);
    if (ok) {
      playPagerAlert();
      toast.success('تم تفعيل صوت الجرس والاهتزاز 🔔');
    } else {
      toast.info('سيعمل الاهتزاز والتنبيه المرئي فور جاهزية طلبك');
    }
  }, []);

  // Acquire Wake Lock so screen doesn't sleep while waiting at the restaurant
  useEffect(() => {
    let active = true;
    async function lock() {
      if (!('wakeLock' in navigator) || !active) return;
      try {
        wakeLockRef.current = await navigator.wakeLock.request('screen');
        setWakeLockOn(true);
      } catch {
        setWakeLockOn(false);
      }
    }
    const onVis = () => {
      if (document.visibilityState === 'visible') lock();
    };
    lock();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onVis);
      wakeLockRef.current?.release().catch(() => {});
    };
  }, []);

  // Fetch + Poll Pager Order Status every 2.5s (and SSE on localhost)
  const fetchOrder = useCallback(async () => {
    if (!tenantSlug || !pagerCode) return;
    try {
      const res = await apiRequest(
        `/api/s/${tenantSlug}/orders/${encodeURIComponent(pagerCode.toUpperCase())}`
      );
      const next = res.order;
      setOrder(next);
      setError('');

      const prevStatus = prevStatusRef.current;
      const prevRing = prevRingCountRef.current;

      const becameReady = prevStatus !== null && prevStatus !== 'ready' && next.status === 'ready';
      const gotRung = prevRing !== null && Number(next.ringCount || 0) > Number(prevRing || 0);

      if (becameReady || gotRung) {
        triggerPagerBuzz();
        toast.success(`🔔 طلبك #${next.code} جاهز للاستلام الآن!`);
      } else if (prevStatus === null && next.status === 'ready') {
        setAlertFlashing(true);
      }

      prevStatusRef.current = next.status;
      prevRingCountRef.current = Number(next.ringCount || 0);
    } catch (err) {
      setError(err.message || 'تذكرة البيجر غير موجودة');
    } finally {
      setLoading(false);
    }
  }, [tenantSlug, pagerCode, triggerPagerBuzz]);

  useEffect(() => {
    fetchOrder();
    const isLocal =
      window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    let es = null;
    if (isLocal) {
      es = new EventSource(`/api/s/${tenantSlug}/events`);
      es.addEventListener('order:updated', (e) => {
        try {
          const data = JSON.parse(e.data);
          if (data?.order?.code?.toUpperCase() === pagerCode.toUpperCase()) {
            fetchOrder();
          }
        } catch {
          // ignore
        }
      });
    }
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') fetchOrder();
    }, 2500);
    return () => {
      clearInterval(timer);
      es?.close();
    };
  }, [fetchOrder, tenantSlug, pagerCode]);

  // Repeat pager buzzer gently every 6s while flashing & ready
  useEffect(() => {
    if (!alertFlashing || order?.status !== 'ready') return;
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') {
        playPagerAlert();
      }
    }, 6000);
    return () => clearInterval(id);
  }, [alertFlashing, order?.status]);

  // Load saved loyalty if customer already has a saved phone
  useEffect(() => {
    if (!features.loyalty) return;
    if (!isValidIraqiMobileClient(phoneInput) || (!phoneLinked && !order?.hasPhone)) return;
    const normalizedPhone = normalizeIraqiPhoneClient(phoneInput);
    apiRequest(`/api/s/${tenantSlug}/loyalty?phone=${encodeURIComponent(normalizedPhone)}`)
      .then((res) => {
        if (res?.enabled && res.validPhone) setLoyaltyStatus(res);
      })
      .catch(() => {});
  }, [features.loyalty, phoneInput, phoneLinked, order?.hasPhone, order?.status, tenantSlug]);

  // Live Car Arrival Radar (Stable primitive deps — 2.5s order polling NEVER kills watchPosition!)
  const radarOrderCode = order?.code || '';
  const radarApproaching = Boolean(order?.customerApproaching);
  const radarBranchLat = order?.branchCoordinates?.lat ?? storeInfo.coordinates?.lat ?? 33.3152;
  const radarBranchLng = order?.branchCoordinates?.lng ?? storeInfo.coordinates?.lng ?? 44.3468;

  useEffect(() => {
    if (!radarActive || !radarOrderCode || radarApproaching) return;
    if (!('geolocation' in navigator)) {
      setRadarError('متصفحك لا يدعم GPS — استخدم زر "وصلت أمام الفرع الآن"');
      setRadarActive(false);
      return;
    }
    const branchCoords = { lat: radarBranchLat, lng: radarBranchLng };
    let triggered = false;
    let cancelled = false;

    const handleCoords = async (lat, lng) => {
      if (cancelled) return;
      setRadarError('');
      const km = haversineKmClient({ lat, lng }, branchCoords);
      if (km === null) return;
      const meters = Math.round(km * 1000);
      setRadarDistanceM(meters);
      if (meters <= 300 && !triggered) {
        triggered = true;
        setRadarActive(false);
        try {
          const res = await apiRequest(`/api/s/${tenantSlug}/orders/${radarOrderCode}/approaching`, {
            method: 'POST',
            body: JSON.stringify({ lat, lng, distanceMeters: meters }),
          });
          if (res.order) setOrder(res.order);
          toast.success('🚗 تم إبلاغ الكاشير بوصولك قرب الفرع!');
        } catch {
          triggered = false;
        }
      }
    };

    // Quick fresh lock without 90s stationary cache blocking moving updates
    navigator.geolocation.getCurrentPosition(
      (pos) => handleCoords(pos.coords.latitude, pos.coords.longitude),
      () => {},
      { enableHighAccuracy: false, maximumAge: 3000, timeout: 4000 }
    );

    const id = navigator.geolocation.watchPosition(
      (pos) => handleCoords(pos.coords.latitude, pos.coords.longitude),
      () => {
        if (!cancelled) {
          setRadarError('تعذّر قراءة موقعك — فعّل الموقع أو اضغط "وصلت أمام الفرع الآن"');
          setRadarActive(false);
        }
      },
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 15000 }
    );
    watchIdRef.current = id;
    return () => {
      cancelled = true;
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, [radarActive, radarOrderCode, radarApproaching, radarBranchLat, radarBranchLng, tenantSlug]);

  async function handleLinkPhone(e) {
    e.preventDefault();
    unlockAudioContext().then((ok) => ok && setSoundUnlocked(true));
    if (!order) return;
    setLinkingPhone(true);
    try {
      const res = await apiRequest(`/api/s/${tenantSlug}/orders/${order.code}/pager-phone`, {
        method: 'POST',
        body: JSON.stringify({ phone: phoneInput }),
      });
      if (res.order) setOrder(res.order);
      if (res.loyalty?.validPhone) setLoyaltyStatus(res.loyalty);
      setPhoneLinked(true);
      try {
        const prev = JSON.parse(localStorage.getItem('maazab_customer_v1') || '{}');
        localStorage.setItem(
          'maazab_customer_v1',
          JSON.stringify({ ...prev, customerPhone: phoneInput })
        );
      } catch {
        // ignore
      }
      toast.success('تم ربط رقمك للتنبيه بالواتساب واحتساب ختم الولاء 🎁');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLinkingPhone(false);
    }
  }

  async function handleManualArrival() {
    unlockAudioContext().then((ok) => ok && setSoundUnlocked(true));
    if (!order) return;
    setSendingArrival(true);
    try {
      const res = await apiRequest(`/api/s/${tenantSlug}/orders/${order.code}/approaching`, {
        method: 'POST',
        body: JSON.stringify({ manualArrival: true, distanceMeters: 50 }),
      });
      if (res.order) setOrder(res.order);
      setRadarActive(false);
      toast.success('🚗 تم إبلاغ الكاشير أنك أمام الفرع الآن!');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSendingArrival(false);
    }
  }

  if (loading) {
    return (
      <div className="grid min-h-dvh place-items-center bg-[#141413] text-sm font-bold text-white/80">
        جاري فتح البيجر الرقمي...
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="grid min-h-dvh place-items-center bg-[#F6F5F3] px-4 text-center">
        <div className="w-full max-w-[380px] rounded-3xl border border-[#E7E4DE] bg-white p-6">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#FDF2F1] text-[#C8281D]">
            <Bell size={26} weight="fill" />
          </div>
          <h1 className="mt-3 m-0 text-lg font-extrabold text-[#141413]">
            تذكرة البيجر غير موجودة
          </h1>
          <p className="mt-1 text-xs text-[#625E58]">{error || 'تأكد من مسح رمز QR الصحيح'}</p>
          <Button variant="primary" className="mt-4 w-full" onClick={onOpenMenu}>
            تصفّح منيو {storeInfo.nameAr || 'المطعم'}
          </Button>
        </div>
      </div>
    );
  }

  const isReady = order.status === 'ready';
  const isCompleted = order.status === 'completed';
  const isCancelled = order.status === 'cancelled';
  const isDeliveryOrder = order.fulfillmentType === 'delivery';
  const isIndoorWalkInPager = Boolean(order.isPager && order.pickupStyle !== 'curbside');
  const autoWhatsappActive = Boolean(
    features.whatsappAutomation &&
      settings.whatsappGatewayMode &&
      settings.whatsappGatewayMode !== 'manual'
  );
  const activeStepIdx = ORDER_STATUS_META[order.status]?.stepIndex ?? 1;

  return (
    <div
      style={{ '--brand-accent': accent }}
      className={cn(
        'min-h-dvh overflow-x-hidden px-4 py-5 transition-colors duration-500',
        isReady
          ? 'bg-[#0F5132] text-white'
          : isCompleted
          ? 'bg-[#141413] text-white'
          : 'bg-[#161514] text-white'
      )}
    >
      <div className="mx-auto flex w-full max-w-[440px] flex-col gap-4">
        {/* Top Brand Strip */}
        <header className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            {storeInfo.logoImage && (
              <div className="h-10 w-10 shrink-0 overflow-hidden rounded-2xl border border-white/15 bg-black">
                <img
                  src={storeInfo.logoImage}
                  alt={storeInfo.nameAr}
                  className="h-full w-full object-cover"
                />
              </div>
            )}
            <div className="min-w-0">
              <div className="truncate text-sm font-black text-white">
                {storeInfo.nameAr || 'المطعم'}
              </div>
              <div className="truncate text-[11px] text-white/65">
                {order.branchNameAr || storeInfo.addressShort || 'البيجر الرقمي الحي'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleUnlockAudio}
            className={cn(
              'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[11px] font-bold transition-colors',
              soundUnlocked
                ? 'border-[#25B864]/50 bg-[#25B864]/20 text-[#BBF7D0]'
                : 'border-white/25 bg-white/10 text-white animate-pulse'
            )}
          >
            {soundUnlocked ? (
              <>
                <SpeakerHigh size={15} weight="fill" />
                <span>الجرس مفعّل</span>
              </>
            ) : (
              <>
                <SpeakerSlash size={15} weight="bold" />
                <span>فعّل الصوت</span>
              </>
            )}
          </button>
        </header>

        {/* Main Digital Pager Hero Card */}
        <section
          className={cn(
            'relative overflow-hidden rounded-[28px] border p-5 text-center shadow-2xl transition-all',
            isReady
              ? 'border-[#86EFAC] bg-[#15803D] text-white'
              : isCompleted
              ? 'border-white/15 bg-white/8 text-white'
              : 'border-white/12 bg-[#22201E] text-white'
          )}
        >
          {isReady && alertFlashing && (
            <div className="pointer-events-none absolute inset-0 animate-pulse bg-[#25B864]/25" />
          )}

          <div className="relative z-10">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-black/25 px-3 py-1 text-[11px] font-bold text-white/90">
              {isReady ? (
                <BellRinging size={14} weight="fill" className="text-[#BBF7D0]" />
              ) : isCompleted ? (
                <CheckCircle size={14} weight="fill" className="text-[#86EFAC]" />
              ) : (
                <Flame size={14} weight="fill" className="text-[#FF7A45]" />
              )}
              <span>
                {isReady
                  ? 'طلبك جاهز للاستلام الآن!'
                  : isCompleted
                  ? 'تم التسليم بنجاح — بالعافية!'
                  : isCancelled
                  ? 'تم إلغاء الطلب'
                  : 'البيجر الرقمي متصل مباشرة بالمطبخ'}
              </span>
            </div>

            <div className="mt-4 text-xs font-semibold text-white/65">
              {isDeliveryOrder ? 'رقم طلب التوصيل' : 'رقم تذكرة الاستلام'}
            </div>
            <div className="ltr-num mt-1 font-mono text-[52px] font-black leading-none tracking-tight text-white">
              #{order.code}
            </div>

            <div className="mt-2 flex items-center justify-center gap-2 text-xs text-white/70">
              <Clock size={13} />
              <span>تم الفتح {formatClock(order.createdAt)}</span>
              {wakeLockOn && !isCompleted && (
                <>
                  <span>·</span>
                  <span className="text-[#86EFAC]">الشاشة تبقى مضاءة</span>
                </>
              )}
            </div>

            {/* 3-Step Visual Progress */}
            {!isCancelled && (
              <div className="mt-5 grid grid-cols-3 gap-2">
                {PAGER_STEPS.map((step, idx) => {
                  const reached = idx <= Math.min(2, activeStepIdx);
                  return (
                    <div key={step.key} className="space-y-1.5">
                      <div
                        className={cn(
                          'h-2 rounded-full transition-colors',
                          reached
                            ? isReady
                              ? 'bg-[#BBF7D0]'
                              : 'bg-[var(--brand-accent)]'
                            : 'bg-white/15'
                        )}
                      />
                      <div
                        className={cn(
                          'text-[11px] font-bold',
                          reached ? 'text-white' : 'text-white/45'
                        )}
                      >
                        {step.label}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Ready Action Banner */}
            {isReady && (
              <div className="mt-5 space-y-2.5 rounded-2xl bg-black/25 p-3.5">
                <div className="text-base font-black text-white">
                  {isDeliveryOrder
                    ? '🛵 طلبك خرج للتوصيل وهو بالطريق إليك الآن!'
                    : '✅ تفضّل باستلام طلبك من الكاونتر الآن!'}
                </div>
                {order.ringCount > 1 && (
                  <div className="text-xs font-bold text-[#BBF7D0]">
                    🔔 تم إرسال نداء جديد من الكاشير ({order.ringCount})
                  </div>
                )}
                {alertFlashing && (
                  <button
                    type="button"
                    onClick={() => setAlertFlashing(false)}
                    className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-white text-xs font-extrabold text-[#14532D]"
                  >
                    <CheckCircle size={16} weight="fill" />
                    <span>استلمت التنبيه — إيقاف الرنين</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Smart 1-Line Phone Capture + Visual Stamp Card */}
        {!isCancelled && (
          <section className="space-y-3 rounded-[24px] border border-white/12 bg-[#22201E] p-4">
            {!order.hasPhone && !phoneLinked ? (
              <form onSubmit={handleLinkPhone} className="space-y-2.5">
                <div className="flex items-start gap-2">
                  <Gift size={18} weight="fill" className="mt-0.5 shrink-0 text-[#F5A623]" />
                  <div>
                    <div className="text-xs font-extrabold text-white">
                      {autoWhatsappActive
                        ? 'أدخل رقم موبايلك لتنبيهك واتساب عند الجاهزية + كسب ختم ولاء 🎁'
                        : 'أدخل رقم موبايلك لكسب ختم ولاء 🎁 وتسهيل التواصل معك'}
                    </div>
                    <div className="mt-0.5 text-[11px] text-white/60">
                      {autoWhatsappActive
                        ? 'تقدر تقفل تليفونك وترتاح — وختم الولاء ينحسب لك تلقائياً بعد الاستلام'
                        : 'أبقِ هذه الشاشة مفتوحة ليرن الجرس تلقائياً فور الجاهزية 🔔 — وختم الولاء ينحسب لك بعد الاستلام'}
                    </div>
                  </div>
                </div>
                <div className="flex gap-2">
                  <input
                    required
                    inputMode="tel"
                    placeholder="077..."
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    className="ltr-num h-11 flex-1 rounded-xl border border-white/15 bg-black/30 px-3 font-mono text-sm text-white placeholder:text-white/40 outline-none focus:border-[#F5A623]"
                  />
                  <Button type="submit" variant="brand" className="h-11 px-4" disabled={linkingPhone}>
                    {linkingPhone ? '...' : 'ربط الرقم'}
                  </Button>
                </div>
              </form>
            ) : (
              <div className="flex items-center justify-between gap-2 rounded-xl bg-[#15803D]/20 px-3 py-2 text-xs font-bold text-[#BBF7D0]">
                <span className="inline-flex items-center gap-1.5">
                  <WhatsappLogo size={16} weight="fill" className="text-[#25B864]" />
                  <span>رقمك مربوط بالتذكرة للتنبيه والولاء</span>
                </span>
                {order.customerPhoneMasked && (
                  <span className="ltr-num font-mono text-[11px]">{order.customerPhoneMasked}</span>
                )}
              </div>
            )}

            {features.loyalty && (
              <LoyaltyStampCard
                loyaltyStatus={loyaltyStatus}
                settings={settings}
                storeInfo={storeInfo}
                menu={menu}
                tone="dark"
                compact
              />
            )}
          </section>
        )}

        {/* Curbside / Car Arrival Radar (<= 300m) — Shown ONLY for online pickup / curbside orders, hidden for indoor walk-in counter pagers */}
        {order.fulfillmentType === 'pickup' &&
          !isIndoorWalkInPager &&
          !isCompleted &&
          !isCancelled &&
          features.proximityMarketing && (
          <section className="rounded-[24px] border border-white/12 bg-[#22201E] p-4">
            <div className="flex items-start gap-2.5">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#F5A623]/15 text-[#F5A623]">
                <Car size={20} weight="fill" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-extrabold text-white">
                  رادار الوصول للسيارة والكاونتر (محيط 300 متر)
                </div>
                <div className="mt-0.5 text-[11px] text-white/65">
                  ينبّه الكاشير تلقائياً أول ما توصل يم الباب حتى يجهّزلك الطلب حار بدون انتظار
                </div>
              </div>
            </div>

            {order.customerApproaching ? (
              <div className="mt-3 flex items-center gap-2 rounded-xl border border-[#25B864]/45 bg-[#15803D]/25 px-3 py-2.5 text-xs font-extrabold text-[#BBF7D0]">
                <CheckCircle size={17} weight="fill" className="shrink-0 text-[#25B864]" />
                <span>تم إبلاغ الكاشير بوصولك أمام الفرع! 🚗</span>
              </div>
            ) : (
              <div className="mt-3 space-y-2">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => {
                      unlockAudioContext().then((ok) => ok && setSoundUnlocked(true));
                      setRadarError('');
                      setRadarActive((v) => !v);
                    }}
                    className={cn(
                      'inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border text-xs font-bold transition-colors',
                      radarActive
                        ? 'border-[#F5A623] bg-[#F5A623]/20 text-[#FDE68A]'
                        : 'border-white/18 bg-white/8 text-white'
                    )}
                  >
                    <NavigationArrow size={15} weight="fill" />
                    <span>
                      {radarActive
                        ? radarDistanceM !== null
                          ? `جاري الرصد (${radarDistanceM} م)`
                          : 'جاري تتبع اقترابك...'
                        : 'أعلم المطعم عند اقترابي 🚗'}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={sendingArrival}
                    onClick={handleManualArrival}
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-white text-xs font-extrabold text-[#141413]"
                  >
                    <MapPin size={15} weight="fill" className="text-[#C8281D]" />
                    <span>{sendingArrival ? 'جاري الإبلاغ...' : 'وصلت أمام الفرع الآن 📍'}</span>
                  </button>
                </div>

                {radarError && (
                  <div className="text-[11px] font-semibold text-[#FCA5A5]">{radarError}</div>
                )}
              </div>
            )}
          </section>
        )}

        {/* Quick Footer Actions */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onOpenMenu}
            className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/10 text-xs font-bold text-white"
          >
            <Storefront size={16} weight="bold" />
            <span>تصفّح المنيو</span>
          </button>
          <a
            href={
              storeInfo.whatsappIntl || storeInfo.phonePrimary
                ? toWhatsappLink(
                    storeInfo.whatsappIntl || storeInfo.phonePrimary,
                    `مرحباً ${storeInfo.nameAr}، أستفسر عن تذكرة البيجر #${order.code}`
                  )
                : `tel:${storeInfo.phonePrimary || ''}`
            }
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-[#15803D] text-xs font-bold text-white"
          >
            <WhatsappLogo size={16} weight="fill" />
            <span>تواصل مع الفرع</span>
          </a>
        </div>

        {storeInfo.phonePrimary && (
          <a
            href={`tel:${storeInfo.phonePrimary}`}
            className="flex items-center justify-center gap-1.5 text-[11.5px] font-semibold text-white/60"
          >
            <Phone size={13} />
            <span className="ltr-num font-mono">{storeInfo.phonePrimary}</span>
          </a>
        )}
      </div>
    </div>
  );
}
