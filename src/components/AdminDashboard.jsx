import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  Bell,
  BellSlash,
  Moped,
  CheckCircle,
  Clock,
  ArrowSquareOut,
  Flame,
  MapPin,
  WhatsappLogo,
  Phone,
  Plus,
  Printer,
  FloppyDisk,
  Storefront,
  Trash,
  XCircle,
  Car,
  Bag,
  Camera,
  Palette,
  Sparkle,
  UploadSimple,
  Image as ImageIcon,
  Eye,
  LockSimple,
  SignOut,
  QrCode,
  DownloadSimple,
  Copy,
  Megaphone,
  Tag,
  Gift,
  DeviceTabletSpeaker,
  Crown,
  X,
} from '@phosphor-icons/react';
import { toast } from 'sonner';
import { Button, Switch, Tabs, TabsList, TabsTrigger } from './ui/primitives';
import { cn } from '../lib/cn';
import {
  apiRequest,
  BILLING_LABELS,
  formatClock,
  formatDateShort,
  formatIQD,
  formatTimeAgo,
  ORDER_STATUS_META,
  PAYMENT_LABELS,
  PLAN_LABELS,
  playOrderChime,
  toWhatsappLink,
} from '../lib/api';
import { formatAttributionLabel } from '../lib/tracking';
import { compressCover, compressLogo, compressMenuPhoto } from '../lib/imageUpload';

const PICKUP_SLOT_LABELS = {
  asap: 'أقرب وقت',
  '30m': 'بعد 30 د',
  '45m': 'بعد 45 د',
};

const BRAND_SWATCHES = [
  { hex: '#C8281D', label: 'أحمر جمر' },
  { hex: '#FF562A', label: 'ناري' },
  { hex: '#E6624D', label: 'كورال' },
  { hex: '#141413', label: 'فحمي' },
  { hex: '#B45309', label: 'ذهبي' },
  { hex: '#15803D', label: 'زمردي' },
];

const THEME_CARDS = [
  {
    id: 'clean',
    title: 'العصري النظيف',
    subtitle: 'ستايل Deliveroo / Toters نهاري هادئ ومنظّم',
    badge: 'كلاسيك',
  },
  {
    id: 'joeburger',
    title: 'ستايل جو برجر',
    subtitle: 'كريمي دافئ + شريط عروض + كاروسيل الأكثر طلباً',
    badge: 'تحويل عالٍ',
  },
  {
    id: 'twoguys',
    title: 'ستايل 2Guys',
    subtitle: 'أخضر غابات داكن + بطاقات دائرية بارزة + شريط زجاجي',
    badge: 'بوتيك',
  },
];

function ThemeMiniPreview({ themeId }) {
  if (themeId === 'joeburger') {
    return (
      <div className="h-[108px] w-full overflow-hidden rounded-xl border border-[#EAE3DE] bg-[#FEFBF8] p-2">
        <div className="flex items-center justify-between">
          <div className="h-2.5 w-12 rounded-full bg-[#1A0E0C]" />
          <div className="h-3.5 w-3.5 rounded-full bg-[#FF562A]" />
        </div>
        <div className="mt-1.5 h-3 w-full rounded-md bg-[#FFE6D2]" />
        <div className="mt-1.5 h-7 w-full rounded-lg bg-[#1A0E0C]/85" />
        <div className="mt-1.5 grid grid-cols-3 gap-1.5">
          <div className="h-8 rounded-lg border border-[#EAE3DE] bg-white p-1">
            <div className="h-full w-full rounded-md bg-[#FAF0E8]" />
          </div>
          <div className="h-8 rounded-lg border border-[#EAE3DE] bg-white p-1">
            <div className="h-full w-full rounded-md bg-[#FAF0E8]" />
          </div>
          <div className="h-8 rounded-lg border border-[#EAE3DE] bg-white p-1">
            <div className="h-full w-full rounded-md bg-[#FF562A]/20" />
          </div>
        </div>
      </div>
    );
  }

  if (themeId === 'twoguys') {
    return (
      <div className="flex h-[108px] w-full flex-col justify-between overflow-hidden rounded-xl border border-[#22503F] bg-[#193F32] p-2">
        <div className="flex items-center justify-between">
          <div className="h-2.5 w-11 rounded-full bg-[#F6EFE4]" />
          <div className="h-2.5 w-8 rounded-full bg-[#F6EFE4]/20" />
        </div>
        <div className="flex gap-1.5">
          <div className="h-3 w-10 rounded-full bg-[#F6EFE4]" />
          <div className="h-3 w-10 rounded-full border border-[#F6EFE4]/25" />
        </div>
        <div className="grid grid-cols-2 gap-1.5 pt-2">
          <div className="relative rounded-lg bg-[#22503F] p-1.5 pt-3">
            <div className="mx-auto -mt-4 h-5 w-5 rounded-full bg-[#E6624D] ring-2 ring-[#F6EFE4]/30" />
            <div className="mt-1.5 h-1.5 w-8 rounded-full bg-[#F6EFE4]/80" />
          </div>
          <div className="relative rounded-lg bg-[#22503F] p-1.5 pt-3">
            <div className="mx-auto -mt-4 h-5 w-5 rounded-full bg-[#F6EFE4]/85 ring-2 ring-[#E6624D]/40" />
            <div className="mt-1.5 h-1.5 w-8 rounded-full bg-[#F6EFE4]/80" />
          </div>
        </div>
        <div className="h-3.5 w-full rounded-full bg-[#10291F] p-0.5">
          <div className="h-full w-2/3 rounded-full bg-[#E6624D]" />
        </div>
      </div>
    );
  }

  return (
    <div className="h-[108px] w-full overflow-hidden rounded-xl border border-[#E7E4DE] bg-[#F6F5F3] p-2">
      <div className="h-9 w-full rounded-lg bg-[#161311]" />
      <div className="-mt-2 rounded-lg border border-[#ECEAE4] bg-white p-1.5 shadow-xs">
        <div className="flex items-center justify-between">
          <div className="h-2 w-12 rounded-full bg-[#141413]" />
          <div className="h-2 w-6 rounded-full bg-[#15803D]/30" />
        </div>
        <div className="mt-2 space-y-1.5">
          <div className="flex items-center justify-between">
            <div className="h-2 w-16 rounded-full bg-[#E7E4DE]" />
            <div className="h-4 w-4 rounded-md bg-[#C8281D]/85" />
          </div>
          <div className="flex items-center justify-between">
            <div className="h-2 w-14 rounded-full bg-[#E7E4DE]" />
            <div className="h-4 w-4 rounded-md bg-[#F1EFEA]" />
          </div>
        </div>
      </div>
    </div>
  );
}

function PlanLockBanner({ requiredPlanLabel, salesWhatsapp, storeName }) {
  const msg = `مرحباً فريق مَعزَب (MS Group)، أرغب بترقية مطعم "${storeName}" إلى باقة ${requiredPlanLabel}.`;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#F6D6A4] bg-[#FEF7EC] px-3.5 py-2.5 text-xs">
      <div className="flex items-center gap-2 font-bold text-[#92400E]">
        <Crown size={16} weight="fill" className="shrink-0 text-[#B45309]" />
        <span>هذه الميزة متاحة في باقة {requiredPlanLabel}</span>
      </div>
      <a
        href={toWhatsappLink(salesWhatsapp || '9647704008822', msg)}
        target="_blank"
        rel="noreferrer"
        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#141413] px-3 text-[11px] font-bold text-white"
      >
        <WhatsappLogo size={14} weight="fill" className="text-[#25B864]" />
        <span>ترقية الباقة</span>
      </a>
    </div>
  );
}

