import React, { useMemo, useRef, useState } from 'react';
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
} from '@phosphor-icons/react';
import { toast } from 'sonner';
import { Button, Switch, Tabs, TabsList, TabsTrigger } from './ui/primitives';
import { cn } from '../lib/cn';
import {
  apiRequest,
  formatClock,
  formatIQD,
  formatTimeAgo,
  ORDER_STATUS_META,
  PAYMENT_LABELS,
  toWhatsappLink,
} from '../lib/api';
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

export function AdminDashboard({
  storeInfo,
  settings,
  categories,
  menu,
  orders,
  stats,
  sseConnected,
  soundEnabled,
  onToggleSound,
  onGoStorefront,
  onSyncNow,
}) {
  const [activeTab, setActiveTab] = useState('orders');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [busyOrderCode, setBusyOrderCode] = useState('');

  const [priceDrafts, setPriceDrafts] = useState({});
  const [uploadingItemId, setUploadingItemId] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [newItem, setNewItem] = useState({
    nameAr: '',
    nameEn: '',
    categoryId: 'burgers',
    price: 6500,
    description: '',
    badge: 'جديد',
    image: '',
  });

  const [brandDraft, setBrandDraft] = useState(storeInfo);
  const [savingBrand, setSavingBrand] = useState(false);
  const [uploadingBrandImg, setUploadingBrandImg] = useState('');

  const [settingsDraft, setSettingsDraft] = useState(settings);
  const [savingSettings, setSavingSettings] = useState(false);
  const [savingThemeId, setSavingThemeId] = useState('');

  const logoInputRef = useRef(null);
  const coverInputRef = useRef(null);
  const newItemPhotoRef = useRef(null);

  React.useEffect(() => {
    setSettingsDraft(settings);
  }, [settings]);

  React.useEffect(() => {
    setBrandDraft(storeInfo);
  }, [storeInfo]);

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (typeFilter !== 'all' && o.fulfillmentType !== typeFilter) return false;
      return true;
    });
  }, [orders, statusFilter, typeFilter]);

  async function updateOrderStatus(code, status) {
    setBusyOrderCode(code);
    try {
      await apiRequest(`/api/orders/${code}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await onSyncNow?.();
      toast.success(`#${code} — ${ORDER_STATUS_META[status]?.label}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyOrderCode('');
    }
  }

  function printKitchenTicket(order) {
    const w = window.open('', '_blank', 'width=360,height=560');
    if (!w) return;
    const modeLabel = order.fulfillmentType === 'delivery' ? 'توصيل' : 'استلام';
    const itemsHtml = order.items
      .map(
        (it) => `
        <div style="display:flex;justify-content:space-between;margin:6px 0;font-weight:700;">
          <span>${it.quantity}x ${it.nameAr}</span>
          <span>${formatIQD(it.lineTotal)}</span>
        </div>
        ${
          it.addons?.length
            ? `<div style="font-size:12px;color:#555;">+ ${it.addons.map((a) => a.nameAr).join('، ')}</div>`
            : ''
        }
      `
      )
      .join('');

    w.document.write(`
      <html lang="ar" dir="rtl">
        <head>
          <meta charset="utf-8" />
          <title>#${order.code}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 14px; color: #111; max-width: 300px; margin: auto; }
            hr { border: none; border-top: 1px dashed #333; margin: 10px 0; }
            h2, h3 { margin: 4px 0; text-align: center; }
          </style>
        </head>
        <body>
          <h2>${storeInfo.nameEn || 'JAMR'} — ${storeInfo.nameAr || 'جمر'}</h2>
          <h3 dir="ltr">#${order.code}</h3>
          <div style="text-align:center;font-size:13px;">${formatClock(order.createdAt)} · ${modeLabel}</div>
          <hr/>
          <div><strong>${order.customerName}</strong> — ${order.customerPhone}</div>
          ${
            order.fulfillmentType === 'delivery'
              ? `<div>${order.deliveryArea} ${order.deliveryLandmark || ''}</div>`
              : `<div>${PICKUP_SLOT_LABELS[order.pickupSlot] || ''} ${order.carDetails ? `(${order.carDetails})` : ''}</div>`
          }
          <hr/>
          ${itemsHtml}
          ${order.notes ? `<hr/><div>ملاحظة: ${order.notes}</div>` : ''}
          <hr/>
          <div style="display:flex;justify-content:space-between;font-size:16px;font-weight:900;">
            <span>المجموع</span>
            <span>${formatIQD(order.total)}</span>
          </div>
        </body>
      </html>
    `);
    w.document.close();
    w.focus();
    setTimeout(() => w.print(), 200);
  }

  async function toggleItemAvailability(item, nextVal) {
    try {
      await apiRequest(`/api/menu/${item.id}`, {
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
      await apiRequest(`/api/menu/${item.id}`, {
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
      await apiRequest(`/api/menu/${item.id}`, {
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
      await apiRequest('/api/menu', { method: 'POST', body: JSON.stringify(payload) });
      setNewItem({
        nameAr: '',
        nameEn: '',
        categoryId: 'burgers',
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
      await apiRequest(`/api/menu/${item.id}`, { method: 'DELETE' });
      await onSyncNow?.();
      toast.success('تم الحذف');
    } catch (err) {
      toast.error(err.message);
    }
  }

  async function handleSelectTheme(themeId) {
    setSavingThemeId(themeId);
    try {
      await apiRequest('/api/settings', {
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
      toast.success(kind === 'logo' ? 'تم تجهيز اللوغو — اضغط حفظ الهوية' : 'تم تجهيز الغلاف — اضغط حفظ الهوية');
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
      await apiRequest('/api/store-info', {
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

  async function handleSaveSettings(e) {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await apiRequest('/api/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          ...settingsDraft,
          deliveryFee: Number(settingsDraft.deliveryFee) || 0,
          freeDeliveryThreshold: Number(settingsDraft.freeDeliveryThreshold) || 0,
        }),
      });
      await onSyncNow?.();
      toast.success('تم حفظ إعدادات التشغيل');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingSettings(false);
    }
  }

  async function quickToggleOpen(checked) {
    try {
      await apiRequest('/api/settings', {
        method: 'PATCH',
        body: JSON.stringify({ isOpen: checked }),
      });
      await onSyncNow?.();
      toast.success(checked ? 'تم فتح استقبال الطلبات' : 'تم إغلاق المطعم مؤقتاً');
    } catch (err) {
      toast.error(err.message);
    }
  }

  const currentTheme = settings.theme || 'clean';

  return (
    <div className="min-h-dvh bg-[#F6F5F3] pb-12">
      {/* Sticky POS White Header */}
      <header className="sticky top-0 z-30 border-b border-[#E7E4DE] bg-white">
        <div className="mx-auto flex h-14 max-w-[920px] items-center justify-between gap-2 px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="h-9 w-9 shrink-0 overflow-hidden rounded-xl border border-[#ECEAE4] bg-[#141210]">
              <img src={storeInfo.logoImage} alt={storeInfo.nameEn} className="h-full w-full object-cover" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-sm font-extrabold text-[#141413]">
                <span className="truncate">إدارة {storeInfo.nameAr}</span>
                <span
                  className={cn(
                    'h-2 w-2 shrink-0 rounded-full',
                    sseConnected ? 'bg-[#15803D]' : 'bg-[#C8281D]'
                  )}
                />
              </div>
              <div className="whitespace-nowrap text-[11px] text-[#8E8980]">
                {sseConnected ? 'متصل مباشر' : 'جاري الاتصال...'}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <div className="flex items-center gap-1.5 rounded-full border border-[#E7E4DE] bg-[#FAF9F7] px-2 py-1">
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
              className="grid h-9 w-9 place-items-center rounded-xl border border-[#E7E4DE] bg-white text-[#141413]"
            >
              {soundEnabled ? <Bell size={18} weight="fill" className="text-[#C8281D]" /> : <BellSlash size={18} />}
            </button>

            <Button variant="primary" size="sm" onClick={onGoStorefront}>
              <Bag size={15} weight="bold" />
              <span>المنيو</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[920px] px-4 pt-4">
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

        {/* Radix Tabs Navigation */}
        <div className="mb-4">
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList>
              <TabsTrigger value="orders">الطلبات ({orders.length})</TabsTrigger>
              <TabsTrigger value="menu">المنيو ({menu.length})</TabsTrigger>
              <TabsTrigger value="branding">الهوية والتصميم</TabsTrigger>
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

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {filteredOrders.map((order) => {
                const meta = ORDER_STATUS_META[order.status] || ORDER_STATUS_META.new;
                const isBusy = busyOrderCode === order.code;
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
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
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
                        <span className="inline-flex items-center gap-1 text-[11px] text-[#8E8980]">
                          <Clock size={12} />
                          {formatTimeAgo(order.createdAt)}
                        </span>
                      </div>

                      <span className={cn('rounded-full border px-2.5 py-0.5 text-[11px] font-bold', meta.badgeClass)}>
                        {meta.short}
                      </span>
                    </div>

                    {/* Customer Block */}
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[#141413]">{order.customerName}</div>
                        <div className="mt-0.5 flex items-center gap-1 text-xs text-[#625E58]">
                          {order.fulfillmentType === 'delivery' ? (
                            <>
                              <MapPin size={13} weight="fill" className="shrink-0 text-[#C8281D]" />
                              <span className="truncate">
                                {order.deliveryArea}
                                {order.deliveryLandmark ? ` · ${order.deliveryLandmark}` : ''}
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
                      {order.items.map((it, i) => (
                        <div key={i} className="flex justify-between gap-2 py-2 text-xs">
                          <div>
                            <strong className="ltr-num ml-1.5 text-[#C8281D]">{it.quantity}×</strong>
                            <span className="font-semibold text-[#141413]">{it.nameAr}</span>
                            {it.addons?.length > 0 && (
                              <div className="mt-0.5 text-[11px] text-[#625E58]">
                                + {it.addons.map((a) => a.nameAr).join('، ')}
                              </div>
                            )}
                          </div>
                          <span className="tabular font-bold text-[#141413]">{formatIQD(it.lineTotal)}</span>
                        </div>
                      ))}
                      <div className="flex items-center justify-between py-2.5 text-xs">
                        <span className="text-[#625E58]">{PAYMENT_LABELS[order.paymentMethod]}</span>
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
                          onClick={() => updateOrderStatus(order.code, 'preparing')}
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
                          onClick={() => updateOrderStatus(order.code, 'ready')}
                        >
                          <Moped size={16} weight="bold" />
                          <span>{order.fulfillmentType === 'delivery' ? 'طلع للتوصيل' : 'جاهز للاستلام'}</span>
                        </Button>
                      )}

                      {order.status === 'ready' && (
                        <Button
                          variant="primary"
                          className="flex-1"
                          disabled={isBusy}
                          onClick={() => updateOrderStatus(order.code, 'completed')}
                        >
                          <CheckCircle size={16} weight="fill" />
                          <span>تم التسليم</span>
                        </Button>
                      )}

                      <Button
                        variant="outline"
                        size="icon"
                        onClick={() => printKitchenTicket(order)}
                        aria-label="طباعة"
                      >
                        <Printer size={17} weight="bold" />
                      </Button>

                      {['new', 'preparing'].includes(order.status) && (
                        <Button
                          variant="dangerOutline"
                          size="icon"
                          disabled={isBusy}
                          onClick={() => updateOrderStatus(order.code, 'cancelled')}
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
                      <img
                        src={item.image}
                        alt={item.nameAr}
                        className="h-full w-full object-cover"
                      />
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
            {/* Section A: Theme Picker */}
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

            {/* Section B: White-Label Visual Identity & Logo */}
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
                    خصّص الاسم واللوغو وصورة الغلاف واللون الأساسي لأي مطعم
                  </div>
                </div>
              </div>

              {/* Logo & Cover Uploaders */}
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

              {/* Primary Accent Color Picker */}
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

              {/* Brand Text Fields */}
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
                  <label className="mb-1 block text-xs font-semibold text-[#625E58]">الشعار التسويقي (Tagline)</label>
                  <input
                    value={brandDraft.tagline || ''}
                    onChange={(e) => setBrandDraft({ ...brandDraft, tagline: e.target.value })}
                    className="h-11 w-full rounded-xl border border-[#E7E4DE] px-3 text-sm outline-none focus:border-[#141413]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#625E58]">رقم الهاتف / الاتصال</label>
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
                  <label className="mb-1 block text-xs font-semibold text-[#625E58]">رابط الخريطة (Google Maps)</label>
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

            {/* Section C: Operational Settings */}
            <form
              onSubmit={handleSaveSettings}
              className="space-y-4 rounded-2xl border border-[#E7E4DE] bg-white p-4"
            >
              <div className="text-sm font-extrabold text-[#141413]">إعدادات التشغيل والتوصيل</div>

              <div className="divide-y divide-[#ECEAE4]">
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-sm font-semibold text-[#141413]">استقبال الطلبات (المطعم مفتوح)</span>
                  <Switch
                    checked={settingsDraft.isOpen}
                    onCheckedChange={(v) => setSettingsDraft({ ...settingsDraft, isOpen: v })}
                  />
                </div>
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

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#625E58]">رسوم التوصيل (د.ع)</label>
                  <input
                    type="number"
                    step={250}
                    value={settingsDraft.deliveryFee}
                    onChange={(e) => setSettingsDraft({ ...settingsDraft, deliveryFee: e.target.value })}
                    className="ltr-num h-11 w-full rounded-xl border border-[#E7E4DE] px-3 font-mono text-sm outline-none focus:border-[#141413]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#625E58]">مجاني فوق (د.ع)</label>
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

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#625E58]">نطاق التوصيل</label>
                <input
                  value={settingsDraft.deliveryZoneNote}
                  onChange={(e) => setSettingsDraft({ ...settingsDraft, deliveryZoneNote: e.target.value })}
                  className="h-11 w-full rounded-xl border border-[#E7E4DE] px-3 text-sm outline-none focus:border-[#141413]"
                />
              </div>

              <Button type="submit" variant="primary" size="lg" className="w-full" disabled={savingSettings}>
                <FloppyDisk size={17} weight="bold" />
                <span>{savingSettings ? 'جاري الحفظ...' : 'حفظ إعدادات التشغيل'}</span>
              </Button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
