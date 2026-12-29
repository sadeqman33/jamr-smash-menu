export function formatIQD(amount) {
  return `${Number(amount || 0).toLocaleString('en-US')} د.ع`;
}

export function formatTimeAgo(isoString) {
  if (!isoString) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(isoString).getTime()) / 1000));
  if (diffSec < 60) return 'الآن';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `منذ ${diffMin} د`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `منذ ${diffHr} س`;
  const diffDays = Math.floor(diffHr / 24);
  return `منذ ${diffDays} ي`;
}

export function formatClock(isoString) {
  if (!isoString) return '';
  return new Date(isoString).toLocaleTimeString('ar-IQ', { hour: '2-digit', minute: '2-digit' });
}

export function formatDateShort(isoString) {
  if (!isoString) return 'دائم';
  try {
    return new Date(isoString).toLocaleDateString('ar-IQ', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return isoString;
  }
}

export function toAsciiDigits(str) {
  return String(str || '')
    .replace(/[٠-٩]/g, (ch) => String(ch.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (ch) => String(ch.charCodeAt(0) - 0x06f0));
}

export function normalizeIraqiPhoneClient(raw) {
  let d = toAsciiDigits(raw).replace(/\D/g, '');
  if (d.startsWith('00964')) d = `0${d.slice(5)}`;
  else if (d.startsWith('964')) d = `0${d.slice(3)}`;
  else if (d.length === 10 && d.startsWith('7')) d = `0${d}`;
  return d;
}

export function isValidIraqiMobileClient(raw) {
  return /^07[3-9]\d{8}$/.test(normalizeIraqiPhoneClient(raw));
}

export function toWhatsappLink(phone, text = '') {
  const cleaned = toAsciiDigits(phone).replace(/\D/g, '');
  const intl = cleaned.startsWith('0') ? `964${cleaned.slice(1)}` : cleaned;
  return `https://wa.me/${intl}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}

export function buildWhatsappOrderText(order, storeInfo) {
  const mode = order.fulfillmentType === 'delivery' ? 'توصيل' : 'استلام من الفرع';
  const lines = [
    `طلب جديد - ${storeInfo?.nameAr || 'المطعم'}${storeInfo?.nameEn ? ` (${storeInfo.nameEn})` : ''}`,
    `رقم الطلب: #${order.code}`,
    `النوع: ${mode}`,
  ];
  if (order.branchNameAr) lines.push(`الفرع: ${order.branchNameAr}`);
  lines.push(`الاسم: ${order.customerName}`);
  if (order.customerPhone) lines.push(`الموبايل: ${order.customerPhone}`);

  if (order.fulfillmentType === 'delivery') {
    lines.push(
      `العنوان: ${order.deliveryArea}${order.deliveryLandmark ? ` (${order.deliveryLandmark})` : ''}`
    );
    if (order.gpsLocation) {
      lines.push(`الموقع: https://maps.google.com/?q=${order.gpsLocation.lat},${order.gpsLocation.lng}`);
    }
  } else if (order.pickupStyle === 'curbside') {
    lines.push(`السيارة: ${order.carDetails || 'استلام بالسيارة'}`);
  }
  lines.push('');
  for (const item of order.items || []) {
    const mods = item.modifiers?.length ? ` [${item.modifiers.map((m) => m.nameAr).join('، ')}]` : '';
    const addons = item.addons?.length ? ` (+${item.addons.map((a) => a.nameAr).join('، ')})` : '';
    const rems = item.removals?.length ? ` (${item.removals.join('، ')})` : '';
    lines.push(`- ${item.quantity}x ${item.nameAr}${mods}${addons}${rems} = ${formatIQD(item.lineTotal)}`);
  }
  if (order.discountAmount > 0) {
    lines.push(`خصم (${order.promoCode || 'كود'}): -${formatIQD(order.discountAmount)}`);
  }
  if (order.loyaltyDiscountAmount > 0) {
    lines.push(`🎁 خصم مكافأة الولاء: -${formatIQD(order.loyaltyDiscountAmount)}`);
  }
  if (order.loyaltyFreeDelivery) {
    lines.push('🎁 مكافأة الولاء: توصيل مجاني');
  }
  if (order.notes) lines.push('', `ملاحظة: ${order.notes}`);
  lines.push(`الإجمالي: ${formatIQD(order.total)}`);
  return lines.join('\n');
}

export async function apiRequest(path, options = {}) {
  const res = await fetch(path, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || data.messageAr || 'حدث خطأ، حاول مجدداً');
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export function haversineKmClient(a, b) {
  if (!a || !b || !Number.isFinite(Number(a.lat)) || !Number.isFinite(Number(b.lat))) return null;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(Number(b.lat) - Number(a.lat));
  const dLng = toRad(Number(b.lng) - Number(a.lng));
  const s1 = Math.sin(dLat / 2);
  const s2 = Math.sin(dLng / 2);
  const h = s1 * s1 + Math.cos(toRad(Number(a.lat))) * Math.cos(toRad(Number(b.lat))) * s2 * s2;
  return Number((2 * R * Math.asin(Math.sqrt(h))).toFixed(2));
}

export function estimateDeliveryClient({
  fulfillmentType,
  subtotal,
  subtotalAfterDiscount,
  settings,
  storeInfo,
  branches,
  baghdadAreas,
  gpsLocation,
  deliveryArea,
  distancePricingEnabled,
  freeDeliveryOverride,
}) {
  const activeBranches = (branches || []).filter((b) => b.active !== false);
  const fallbackBranch = activeBranches[0] || {
    id: 'main',
    nameAr: storeInfo?.addressShort || storeInfo?.nameAr || 'الفرع الرئيسي',
    coordinates: storeInfo?.coordinates || { lat: 33.3152, lng: 44.3468 },
    whatsappIntl: storeInfo?.whatsappIntl || '',
  };

  const qualifyingSubtotal = Number(subtotal ?? subtotalAfterDiscount) || 0;
  if (fulfillmentType !== 'delivery' || qualifyingSubtotal <= 0) {
    return { deliveryFee: 0, distanceKm: null, branch: fallbackBranch };
  }

  let coords =
    gpsLocation && Number.isFinite(Number(gpsLocation.lat)) && Number.isFinite(Number(gpsLocation.lng))
      ? { lat: Number(gpsLocation.lat), lng: Number(gpsLocation.lng) }
      : null;

  if (!coords && deliveryArea && Array.isArray(baghdadAreas)) {
    const t = String(deliveryArea).trim();
    const matched = baghdadAreas.find(
      (n) => n.nameAr === t || (t.length >= 4 && (t.includes(n.nameAr) || n.nameAr.includes(t)))
    );
    if (matched) coords = { lat: matched.lat, lng: matched.lng };
  }

  let branch = fallbackBranch;
  let distanceKm = null;
  if (coords && activeBranches.length) {
    let bestD = Infinity;
    for (const b of activeBranches) {
      const d = haversineKmClient(coords, b.coordinates || storeInfo?.coordinates);
      if (d !== null && d < bestD) {
        bestD = d;
        branch = b;
      }
    }
    if (Number.isFinite(bestD)) distanceKm = bestD;
  }

  if (freeDeliveryOverride) return { deliveryFee: 0, distanceKm, branch };
  if (settings?.freeDeliveryThreshold > 0 && qualifyingSubtotal >= settings.freeDeliveryThreshold) {
    return { deliveryFee: 0, distanceKm, branch };
  }

  if (distancePricingEnabled && settings?.deliveryPricingMode === 'distance' && distanceKm !== null) {
    const tiers = settings.distanceTiers?.length
      ? settings.distanceTiers
      : [
          { maxKm: 2, fee: 2000 },
          { maxKm: 5, fee: 2500 },
          { maxKm: 8, fee: 3000 },
          { maxKm: 12, fee: 4000 },
          { maxKm: 999, fee: 5000 },
        ];
    const sorted = [...tiers].sort((a, b) => Number(a.maxKm) - Number(b.maxKm));
    const matched = sorted.find((t) => distanceKm <= Number(t.maxKm)) || sorted[sorted.length - 1];
    return { deliveryFee: Number(matched?.fee || 0), distanceKm, branch };
  }

  return { deliveryFee: Number(settings?.deliveryFee || 0), distanceKm, branch };
}

let sharedAudioCtx = null;

function getSharedAudioContext() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx) sharedAudioCtx = new AudioCtx();
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

export async function unlockAudioContext() {
  const ctx = getSharedAudioContext();
  if (!ctx) return false;
  try {
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    return ctx.state === 'running';
  } catch {
    return false;
  }
}

export function playOrderChime(loud = false) {
  try {
    const ctx = getSharedAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const notes = loud ? [659.25, 880, 1046.5, 1318.5] : [523.25, 659.25, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = loud ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.095);
      gain.gain.setValueAtTime(0.001, ctx.currentTime + idx * 0.095);
      gain.gain.exponentialRampToValueAtTime(loud ? 0.24 : 0.16, ctx.currentTime + idx * 0.095 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.095 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.095);
      osc.stop(ctx.currentTime + idx * 0.095 + 0.3);
    });
  } catch {
    // ignore autoplay restriction
  }
}

