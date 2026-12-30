import React, { useEffect, useMemo, useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import {
  ArrowSquareOut,
  ChartBar,
  Copy,
  DownloadSimple,
  Fire,
  LockSimple,
  MapPin,
  Megaphone,
  Target,
  UsersThree,
  WhatsappLogo,
  X,
} from '@phosphor-icons/react';
import { toast } from 'sonner';
import { cn } from '../../lib/cn';
import {
  apiRequest,
  formatIQD,
  formatTimeAgo,
  PLAN_LABELS,
  toWhatsappLink,
} from '../../lib/api';

const PERIOD_TABS = [
  { id: 'allTime', label: 'الإجمالي' },
  { id: 'last30d', label: 'آخر ٣٠ يوم' },
  { id: 'last7d', label: 'آخر ٧ أيام' },
  { id: 'today', label: 'اليوم' },
];

export function TenantIntelModal({
  open,
  onOpenChange,
  tenant,
  isOwner,
  onOpenTenantAdmin,
}) {
  const [loading, setLoading] = useState(false);
  const [intel, setIntel] = useState(null);
  const [subTab, setSubTab] = useState('performance');
  const [period, setPeriod] = useState('allTime');
  const [custQuery, setCustQuery] = useState('');
  const [custSeg, setCustSeg] = useState('all');

  useEffect(() => {
    if (!open || !tenant?.slug) return;
    setLoading(true);
    setSubTab('performance');
    setPeriod('allTime');
    setCustQuery('');
    setCustSeg('all');
    apiRequest(`/api/super/tenants/${tenant.slug}/intelligence`)
      .then((res) => setIntel(res.intelligence || null))
      .catch((err) => toast.error(err.message || 'تعذّر تحميل بيانات المراقبة'))
      .finally(() => setLoading(false));
  }, [open, tenant?.slug]);

  const activePeriodStats = intel?.periods?.[period] || intel?.periods?.allTime || {};
  const maxHourCount = useMemo(() => {
    const arr = intel?.peakHours?.hourlyCounts || [];
    return Math.max(1, ...arr.map((h) => h.count || 0));
  }, [intel]);

  const filteredCustomers = useMemo(() => {
    const list = intel?.customersIntel?.customersList || [];
    const q = custQuery.trim().toLowerCase();
    return list.filter((c) => {
      if (custSeg !== 'all' && c.segment !== custSeg) return false;
      if (!q) return true;
      return (
        String(c.name || '').toLowerCase().includes(q) ||
        String(c.phone || '').includes(q) ||
        String(c.lastArea || '').toLowerCase().includes(q)
      );
    });
  }, [intel, custQuery, custSeg]);

  if (!tenant) return null;

  const waAdvisoryUrl = toWhatsappLink(
    tenant.phonePrimary || '',
    intel?.whatsappAdvisoryText || ''
  );

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[90] bg-black/70 backdrop-blur-[2px]" />
        <DialogPrimitive.Content
          dir="rtl"
          className="fixed inset-x-0 bottom-0 z-[95] mx-auto flex h-[94dvh] max-h-[94dvh] w-full max-w-[920px] flex-col overflow-hidden rounded-t-[26px] bg-[#F6F5F3] text-[#141413] shadow-2xl outline-none sm:inset-auto sm:top-1/2 sm:left-1/2 sm:h-[88dvh] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[26px]"
        >
          <DialogPrimitive.Title className="sr-only">
            رادار مراقبة وإرشاد الإعلانات — {tenant.nameAr}
          </DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">
            تحليل الطلبات والتغطية الجغرافية لمناطق بغداد وقاعدة الزبائن
          </DialogPrimitive.Description>

          {/* Header */}
          <div className="flex shrink-0 items-center justify-between gap-3 bg-[#141413] px-4 py-3 text-white">
            <div className="flex min-w-0 items-center gap-3">
              <img
                src={tenant.logoImage || '/images/jamr-logo.jpg'}
                alt={tenant.nameAr}
                className="h-10 w-10 shrink-0 rounded-xl border border-white/15 object-cover"
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h2 className="m-0 truncate text-sm font-black">{tenant.nameAr}</h2>
                  <span className="rounded-full bg-white/12 px-2 py-0.5 text-[10px] font-bold text-[#F5A623]">
                    {PLAN_LABELS[tenant.plan] || tenant.plan}
                  </span>
                  {intel?.activity?.labelAr && (
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 text-[10px] font-extrabold',
                        intel.activity.status === 'thriving'
                          ? 'bg-[#15803D] text-white'
                          : intel.activity.status === 'moderate'
                          ? 'bg-[#D97706] text-white'
                          : 'bg-[#C8281D] text-white'
                      )}
                    >
                      {intel.activity.labelAr}
                    </span>
                  )}
                </div>
                <div className="mt-0.5 text-[11px] text-white/65">
                  رادار الأداء والتغطية الجغرافية وإرشاد الحملات الإعلانية · /s/{tenant.slug}
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onOpenChange(false);
                  onOpenTenantAdmin?.(tenant.slug);
                }}
                className="hidden h-8 items-center gap-1 rounded-xl bg-[#F5A623] px-2.5 text-[11px] font-black text-[#141413] sm:inline-flex"
              >
                <ArrowSquareOut size={13} weight="bold" />
                <span>دخول مباشر للإدارة</span>
              </button>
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
          </div>

          {/* 3 Sub-Tabs */}
          <div className="no-scrollbar flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-[#E7E4DE] bg-white px-4 py-2">
            {[
              { id: 'performance', label: 'الأداء والطلبات والذروة', icon: ChartBar },
              {
                id: 'geo',
                label: `تغطية المناطق والإعلانات (${intel?.geographicRadar?.uncoveredOpportunities?.length ?? 0} فرصة)`,
                icon: MapPin,
              },
              {
                id: 'customers',
                label: `الزبائن والجمهور (${intel?.customersIntel?.uniqueCustomers ?? 0})`,
                icon: UsersThree,
              },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={cn(
                  'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-extrabold transition-colors',
                  subTab === t.id
                    ? 'bg-[#141413] text-white'
                    : 'border border-[#E7E4DE] bg-[#FAF9F7] text-[#625E58] hover:text-[#141413]'
                )}
              >
                <t.icon size={14} weight="bold" />
                <span>{t.label}</span>
              </button>
            ))}
          </div>

          {/* Body */}
          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            {loading || !intel ? (
              <div className="grid h-64 place-items-center text-sm font-bold text-[#625E58]">
                جاري تحليل بيانات المطعم والمناطق...
              </div>
            ) : (
              <>
                {/* ==================== SUB-TAB 1: PERFORMANCE, FUNNEL & PEAK HOURS ==================== */}
                {subTab === 'performance' && (
                  <div className="space-y-4">
                    {/* Period Switcher */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-1 rounded-xl border border-[#E7E4DE] bg-white p-1">
                        {PERIOD_TABS.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => setPeriod(p.id)}
                            className={cn(
                              'h-7 rounded-lg px-2.5 text-[11px] font-extrabold transition-colors',
                              period === p.id ? 'bg-[#C8281D] text-white' : 'text-[#625E58]'
                            )}
                          >
                            {p.label}
                          </button>
                        ))}
                      </div>
                      <div className="text-[11px] font-bold text-[#625E58]">
                        آخر طلب:{' '}
                        <span className="text-[#141413]">
                          {intel.activity.lastOrderAt ? formatTimeAgo(intel.activity.lastOrderAt) : 'لا يوجد'}
                        </span>{' '}
                        · أيام النشاط (٣٠ يوم):{' '}
                        <span className="ltr-num font-mono text-[#141413]">{intel.activity.activeDays30d} يوم</span>
                      </div>
                    </div>

                    {/* Funnel KPIs */}
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      <div className="rounded-2xl border border-[#E7E4DE] bg-white p-3.5">
                        <div className="text-[11px] font-semibold text-[#8E8980]">إجمالي الطلبات</div>
                        <div className="tabular mt-1 text-2xl font-black text-[#141413]">
                          {activePeriodStats.totalOrders || 0}
                        </div>
                        <div className="mt-0.5 text-[10.5px] font-bold text-[#15803D]">
                          وصل فعلياً (مكتمل): {activePeriodStats.completedOrders || 0} ({intel.rates.completionRatePct}%)
                        </div>
                      </div>

                      <div className="rounded-2xl border border-[#E7E4DE] bg-white p-3.5">
                        <div className="text-[11px] font-semibold text-[#8E8980]">طلبات التوصيل</div>
                        <div className="tabular mt-1 text-2xl font-black text-[#C8281D]">
                          {activePeriodStats.deliveryOrders || 0}
                        </div>
                        <div className="mt-0.5 text-[10.5px] text-[#625E58]">
                          استلام: {activePeriodStats.pickupOrders || 0} · بيجر: {activePeriodStats.pagerOrders || 0}
                        </div>
                      </div>

                      <div className="rounded-2xl border border-[#E7E4DE] bg-white p-3.5">
                        <div className="text-[11px] font-semibold text-[#8E8980]">المبيعات (GMV)</div>
                        <div className="tabular mt-1 text-lg font-black text-[#141413]">
                          {formatIQD(activePeriodStats.revenue || 0)}
                        </div>
                        <div className="mt-0.5 text-[10.5px] text-[#625E58]">
                          متوسط السلة: {formatIQD(intel.rates.avgOrderValue)}
                        </div>
                      </div>

                      <div className="rounded-2xl border border-[#E7E4DE] bg-white p-3.5">
                        <div className="text-[11px] font-semibold text-[#8E8980]">الطلبات الملغية</div>
                        <div
                          className={cn(
                            'tabular mt-1 text-2xl font-black',
                            (activePeriodStats.cancelledOrders || 0) > 0 ? 'text-[#C8281D]' : 'text-[#15803D]'
                          )}
                        >
                          {activePeriodStats.cancelledOrders || 0}
                        </div>
                        <div className="mt-0.5 text-[10.5px] text-[#625E58]">
                          نسبة الإلغاء: {intel.rates.cancellationRatePct}% · نشط الآن: {activePeriodStats.activeOrders || 0}
                        </div>
                      </div>
                    </div>

                    {/* System Adoption & Marketing Readiness Strip */}
                    <div className="rounded-2xl border border-[#E7E4DE] bg-white p-3.5">
                      <div className="mb-2 text-xs font-extrabold text-[#141413]">
                        جاهزية النظام والتتبع الإعلاني للمطعم
                      </div>
                      <div className="flex flex-wrap gap-2 text-[11px] font-bold">
                        <span
                          className={cn(
                            'rounded-full px-2.5 py-1',
                            intel.activity.isOpen ? 'bg-[#EEFBF3] text-[#15803D]' : 'bg-[#FDF2F1] text-[#C8281D]'
                          )}
                        >
                          {intel.activity.isOpen ? '🟢 يستقبل طلبات' : '🔴 مغلق حالياً'}
                        </span>
                        <span className="rounded-full bg-[#FAF9F7] px-2.5 py-1 text-[#141413] ring-1 ring-[#E7E4DE]">
                          المنيو: {intel.activity.availableMenuCount}/{intel.activity.menuCount} صنف (صور {intel.activity.photoCoveragePct}%)
                        </span>
                        <span
                          className={cn(
                            'rounded-full px-2.5 py-1',
                            intel.activity.pixelReady ? 'bg-[#EEFBF3] text-[#15803D]' : 'bg-[#FEF7EC] text-[#B45309]'
                          )}
                        >
                          {intel.activity.pixelReady ? '✓ Pixel مربوط' : '⚠️ بدون Meta/TikTok Pixel'}
                        </span>
                        <span
                          className={cn(
                            'rounded-full px-2.5 py-1',
                            intel.activity.capiReady ? 'bg-[#EEFBF3] text-[#15803D]' : 'bg-[#F3F4F6] text-[#625E58]'
                          )}
                        >
                          {intel.activity.capiReady ? '✓ CAPI سيرفر مفعّل' : 'CAPI غير مفعّل'}
                        </span>
                        <span className="rounded-full bg-[#FAF9F7] px-2.5 py-1 text-[#625E58] ring-1 ring-[#E7E4DE]">
                          طلبات «اصنع برجرك»: {intel.activity.customBurgerOrders || 0}
                        </span>
                      </div>
                    </div>

                    {/* Peak Hours Histogram + Best Ad Schedule */}
                    <div className="rounded-2xl border border-[#E7E4DE] bg-white p-4">
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-extrabold text-[#141413]">
                            ساعات الذروة (بتوقيت بغداد) — لتحديد أوقات تشغيل الممول
                          </div>
                          <div className="mt-0.5 text-[11px] text-[#625E58]">
                            أقوى نافذة طلبات: <strong className="text-[#C8281D]">{intel.peakHours.bestPeakWindowAr}</strong>
                          </div>
                        </div>
                      </div>
                      <div className="grid grid-cols-12 items-end gap-1 pt-2 sm:grid-cols-24">
                        {(intel.peakHours.hourlyCounts || []).map((h) => {
                          const pct = Math.max(8, Math.round((h.count / maxHourCount) * 100));
                          return (
                            <div
                              key={h.hour}
                              title={`${h.labelAr}: ${h.count} طلب`}
                              className="flex flex-col items-center gap-1"
                            >
                              <div className="flex h-20 w-full items-end">
                                <div
                                  style={{ height: `${h.count > 0 ? pct : 6}%` }}
                                  className={cn(
                                    'w-full rounded-t-md transition-all',
                                    h.count > 0 ? 'bg-[#C8281D]' : 'bg-[#ECEAE4]'
                                  )}
                                />
                              </div>
                              <span className="ltr-num font-mono text-[9px] text-[#8E8980]">
                                {h.hour}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Top Dishes + Ad Source Attribution */}
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      <div className="rounded-2xl border border-[#E7E4DE] bg-white p-4">
                        <div className="mb-2.5 flex items-center gap-1.5 text-xs font-extrabold text-[#141413]">
                          <Fire size={15} weight="fill" className="text-[#C8281D]" />
                          <span>الأصناف الأعلى مبيعاً (رشّحها لفيديو الإعلان)</span>
                        </div>
                        {intel.topDishes.length === 0 ? (
                          <div className="text-xs text-[#8E8980]">لا توجد طلبات مسجّلة بعد</div>
                        ) : (
                          <div className="space-y-2">
                            {intel.topDishes.map((d, idx) => (
                              <div
                                key={d.itemId}
                                className="flex items-center justify-between gap-2 rounded-xl bg-[#FAF9F7] px-3 py-2 text-xs"
                              >
                                <div className="min-w-0 font-bold text-[#141413]">
                                  <span className="ml-1.5 text-[#8E8980]">#{idx + 1}</span>
                                  <span className="truncate">{d.nameAr}</span>
                                </div>
                                <div className="shrink-0 text-left">
                                  <span className="rounded-md bg-[#FDF2F1] px-1.5 py-0.5 font-mono text-[10.5px] font-black text-[#C8281D]">
                                    {d.quantity}×
                                  </span>
                                  <span className="mr-1.5 text-[11px] font-bold text-[#625E58]">
                                    {formatIQD(d.revenue)}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="rounded-2xl border border-[#E7E4DE] bg-white p-4">
                        <div className="mb-2.5 flex items-center gap-1.5 text-xs font-extrabold text-[#141413]">
                          <Megaphone size={15} weight="fill" className="text-[#141413]" />
                          <span>مصادر الطلبات (UTM & قنوات الإعلان)</span>
                        </div>
                        {intel.sourceBreakdown.length === 0 ? (
                          <div className="text-xs text-[#8E8980]">لا توجد بيانات مصادر بعد</div>
                        ) : (
                          <div className="space-y-2">
                            {intel.sourceBreakdown.map((s) => (
                              <div
                                key={s.source}
                                className="flex items-center justify-between gap-2 rounded-xl bg-[#FAF9F7] px-3 py-2 text-xs"
                              >
                                <span className="font-extrabold text-[#141413]">{s.source}</span>
                                <span className="text-[11px] font-bold text-[#625E58]">
                                  {s.orders} طلب · <strong className="text-[#15803D]">{formatIQD(s.revenue)}</strong>
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* ==================== SUB-TAB 2: 37-AREA BAGHDAD COVERAGE & AD ADVISORY ==================== */}
                {subTab === 'geo' && (
                  <div className="space-y-4">
                    {/* 1-Click WhatsApp Ad Advisory Card */}
                    <div className="rounded-2xl border border-[#BBE9CB] bg-[#EEFBF3] p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5 text-xs font-black text-[#14532D]">
                            <Target size={16} weight="fill" className="text-[#15803D]" />
                            <span>تقرير نصيحة إعلانية جاهز للإرسال لصاحب المطعم</span>
                          </div>
                          <div className="mt-0.5 text-[11px] text-[#166534]">
                            يلخّص أداءه، ساعات ذروته، أقوى وجبة، والمناطق القريبة غير المستغلة لتشغيل الحملة القادمة!
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(intel.whatsappAdvisoryText || '');
                              toast.success('تم نسخ تقرير النصيحة الإعلانية');
                            }}
                            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#86EFAC] bg-white px-3 text-xs font-extrabold text-[#14532D]"
                          >
                            <Copy size={14} weight="bold" />
                            <span>نسخ التقرير</span>
                          </button>
                          <a
                            href={waAdvisoryUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#15803D] px-3 text-xs font-extrabold text-white"
                          >
                            <WhatsappLogo size={15} weight="fill" />
                            <span>إرسال للواتساب</span>
                          </a>
                        </div>
                      </div>
                    </div>

                    {/* Zone 1: Covered Active Neighborhoods */}
                    <div className="rounded-2xl border border-[#E7E4DE] bg-white p-4">
                      <div className="mb-2.5 flex items-center justify-between">
                        <div className="text-xs font-black text-[#15803D]">
                          🟢 مناطق مغطاة وشغّالة حالياً ({intel.geographicRadar.coveredActive.length})
                        </div>
                        <span className="text-[10.5px] font-semibold text-[#8E8980]">
                          عدد الفروع: {intel.geographicRadar.branchCount}
                        </span>
                      </div>
                      {intel.geographicRadar.coveredActive.length === 0 ? (
                        <div className="rounded-xl bg-[#FAF9F7] p-3 text-xs text-[#8E8980]">
                          لا توجد طلبات توصيل مسجّلة على الخريطة حتى الآن.
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3">
                          {intel.geographicRadar.coveredActive.map((a) => (
                            <div
                              key={a.nameAr}
                              className="flex items-center justify-between gap-2 rounded-xl border border-[#BBE9CB] bg-[#F7FDF9] px-3 py-2 text-xs"
                            >
                              <div className="min-w-0">
                                <div className="truncate font-extrabold text-[#141413]">{a.nameAr}</div>
                                <div className="text-[10px] text-[#625E58]">
                                  {a.side} {a.distanceKm !== null ? `· ${a.distanceKm} كم` : ''}
                                </div>
                              </div>
                              <div className="shrink-0 text-left">
                                <div className="font-mono text-xs font-black text-[#15803D]">{a.orders} طلب</div>
                                <div className="text-[10px] font-bold text-[#625E58]">{formatIQD(a.revenue)}</div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Zone 2: Nearby Zero-Order Ad Opportunities! */}
                    <div className="rounded-2xl border border-[#F6D6A4] bg-[#FFFDF7] p-4">
                      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-black text-[#B45309]">
                            🟡 مناطق قريبة غير مغطاة — فرص إعلانية ذهبية ({intel.geographicRadar.uncoveredOpportunities.length})
                          </div>
                          <div className="mt-0.5 text-[11px] text-[#92400E]">
                            مناطق ضمن نطاق توصيل فروع المطعم لكن طلباتها صفر — استهدفها مباشرةً بحملة Meta / TikTok القادمة!
                          </div>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                        {intel.geographicRadar.uncoveredOpportunities.map((a) => (
                          <div
                            key={a.nameAr}
                            className="rounded-xl border border-[#F6D6A4] bg-white px-2.5 py-2 text-xs"
                          >
                            <div className="font-extrabold text-[#141413]">{a.nameAr}</div>
                            <div className="mt-0.5 flex items-center justify-between text-[10px] text-[#92400E]">
                              <span>{a.side}</span>
                              <span className="ltr-num font-mono font-bold">{a.distanceKm} كم</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Zone 3: Out-of-Range Areas to Exclude in Ads */}
                    <div className="rounded-2xl border border-[#FECACA] bg-[#FFF9F9] p-4">
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-black text-[#991B1B]">
                            🔴 مناطق بعيدة خارج النطاق ({intel.geographicRadar.outOfRange.length}) — استثنِها من الممول
                          </div>
                          <div className="mt-0.5 text-[11px] text-[#991B1B]/80">
                            أبعد من ٨.٥ كم عن فروع المطعم — استبعادها يوفر ميزانية الإعلان من النقرات غير القابلة للتوصيل.
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const names = intel.geographicRadar.outOfRange.map((a) => a.nameAr).join('، ');
                            navigator.clipboard?.writeText(names);
                            toast.success('تم نسخ قائمة المناطق للاستبعاد');
                          }}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#FECACA] bg-white px-2.5 text-[11px] font-bold text-[#991B1B]"
                        >
                          <Copy size={12} />
                          <span>نسخ القائمة</span>
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {intel.geographicRadar.outOfRange.map((a) => (
                          <span
                            key={a.nameAr}
                            className="rounded-full border border-[#FECACA] bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#7F1D1D]"
                          >
                            {a.nameAr} ({a.distanceKm} كم)
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* ==================== SUB-TAB 3: CUSTOMERS & META/TIKTOK AUDIENCE ==================== */}
                {subTab === 'customers' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      <div className="rounded-2xl border border-[#E7E4DE] bg-white p-3.5">
                        <div className="text-[11px] font-semibold text-[#8E8980]">الزبائن الفعليون</div>
                        <div className="tabular mt-1 text-2xl font-black text-[#141413]">
                          {intel.customersIntel.uniqueCustomers}
                        </div>
                      </div>
                      <div className="rounded-2xl border border-[#E7E4DE] bg-white p-3.5">
                        <div className="text-[11px] font-semibold text-[#8E8980]">نسبة التكرار</div>
                        <div className="tabular mt-1 text-2xl font-black text-[#15803D]">
                          {intel.customersIntel.repeatRatePct}%
                        </div>
                        <div className="text-[10px] text-[#625E58]">
                          {intel.customersIntel.repeatCustomers} زبون متكرر
                        </div>
                      </div>
                      <div className="rounded-2xl border border-[#E7E4DE] bg-white p-3.5">
                        <div className="text-[11px] font-semibold text-[#8E8980]">زبائن VIP</div>
                        <div className="tabular mt-1 text-2xl font-black text-[#B45309]">
                          {intel.customersIntel.vipCustomers}
                        </div>
                        <div className="text-[10px] text-[#625E58]">٣+ طلبات أو ٣٥ ألف+</div>
                      </div>
                      <div className="rounded-2xl border border-[#E7E4DE] bg-white p-3.5">
                        <div className="text-[11px] font-semibold text-[#8E8980]">زبائن خاملون</div>
                        <div className="tabular mt-1 text-2xl font-black text-[#C8281D]">
                          {intel.customersIntel.dormantCustomers}
                        </div>
                        <div className="text-[10px] text-[#625E58]">لم يطلبوا منذ ١٤+ يوم</div>
                      </div>
                    </div>

                    {!isOwner || !intel.customersIntel.piiIncluded ? (
                      <div className="flex flex-col items-center justify-center rounded-2xl border border-[#E7E4DE] bg-white p-8 text-center">
                        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#FAF9F7] text-[#8E8980]">
                          <LockSimple size={24} weight="fill" />
                        </span>
                        <h4 className="mt-3 m-0 text-sm font-extrabold text-[#141413]">
                          تفاصيل أرقام الزبائن وتصدير جمهور الإعلانات محصورة بصلاحية المالك (Owner)
                        </h4>
                        <p className="mt-1 max-w-[400px] text-xs text-[#625E58]">
                          حمايةً لخصوصية بيانات زبائن المطاعم، يظهر لفريق المبيعات والدعم الفني الإحصائيات الإجمالية فقط.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-3 rounded-2xl border border-[#E7E4DE] bg-white p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <input
                              placeholder="ابحث بالاسم، الرقم، أو المنطقة..."
                              value={custQuery}
                              onChange={(e) => setCustQuery(e.target.value)}
                              className="h-9 w-52 rounded-xl border border-[#E7E4DE] bg-[#FAF9F7] px-3 text-xs outline-none focus:border-[#141413]"
                            />
                            {['all', 'VIP', 'متكرر', 'خامل', 'جديد'].map((seg) => (
                              <button
                                key={seg}
                                type="button"
                                onClick={() => setCustSeg(seg)}
                                className={cn(
                                  'h-8 rounded-full px-2.5 text-[11px] font-bold',
                                  custSeg === seg
                                    ? 'bg-[#141413] text-white'
                                    : 'border border-[#E7E4DE] bg-white text-[#625E58]'
                                )}
                              >
                                {seg === 'all' ? 'الكل' : seg}
                              </button>
                            ))}
                          </div>

                          <a
                            href={`/api/super/tenants/${tenant.slug}/audience.csv`}
                            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#141413] px-3 text-xs font-extrabold text-white hover:bg-[#C8281D]"
                          >
                            <DownloadSimple size={15} weight="bold" />
                            <span>تصدير جمهور Meta / TikTok (CSV)</span>
                          </a>
                        </div>

                        {filteredCustomers.length === 0 ? (
                          <div className="py-6 text-center text-xs text-[#8E8980]">
                            لا يوجد زبائن مطابقون للبحث
                          </div>
                        ) : (
                          <div className="overflow-x-auto">
                            <table className="w-full border-collapse text-right text-xs">
                              <thead>
                                <tr className="border-b border-[#ECEAE4] text-[11px] text-[#8E8980]">
                                  <th className="py-2 font-bold">الزبون</th>
                                  <th className="py-2 font-bold">الموبايل</th>
                                  <th className="py-2 font-bold">المنطقة</th>
                                  <th className="py-2 font-bold">الطلبات</th>
                                  <th className="py-2 font-bold">إجمالي الصرف</th>
                                  <th className="py-2 font-bold">الشريحة</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[#F1EFEA]">
                                {filteredCustomers.map((c) => (
                                  <tr key={c.phone} className="hover:bg-[#FAF9F7]">
                                    <td className="py-2.5 font-extrabold text-[#141413]">{c.name}</td>
                                    <td className="ltr-num py-2.5 font-mono text-[11px] text-[#625E58]">
                                      {c.phone}
                                    </td>
                                    <td className="py-2.5 text-[#625E58]">{c.lastArea}</td>
                                    <td className="ltr-num py-2.5 font-mono font-bold">
                                      {c.ordersCount} ({c.completedCount} مكتمل)
                                    </td>
                                    <td className="tabular py-2.5 font-extrabold text-[#15803D]">
                                      {formatIQD(c.totalSpent)}
                                    </td>
                                    <td className="py-2.5">
                                      <span
                                        className={cn(
                                          'rounded-full px-2 py-0.5 text-[10px] font-extrabold',
                                          c.segment === 'VIP'
                                            ? 'bg-[#FEF7EC] text-[#B45309]'
                                            : c.segment === 'متكرر'
                                            ? 'bg-[#EEFBF3] text-[#15803D]'
                                            : c.segment === 'خامل'
                                            ? 'bg-[#FDF2F1] text-[#C8281D]'
                                            : 'bg-[#F1EFEA] text-[#625E58]'
                                        )}
                                      >
                                        {c.segment}
                                      </span>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
