import React, { useEffect, useRef, useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import {
  CheckCircle,
  Copy,
  CurrencyDollar,
  DeviceTabletSpeaker,
  Printer,
  Receipt,
  WhatsappLogo,
  X,
} from '@phosphor-icons/react';
import { toast } from 'sonner';
import { Button } from '../ui/primitives';
import { cn } from '../../lib/cn';
import {
  apiRequest,
  formatDateShort,
  formatIQD,
  PLAN_LABELS,
  toWhatsappLink,
} from '../../lib/api';

export const SUPER_PAYMENT_METHODS = [
  { id: 'cash', label: 'كاش' },
  { id: 'zaincash', label: 'زين كاش' },
  { id: 'qicard', label: 'كي كارد' },
  { id: 'fib', label: 'FIB' },
  { id: 'transfer', label: 'حوالة' },
];

export const PAYMENT_METHOD_AR = {
  cash: 'نقداً (كاش)',
  zaincash: 'زين كاش',
  qicard: 'كي كارد',
  fib: 'FIB',
  transfer: 'حوالة مصرفية',
};

export function buildReceiptWhatsappText(entry, platform) {
  const pName = platform?.nameAr || 'مَعزَب';
  const parent = platform?.parentBrand || 'MS Group';
  return [
    `🧾 *وصل استلام رسمي — ${pName} (${parent})*`,
    `رقم الوصل: #${entry.receiptCode}`,
    `المطعم: ${entry.tenantNameAr}`,
    entry.plan ? `الباقة: ${PLAN_LABELS[entry.plan] || entry.plan}` : null,
    `المبلغ المستلم: ${formatIQD(entry.amount)}`,
    `طريقة الدفع: ${PAYMENT_METHOD_AR[entry.paymentMethod] || entry.paymentMethod}`,
    entry.extendDays > 0 ? `المدة المضافة: ${entry.extendDays} يوم` : null,
    entry.expiresAtAfter ? `الصلاحية حتى: ${formatDateShort(entry.expiresAtAfter)}` : entry.type === 'ownership' ? 'الصلاحية: تملّك دائم' : null,
    entry.posDeviceIncluded ? '📦 يشمل تسليم جهاز استلام الطلبات الذكي (Maazab POS)' : null,
    entry.notes ? `ملاحظة: ${entry.notes}` : null,
    `تاريخ الإصدار: ${formatDateShort(entry.createdAt)}`,
    `شكراً لثقتكم بنظام ${pName} ✨`,
  ]
    .filter(Boolean)
    .join('\n');
}

export function printOfficialReceipt(entry, platform) {
  const w = window.open('', '_blank', 'width=420,height=640');
  if (!w) return;
  w.document.write(`
    <html lang="ar" dir="rtl">
      <head>
        <meta charset="utf-8" />
        <title>وصل استلام #${entry.receiptCode}</title>
        <style>
          body { font-family: Arial, sans-serif; max-width: 360px; margin: 20px auto; padding: 18px; border: 2px solid #141413; border-radius: 16px; color: #141413; }
          h2 { margin: 0; font-size: 20px; text-align: center; }
          .sub { text-align: center; font-size: 12px; color: #666; margin-top: 4px; }
          .code { text-align: center; font-size: 18px; font-weight: 900; margin: 12px 0; padding: 6px; background: #f6f5f3; border-radius: 8px; }
          .row { display: flex; justify-content: space-between; font-size: 13px; padding: 7px 0; border-bottom: 1px dashed #ddd; }
          .total { font-size: 17px; font-weight: 900; color: #15803D; margin-top: 10px; }
          .foot { text-align: center; font-size: 11px; color: #777; margin-top: 18px; }
        </style>
      </head>
      <body>
        <h2>${platform?.nameAr || 'مَعزَب'} — ${platform?.parentBrand || 'MS Group'}</h2>
        <div class="sub">وصل استلام اشتراك / خدمات تقنية</div>
        <div class="code" dir="ltr">#${entry.receiptCode}</div>
        <div class="row"><span>المطعم:</span><strong>${entry.tenantNameAr}</strong></div>
        ${entry.plan ? `<div class="row"><span>الباقة:</span><strong>${PLAN_LABELS[entry.plan] || entry.plan}</strong></div>` : ''}
        <div class="row"><span>طريقة الدفع:</span><strong>${PAYMENT_METHOD_AR[entry.paymentMethod] || entry.paymentMethod}</strong></div>
        ${entry.extendDays > 0 ? `<div class="row"><span>التمديد:</span><strong>${entry.extendDays} يوم</strong></div>` : ''}
        ${entry.expiresAtAfter ? `<div class="row"><span>صالح لغاية:</span><strong>${formatDateShort(entry.expiresAtAfter)}</strong></div>` : ''}
        ${entry.posDeviceIncluded ? `<div class="row"><span>جهاز POS:</span><strong>مشمول بالتسليم ✓</strong></div>` : ''}
        <div class="row total"><span>المبلغ المستلم:</span><span>${formatIQD(entry.amount)}</span></div>
        ${entry.notes ? `<div style="margin-top:10px;font-size:12px;color:#555;">ملاحظة: ${entry.notes}</div>` : ''}
        <div class="foot">التاريخ: ${formatDateShort(entry.createdAt)} · تم الإصدار عبر نظام مَعزَب</div>
      </body>
    </html>
  `);
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 220);
}

