import React, { useEffect, useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import {
  ArrowCounterClockwise,
  Copy,
  Gift,
  Key,
  WhatsappLogo,
  X,
} from '@phosphor-icons/react';
import { toast } from 'sonner';
import { Button } from '../ui/primitives';
import { cn } from '../../lib/cn';
import {
  apiRequest,
  BILLING_LABELS,
  formatDateShort,
  PLAN_LABELS,
  toWhatsappLink,
} from '../../lib/api';

const FEATURE_LABELS_AR = [
  { key: 'burgerBuilder', label: '🍔 اصنع برجرك بنفسك (طبقات حقيقية)' },
  { key: 'pizzaBuilder', label: '🍕 اصنع بيتزتك عالحطب (نص بنص)' },
  { key: 'trayBuilder', label: '🍗 صمّم صينية الكرسبي والريزو' },
  { key: 'qrPager', label: '🔔 البيجر الرقمي بالـ QR ورادار السيارة' },
  { key: 'loyalty', label: '🎁 بطاقة أختام الولاء البصرية' },
  { key: 'mapPicker', label: '🗺️ خريطة بغداد وفك روابط Maps/Waze' },
  { key: 'distancePricing', label: '📏 تسعير التوصيل حسب المسافة (كم)' },
  { key: 'pixels', label: '📊 ربط Meta & TikTok Pixel' },
  { key: 'capi', label: '⚡ تتبع السيرفر Meta CAPI' },
  { key: 'promoCodes', label: '🎟️ أكواد الخصم والتوصيل المجاني' },
  { key: 'proximityMarketing', label: '📡 رادار الزبائن القريبين (١–٢ كم)' },
  { key: 'whatsappAutomation', label: '💬 ربط واتساب الآلي للإشعارات' },
  { key: 'thermalPrint', label: '🖨️ طباعة تذاكر المطبخ الحرارية' },
  { key: 'customDomain', label: '🌐 ربط دومين رسمي خاص (.com/.iq)' },
  { key: 'customerCsvExport', label: '📥 تصدير ملف الزبائن CSV' },
  { key: 'hidePlatformBadge', label: '✨ إخفاء شارة «مَعزَب» أسفل المنيو' },
];

export function FeatureOverridesModal({ open, onOpenChange, tenant, plans = [], onSaved }) {
  const [saving, setSaving] = useState(false);
  const [overrides, setOverrides] = useState({});

  const planDefaults = plans.find((p) => p.id === tenant?.plan)?.features || {};

  useEffect(() => {
    if (open && tenant) {
      setOverrides({ ...(tenant.featureOverrides || {}) });
    }
  }, [open, tenant?.slug]);

  if (!tenant) return null;

  async function saveOverrides(nextOverrides) {
    setSaving(true);
    try {
      await apiRequest(`/api/super/tenants/${tenant.slug}`, {
        method: 'PATCH',
        body: JSON.stringify({ featureOverrides: nextOverrides }),
      });
      toast.success(`تم حفظ استثناءات الميزات لمطعم "${tenant.nameAr}"`);
      onSaved?.();
      onOpenChange(false);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[90] bg-black/70 backdrop-blur-[2px]" />
        <DialogPrimitive.Content
          dir="rtl"
          className="fixed inset-x-0 bottom-0 z-[95] mx-auto flex max-h-[90dvh] w-full max-w-[560px] flex-col overflow-hidden rounded-t-[26px] bg-white text-[#141413] shadow-2xl outline-none sm:inset-auto sm:top-1/2 sm:left-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[26px]"
        >
          <DialogPrimitive.Title className="sr-only">
            استثناءات وهدايا الميزات — {tenant.nameAr}
          </DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">
            فتح أو قفل أي ميزة فردية لمطعم محدد خارج حدود باقته
          </DialogPrimitive.Description>

          <div className="flex shrink-0 items-center justify-between bg-[#141413] px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-xl bg-[#F5A623] text-[#141413]">
                <Gift size={17} weight="fill" />
              </span>
              <div>
                <div className="text-sm font-black">استثناءات وهدايا الميزات — {tenant.nameAr}</div>
                <div className="text-[10.5px] text-white/65">
                  الباقة الحالية: {PLAN_LABELS[tenant.plan] || tenant.plan} · أي استثناء يُفعّل فوراً للمطعم
                </div>
              </div>
            </div>
            <DialogPrimitive.Close asChild>
              <button
                type="button"
                aria-label="إغلاق"
                className="grid h-8 w-8 place-items-center rounded-full bg-white/12 text-white"
              >
                <X size={16} weight="bold" />
              </button>
            </DialogPrimitive.Close>
          </div>

          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
            <div className="flex items-center justify-between rounded-2xl border border-[#E7E4DE] bg-[#FAF9F7] px-3.5 py-2.5">
              <div>
                <div className="text-xs font-extrabold text-[#141413]">الحد الأقصى للفروع (maxBranches)</div>
                <div className="text-[10.5px] text-[#625E58]">
                  افتراضي الباقة: {planDefaults.maxBranches || 1} فرع
                </div>
              </div>
              <input
                type="number"
                min={1}
                max={25}
                placeholder={String(planDefaults.maxBranches || 1)}
                value={overrides.maxBranches ?? ''}
                onChange={(e) => {
                  const v = e.target.value;
                  setOverrides((prev) => {
                    const copy = { ...prev };
                    if (v === '') delete copy.maxBranches;
                    else copy.maxBranches = Math.max(1, Math.min(25, Number(v) || 1));
                    return copy;
                  });
                }}
                className="ltr-num h-9 w-20 rounded-xl border border-[#E7E4DE] bg-white px-2.5 text-center font-mono text-xs font-black"
              />
            </div>

            <div className="space-y-1.5">
              {FEATURE_LABELS_AR.map((f) => {
                const defVal = Boolean(planDefaults[f.key]);
                const hasOverride = typeof overrides[f.key] === 'boolean';
                const effVal = hasOverride ? overrides[f.key] : defVal;
                return (
                  <div
                    key={f.key}
                    className={cn(
                      'flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs',
                      hasOverride
                        ? 'border-[#F5A623] bg-[#FFFBEB]'
                        : 'border-[#ECEAE4] bg-white'
                    )}
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-[#141413]">{f.label}</div>
                      <div className="text-[10px] text-[#8E8980]">
                        {hasOverride ? 'استثناء مخصّص ✨' : `افتراضي الباقة: ${defVal ? 'مفتوح' : 'مغلق'}`}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setOverrides((prev) => ({
                            ...prev,
                            [f.key]: !effVal,
                          }))
                        }
                        className={cn(
                          'h-7 rounded-full px-3 text-[11px] font-extrabold',
                          effVal ? 'bg-[#15803D] text-white' : 'bg-[#E7E4DE] text-[#625E58]'
                        )}
                      >
                        {effVal ? 'مفتوح ✓' : 'مغلق'}
                      </button>
                      {hasOverride && (
                        <button
                          type="button"
                          title="العودة لافتراضي الباقة"
                          onClick={() =>
                            setOverrides((prev) => {
                              const copy = { ...prev };
                              delete copy[f.key];
                              return copy;
                            })
                          }
                          className="grid h-7 w-7 place-items-center rounded-full border border-[#E7E4DE] bg-white text-[#625E58]"
                        >
                          <ArrowCounterClockwise size={12} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 border-t border-[#ECEAE4] bg-[#FAF9F7] px-4 py-3">
            <Button
              type="button"
              variant="outline"
              size="md"
              disabled={saving}
              onClick={() => saveOverrides(null)}
            >
              تصفير للباقة
            </Button>
            <Button
              type="button"
              variant="brand"
              size="md"
              className="flex-1"
              disabled={saving}
              onClick={() => saveOverrides(overrides)}
            >
              {saving ? 'جاري الحفظ...' : 'حفظ استثناءات الميزات'}
            </Button>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export function OnboardingKitModal({ open, onOpenChange, tenant, platform, onPinUpdated }) {
  const [pinDraft, setPinDraft] = useState('');
  const [knownPin, setKnownPin] = useState('');
  const [savingPin, setSavingPin] = useState(false);

  useEffect(() => {
    if (open) {
      setPinDraft('');
      setKnownPin('');
    }
  }, [open, tenant?.slug]);

  if (!tenant) return null;

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://jamr-smash.vercel.app';
  const storeUrl = tenant.customDomain ? `https://${tenant.customDomain}` : `${origin}/s/${tenant.slug}`;
  const adminUrl = `${origin}/s/${tenant.slug}/admin`;
  const builderUrl = `${origin}/s/${tenant.slug}?builder=1`;

  const kitText = [
    `مرحباً فريق *${tenant.nameAr}* 👋🔥`,
    tenant.isTrial
      ? `جهّزنالكم نسختكم التجريبية الحية على نظام *${platform?.nameAr || 'مَعزَب'} (${platform?.parentBrand || 'MS Group'})* لتجرّبوها بنفسكم:`
      : `تم تفعيل نظامكم الرسمي على *${platform?.nameAr || 'مَعزَب'} (${platform?.parentBrand || 'MS Group'})* بنجاح! هذه روابطكم وبيانات الدخول:`,
    '',
    `🌐 *رابط المنيو الإلكتروني (للبايو والباركود):*`,
    storeUrl,
    '',
    `🖥️ *لوحة الإدارة والكاشير (POS):*`,
    adminUrl,
    `🔑 *الرمز السري (PIN):* ${knownPin || '(الرمز المتفق عليه — يمكنك تغييره من داخل اللوحة)'}`,
    '',
    `🍔 *رابط إعلان «اصنع برجرك بنفسك» (إذا مفعّل):*`,
    builderUrl,
    '',
    `📦 *الباقة:* ${PLAN_LABELS[tenant.plan] || tenant.plan} (${
      tenant.isTrial
        ? `تجريبي حتى ${formatDateShort(tenant.expiresAt)}`
        : tenant.billingCycle === 'lifetime'
        ? 'تملّك دائم'
        : `${BILLING_LABELS[tenant.billingCycle] || tenant.billingCycle} · صالح حتى ${formatDateShort(tenant.expiresAt)}`
    })`,
    '',
    `لأي مساعدة أو إدخال أصناف إضافية، فريق ${platform?.parentBrand || 'MS Group'} بخدمتكم دائماً ✨`,
  ].join('\n');

  async function handleUpdatePin(e) {
    e.preventDefault();
    const clean = pinDraft.trim();
    if (clean.length < 4) {
      toast.error('الرمز السري يجب أن لا يقل عن 4 خانات');
      return;
    }
    setSavingPin(true);
    try {
      await apiRequest(`/api/super/tenants/${tenant.slug}`, {
        method: 'PATCH',
        body: JSON.stringify({ resetAdminPin: clean }),
      });
      setKnownPin(clean);
      setPinDraft('');
      toast.success('تم تحديث رمز الـ PIN وإضافته للكليشة ✓');
      onPinUpdated?.();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingPin(false);
    }
  }

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[90] bg-black/70 backdrop-blur-[2px]" />
        <DialogPrimitive.Content
          dir="rtl"
          className="fixed inset-x-0 bottom-0 z-[95] mx-auto flex max-h-[90dvh] w-full max-w-[540px] flex-col overflow-hidden rounded-t-[26px] bg-white text-[#141413] shadow-2xl outline-none sm:inset-auto sm:top-1/2 sm:left-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[26px]"
        >
          <DialogPrimitive.Title className="sr-only">
            كليشة تسليم النظام — {tenant.nameAr}
          </DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">
            نسخ أو إرسال روابط الدخول وتعيين رمز PIN للمطعم
          </DialogPrimitive.Description>

          <div className="flex shrink-0 items-center justify-between bg-[#141413] px-4 py-3 text-white">
            <div>
              <div className="text-sm font-black">كليشة تسليم النظام وتعيين PIN — {tenant.nameAr}</div>
              <div className="text-[10.5px] text-white/65">جاهزة للإرسال المباشر عبر واتساب لصاحب المطعم</div>
            </div>
            <DialogPrimitive.Close asChild>
              <button
                type="button"
                aria-label="إغلاق"
                className="grid h-8 w-8 place-items-center rounded-full bg-white/12 text-white"
              >
                <X size={16} weight="bold" />
              </button>
            </DialogPrimitive.Close>
          </div>

          <div className="space-y-3 overflow-y-auto p-4">
            {/* Inline Clean PIN Reset */}
            <form onSubmit={handleUpdatePin} className="flex items-center gap-2 rounded-2xl border border-[#E7E4DE] bg-[#FAF9F7] p-2.5">
              <Key size={18} weight="bold" className="shrink-0 text-[#C8281D]" />
              <input
                placeholder="تعيين PIN جديد (4 خانات+ لإدراجه بالكليشة)"
                value={pinDraft}
                onChange={(e) => setPinDraft(e.target.value)}
                className="ltr-num h-9 flex-1 rounded-xl border border-[#E7E4DE] bg-white px-3 font-mono text-xs outline-none"
              />
              <Button type="submit" variant="primary" size="sm" disabled={savingPin}>
                {savingPin ? '...' : 'تحديث PIN'}
              </Button>
            </form>

            {/* Preview Box */}
            <pre className="m-0 max-h-64 overflow-y-auto whitespace-pre-wrap rounded-2xl border border-[#E7E4DE] bg-[#FAF9F7] p-3.5 font-sans text-xs leading-relaxed text-[#141413]">
              {kitText}
            </pre>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(kitText);
                  toast.success('تم نسخ كليشة التسليم بالكامل');
                }}
                className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-[#E7E4DE] bg-white text-xs font-extrabold text-[#141413]"
              >
                <Copy size={16} weight="bold" />
                <span>نسخ الكليشة</span>
              </button>
              <a
                href={toWhatsappLink(tenant.phonePrimary || '', kitText)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-[#15803D] text-xs font-extrabold text-white"
              >
                <WhatsappLogo size={17} weight="fill" />
                <span>إرسال على واتساب</span>
              </a>
            </div>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
