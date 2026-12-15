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
  return `منذ ${diffHr} س`;
}

export function formatClock(isoString) {
  if (!isoString) return '';
  return new Date(isoString).toLocaleTimeString('ar-IQ', { hour: '2-digit', minute: '2-digit' });
}

export function toWhatsappLink(phone, text = '') {
  const cleaned = String(phone || '').replace(/\D/g, '');
  const intl = cleaned.startsWith('0') ? `964${cleaned.slice(1)}` : cleaned;
  return `https://wa.me/${intl}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}

export function buildWhatsappOrderText(order, storeInfo) {
  const mode = order.fulfillmentType === 'delivery' ? 'توصيل' : 'استلام من الفرع';
  const lines = [
    `طلب جديد - ${storeInfo?.nameAr || 'جمر'} (${storeInfo?.nameEn || 'JAMR'})`,
    `رقم الطلب: #${order.code}`,
    `النوع: ${mode}`,
    `الاسم: ${order.customerName}`,
    `الموبايل: ${order.customerPhone}`,
  ];
  if (order.fulfillmentType === 'delivery') {
    lines.push(`العنوان: ${order.deliveryArea}${order.deliveryLandmark ? ` (${order.deliveryLandmark})` : ''}`);
    if (order.gpsLocation) {
      lines.push(`الموقع: https://maps.google.com/?q=${order.gpsLocation.lat},${order.gpsLocation.lng}`);
    }
  } else if (order.pickupStyle === 'curbside') {
    lines.push(`السيارة: ${order.carDetails || 'استلام بالسيارة'}`);
  }
  lines.push('');
  for (const item of order.items || []) {
    const addons = item.addons?.length ? ` (+${item.addons.map((a) => a.nameAr).join('، ')})` : '';
    lines.push(`- ${item.quantity}x ${item.nameAr}${addons} = ${formatIQD(item.lineTotal)}`);
  }
  if (order.notes) lines.push('', `ملاحظة: ${order.notes}`);
  lines.push(`المجموع: ${formatIQD(order.total)}`);
  return lines.join('\n');
}

export async function apiRequest(path, options = {}) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'حدث خطأ، حاول مجدداً');
  return data;
}

export function playOrderChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    [523.25, 659.25, 1046.5].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.1);
      gain.gain.setValueAtTime(0.001, ctx.currentTime + idx * 0.1);
      gain.gain.exponentialRampToValueAtTime(0.16, ctx.currentTime + idx * 0.1 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.1 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.1);
      osc.stop(ctx.currentTime + idx * 0.1 + 0.3);
    });
  } catch {
    // ignore autoplay restriction
  }
}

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