export function playPagerAlert() {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate([350, 140, 350, 140, 500]);
    }
  } catch {
    // ignore unsupported vibration
  }
  try {
    const ctx = getSharedAudioContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const notes = [880, 1174.66, 880, 1174.66, 1396.91];
    notes.forEach((freq, idx) => {
      const start = ctx.currentTime + idx * 0.14;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.28, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.13);
    });
    return ctx.state === 'running';
  } catch {
    return false;
  }
}

export const PLAN_LABELS = {
  dhiyafa: 'مَعزَب ضيافة',
  azeema: 'مَعزَب عَزيمة',
  diwan: 'دِيوان المَعزَب',
  signature: 'مَعزَب خاص',
};

export const BILLING_LABELS = {
  monthly: 'شهري',
  annual: 'سنوي',
  lifetime: 'تملّك دائم',
};

export const ORDER_STATUS_META = {
  new: {
    label: 'طلب جديد',
    short: 'جديد',
    badgeClass: 'bg-[#FDF2F1] text-[#C8281D] border-[#F6C8C4]',
    barColor: '#C8281D',
    stepIndex: 0,
  },
  preparing: {
    label: 'قيد التحضير',
    short: 'تحضير',
    badgeClass: 'bg-[#FEF7EC] text-[#B45309] border-[#F6D6A4]',
    barColor: '#D97706',
    stepIndex: 1,
  },
  ready: {
    label: 'جاهز / بالطريق',
    short: 'جاهز',
    badgeClass: 'bg-[#EEFBF3] text-[#15803D] border-[#BBE9CB]',
    barColor: '#15803D',
    stepIndex: 2,
  },
  completed: {
    label: 'مكتمل',
    short: 'مكتمل',
    badgeClass: 'bg-[#F3F4F6] text-[#4B5563] border-[#E5E7EB]',
    barColor: '#6B7280',
    stepIndex: 3,
  },
  cancelled: {
    label: 'ملغي',
    short: 'ملغي',
    badgeClass: 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]',
    barColor: '#DC2626',
    stepIndex: -1,
  },
};

export const PAYMENT_LABELS = {
  cash: 'نقداً عند الاستلام',
  zaincash: 'زين كاش',
  card: 'بطاقة مصرفية',
};