export function AdminDashboard({
  tenantSlug = 'jamr',
  tenantMeta,
  platform,
  adminAuthenticated,
  onLoginSuccess,
  onLogout,
  storeInfo,
  settings,
  categories = [],
  menu = [],
  orders = [],
  stats,
  promoCodes = [],
  branches = [],
  sseConnected,
  soundEnabled,
  onToggleSound,
  onGoStorefront,
  onSyncNow,
}) {
  const features = tenantMeta?.features || {};

  // Login Gate State
  const [pinInput, setPinInput] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState('');

  // Tabs & Filters
  const [activeTab, setActiveTab] = useState('orders');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [busyOrderCode, setBusyOrderCode] = useState('');

  // POS Wake Lock & QR Modal
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const wakeLockSentinelRef = useRef(null);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');

  // Menu Editor
  const [priceDrafts, setPriceDrafts] = useState({});
  const [uploadingItemId, setUploadingItemId] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [newItem, setNewItem] = useState({
    nameAr: '',
    nameEn: '',
    categoryId: categories[0]?.id || 'burgers',
    price: 6500,
    description: '',
    badge: 'جديد',
    image: '',
  });

  // Branding & Settings Drafts
  const [brandDraft, setBrandDraft] = useState(storeInfo);
  const [savingBrand, setSavingBrand] = useState(false);
  const [uploadingBrandImg, setUploadingBrandImg] = useState('');

  const [settingsDraft, setSettingsDraft] = useState(settings);
  const [capiTokenDraft, setCapiTokenDraft] = useState('');
  const [newPinDraft, setNewPinDraft] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);
  const [savingThemeId, setSavingThemeId] = useState('');

  // Promo Codes Manager
  const [promosDraft, setPromosDraft] = useState(promoCodes);
  const [newPromo, setNewPromo] = useState({
    code: '',
    type: 'percent',
    value: 15,
    maxDiscount: 5000,
    minSubtotal: 10000,
  });

  // Branches Manager
  const [branchesDraft, setBranchesDraft] = useState(branches);
  const [newBranch, setNewBranch] = useState({
    nameAr: '',
    addressAr: '',
    lat: 33.2985,
    lng: 44.4328,
    phone: storeInfo?.phonePrimary || '',
  });

  const logoInputRef = useRef(null);
  const coverInputRef = useRef(null);
  const newItemPhotoRef = useRef(null);

  useEffect(() => {
    setSettingsDraft(settings);
  }, [settings]);

  useEffect(() => {
    setBrandDraft(storeInfo);
  }, [storeInfo]);

  useEffect(() => {
    setPromosDraft(promoCodes);
  }, [promoCodes]);

  useEffect(() => {
    setBranchesDraft(branches);
  }, [branches]);

  // Persistent Kitchen Ring: repeats every 4.5s while any order is still 'new'
  const hasNewOrders = useMemo(() => orders.some((o) => o.status === 'new'), [orders]);
  useEffect(() => {
    if (!adminAuthenticated || !soundEnabled || !hasNewOrders) return;
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') {
        playOrderChime(true);
      }
    }, 4500);
    return () => clearInterval(id);
  }, [adminAuthenticated, soundEnabled, hasNewOrders]);

  // POS Kiosk Screen Wake Lock
  useEffect(() => {
    async function acquireLock() {
      if (!wakeLockActive || !('wakeLock' in navigator)) return;
      try {
        wakeLockSentinelRef.current = await navigator.wakeLock.request('screen');
      } catch {
        // ignore unsupported/blocked wakeLock
      }
    }
    function handleVis() {
      if (document.visibilityState === 'visible' && wakeLockActive) acquireLock();
    }
    if (wakeLockActive) {
      acquireLock();
      document.addEventListener('visibilitychange', handleVis);
    } else if (wakeLockSentinelRef.current) {
      wakeLockSentinelRef.current.release().catch(() => {});
      wakeLockSentinelRef.current = null;
    }
    return () => {
      document.removeEventListener('visibilitychange', handleVis);
      if (wakeLockSentinelRef.current) {
        wakeLockSentinelRef.current.release().catch(() => {});
        wakeLockSentinelRef.current = null;
      }
    };
  }, [wakeLockActive]);

  // Generate print-ready QR code PNG when QR modal opens
  const publicMenuUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return `${window.location.origin}/s/${tenantSlug}`;
  }, [tenantSlug]);

  useEffect(() => {
    if (!qrModalOpen) return;
    const onKey = (ev) => {
      if (ev.key === 'Escape') setQrModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [qrModalOpen]);

  useEffect(() => {
    if (!qrModalOpen || !publicMenuUrl) return;
    QRCode.toDataURL(publicMenuUrl, {
      width: 1024,
      margin: 2,
      color: { dark: '#141413', light: '#FFFFFF' },
    })
      .then(setQrDataUrl)
      .catch(() => {});
  }, [qrModalOpen, publicMenuUrl]);

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (typeFilter !== 'all' && o.fulfillmentType !== typeFilter) return false;
      return true;
    });
  }, [orders, statusFilter, typeFilter]);

  const daysUntilExpiry = useMemo(() => {
    if (!tenantMeta?.expiresAt || tenantMeta?.billingCycle === 'lifetime') return null;
    const diff = new Date(tenantMeta.expiresAt).getTime() - Date.now();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  }, [tenantMeta]);

  async function handleAdminLogin(e) {
    e.preventDefault();
    setLoginError('');
    setLoggingIn(true);
    try {
      await apiRequest(`/api/s/${tenantSlug}/admin/login`, {
        method: 'POST',
        body: JSON.stringify({ pin: pinInput }),
      });
      setPinInput('');
      toast.success('تم تسجيل الدخول بنجاح');
      await onLoginSuccess?.();
    } catch (err) {
      setLoginError(err.message);
    } finally {
      setLoggingIn(false);
    }
  }

  async function handleAdminLogout() {
    try {
      await apiRequest(`/api/s/${tenantSlug}/admin/logout`, { method: 'POST' });
    } catch {
      // ignore
    }
    onLogout?.();
    toast.info('تم تسجيل الخروج');
  }

  function printKitchenTicket(order) {
    const w = window.open('', '_blank', 'width=360,height=620');
    if (!w) return;
    const paper = settings?.thermalPaperWidth === '80mm' ? '80mm' : '58mm';
    const maxPx = paper === '80mm' ? '300px' : '216px';
    const modeLabel = order.fulfillmentType === 'delivery' ? 'توصيل' : 'استلام';
    const itemsHtml = (order.items || [])
      .map(
        (it) => `
        <div style="margin:6px 0;">
          <div style="display:flex;justify-content:space-between;font-weight:800;font-size:13px;">
            <span>${it.quantity}× ${it.nameAr}</span>
            <span>${formatIQD(it.lineTotal)}</span>
          </div>
          ${
            it.modifiers?.length
              ? `<div style="font-size:11px;font-weight:700;">• ${it.modifiers.map((m) => m.nameAr).join(' / ')}</div>`
              : ''
          }
          ${
            it.addons?.length
              ? `<div style="font-size:11px;color:#333;">+ ${it.addons.map((a) => a.nameAr).join('، ')}</div>`
              : ''
          }
          ${
            it.removals?.length
              ? `<div style="font-size:12px;font-weight:900;border:1px solid #000;padding:2px 4px;margin-top:2px;">⚠ ${it.removals.join(' · ')}</div>`
              : ''
          }
        </div>
      `
      )
      .join('');

    w.document.write(`
      <html lang="ar" dir="rtl">
        <head>
          <meta charset="utf-8" />
          <title>#${order.code}</title>
          <style>
            @page { size: ${paper} auto; margin: 0; }
            body { font-family: Arial, sans-serif; padding: 10px; color: #000; max-width: ${maxPx}; margin: auto; font-size: 12px; }
            hr { border: none; border-top: 1px dashed #000; margin: 8px 0; }
            h2, h3 { margin: 2px 0; text-align: center; }
          </style>
        </head>
        <body>
          <h2>${storeInfo.nameAr} ${storeInfo.nameEn ? `— ${storeInfo.nameEn}` : ''}</h2>
          <h3 dir="ltr" style="font-size:18px;">#${order.code}</h3>
          <div style="text-align:center;">${formatClock(order.createdAt)} · ${modeLabel}${
      order.branchNameAr ? ` · ${order.branchNameAr}` : ''
    }</div>
          <hr/>
          <div><strong>${order.customerName}</strong> — <span dir="ltr">${order.customerPhone}</span></div>
          ${
            order.fulfillmentType === 'delivery'
              ? `<div>${order.deliveryArea} ${order.deliveryLandmark || ''} ${
                  order.distanceKm ? `(${order.distanceKm} كم)` : ''
                }</div>`
              : `<div>${PICKUP_SLOT_LABELS[order.pickupSlot] || ''} ${
                  order.carDetails ? `(${order.carDetails})` : ''
                }</div>`
          }
          <hr/>
          ${itemsHtml}
          ${order.notes ? `<hr/><div style="font-weight:800;">ملاحظة: ${order.notes}</div>` : ''}
          <hr/>
          ${
            order.discountAmount > 0
              ? `<div style="display:flex;justify-content:space-between;"><span>خصم (${order.promoCode || ''})</span><span>-${formatIQD(order.discountAmount)}</span></div>`
              : ''
          }
          <div style="display:flex;justify-content:space-between;"><span>التوصيل</span><span>${
            order.deliveryFee === 0 ? 'مجاني' : formatIQD(order.deliveryFee)
          }</span></div>
          <div style="display:flex;justify-content:space-between;font-size:15px;font-weight:900;margin-top:4px;">
            <span>الإجمالي (${PAYMENT_LABELS[order.paymentMethod] || ''})</span>
            <span>${formatIQD(order.total)}</span>
          </div>
          <div style="text-align:center;margin-top:10px;font-size:10px;">مَعزَب POS • MS Group</div>
        </body>
      </html>
    `);
    w.document.close();
    w.focus();
    setTimeout(() => w.print(), 200);
  }

  async function updateOrderStatus(order, status) {
    setBusyOrderCode(order.code);
    try {
      await apiRequest(`/api/s/${tenantSlug}/orders/${order.code}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await onSyncNow?.();
      toast.success(`#${order.code} — ${ORDER_STATUS_META[status]?.label}`);
      if (status === 'preparing' && features.thermalPrint && settings?.autoPrintOnAccept) {
        printKitchenTicket(order);
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyOrderCode('');
    }
  }

  async function toggleItemAvailability(item, nextVal) {
    try {
      await apiRequest(`/api/s/${tenantSlug}/menu/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ available: nextVal }),
      });
      await onSyncNow?.();
      toast.success(nextVal ? `${item.nameAr}: متوفر` : `${item.nameAr}: غير متوفر`);
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function saveItemPrice(item) {
    const nextPrice = Number(priceDrafts[item.id]);
    if (!Number.isFinite(nextPrice) || nextPrice < 250) return;
    try {
      await apiRequest(`/api/s/${tenantSlug}/menu/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ price: nextPrice }),
      });
      setPriceDrafts((prev) => {
        const copy = { ...prev };
        delete copy[item.id];
        return copy;
      });
      await onSyncNow?.();
      toast.success(`تم تحديث السعر: ${formatIQD(nextPrice)}`);
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function handleExistingItemPhoto(item, file) {
    if (!file) return;
    setUploadingItemId(item.id);
    try {
      const dataUrl = await compressMenuPhoto(file);
      await apiRequest(`/api/s/${tenantSlug}/menu/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ image: dataUrl }),
      });
      await onSyncNow?.();
      toast.success(`تم تحديث صورة ${item.nameAr}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUploadingItemId('');
    }
  }

  async function handleNewItemPhotoSelect(file) {
    if (!file) return;
    try {
      const dataUrl = await compressMenuPhoto(file);
      setNewItem((prev) => ({ ...prev, image: dataUrl }));
      toast.success('تم تجهيز صورة الصنف');
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function handleCreateMenuItem(e) {
    e.preventDefault();
    try {
      const payload = { ...newItem };
      if (!payload.image) delete payload.image;
      await apiRequest(`/api/s/${tenantSlug}/menu`, { method: 'POST', body: JSON.stringify(payload) });
      setNewItem({
        nameAr: '',
        nameEn: '',
        categoryId: categories[0]?.id || 'burgers',
        price: 6500,
        description: '',
        badge: 'جديد',
        image: '',
      });
      setShowAddForm(false);
      await onSyncNow?.();
      toast.success('تمت إضافة الصنف ونشره');
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function handleDeleteItem(item) {
    if (!window.confirm(`حذف "${item.nameAr}"؟`)) return;
    try {
      await apiRequest(`/api/s/${tenantSlug}/menu/${item.id}`, { method: 'DELETE' });
      await onSyncNow?.();
      toast.success('تم الحذف');
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function handleSelectTheme(themeId) {
    setSavingThemeId(themeId);
    try {
      await apiRequest(`/api/s/${tenantSlug}/settings`, {
        method: 'PATCH',
        body: JSON.stringify({ theme: themeId }),
      });
      await onSyncNow?.();
      const label = THEME_CARDS.find((t) => t.id === themeId)?.title || themeId;
      toast.success(`تم تفعيل ${label}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingThemeId('');
    }
  }

  async function handleBrandFileUpload(kind, file) {
    if (!file) return;
    setUploadingBrandImg(kind);
    try {
      const dataUrl = kind === 'logo' ? await compressLogo(file) : await compressCover(file);
      setBrandDraft((prev) => ({
        ...prev,
        [kind === 'logo' ? 'logoImage' : 'coverImage']: dataUrl,
      }));
      toast.success(
        kind === 'logo' ? 'تم تجهيز اللوغو — اضغط حفظ الهوية' : 'تم تجهيز الغلاف — اضغط حفظ الهوية'
      );
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUploadingBrandImg('');
    }
  }

  async function handleSaveBrand(e) {
    e.preventDefault();
    setSavingBrand(true);
    try {
      await apiRequest(`/api/s/${tenantSlug}/store-info`, {
        method: 'PATCH',
        body: JSON.stringify({
          nameAr: brandDraft.nameAr,
          nameEn: brandDraft.nameEn,
          subtitleAr: brandDraft.subtitleAr,
          tagline: brandDraft.tagline,
          addressAr: brandDraft.addressAr,
          addressShort: brandDraft.addressShort,
          hoursText: brandDraft.hoursText,
          phonePrimary: brandDraft.phonePrimary,
          whatsappIntl: brandDraft.whatsappIntl,
          handle: brandDraft.handle,
          mapsUrl: brandDraft.mapsUrl,
          logoImage: brandDraft.logoImage,
          coverImage: brandDraft.coverImage,
          accentColor: brandDraft.accentColor,
        }),
      });
      await onSyncNow?.();
      toast.success('تم حفظ هوية المطعم بنجاح');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingBrand(false);
    }
  }

  async function handleSaveSettings(e, extraPayload = {}) {
    if (e) e.preventDefault();
    setSavingSettings(true);
    try {
      const payload = {
        ...settingsDraft,
        deliveryFee: Number(settingsDraft.deliveryFee) || 0,
        freeDeliveryThreshold: Number(settingsDraft.freeDeliveryThreshold) || 0,
        loyaltyEveryNthOrder: Number(settingsDraft.loyaltyEveryNthOrder) || 5,
        ...extraPayload,
      };
      if (capiTokenDraft.trim()) payload.capiToken = capiTokenDraft.trim();
      if (newPinDraft.trim().length >= 4) payload.newAdminPin = newPinDraft.trim();
      await apiRequest(`/api/s/${tenantSlug}/settings`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      setCapiTokenDraft('');
      setNewPinDraft('');
      await onSyncNow?.();
      toast.success('تم الحفظ بنجاح');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingSettings(false);
    }
  }

  async function quickToggleOpen(checked) {
    try {
      await apiRequest(`/api/s/${tenantSlug}/settings`, {
        method: 'PATCH',
        body: JSON.stringify({ isOpen: checked }),
      });
      await onSyncNow?.();
      toast.success(checked ? 'تم فتح استقبال الطلبات' : 'تم إغلاق المطعم مؤقتاً');
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function handleAddPromo(e) {
    e.preventDefault();
    const code = newPromo.code.trim().toUpperCase();
    if (code.length < 2) return;
    const labelAr =
      newPromo.type === 'free_delivery'
        ? 'توصيل مجاني'
        : newPromo.type === 'fixed'
        ? `خصم ${formatIQD(newPromo.value)}`
        : `خصم ${newPromo.value}%${newPromo.maxDiscount > 0 ? ` (بحد أقصى ${formatIQD(newPromo.maxDiscount)})` : ''}`;
    const nextList = [
      ...promosDraft.filter((p) => p.code !== code),
      { ...newPromo, code, active: true, labelAr },
    ];
    setPromosDraft(nextList);
    setNewPromo({ code: '', type: 'percent', value: 15, maxDiscount: 5000, minSubtotal: 10000 });
    await handleSaveSettings(null, { promoCodes: nextList });
  }

  async function handleTogglePromo(code, active) {
    const nextList = promosDraft.map((p) => (p.code === code ? { ...p, active } : p));
    setPromosDraft(nextList);
    await handleSaveSettings(null, { promoCodes: nextList });
  }

  async function handleDeletePromo(code) {
    const nextList = promosDraft.filter((p) => p.code !== code);
    setPromosDraft(nextList);
    await handleSaveSettings(null, { promoCodes: nextList });
  }

  async function handleAddBranch(e) {
    e.preventDefault();
    if (!newBranch.nameAr.trim()) return;
    const digits = String(newBranch.phone || storeInfo.phonePrimary).replace(/\D/g, '');
    const wa = digits.startsWith('0') ? `964${digits.slice(1)}` : digits;
    const nextBranches = [
      ...branchesDraft,
      {
        id: `br-${Date.now().toString(36)}`,
        nameAr: newBranch.nameAr.trim(),
        addressAr: newBranch.addressAr.trim(),
        coordinates: { lat: Number(newBranch.lat) || 33.3152, lng: Number(newBranch.lng) || 44.3468 },
        phone: newBranch.phone || storeInfo.phonePrimary,
        whatsappIntl: wa,
        active: true,
      },
    ];
    setBranchesDraft(nextBranches);
    setNewBranch({ nameAr: '', addressAr: '', lat: 33.2985, lng: 44.4328, phone: storeInfo.phonePrimary });
    await handleSaveSettings(null, { branches: nextBranches });
  }

  async function handleDeleteBranch(id) {
    if (branchesDraft.length <= 1) {
      toast.error('يجب بقاء فرع واحد على الأقل');
      return;
    }
    const nextBranches = branchesDraft.filter((b) => b.id !== id);
    setBranchesDraft(nextBranches);
    await handleSaveSettings(null, { branches: nextBranches });
  }

  // ==================== LOGIN GATE VIEW ====================
  if (!adminAuthenticated) {
    return (
      <div className="grid min-h-dvh place-items-center bg-[#F6F5F3] px-4">
        <div className="w-full max-w-[400px] rounded-[26px] border border-[#E7E4DE] bg-white p-6 shadow-[0_12px_36px_rgba(20,20,19,0.06)]">
          <div className="flex flex-col items-center text-center">
            <div className="h-16 w-16 overflow-hidden rounded-2xl border border-[#ECEAE4] bg-[#141210] shadow-xs">
              <img
                src={storeInfo.logoImage}
                alt={storeInfo.nameAr}
                className="h-full w-full object-cover"
              />
            </div>
            <div className="mt-3 inline-flex items-center gap-1 rounded-full bg-[#FAF9F7] px-3 py-1 text-[11px] font-bold text-[#625E58] ring-1 ring-[#E7E4DE]">
              <LockSimple size={12} weight="bold" className="text-[#C8281D]" />
              <span>لوحة كاشير وإدارة {storeInfo.nameAr}</span>
            </div>
            <h1 className="mt-2.5 m-0 text-xl font-extrabold text-[#141413]">
              أدخل الرمز السري (PIN)
            </h1>
            <p className="mt-1 m-0 text-xs text-[#625E58]">
              محمية بنظام {platform?.nameAr || 'مَعزَب'} • {platform?.parentBrand || 'MS Group'}
            </p>
          </div>

          <form onSubmit={handleAdminLogin} className="mt-5 space-y-3">
            <input
              type="password"
              inputMode="numeric"
              required
              autoFocus
              placeholder="الرمز السري (PIN)"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              className={cn(
                'h-12 w-full rounded-xl border border-[#E7E4DE] bg-[#FAF9F7] px-4 text-center text-base font-bold outline-none focus:border-[#141413] focus:bg-white',
                pinInput ? 'ltr-num font-mono text-lg tracking-[0.25em]' : 'tracking-normal'
              )}
            />
            {loginError && (
              <div className="rounded-xl border border-[#FECACA] bg-[#FDF2F1] px-3 py-2 text-center text-xs font-bold text-[#C8281D]">
                {loginError}
              </div>
            )}
            <Button type="submit" variant="brand" size="lg" className="w-full" disabled={loggingIn}>
              <LockSimple size={17} weight="bold" />
              <span>{loggingIn ? 'جاري التحقق...' : 'دخول للوحة الإدارة'}</span>
            </Button>
          </form>

          {tenantSlug === 'jamr' && (
            <div className="mt-3 rounded-xl bg-[#FAF9F7] px-3 py-2 text-center text-[11px] text-[#625E58]">
              رمز التجربة للنسخة النموذجية: <strong className="font-mono text-[#141413]">2026</strong>
            </div>
          )}

          <div className="mt-4 text-center">
            <button
              type="button"
              onClick={onGoStorefront}
              className="text-xs font-semibold text-[#625E58] underline underline-offset-4 hover:text-[#141413]"
            >
              العودة إلى منيو الزبائن
            </button>
          </div>
        </div>
      </div>
    );
  }

  const currentTheme = settings.theme || 'clean';

  return (
    <div className="min-h-dvh overflow-x-hidden bg-[#F6F5F3] pb-12">
      {/* Sticky POS White Header */}
      <header className="sticky top-0 z-30 border-b border-[#E7E4DE] bg-white">
        <div className="mx-auto flex h-14 max-w-[960px] items-center justify-between gap-2 px-3 sm:px-4">
          <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden">
            <div className="h-8 w-8 shrink-0 overflow-hidden rounded-xl border border-[#ECEAE4] bg-[#141210] sm:h-9 sm:w-9">
              <img src={storeInfo.logoImage} alt={storeInfo.nameEn} className="h-full w-full object-cover" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-[13px] font-extrabold text-[#141413] sm:text-sm">
                <span className="truncate">{storeInfo.nameAr}</span>
                <span
                  className={cn(
                    'h-2 w-2 shrink-0 rounded-full',
                    sseConnected ? 'bg-[#15803D]' : 'bg-[#C8281D]'
                  )}
                />
              </div>
              <div className="truncate text-[10.5px] text-[#8E8980] sm:text-[11px]">
                {PLAN_LABELS[tenantMeta?.plan] || 'مَعزَب'} · {sseConnected ? 'مباشر' : 'اتصال...'}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            {/* POS Screen Wake Lock Toggle (visible on mobile + desktop) */}
            <button
              type="button"
              onClick={() => {
                setWakeLockActive((v) => !v);
                toast.info(!wakeLockActive ? 'وضع شاشة الكاشير: الشاشة تبقى مضاءة' : 'تم إيقاف قفل الإضاءة');
              }}
              aria-label="وضع شاشة الكاشير POS"
              title="وضع شاشة جهاز الكاشير POS (منع انطفاء الشاشة)"
              className={cn(
                'inline-flex h-8 w-8 items-center justify-center gap-1 rounded-xl border text-xs font-bold sm:h-9 sm:w-auto sm:px-2.5',
                wakeLockActive
                  ? 'border-[#15803D] bg-[#EEFBF3] text-[#15803D]'
                  : 'border-[#E7E4DE] bg-white text-[#625E58]'
              )}
            >
              <DeviceTabletSpeaker size={16} weight={wakeLockActive ? 'fill' : 'bold'} />
              <span className="hidden sm:inline">POS</span>
            </button>

            <button
              type="button"
              onClick={() => setQrModalOpen(true)}
              aria-label="باركود QR وروابط الإعلانات"
              title="باركود QR وروابط الإعلانات"
              className="grid h-8 w-8 place-items-center rounded-xl border border-[#E7E4DE] bg-white text-[#141413] sm:h-9 sm:w-9"
            >
              <QrCode size={17} weight="bold" />
            </button>

            <div className="flex items-center gap-1 rounded-full border border-[#E7E4DE] bg-[#FAF9F7] px-1.5 py-1 sm:px-2">
              <span className="hidden text-[11px] font-semibold text-[#625E58] sm:inline">
                {settings.isOpen ? 'مفتوح' : 'مغلق'}
              </span>
              <Switch
                checked={settings.isOpen}
                onCheckedChange={quickToggleOpen}
                aria-label="حالة المطعم"
              />
            </div>

            <button
              type="button"
              onClick={onToggleSound}
              aria-label="صوت التنبيه"
              className={cn(
                'grid h-8 w-8 place-items-center rounded-xl border sm:h-9 sm:w-9',
                hasNewOrders && soundEnabled
                  ? 'border-[#C8281D] bg-[#FDF2F1] text-[#C8281D] animate-pulse'
                  : 'border-[#E7E4DE] bg-white text-[#141413]'
              )}
            >
              {soundEnabled ? (
                <Bell size={17} weight="fill" className="text-[#C8281D]" />
              ) : (
                <BellSlash size={17} />
              )}
            </button>

            <Button
              variant="primary"
              size="sm"
              onClick={onGoStorefront}
              aria-label="عرض منيو الزبائن"
              title="عرض منيو الزبائن"
              className="h-8 w-8 p-0 sm:h-9 sm:w-auto sm:px-3"
            >
              <Bag size={15} weight="bold" />
              <span className="hidden sm:inline">المنيو</span>
            </Button>

            <button
              type="button"
              onClick={handleAdminLogout}
              aria-label="تسجيل خروج"
              title="تسجيل خروج"
              className="grid h-8 w-8 place-items-center rounded-xl border border-[#E7E4DE] bg-white text-[#625E58] hover:text-[#C8281D] sm:h-9 sm:w-9"
            >
              <SignOut size={16} weight="bold" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[960px] px-4 pt-4">
        {/* Plan & Expiry Status Strip */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E7E4DE] bg-white px-4 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#141413] px-2.5 py-0.5 text-[11px] font-bold text-white">
              <Crown size={12} weight="fill" className="text-[#F5A623]" />
              <span>{PLAN_LABELS[tenantMeta?.plan] || 'مَعزَب'}</span>
            </span>
            <span className="text-[#625E58]">
              ({BILLING_LABELS[tenantMeta?.billingCycle] || 'شهري'})
            </span>
            {tenantMeta?.expiresAt && tenantMeta?.billingCycle !== 'lifetime' && (
              <span
                className={cn(
                  'font-semibold',
                  daysUntilExpiry !== null && daysUntilExpiry <= 7
                    ? 'text-[#C8281D]'
                    : 'text-[#625E58]'
                )}
              >
                · ينتهي في {formatDateShort(tenantMeta.expiresAt)}
                {daysUntilExpiry !== null && daysUntilExpiry <= 7
                  ? ` (متبقي ${Math.max(0, daysUntilExpiry)} يوم)`
                  : ''}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setQrModalOpen(true)}
              className="inline-flex items-center gap-1 font-bold text-[#141413] underline underline-offset-4"
            >
              <QrCode size={14} weight="bold" />
              <span>QR وروابط الإعلانات</span>
            </button>
            {daysUntilExpiry !== null && daysUntilExpiry <= 7 && (
              <a
                href={toWhatsappLink(
                  platform?.salesWhatsapp || '9647704008822',
                  `مرحباً، أريد تجديد اشتراك مطعم ${storeInfo.nameAr} (${tenantSlug}).`
                )}
                target="_blank"
                rel="noreferrer"
                className="rounded-lg bg-[#15803D] px-2.5 py-1 text-[11px] font-bold text-white"
              >
                تجديد الآن
              </a>
            )}
          </div>
        </div>

        {/* 2x2 POS KPI Cards */}
        <section className="mb-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-2xl border border-[#E7E4DE] bg-white p-3.5">
            <div className="text-[11px] font-medium text-[#8E8980]">طلبات نشطة</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="tabular text-xl font-extrabold text-[#141413]">{stats.activeOrders}</span>
              {stats.newCount > 0 && (
                <span className="rounded-md bg-[#FDF2F1] px-1.5 py-0.5 text-[11px] font-bold text-[#C8281D]">
                  +{stats.newCount} جديد
                </span>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-[#E7E4DE] bg-white p-3.5">
            <div className="text-[11px] font-medium text-[#8E8980]">إجمالي المبيعات</div>
            <div className="tabular mt-1 text-lg font-extrabold text-[#15803D]">
              {formatIQD(stats.totalRevenue)}
            </div>
          </div>

          <div className="rounded-2xl border border-[#E7E4DE] bg-white p-3.5">
            <div className="text-[11px] font-medium text-[#8E8980]">توصيل / استلام</div>
            <div className="tabular mt-1 text-lg font-extrabold text-[#141413]">
              {stats.deliveryCount}
              <span className="mx-1.5 font-normal text-[#CFCBC3]">/</span>
              {stats.pickupCount}
            </div>
          </div>

          <div className="rounded-2xl border border-[#E7E4DE] bg-white p-3.5">
            <div className="text-[11px] font-medium text-[#8E8980]">متوسط الطلب</div>
            <div className="tabular mt-1 text-lg font-extrabold text-[#141413]">
              {formatIQD(stats.avgOrderValue)}
            </div>
          </div>
        </section>

        {/* Radix Tabs Navigation (4 Tabs — fits 390px cleanly with zero horizontal overflow) */}
        <div className="mb-4">
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="grid w-full grid-cols-4 gap-0.5">
              <TabsTrigger value="orders" className="px-1 text-[11px] sm:px-3 sm:text-[13px]">
                الطلبات ({orders.length})
              </TabsTrigger>
              <TabsTrigger value="menu" className="px-1 text-[11px] sm:px-3 sm:text-[13px]">
                المنيو ({menu.length})
              </TabsTrigger>
              <TabsTrigger value="branding" className="px-1 text-[11px] sm:px-3 sm:text-[13px]">
                <span className="sm:hidden">الهوية</span>
                <span className="hidden sm:inline">الهوية والتصميم</span>
              </TabsTrigger>
              <TabsTrigger value="marketing" className="px-1 text-[11px] sm:px-3 sm:text-[13px]">
                <span className="sm:hidden">التسويق</span>
                <span className="hidden sm:inline">التسويق والفروع</span>
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        {/* ==================== TAB 1: LIVE ORDERS ==================== */}
        {activeTab === 'orders' && (
          <div>
            <div className="no-scrollbar mb-3 flex items-center gap-2 overflow-x-auto pb-1">
              {[
                { id: 'all', label: `الكل (${orders.length})` },
                { id: 'new', label: `جديد (${stats.newCount})` },
                { id: 'preparing', label: `تحضير (${stats.preparingCount})` },
                { id: 'ready', label: `جاهز (${stats.readyCount})` },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setStatusFilter(f.id)}
                  className={cn(
                    'h-8 shrink-0 rounded-full border px-3 text-xs font-semibold transition-colors',
                    statusFilter === f.id
                      ? 'border-[#141413] bg-[#141413] text-white'
                      : 'border-[#E7E4DE] bg-white text-[#625E58]'
                  )}
                >
                  {f.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setTypeFilter((t) => (t === 'delivery' ? 'all' : 'delivery'))}
                className={cn(
                  'inline-flex h-8 shrink-0 items-center gap-1 rounded-full border px-3 text-xs font-semibold',
                  typeFilter === 'delivery'
                    ? 'border-[#141413] bg-[#141413] text-white'
                    : 'border-[#E7E4DE] bg-white text-[#625E58]'
                )}
              >
                <Moped size={13} weight="bold" />
                <span>توصيل</span>
              </button>
              <button
                type="button"
                onClick={() => setTypeFilter((t) => (t === 'pickup' ? 'all' : 'pickup'))}
                className={cn(
                  'inline-flex h-8 shrink-0 items-center gap-1 rounded-full border px-3 text-xs font-semibold',
                  typeFilter === 'pickup'
                    ? 'border-[#141413] bg-[#141413] text-white'
                    : 'border-[#E7E4DE] bg-white text-[#625E58]'
                )}
              >
                <Storefront size={13} weight="bold" />
                <span>استلام</span>
              </button>
            </div>

            {filteredOrders.length === 0 ? (
              <div className="rounded-2xl border border-[#E7E4DE] bg-white p-8 text-center text-sm text-[#8E8980]">
                لا توجد طلبات مطابقة لهذا الفلتر حالياً
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {filteredOrders.map((order) => {
                  const meta = ORDER_STATUS_META[order.status] || ORDER_STATUS_META.new;
                  const isBusy = busyOrderCode === order.code;
                  const attrLabel = formatAttributionLabel(order.attribution);
                  const waText = `مرحباً ${order.customerName}، حالة طلبك #${order.code} من ${storeInfo.nameAr}: ${meta.label}`;

                  return (
                    <article
                      key={order.code}
                      className="relative overflow-hidden rounded-2xl border border-[#E7E4DE] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
                    >
                      <span
                        className="absolute inset-y-0 right-0 w-1"
                        style={{ backgroundColor: meta.barColor }}
                      />

                      {/* Top Header */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="ltr-num font-mono text-base font-bold text-[#141413]">
                            #{order.code}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-md bg-[#F1EFEA] px-2 py-0.5 text-[11px] font-semibold text-[#141413]">
                            {order.fulfillmentType === 'delivery' ? (
                              <>
                                <Moped size={13} weight="bold" />
                                <span>توصيل</span>
                              </>
                            ) : (
                              <>
                                <Storefront size={13} weight="bold" />
                                <span>استلام</span>
                              </>
                            )}
                          </span>
                          {attrLabel && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-[#EEF2FF] px-2 py-0.5 text-[10.5px] font-bold text-[#3730A3]">
                              <Megaphone size={11} weight="fill" />
                              <span>{attrLabel}</span>
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1 text-[11px] text-[#8E8980]">
                            <Clock size={12} />
                            {formatTimeAgo(order.createdAt)}
                          </span>
                        </div>

                        <span
                          className={cn(
                            'rounded-full border px-2.5 py-0.5 text-[11px] font-bold',
                            meta.badgeClass
                          )}
                        >
                          {meta.short}
                        </span>
                      </div>

                      {/* Customer Block */}
                      <div className="mt-3 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-[#141413]">
                              {order.customerName}
                            </span>
                            {order.loyaltyFreeDelivery && (
                              <span className="inline-flex items-center gap-0.5 rounded-md bg-[#EEFBF3] px-1.5 py-0.5 text-[10px] font-bold text-[#15803D]">
                                <Gift size={11} weight="fill" />
                                <span>ولاء</span>
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1 text-xs text-[#625E58]">
                            {order.fulfillmentType === 'delivery' ? (
                              <>
                                <MapPin size={13} weight="fill" className="shrink-0 text-[#C8281D]" />
                                <span className="truncate">
                                  {order.deliveryArea}
                                  {order.deliveryLandmark ? ` · ${order.deliveryLandmark}` : ''}
                                  {order.distanceKm ? ` (${order.distanceKm} كم)` : ''}
                                </span>
                              </>
                            ) : (
                              <>
                                <span>{PICKUP_SLOT_LABELS[order.pickupSlot] || 'أقرب وقت'}</span>
                                {order.pickupStyle === 'curbside' && (
                                  <span className="inline-flex items-center gap-1 font-semibold text-[#141413]">
                                    · <Car size={13} weight="bold" /> {order.carDetails || 'للسيارة'}
                                  </span>
                                )}
                              </>
                            )}
                          </div>
                          {order.branchNameAr && branches.length > 1 && (
                            <div className="mt-0.5 text-[11px] font-semibold text-[#8E8980]">
                              الفرع: {order.branchNameAr}
                            </div>
                          )}
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <a
                            href={`tel:${order.customerPhone}`}
                            aria-label="اتصال"
                            className="grid h-9 w-9 place-items-center rounded-xl border border-[#E7E4DE] bg-[#FAF9F7] text-[#141413]"
                          >
                            <Phone size={16} weight="bold" />
                          </a>
                          <a
                            href={toWhatsappLink(order.customerPhone, waText)}
                            target="_blank"
                            rel="noreferrer"
                            aria-label="واتساب"
                            className="grid h-9 w-9 place-items-center rounded-xl border border-[#E7E4DE] bg-[#FAF9F7] text-[#15803D]"
                          >
                            <WhatsappLogo size={17} weight="fill" />
                          </a>
                          {order.gpsLocation && (
                            <a
                              href={`https://maps.google.com/?q=${order.gpsLocation.lat},${order.gpsLocation.lng}`}
                              target="_blank"
                              rel="noreferrer"
                              aria-label="موقع GPS"
                              className="grid h-9 w-9 place-items-center rounded-xl border border-[#E7E4DE] bg-[#FAF9F7] text-[#C8281D]"
                            >
                              <ArrowSquareOut size={16} weight="bold" />
                            </a>
                          )}
                        </div>
                      </div>

                      {/* Items Receipt Box */}
                      <div className="mt-3 divide-y divide-[#ECEAE4] rounded-xl border border-[#ECEAE4] bg-[#FAF9F7] px-3">
                        {(order.items || []).map((it, i) => (
                          <div key={i} className="flex justify-between gap-2 py-2 text-xs">
                            <div>
                              <strong className="ltr-num ml-1.5 text-[#C8281D]">{it.quantity}×</strong>
                              <span className="font-semibold text-[#141413]">{it.nameAr}</span>
                              {it.modifiers?.length > 0 && (
                                <div className="mt-0.5 text-[11px] font-semibold text-[#141413]/80">
                                  • {it.modifiers.map((m) => m.nameAr).join(' / ')}
                                </div>
                              )}
                              {it.addons?.length > 0 && (
                                <div className="mt-0.5 text-[11px] text-[#625E58]">
                                  + {it.addons.map((a) => a.nameAr).join('، ')}
                                </div>
                              )}
                              {it.removals?.length > 0 && (
                                <div className="mt-0.5 inline-block rounded bg-[#FDF2F1] px-1.5 py-0.5 text-[11px] font-extrabold text-[#C8281D]">
                                  {it.removals.join(' · ')}
                                </div>
                              )}
                            </div>
                            <span className="tabular font-bold text-[#141413]">
                              {formatIQD(it.lineTotal)}
                            </span>
                          </div>
                        ))}
                        {order.discountAmount > 0 && (
                          <div className="flex items-center justify-between py-1.5 text-xs font-bold text-[#15803D]">
                            <span>كود خصم ({order.promoCode})</span>
                            <span className="tabular">-{formatIQD(order.discountAmount)}</span>
                          </div>
                        )}
                        <div className="flex items-center justify-between py-2.5 text-xs">
                          <span className="text-[#625E58]">
                            {PAYMENT_LABELS[order.paymentMethod]}
                            {order.deliveryFee > 0 ? ` · توصيل ${formatIQD(order.deliveryFee)}` : ''}
                          </span>
                          <span className="tabular text-sm font-extrabold text-[#141413]">
                            {formatIQD(order.total)}
                          </span>
                        </div>
                      </div>

                      {order.notes && (
                        <div className="mt-2.5 rounded-xl bg-[#FEF7EC] px-3 py-2 text-xs font-medium text-[#92400E]">
                          ملاحظة: {order.notes}
                        </div>
                      )}

                      {/* Action Row */}
                      <div className="mt-3 flex items-center gap-2">
                        {order.status === 'new' && (
                          <Button
                            variant="brand"
                            className="flex-1"
                            disabled={isBusy}
                            onClick={() => updateOrderStatus(order, 'preparing')}
                          >
                            <Flame size={16} weight="fill" />
                            <span>قبول وبدء التحضير</span>
                          </Button>
                        )}

                        {order.status === 'preparing' && (
                          <Button
                            variant="success"
                            className="flex-1"
                            disabled={isBusy}
                            onClick={() => updateOrderStatus(order, 'ready')}
                          >
                            <Moped size={16} weight="bold" />
                            <span>
                              {order.fulfillmentType === 'delivery' ? 'طلع للتوصيل' : 'جاهز للاستلام'}
                            </span>
                          </Button>
                        )}

                        {order.status === 'ready' && (
                          <Button
                            variant="primary"
                            className="flex-1"
                            disabled={isBusy}
                            onClick={() => updateOrderStatus(order, 'completed')}
                          >
                            <CheckCircle size={16} weight="fill" />
                            <span>تم التسليم</span>
                          </Button>
                        )}

                        {features.thermalPrint && (
                          <Button
                            variant="outline"
                            size="icon"
                            onClick={() => printKitchenTicket(order)}
                            aria-label="طباعة حرارية"
                          >
                            <Printer size={17} weight="bold" />
                          </Button>
                        )}

                        {['new', 'preparing'].includes(order.status) && (
                          <Button
                            variant="dangerOutline"
                            size="icon"
                            disabled={isBusy}
                            onClick={() => updateOrderStatus(order, 'cancelled')}
                            aria-label="إلغاء"
                          >
                            <XCircle size={17} weight="bold" />
                          </Button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ==================== TAB 2: MENU EDITOR ==================== */}
        {activeTab === 'menu' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-semibold text-[#625E58]">
                يمكنك تغيير سعر وتوفّر وصورة كل صنف مباشرة
              </div>
              <Button variant="primary" size="sm" onClick={() => setShowAddForm((v) => !v)}>
                <Plus size={15} weight="bold" />
                <span>{showAddForm ? 'إغلاق' : 'صنف جديد'}</span>
              </Button>
            </div>

            {showAddForm && (
              <form
                onSubmit={handleCreateMenuItem}
                className="space-y-3 rounded-2xl border border-[#E7E4DE] bg-white p-4"
              >
                <div className="flex items-center gap-3">
                  <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-2xl border border-[#E7E4DE] bg-[#FAF9F7]">
                    {newItem.image ? (
                      <img src={newItem.image} alt="معاينة" className="h-full w-full object-cover" />
                    ) : (
                      <ImageIcon size={22} className="text-[#8E8980]" />
                    )}
                  </div>
                  <div className="flex-1">
                    <input
                      ref={newItemPhotoRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        handleNewItemPhotoSelect(e.target.files?.[0]);
                        e.target.value = '';
                      }}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => newItemPhotoRef.current?.click()}
                    >
                      <Camera size={15} weight="bold" />
                      <span>{newItem.image ? 'تغيير صورة الصنف' : 'رفع صورة الصنف'}</span>
                    </Button>
                    <div className="mt-1 text-[11px] text-[#8E8980]">
                      اختياري — يتم ضغط الصورة تلقائياً (512×512)
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    required
                    placeholder="اسم الصنف (عربي)"
                    value={newItem.nameAr}
                    onChange={(e) => setNewItem({ ...newItem, nameAr: e.target.value })}
                    className="h-11 w-full rounded-xl border border-[#E7E4DE] px-3 text-sm outline-none focus:border-[#141413]"
                  />
                  <input
                    placeholder="الاسم بالإنجليزي (مثلاً Truffle Smash)"
                    value={newItem.nameEn}
                    onChange={(e) => setNewItem({ ...newItem, nameEn: e.target.value })}
                    className="h-11 w-full rounded-xl border border-[#E7E4DE] px-3 text-sm outline-none focus:border-[#141413]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={newItem.categoryId}
                    onChange={(e) => setNewItem({ ...newItem, categoryId: e.target.value })}
                    className="h-11 rounded-xl border border-[#E7E4DE] bg-white px-3 text-sm outline-none"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nameAr}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    step={250}
                    min={250}
                    required
                    placeholder="السعر"
                    value={newItem.price}
                    onChange={(e) => setNewItem({ ...newItem, price: e.target.value })}
                    className="ltr-num h-11 rounded-xl border border-[#E7E4DE] px-3 font-mono text-sm outline-none focus:border-[#141413]"
                  />
                </div>
                <input
                  placeholder="وصف المكونات"
                  value={newItem.description}
                  onChange={(e) => setNewItem({ ...newItem, description: e.target.value })}
                  className="h-11 w-full rounded-xl border border-[#E7E4DE] px-3 text-sm outline-none focus:border-[#141413]"
                />
                <Button type="submit" variant="brand" className="w-full">
                  حفظ ونشر
                </Button>
              </form>
            )}

            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
              {menu.map((item) => {
                const draftPrice = priceDrafts[item.id] ?? item.price;
                const priceChanged = Number(draftPrice) !== item.price;
                const isUploading = uploadingItemId === item.id;
                return (
                  <div
                    key={item.id}
                    className="flex items-center gap-3 rounded-2xl border border-[#E7E4DE] bg-white p-3"
                  >
                    <label
                      title="تغيير صورة الصنف"
                      className="group relative h-16 w-16 shrink-0 cursor-pointer overflow-hidden rounded-xl border border-[#ECEAE4] bg-[#F1EFEA]"
                    >
                      <img src={item.image} alt={item.nameAr} className="h-full w-full object-cover" />
                      <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-white opacity-0 transition-opacity group-hover:opacity-100">
                        <Camera size={18} weight="bold" />
                      </span>
                      <span className="absolute bottom-1 left-1 grid h-5 w-5 place-items-center rounded-md bg-white/95 text-[#141413] shadow-xs">
                        <Camera size={12} weight="bold" />
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        disabled={isUploading}
                        className="hidden"
                        onChange={(e) => {
                          handleExistingItemPhoto(item, e.target.files?.[0]);
                          e.target.value = '';
                        }}
                      />
                    </label>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-bold text-[#141413]">{item.nameAr}</span>
                        <Switch
                          checked={item.available}
                          onCheckedChange={(val) => toggleItemAvailability(item, val)}
                          aria-label={`توفر ${item.nameAr}`}
                        />
                      </div>

                      <div className="mt-2 flex items-center gap-2">
                        <input
                          type="number"
                          step={250}
                          value={draftPrice}
                          onChange={(e) =>
                            setPriceDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                          }
                          className="ltr-num h-9 w-24 rounded-lg border border-[#E7E4DE] bg-[#FAF9F7] px-2.5 font-mono text-xs font-bold text-[#141413] outline-none focus:border-[#141413]"
                        />
                        {priceChanged && (
                          <Button variant="brand" size="sm" onClick={() => saveItemPrice(item)}>
                            <FloppyDisk size={14} weight="bold" />
                            <span>حفظ</span>
                          </Button>
                        )}
                        {isUploading && (
                          <span className="text-[11px] font-semibold text-[#8E8980]">جاري الرفع...</span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteItem(item)}
                          aria-label="حذف"
                          className="mr-auto grid h-8 w-8 place-items-center rounded-lg text-[#8E8980] hover:bg-[#FDF2F1] hover:text-[#C8281D]"
                        >
                          <Trash size={16} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ==================== TAB 3: WHITE-LABEL BRANDING & THEME STUDIO ==================== */}
        {activeTab === 'branding' && (
          <div className="space-y-4">
            {/* Theme Picker */}
            <section className="rounded-2xl border border-[#E7E4DE] bg-white p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="grid h-8 w-8 place-items-center rounded-xl bg-[#FAF9F7] text-[#141413] ring-1 ring-[#E7E4DE]">
                    <Sparkle size={17} weight="fill" className="text-[#C8281D]" />
                  </span>
                  <div>
                    <h2 className="m-0 text-sm font-extrabold text-[#141413]">
                      اختيار ستايل التصميم (Theme Picker)
                    </h2>
                    <div className="text-[11.5px] text-[#8E8980]">
                      تغيير تصميم واجهة الزبائن بضغطة واحدة وحفظ فوري
                    </div>
                  </div>
                </div>

                <Button variant="outline" size="sm" onClick={onGoStorefront}>
                  <Eye size={15} weight="bold" />
                  <span>معاينة</span>
                </Button>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {THEME_CARDS.map((card) => {
                  const isActive = currentTheme === card.id;
                  const isSaving = savingThemeId === card.id;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      disabled={Boolean(savingThemeId)}
                      onClick={() => handleSelectTheme(card.id)}
                      className={cn(
                        'flex flex-col rounded-2xl border p-3 text-right transition-all',
                        isActive
                          ? 'border-[#141413] bg-[#FAF9F7] ring-2 ring-[#141413]'
                          : 'border-[#E7E4DE] bg-white hover:border-[#CFCBC3]'
                      )}
                    >
                      <ThemeMiniPreview themeId={card.id} />
                      <div className="mt-3 flex items-center justify-between gap-1.5">
                        <span className="text-sm font-extrabold text-[#141413]">{card.title}</span>
                        {isActive ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#15803D] px-2 py-0.5 text-[10px] font-bold text-white">
                            <CheckCircle size={12} weight="fill" />
                            مفعّل
                          </span>
                        ) : (
                          <span className="rounded-full bg-[#F1EFEA] px-2 py-0.5 text-[10px] font-semibold text-[#625E58]">
                            {isSaving ? 'جاري التفعيل...' : card.badge}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 m-0 text-[11.5px] leading-relaxed text-[#625E58]">
                        {card.subtitle}
                      </p>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* White-Label Visual Identity & Logo */}
            <form
              onSubmit={handleSaveBrand}
              className="space-y-4 rounded-2xl border border-[#E7E4DE] bg-white p-4"
            >
              <div className="flex items-center gap-2">
                <span className="grid h-8 w-8 place-items-center rounded-xl bg-[#FAF9F7] text-[#141413] ring-1 ring-[#E7E4DE]">
                  <Palette size={17} weight="bold" />
                </span>
                <div>
                  <h2 className="m-0 text-sm font-extrabold text-[#141413]">
                    الهوية البصرية واللوغو (White-Label Studio)
                  </h2>
                  <div className="text-[11.5px] text-[#8E8980]">
                    خصّص الاسم واللوغو وصورة الغلاف واللون الأساسي لمطعمك
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex items-center gap-3 rounded-2xl border border-[#ECEAE4] bg-[#FAF9F7] p-3">
                  <div className="h-18 w-18 shrink-0 overflow-hidden rounded-2xl border border-[#E7E4DE] bg-[#141210]">
                    <img
                      src={brandDraft.logoImage}
                      alt="معاينة اللوغو"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-[#141413]">شعار المطعم (Logo)</div>
                    <div className="mt-0.5 text-[11px] text-[#8E8980]">مربع 320×320 مضغوط تلقائياً</div>
                    <input
                      ref={logoInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        handleBrandFileUpload('logo', e.target.files?.[0]);
                        e.target.value = '';
                      }}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="mt-2"
                      disabled={uploadingBrandImg === 'logo'}
                      onClick={() => logoInputRef.current?.click()}
                    >
                      <UploadSimple size={14} weight="bold" />
                      <span>{uploadingBrandImg === 'logo' ? 'جاري الضغط...' : 'رفع لوغو جديد'}</span>
                    </Button>
                  </div>
                </div>

                <div className="rounded-2xl border border-[#ECEAE4] bg-[#FAF9F7] p-3">
                  <div className="relative h-24 w-full overflow-hidden rounded-xl border border-[#E7E4DE] bg-[#141210]">
                    <img
                      src={brandDraft.coverImage || '/images/jamr-box.jpg'}
                      alt="معاينة الغلاف"
                      className="h-full w-full object-cover"
                    />
                    <input
                      ref={coverInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        handleBrandFileUpload('cover', e.target.files?.[0]);
                        e.target.value = '';
                      }}
                    />
                    <button
                      type="button"
                      disabled={uploadingBrandImg === 'cover'}
                      onClick={() => coverInputRef.current?.click()}
                      className="absolute bottom-2 left-2 inline-flex h-8 items-center gap-1.5 rounded-lg bg-white/95 px-2.5 text-xs font-bold text-[#141413] shadow-sm backdrop-blur-sm"
                    >
                      <Camera size={14} weight="bold" />
                      <span>{uploadingBrandImg === 'cover' ? 'جاري الضغط...' : 'رفع صورة الغلاف'}</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-[#ECEAE4] bg-[#FAF9F7] p-3.5">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#141413]">اللون الأساسي للعلامة</span>
                  <span className="ltr-num font-mono text-xs font-bold text-[#625E58]">
                    {(brandDraft.accentColor || '#C8281D').toUpperCase()}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {BRAND_SWATCHES.map((sw) => {
                    const selected =
                      (brandDraft.accentColor || '#C8281D').toUpperCase() === sw.hex.toUpperCase();
                    return (
                      <button
                        key={sw.hex}
                        type="button"
                        onClick={() => setBrandDraft({ ...brandDraft, accentColor: sw.hex })}
                        className={cn(
                          'inline-flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-all',
                          selected
                            ? 'border-[#141413] bg-white text-[#141413] ring-1 ring-[#141413]'
                            : 'border-[#E7E4DE] bg-white text-[#625E58]'
                        )}
                      >
                        <span
                          className="h-4 w-4 rounded-full border border-black/15"
                          style={{ backgroundColor: sw.hex }}
                        />
                        <span>{sw.label}</span>
                      </button>
                    );
                  })}

                  <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[#E7E4DE] bg-white px-2.5 text-xs font-semibold text-[#141413]">
                    <input
                      type="color"
                      value={brandDraft.accentColor || '#C8281D'}
                      onChange={(e) =>
                        setBrandDraft({ ...brandDraft, accentColor: e.target.value.toUpperCase() })
                      }
                      className="h-5 w-5 cursor-pointer rounded border-0 bg-transparent p-0"
                    />
                    <span>لون مخصّص</span>
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#625E58]">اسم المطعم (عربي)</label>
                  <input
                    required
                    value={brandDraft.nameAr || ''}
                    onChange={(e) => setBrandDraft({ ...brandDraft, nameAr: e.target.value })}
                    className="h-11 w-full rounded-xl border border-[#E7E4DE] px-3 text-sm outline-none focus:border-[#141413]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#625E58]">اسم المطعم (إنجليزي)</label>
                  <input
                    value={brandDraft.nameEn || ''}
                    onChange={(e) => setBrandDraft({ ...brandDraft, nameEn: e.target.value })}
                    className="ltr-num h-11 w-full rounded-xl border border-[#E7E4DE] px-3 font-mono text-sm outline-none focus:border-[#141413]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#625E58]">الوصف المختصر</label>
                  <input
                    value={brandDraft.subtitleAr || ''}
                    onChange={(e) => setBrandDraft({ ...brandDraft, subtitleAr: e.target.value })}
                    className="h-11 w-full rounded-xl border border-[#E7E4DE] px-3 text-sm outline-none focus:border-[#141413]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#625E58]">الشعار التسويقي</label>
                  <input
                    value={brandDraft.tagline || ''}
                    onChange={(e) => setBrandDraft({ ...brandDraft, tagline: e.target.value })}
                    className="h-11 w-full rounded-xl border border-[#E7E4DE] px-3 text-sm outline-none focus:border-[#141413]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#625E58]">رقم الهاتف</label>
                  <input
                    value={brandDraft.phonePrimary || ''}
                    onChange={(e) => setBrandDraft({ ...brandDraft, phonePrimary: e.target.value })}
                    className="ltr-num h-11 w-full rounded-xl border border-[#E7E4DE] px-3 font-mono text-sm outline-none focus:border-[#141413]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#625E58]">رقم الواتساب الدولي</label>
                  <input
                    value={brandDraft.whatsappIntl || ''}
                    onChange={(e) => setBrandDraft({ ...brandDraft, whatsappIntl: e.target.value })}
                    className="ltr-num h-11 w-full rounded-xl border border-[#E7E4DE] px-3 font-mono text-sm outline-none focus:border-[#141413]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#625E58]">العنوان الكامل</label>
                  <input
                    value={brandDraft.addressAr || ''}
                    onChange={(e) => setBrandDraft({ ...brandDraft, addressAr: e.target.value })}
                    className="h-11 w-full rounded-xl border border-[#E7E4DE] px-3 text-sm outline-none focus:border-[#141413]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#625E58]">العنوان المختصر</label>
                  <input
                    value={brandDraft.addressShort || ''}
                    onChange={(e) => setBrandDraft({ ...brandDraft, addressShort: e.target.value })}
                    className="h-11 w-full rounded-xl border border-[#E7E4DE] px-3 text-sm outline-none focus:border-[#141413]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#625E58]">ساعات العمل</label>
                  <input
                    value={brandDraft.hoursText || ''}
                    onChange={(e) => setBrandDraft({ ...brandDraft, hoursText: e.target.value })}
                    className="h-11 w-full rounded-xl border border-[#E7E4DE] px-3 text-sm outline-none focus:border-[#141413]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#625E58]">رابط الخريطة</label>
                  <input
                    value={brandDraft.mapsUrl || ''}
                    onChange={(e) => setBrandDraft({ ...brandDraft, mapsUrl: e.target.value })}
                    className="ltr-num h-11 w-full rounded-xl border border-[#E7E4DE] px-3 font-mono text-xs outline-none focus:border-[#141413]"
                  />
                </div>
              </div>

              <Button type="submit" variant="brand" size="lg" className="w-full" disabled={savingBrand}>
                <FloppyDisk size={17} weight="bold" />
                <span>{savingBrand ? 'جاري حفظ الهوية...' : 'حفظ الهوية'}</span>
              </Button>
            </form>
          </div>
        )}

        {/* ==================== TAB 4: MARKETING, PROMOS, POS, BRANCHES & SECURITY ==================== */}
        {activeTab === 'marketing' && (
          <div className="space-y-4">
            {/* Operational, Delivery Distance, POS Print & PIN Settings */}
            <form
              onSubmit={(e) => handleSaveSettings(e)}
              className="space-y-4 rounded-2xl border border-[#E7E4DE] bg-white p-4"
            >
              <div className="text-sm font-extrabold text-[#141413]">
                إعدادات التشغيل، التوصيل، وجهاز الكاشير POS
              </div>

              <div className="divide-y divide-[#ECEAE4]">
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-sm font-semibold text-[#141413]">تفعيل التوصيل</span>
                  <Switch
                    checked={settingsDraft.deliveryEnabled}
                    onCheckedChange={(v) => setSettingsDraft({ ...settingsDraft, deliveryEnabled: v })}
                  />
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-sm font-semibold text-[#141413]">تفعيل الاستلام من الفرع</span>
                  <Switch
                    checked={settingsDraft.pickupEnabled}
                    onCheckedChange={(v) => setSettingsDraft({ ...settingsDraft, pickupEnabled: v })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#625E58]">
                    طريقة تسعير التوصيل
                  </label>
                  <select
                    disabled={!features.distancePricing}
                    value={features.distancePricing ? settingsDraft.deliveryPricingMode || 'distance' : 'flat'}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, deliveryPricingMode: e.target.value })
                    }
                    className="h-11 w-full rounded-xl border border-[#E7E4DE] bg-white px-3 text-sm outline-none disabled:opacity-60"
                  >
                    <option value="distance">تلقائي حسب المسافة (كم)</option>
                    <option value="flat">سعر توصيل ثابت</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#625E58]">
                    رسوم التوصيل الثابتة (د.ع)
                  </label>
                  <input
                    type="number"
                    step={250}
                    value={settingsDraft.deliveryFee}
                    onChange={(e) => setSettingsDraft({ ...settingsDraft, deliveryFee: e.target.value })}
                    className="ltr-num h-11 w-full rounded-xl border border-[#E7E4DE] px-3 font-mono text-sm outline-none focus:border-[#141413]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#625E58]">
                    توصيل مجاني فوق (د.ع)
                  </label>
                  <input
                    type="number"
                    step={500}
                    value={settingsDraft.freeDeliveryThreshold}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, freeDeliveryThreshold: e.target.value })
                    }
                    className="ltr-num h-11 w-full rounded-xl border border-[#E7E4DE] px-3 font-mono text-sm outline-none focus:border-[#141413]"
                  />
                </div>
              </div>

              {/* POS Thermal Printer Settings */}
              {features.thermalPrint ? (
                <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#ECEAE4] bg-[#FAF9F7] p-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#625E58]">
                      مقاس ورق الطابعة الحرارية (POS)
                    </label>
                    <select
                      value={settingsDraft.thermalPaperWidth || '58mm'}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, thermalPaperWidth: e.target.value })
                      }
                      className="h-10 w-full rounded-xl border border-[#E7E4DE] bg-white px-3 text-xs font-bold outline-none"
                    >
                      <option value="58mm">58mm (أجهزة كاشير محمولة شبيهة توترز / Sunmi)</option>
                      <option value="80mm">80mm (طابعات كاشير مكتبية كبيرة)</option>
                    </select>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-4 sm:pt-5">
                    <span className="text-xs font-bold text-[#141413]">
                      طباعة التذكرة تلقائياً عند قبول الطلب
                    </span>
                    <Switch
                      checked={Boolean(settingsDraft.autoPrintOnAccept)}
                      onCheckedChange={(v) =>
                        setSettingsDraft({ ...settingsDraft, autoPrintOnAccept: v })
                      }
                    />
                  </div>
                </div>
              ) : (
                <PlanLockBanner
                  requiredPlanLabel="مَعزَب عَزيمة"
                  salesWhatsapp={platform?.salesWhatsapp}
                  storeName={storeInfo.nameAr}
                />
              )}

              {/* Marketing Pixels & CAPI */}
              <div className="space-y-3 border-t border-[#ECEAE4] pt-4">
                <div className="text-sm font-extrabold text-[#141413]">
                  بكسلات الإعلانات وتتبع المبيعات (Meta / TikTok)
                </div>

                {!features.pixels ? (
                  <PlanLockBanner
                    requiredPlanLabel="مَعزَب عَزيمة"
                    salesWhatsapp={platform?.salesWhatsapp}
                    storeName={storeInfo.nameAr}
                  />
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#625E58]">
                        Meta Pixel ID
                      </label>
                      <input
                        placeholder="مثلاً 1843019853632410"
                        value={settingsDraft.metaPixelId || ''}
                        onChange={(e) =>
                          setSettingsDraft({ ...settingsDraft, metaPixelId: e.target.value })
                        }
                        className="ltr-num h-11 w-full rounded-xl border border-[#E7E4DE] px-3 font-mono text-sm outline-none focus:border-[#141413]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#625E58]">
                        TikTok Pixel ID
                      </label>
                      <input
                        placeholder="مثلاً CXXXXXXXXXXXXX"
                        value={settingsDraft.tiktokPixelId || ''}
                        onChange={(e) =>
                          setSettingsDraft({ ...settingsDraft, tiktokPixelId: e.target.value })
                        }
                        className="ltr-num h-11 w-full rounded-xl border border-[#E7E4DE] px-3 font-mono text-sm outline-none focus:border-[#141413]"
                      />
                    </div>

                    {features.capi ? (
                      <div className="sm:col-span-2">
                        <div className="mb-1 flex items-center justify-between">
                          <label className="text-xs font-semibold text-[#625E58]">
                            Meta Conversions API Access Token (سيرفر)
                          </label>
                          {settings?.hasCapiToken && (
                            <span className="rounded-md bg-[#EEFBF3] px-2 py-0.5 text-[10.5px] font-bold text-[#15803D]">
                              مربوط ومفعّل ✓
                            </span>
                          )}
                        </div>
                        <input
                          type="password"
                          placeholder={
                            settings?.hasCapiToken
                              ? '•••••••• (اتركه فارغاً للإبقاء على التوكن الحالي)'
                              : 'الصق رمز الوصول من Meta Events Manager'
                          }
                          value={capiTokenDraft}
                          onChange={(e) => setCapiTokenDraft(e.target.value)}
                          className="ltr-num h-11 w-full rounded-xl border border-[#E7E4DE] px-3 font-mono text-xs outline-none focus:border-[#141413]"
                        />
                      </div>
                    ) : (
                      <div className="sm:col-span-2">
                        <PlanLockBanner
                          requiredPlanLabel="دِيوان المَعزَب (تتبع سيرفر Meta CAPI)"
                          salesWhatsapp={platform?.salesWhatsapp}
                          storeName={storeInfo.nameAr}
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Loyalty & Security PIN */}
              <div className="grid grid-cols-1 gap-3 border-t border-[#ECEAE4] pt-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#625E58]">
                    نظام الولاء (توصيل مجاني كل X طلبات)
                  </label>
                  <input
                    type="number"
                    min={2}
                    max={20}
                    disabled={!features.loyalty}
                    value={settingsDraft.loyaltyEveryNthOrder || 5}
                    onChange={(e) =>
                      setSettingsDraft({ ...settingsDraft, loyaltyEveryNthOrder: e.target.value })
                    }
                    className="ltr-num h-11 w-full rounded-xl border border-[#E7E4DE] px-3 font-mono text-sm outline-none disabled:opacity-50"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#625E58]">
                    تغيير الرمز السري للوحة الإدارة (PIN جديد)
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    placeholder="اتركه فارغاً بدون تغيير (4 خانات+)"
                    value={newPinDraft}
                    onChange={(e) => setNewPinDraft(e.target.value)}
                    className="ltr-num h-11 w-full rounded-xl border border-[#E7E4DE] px-3 font-mono text-sm outline-none focus:border-[#141413]"
                  />
                </div>
              </div>

              <Button type="submit" variant="primary" size="lg" className="w-full" disabled={savingSettings}>
                <FloppyDisk size={17} weight="bold" />
                <span>{savingSettings ? 'جاري الحفظ...' : 'حفظ جميع الإعدادات'}</span>
              </Button>
            </form>

            {/* Promo Codes Manager */}
            <section className="space-y-3 rounded-2xl border border-[#E7E4DE] bg-white p-4">
              <div className="flex items-center gap-2 text-sm font-extrabold text-[#141413]">
                <Tag size={17} weight="bold" className="text-[#C8281D]" />
                <span>أكواد الخصم لحملات الإعلانات والمؤثرين</span>
              </div>

              {!features.promoCodes ? (
                <PlanLockBanner
                  requiredPlanLabel="مَعزَب عَزيمة"
                  salesWhatsapp={platform?.salesWhatsapp}
                  storeName={storeInfo.nameAr}
                />
              ) : (
                <>
                  <form onSubmit={handleAddPromo} className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                    <input
                      required
                      placeholder="الكود (مثل JAMR20)"
                      value={newPromo.code}
                      onChange={(e) => setNewPromo({ ...newPromo, code: e.target.value.toUpperCase() })}
                      className="ltr-num h-10 rounded-xl border border-[#E7E4DE] px-3 font-mono text-xs uppercase outline-none"
                    />
                    <select
                      value={newPromo.type}
                      onChange={(e) => setNewPromo({ ...newPromo, type: e.target.value })}
                      className="h-10 rounded-xl border border-[#E7E4DE] bg-white px-2 text-xs font-semibold outline-none"
                    >
                      <option value="percent">نسبة %</option>
                      <option value="fixed">مبلغ ثابت د.ع</option>
                      <option value="free_delivery">توصيل مجاني</option>
                    </select>
                    <input
                      type="number"
                      placeholder="القيمة"
                      disabled={newPromo.type === 'free_delivery'}
                      value={newPromo.value}
                      onChange={(e) => setNewPromo({ ...newPromo, value: Number(e.target.value) })}
                      className="ltr-num h-10 rounded-xl border border-[#E7E4DE] px-3 font-mono text-xs outline-none disabled:opacity-45"
                    />
                    <input
                      type="number"
                      placeholder="الحد الأقصى للخصم"
                      disabled={newPromo.type !== 'percent'}
                      value={newPromo.maxDiscount}
                      onChange={(e) => setNewPromo({ ...newPromo, maxDiscount: Number(e.target.value) })}
                      className="ltr-num h-10 rounded-xl border border-[#E7E4DE] px-3 font-mono text-xs outline-none disabled:opacity-45"
                    />
                    <Button type="submit" variant="brand" size="sm" className="col-span-2 h-10 sm:col-span-1">
                      <Plus size={14} weight="bold" />
                      <span>إضافة</span>
                    </Button>
                  </form>

                  <div className="divide-y divide-[#ECEAE4] rounded-xl border border-[#ECEAE4]">
                    {promosDraft.map((p) => (
                      <div key={p.code} className="flex items-center justify-between gap-2 px-3 py-2.5 text-xs">
                        <div>
                          <span className="ltr-num font-mono text-sm font-extrabold text-[#141413]">
                            {p.code}
                          </span>
                          <span className="mr-2 text-[#625E58]">{p.labelAr}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Switch
                            checked={p.active !== false}
                            onCheckedChange={(v) => handleTogglePromo(p.code, v)}
                          />
                          <button
                            type="button"
                            onClick={() => handleDeletePromo(p.code)}
                            className="grid h-8 w-8 place-items-center rounded-lg text-[#8E8980] hover:bg-[#FDF2F1] hover:text-[#C8281D]"
                          >
                            <Trash size={15} />
                          </button>
                        </div>
                      </div>
                    ))}
                    {promosDraft.length === 0 && (
                      <div className="p-3 text-center text-xs text-[#8E8980]">لا توجد أكواد خصم بعد</div>
                    )}
                  </div>
                </>
              )}
            </section>

            {/* Multi-Branch & Customers CSV Export */}
            <section className="space-y-3 rounded-2xl border border-[#E7E4DE] bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-extrabold text-[#141413]">
                  <Storefront size={17} weight="bold" className="text-[#C8281D]" />
                  <span>الفروع وقاعدة بيانات الزبائن</span>
                </div>

                {features.customerCsvExport && (
                  <a
                    href={`/api/s/${tenantSlug}/customers.csv`}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#15803D] px-3 text-xs font-bold text-white"
                  >
                    <DownloadSimple size={15} weight="bold" />
                    <span>تصدير أرقام الزبائن (CSV)</span>
                  </a>
                )}
              </div>

              {features.maxBranches <= 1 ? (
                <PlanLockBanner
                  requiredPlanLabel="دِيوان المَعزَب (تعدد الفروع وتصدير الزبائن)"
                  salesWhatsapp={platform?.salesWhatsapp}
                  storeName={storeInfo.nameAr}
                />
              ) : (
                <>
                  <div className="divide-y divide-[#ECEAE4] rounded-xl border border-[#ECEAE4]">
                    {branchesDraft.map((br) => (
                      <div key={br.id} className="flex items-center justify-between gap-2 px-3 py-2.5 text-xs">
                        <div>
                          <div className="font-bold text-[#141413]">{br.nameAr}</div>
                          <div className="text-[#625E58]">
                            {br.addressAr} · <span className="ltr-num font-mono">{br.phone}</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteBranch(br.id)}
                          className="grid h-8 w-8 place-items-center rounded-lg text-[#8E8980] hover:bg-[#FDF2F1] hover:text-[#C8281D]"
                        >
                          <Trash size={15} />
                        </button>
                      </div>
                    ))}
                  </div>

                  <form onSubmit={handleAddBranch} className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input
                      required
                      placeholder="اسم الفرع الجديد (مثلاً فرع الكرادة)"
                      value={newBranch.nameAr}
                      onChange={(e) => setNewBranch({ ...newBranch, nameAr: e.target.value })}
                      className="h-10 rounded-xl border border-[#E7E4DE] px-3 text-xs outline-none"
                    />
                    <input
                      placeholder="العنوان (مثلاً الكرادة داخل)"
                      value={newBranch.addressAr}
                      onChange={(e) => setNewBranch({ ...newBranch, addressAr: e.target.value })}
                      className="h-10 rounded-xl border border-[#E7E4DE] px-3 text-xs outline-none"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        step="0.0001"
                        placeholder="Lat"
                        value={newBranch.lat}
                        onChange={(e) => setNewBranch({ ...newBranch, lat: e.target.value })}
                        className="ltr-num h-10 rounded-xl border border-[#E7E4DE] px-3 font-mono text-xs outline-none"
                      />
                      <input
                        type="number"
                        step="0.0001"
                        placeholder="Lng"
                        value={newBranch.lng}
                        onChange={(e) => setNewBranch({ ...newBranch, lng: e.target.value })}
                        className="ltr-num h-10 rounded-xl border border-[#E7E4DE] px-3 font-mono text-xs outline-none"
                      />
                    </div>
                    <div className="flex gap-2">
                      <input
                        placeholder="واتساب الفرع"
                        value={newBranch.phone}
                        onChange={(e) => setNewBranch({ ...newBranch, phone: e.target.value })}
                        className="ltr-num h-10 flex-1 rounded-xl border border-[#E7E4DE] px-3 font-mono text-xs outline-none"
                      />
                      <Button type="submit" variant="primary" size="sm" className="h-10">
                        <Plus size={14} weight="bold" />
                        <span>إضافة فرع</span>
                      </Button>
                    </div>
                  </form>
                </>
              )}
            </section>
          </div>
        )}
      </main>

      {/* ==================== QR CODE & AD DEEP-LINKS MODAL ==================== */}
      {qrModalOpen && (
        <div
          dir="rtl"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
        >
          <div className="w-full max-w-[420px] rounded-[24px] bg-white p-5 text-[#141413] shadow-2xl">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="m-0 text-base font-extrabold">باركود QR وروابط الإعلانات</h3>
                <p className="m-0 text-[11.5px] text-[#8E8980]">
                  جاهز للطباعة على الطاولات والباكجينج وبايو الإنستغرام
                </p>
              </div>
              <button
                type="button"
                aria-label="إغلاق نافذة QR"
                onClick={() => setQrModalOpen(false)}
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#F6F5F3] text-[#625E58]"
              >
                <X size={18} weight="bold" />
              </button>
            </div>

            <div className="my-4 flex flex-col items-center rounded-2xl border border-[#ECEAE4] bg-[#FAF9F7] p-4">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt="QR Code"
                  className="h-52 w-52 rounded-xl border border-[#E7E4DE] bg-white p-2"
                />
              ) : (
                <div className="grid h-52 w-52 place-items-center text-xs text-[#8E8980]">
                  جاري توليد الـ QR...
                </div>
              )}
              <div className="ltr-num mt-2 font-mono text-xs font-bold text-[#141413]">
                {publicMenuUrl}
              </div>
            </div>

            <div className="space-y-2">
              {qrDataUrl && (
                <a
                  href={qrDataUrl}
                  download={`${tenantSlug}-menu-qr.png`}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#141413] text-xs font-bold text-white"
                >
                  <DownloadSimple size={16} weight="bold" />
                  <span>تحميل QR عالي الدقة (PNG للطباعة)</span>
                </a>
              )}

              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(publicMenuUrl);
                  toast.success('تم نسخ رابط البايو');
                }}
                className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-[#E7E4DE] bg-white text-xs font-bold text-[#141413]"
              >
                <Copy size={15} weight="bold" />
                <span>نسخ رابط بايو الإنستغرام</span>
              </button>

              {menu[0] && (
                <button
                  type="button"
                  onClick={() => {
                    const offerLink = `${publicMenuUrl}?offer=${menu[0].id}&utm_source=ig&utm_medium=paid`;
                    navigator.clipboard?.writeText(offerLink);
                    toast.success(`تم نسخ رابط إعلان "${menu[0].nameAr}"`);
                  }}
                  className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-[#E7E4DE] bg-[#FAF9F7] text-xs font-bold text-[#625E58]"
                >
                  <Megaphone size={15} weight="bold" className="text-[#C8281D]" />
                  <span>نسخ رابط إعلان مباشر ({menu[0].nameAr})</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