export function PaymentRenewalModal({
  open,
  onOpenChange,
  tenants = [],
  plans = [],
  platform,
  initialTenant = null,
  initialReceipt = null,
  onSuccess,
}) {
  const [saving, setSaving] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const initKeyRef = useRef('');
  const [form, setForm] = useState({
    type: 'subscription',
    tenantSlug: '',
    plan: 'azeema',
    billingCycle: 'monthly',
    extendDays: 30,
    amount: 50000,
    paymentMethod: 'zaincash',
    includePosDevice: false,
    posSerial: '',
    posUnitCost: 150000,
    notes: '',
  });

  useEffect(() => {
    if (!open) {
      initKeyRef.current = '';
      return;
    }
    const nextKey = `${initialTenant?.slug || ''}|${initialReceipt?.id || ''}`;
    if (initKeyRef.current === nextKey) return;
    initKeyRef.current = nextKey;
    if (initialReceipt) {
      setReceipt(initialReceipt);
      return;
    }
    setReceipt(null);
    const t = initialTenant || tenants[0] || null;
    const planId = t?.plan || 'azeema';
    const planObj = plans.find((p) => p.id === planId);
    const defaultAmt = planObj?.monthlyPrice ?? 50000;
    setForm({
      type: planId === 'signature' ? 'ownership' : 'subscription',
      tenantSlug: t?.slug || '',
      plan: planId,
      billingCycle: planId === 'signature' ? 'lifetime' : 'monthly',
      extendDays: planId === 'signature' ? 0 : 30,
      amount: planId === 'signature' ? t?.customContractPrice || 1500000 : defaultAmt,
      paymentMethod: 'zaincash',
      includePosDevice: false,
      posSerial: '',
      posUnitCost: Number(platform?.posHardwareCost ?? 150000),
      notes: '',
    });
  }, [open, initialTenant, initialReceipt, tenants, plans, platform]);

  function applyQuickPreset(nextType, nextPlan, days) {
    const planObj = plans.find((p) => p.id === nextPlan);
    let amt = 50000;
    let cycle = 'monthly';
    let posOn = false;
    if (nextType === 'ownership') {
      amt = 1500000;
      cycle = 'lifetime';
      posOn = true;
    } else if (nextType === 'pos_sale') {
      amt = Number(platform?.posHardwarePrice || 250000);
      cycle = form.billingCycle;
      posOn = true;
    } else if (nextType === 'expense') {
      amt = 50000;
      posOn = false;
    } else if (days >= 360) {
      amt = planObj?.annualPrice ?? 500000;
      cycle = 'annual';
      posOn = nextPlan === 'diwan';
    } else {
      amt = planObj?.monthlyPrice ?? 50000;
      cycle = 'monthly';
      posOn = false;
    }
    setForm((prev) => ({
      ...prev,
      type: nextType,
      plan: nextPlan,
      billingCycle: cycle,
      extendDays: days,
      amount: amt,
      includePosDevice: posOn,
    }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const target = tenants.find((t) => t.slug === form.tenantSlug);
      const res = await apiRequest('/api/super/payments', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          tenantNameAr:
            form.type === 'expense'
              ? form.notes || 'مصروف تشغيلي'
              : target?.nameAr || form.tenantSlug || 'عام',
        }),
      });
      setReceipt(res.entry);
      toast.success(`تم التسجيل بنجاح — وصل #${res.receiptCode}`);
      onSuccess?.();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  }

  const targetTenant = tenants.find((t) => t.slug === (receipt?.tenantSlug || form.tenantSlug));
  const netDealProfit =
    form.type === 'expense'
      ? -Number(form.amount || 0)
      : Number(form.amount || 0) - (form.includePosDevice ? Number(form.posUnitCost || 0) : 0);

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[90] bg-black/70 backdrop-blur-[2px]" />
        <DialogPrimitive.Content
          dir="rtl"
          className="fixed inset-x-0 bottom-0 z-[95] mx-auto flex max-h-[92dvh] w-full max-w-[560px] flex-col overflow-hidden rounded-t-[26px] bg-white text-[#141413] shadow-2xl outline-none sm:inset-auto sm:top-1/2 sm:left-1/2 sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[26px]"
        >
          <DialogPrimitive.Title className="sr-only">
            {receipt ? `وصل استلام #${receipt.receiptCode}` : 'تحصيل دفعة وتجديد اشتراك'}
          </DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">
            تسجيل دفعة اشتراك أو عقد تملّك أو بيع جهاز POS وإصدار وصل استلام رسمي
          </DialogPrimitive.Description>

          <div className="flex shrink-0 items-center justify-between border-b border-[#ECEAE4] bg-[#141413] px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-xl bg-[#15803D] text-white">
                {receipt ? <Receipt size={17} weight="fill" /> : <CurrencyDollar size={18} weight="bold" />}
              </span>
              <div>
                <div className="text-sm font-black">
                  {receipt ? `وصل استلام رسمي #${receipt.receiptCode}` : 'تحصيل دفعة / تجديد اشتراك ذكي'}
                </div>
                <div className="text-[10.5px] text-white/65">
                  {receipt ? 'جاهز للطباعة أو الإرسال لصاحب المطعم' : 'يحدّث الصلاحية + صافي أرباح MS Group تلقائياً'}
                </div>
              </div>
            </div>
            <DialogPrimitive.Close asChild>
              <button
                type="button"
                aria-label="إغلاق"
                className="grid h-8 w-8 place-items-center rounded-full bg-white/12 text-white hover:bg-white/20"
              >
                <X size={16} weight="bold" />
              </button>
            </DialogPrimitive.Close>
          </div>

          <div className="overflow-y-auto p-4">
            {receipt ? (
              <div className="space-y-4">
                <div className="rounded-2xl border border-[#BBE9CB] bg-[#EEFBF3] p-4 text-center">
                  <CheckCircle size={36} weight="fill" className="mx-auto text-[#15803D]" />
                  <div className="mt-1.5 text-sm font-black text-[#14532D]">
                    تم اعتماد الوصل #{receipt.receiptCode}
                  </div>
                  <div className="tabular mt-1 text-2xl font-black text-[#15803D]">
                    {formatIQD(receipt.amount)}
                  </div>
                </div>

                <div className="divide-y divide-[#F1EFEA] rounded-2xl border border-[#E7E4DE] bg-[#FAF9F7] px-4 text-xs">
                  <div className="flex justify-between py-2.5">
                    <span className="text-[#625E58]">المطعم</span>
                    <strong className="text-[#141413]">{receipt.tenantNameAr}</strong>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <span className="text-[#625E58]">طريقة الدفع</span>
                    <strong>{PAYMENT_METHOD_AR[receipt.paymentMethod] || receipt.paymentMethod}</strong>
                  </div>
                  {receipt.extendDays > 0 && (
                    <div className="flex justify-between py-2.5">
                      <span className="text-[#625E58]">المدة المضافة</span>
                      <strong>{receipt.extendDays} يوم</strong>
                    </div>
                  )}
                  {receipt.expiresAtAfter && (
                    <div className="flex justify-between py-2.5">
                      <span className="text-[#625E58]">تاريخ التجديد القادم</span>
                      <strong>{formatDateShort(receipt.expiresAtAfter)}</strong>
                    </div>
                  )}
                  {receipt.posDeviceIncluded && (
                    <div className="flex justify-between py-2.5">
                      <span className="text-[#625E58]">جهاز الكاشير POS</span>
                      <strong className="text-[#15803D]">
                        مشمول ✓ (كلفة مخصومة: {formatIQD(receipt.posCostDeducted)})
                      </strong>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <a
                    href={toWhatsappLink(
                      targetTenant?.phonePrimary || '',
                      buildReceiptWhatsappText(receipt, platform)
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#15803D] text-xs font-extrabold text-white"
                  >
                    <WhatsappLogo size={16} weight="fill" />
                    <span>إرسال واتساب</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(buildReceiptWhatsappText(receipt, platform));
                      toast.success('تم نسخ نص الوصل');
                    }}
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#E7E4DE] bg-white text-xs font-extrabold text-[#141413]"
                  >
                    <Copy size={15} weight="bold" />
                    <span>نسخ النص</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => printOfficialReceipt(receipt, platform)}
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#141413] text-xs font-extrabold text-white"
                  >
                    <Printer size={15} weight="bold" />
                    <span>طباعة الوصل</span>
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3.5">
                {/* Transaction Type */}
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                  {[
                    { id: 'subscription', label: 'تجديد اشتراك' },
                    { id: 'ownership', label: 'تملّك مَعزَب خاص' },
                    { id: 'pos_sale', label: 'بيع جهاز POS' },
                    { id: 'expense', label: 'مصروف تشغيلي' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        applyQuickPreset(
                          opt.id,
                          opt.id === 'ownership' ? 'signature' : form.plan,
                          opt.id === 'subscription' ? 30 : 0
                        )
                      }
                      className={cn(
                        'h-9 rounded-xl border text-[11px] font-extrabold transition-colors',
                        form.type === opt.id
                          ? 'border-[#141413] bg-[#141413] text-white'
                          : 'border-[#E7E4DE] bg-[#FAF9F7] text-[#625E58]'
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {form.type !== 'expense' && (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-[#625E58]">المطعم</label>
                      <select
                        required
                        value={form.tenantSlug}
                        onChange={(e) => {
                          const slug = e.target.value;
                          const hit = tenants.find((t) => t.slug === slug);
                          setForm((p) => ({ ...p, tenantSlug: slug, plan: hit?.plan || p.plan }));
                        }}
                        className="h-10 w-full rounded-xl border border-[#E7E4DE] bg-white px-3 text-xs font-bold outline-none"
                      >
                        <option value="">— اختر مطعماً —</option>
                        {tenants.map((t) => (
                          <option key={t.slug} value={t.slug}>
                            {t.nameAr} (/s/{t.slug})
                          </option>
                        ))}
                      </select>
                    </div>

                    {form.type === 'subscription' && (
                      <div>
                        <label className="mb-1 block text-[11px] font-bold text-[#625E58]">الباقة</label>
                        <select
                          value={form.plan}
                          onChange={(e) => applyQuickPreset('subscription', e.target.value, form.extendDays || 30)}
                          className="h-10 w-full rounded-xl border border-[#E7E4DE] bg-white px-3 text-xs font-bold outline-none"
                        >
                          <option value="dhiyafa">مَعزَب ضيافة (25k / 250k)</option>
                          <option value="azeema">مَعزَب عَزيمة (50k / 500k)</option>
                          <option value="diwan">دِيوان المَعزَب (100k / 1,000,000)</option>
                        </select>
                      </div>
                    )}
                  </div>
                )}

                {form.type === 'subscription' && (
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: '+ شهر (30 يوم)', days: 30 },
                      { label: '+ سنة (365 يوم — شهرين مجاناً)', days: 365 },
                      { label: 'دفعة فقط بدون تمديد', days: 0 },
                    ].map((btn) => (
                      <button
                        key={btn.days}
                        type="button"
                        onClick={() => applyQuickPreset('subscription', form.plan, btn.days)}
                        className={cn(
                          'h-8 rounded-full border px-3 text-[11px] font-extrabold',
                          form.extendDays === btn.days
                            ? 'border-[#15803D] bg-[#EEFBF3] text-[#15803D]'
                            : 'border-[#E7E4DE] bg-white text-[#625E58]'
                        )}
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-[#625E58]">
                      المبلغ الفعلي المستلم (د.ع)
                    </label>
                    <input
                      type="number"
                      required
                      min={250}
                      step={1}
                      value={form.amount}
                      onChange={(e) => setForm((p) => ({ ...p, amount: Number(e.target.value) || 0 }))}
                      className="ltr-num h-10 w-full rounded-xl border border-[#E7E4DE] px-3 font-mono text-sm font-black outline-none focus:border-[#141413]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-[#625E58]">طريقة الدفع</label>
                    <div className="flex flex-wrap gap-1">
                      {SUPER_PAYMENT_METHODS.map((pm) => (
                        <button
                          key={pm.id}
                          type="button"
                          onClick={() => setForm((p) => ({ ...p, paymentMethod: pm.id }))}
                          className={cn(
                            'h-10 flex-1 rounded-xl border px-2 text-[11px] font-extrabold',
                            form.paymentMethod === pm.id
                              ? 'border-[#C8281D] bg-[#FDF2F1] text-[#C8281D]'
                              : 'border-[#E7E4DE] bg-white text-[#625E58]'
                          )}
                        >
                          {pm.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* POS Hardware Toggle & Cost Deduction */}
                {form.type !== 'expense' && (
                  <div className="space-y-2.5 rounded-2xl border border-[#E7E4DE] bg-[#FAF9F7] p-3">
                    <label className="flex cursor-pointer items-center justify-between gap-2 text-xs font-extrabold">
                      <span className="flex items-center gap-1.5">
                        <DeviceTabletSpeaker size={17} weight="fill" className="text-[#B45309]" />
                        <span>شمل تسليم جهاز كاشير POS (يُخصم من صافي الربح تلقائياً)</span>
                      </span>
                      <input
                        type="checkbox"
                        checked={form.includePosDevice}
                        onChange={(e) => setForm((p) => ({ ...p, includePosDevice: e.target.checked }))}
                        className="h-4 w-4 accent-[#C8281D]"
                      />
                    </label>
                    {form.includePosDevice && (
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <div>
                          <label className="mb-1 block text-[10.5px] font-bold text-[#625E58]">
                            كلفة الجهاز عليك (د.ع)
                          </label>
                          <input
                            type="number"
                            min={0}
                            step={1}
                            value={form.posUnitCost}
                            onChange={(e) =>
                              setForm((p) => ({ ...p, posUnitCost: Number(e.target.value) || 0 }))
                            }
                            className="ltr-num h-9 w-full rounded-xl border border-[#E7E4DE] bg-white px-2.5 font-mono text-xs font-bold"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[10.5px] font-bold text-[#625E58]">
                            رقم السيريال (اختياري)
                          </label>
                          <input
                            placeholder="POS-101"
                            value={form.posSerial}
                            onChange={(e) => setForm((p) => ({ ...p, posSerial: e.target.value }))}
                            className="ltr-num h-9 w-full rounded-xl border border-[#E7E4DE] bg-white px-2.5 font-mono text-xs"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[#625E58]">ملاحظة (اختياري)</label>
                  <input
                    placeholder={
                      form.type === 'expense'
                        ? 'مثلاً: إعلان إنستغرام لمَعزَب أو شراء دومين'
                        : 'مثلاً: خصم خاص أو تجديد مبكر'
                    }
                    value={form.notes}
                    onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                    className="h-10 w-full rounded-xl border border-[#E7E4DE] px-3 text-xs outline-none focus:border-[#141413]"
                  />
                </div>

                {/* Live Net Profit Impact Preview */}
                <div className="flex items-center justify-between rounded-xl bg-[#141413] px-3.5 py-2.5 text-xs text-white">
                  <span className="text-white/75">الأثر الصافي على أرباح MS Group:</span>
                  <strong
                    className={cn(
                      'tabular text-sm font-black',
                      netDealProfit >= 0 ? 'text-[#4ADE80]' : 'text-[#FCA5A5]'
                    )}
                  >
                    {netDealProfit >= 0 ? '+' : ''}
                    {formatIQD(netDealProfit)}
                  </strong>
                </div>

                <Button type="submit" variant="brand" size="lg" className="w-full" disabled={saving}>
                  <span>{saving ? 'جاري التسجيل...' : 'تأكيد التحصيل وإصدار الوصل الرسمي'}</span>
                </Button>
              </form>
            )}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
