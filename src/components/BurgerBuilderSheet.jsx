import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import {
  ArrowCounterClockwise,
  ArrowsOutSimple,
  Camera,
  Check,
  Fire,
  Flame,
  Minus,
  Plus,
  Sparkle,
  Stack,
  X,
} from '@phosphor-icons/react';
import { toast } from 'sonner';
import { BurgerScene3D } from './BurgerScene3D';
import { Button } from './ui/primitives';
import { cn } from '../lib/cn';
import { formatIQD } from '../lib/api';
import {
  evaluateCustomBurgerClient,
  makeDefaultBuilderSpec,
  makeEmptyBuilderSpec,
  sumCounts,
} from '../lib/burgerBuilder';

const BUILDER_SECTIONS = [
  { id: 'buns', label: 'الخبز' },
  { id: 'proteins', label: 'اللحم والدجاج' },
  { id: 'cheeses', label: 'الجبن' },
  { id: 'toppings', label: 'الإضافات' },
  { id: 'sauces', label: 'الصوصات' },
  { id: 'finish', label: 'وجبة واسمك' },
];

export default function BurgerBuilderSheet({
  open,
  onOpenChange,
  builderConfig,
  storeInfo,
  tone = 'forest',
  styleVars,
  initialSpec = null,
  initialQty = 1,
  isEditing = false,
  onConfirm,
}) {
  const isDark = tone === 'forest';
  const sceneRef = useRef(null);
  const wasOpenRef = useRef(false);
  const [spec, setSpec] = useState(() => initialSpec || makeDefaultBuilderSpec(builderConfig));
  const [qty, setQty] = useState(initialQty || 1);
  const [activeTab, setActiveTab] = useState('proteins');
  const [exploded, setExploded] = useState(false);
  const [autoSpin, setAutoSpin] = useState(true);
  const [hasInteracted3D, setHasInteracted3D] = useState(false);

  // Sync incoming spec ONLY when opening (false -> true) so 12s background bootstrap polling NEVER resets the customer's burger!
  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setSpec(initialSpec ? structuredClone(initialSpec) : makeDefaultBuilderSpec(builderConfig));
      setQty(initialQty || 1);
      setExploded(false);
      setAutoSpin(true);
      setActiveTab('proteins');
    }
    wasOpenRef.current = open;
  }, [open, initialSpec, initialQty, builderConfig]);

  const evalRes = useMemo(
    () => evaluateCustomBurgerClient(spec, builderConfig),
    [spec, builderConfig]
  );

  const maxProteins = Number(builderConfig?.maxProteins || 5);
  const minProteins = Number(builderConfig?.minProteins || 1);
  const maxCheeses = Number(builderConfig?.maxCheeses || 4);
  const maxSauces = Number(builderConfig?.maxSauces || 4);

  const totalProteins = sumCounts(spec.proteins);
  const totalCheeses = sumCounts(spec.cheeses);
  const totalSauces = (spec.sauces || []).length;

  function adjustCount(groupKey, itemId, delta, maxCap) {
    setSpec((prev) => {
      const currMap = { ...(prev[groupKey] || {}) };
      const currTotal = sumCounts(currMap);
      const currItem = Math.max(0, Number(currMap[itemId] || 0));
      if (delta > 0 && currTotal >= maxCap) {
        toast.info(`الحد الأقصى لهذا القسم هو ${maxCap}`);
        return prev;
      }
      const nextVal = Math.max(0, currItem + delta);
      if (nextVal === 0) delete currMap[itemId];
      else currMap[itemId] = nextVal;
      return { ...prev, [groupKey]: currMap };
    });
  }

  function toggleArrayOption(groupKey, itemId, maxCap = 99) {
    setSpec((prev) => {
      const list = Array.isArray(prev[groupKey]) ? prev[groupKey] : [];
      if (list.includes(itemId)) {
        return { ...prev, [groupKey]: list.filter((x) => x !== itemId) };
      }
      if (list.length >= maxCap) {
        toast.info(`يمكنك اختيار ${maxCap} صوصات كحد أقصى`);
        return prev;
      }
      return { ...prev, [groupKey]: [...list, itemId] };
    });
  }

  function applyPreset(preset) {
    setSpec((prev) => ({
      bunId: preset.bunId || 'brioche',
      proteins: { ...(preset.proteins || {}) },
      cheeses: { ...(preset.cheeses || {}) },
      toppings: [...(preset.toppings || [])],
      sauces: [...(preset.sauces || [])],
      isComboMeal: Boolean(preset.isComboMeal),
      customName: prev.customName || '',
    }));
    toast.success(`تم تجهيز قالب ${preset.nameAr} 🔥`);
  }

  function handleSaveStoryCard() {
    const snap = sceneRef.current?.captureSnapshot();
    if (!snap) {
      toast.error('تعذّر التقاط صورة ثلاثية الأبعاد');
      return;
    }
    try {
      const img = new Image();
      img.onload = () => {
        const out = document.createElement('canvas');
        out.width = 1080;
        out.height = 1350;
        const ctx = out.getContext('2d');

        // Rich brand backdrop gradient
        const grad = ctx.createLinearGradient(0, 0, 0, out.height);
        grad.addColorStop(0, '#5C0C0C');
        grad.addColorStop(0.55, '#8E1616');
        grad.addColorStop(1, '#3A0707');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, out.width, out.height);

        // Top branding header
        ctx.textAlign = 'center';
        ctx.fillStyle = '#FFB020';
        ctx.font = '900 42px sans-serif';
        ctx.fillText(storeInfo?.nameAr || 'جَمْر | JAMR', 540, 110);

        ctx.fillStyle = '#FFF8F2';
        ctx.font = '800 54px sans-serif';
        ctx.fillText(evalRes.customName ? `«${evalRes.customName}»` : 'برجري الخاص 3D', 540, 190);

        // Draw crisp 3D burger render centered
        const aspect = img.width / Math.max(1, img.height);
        const drawW = 860;
        const drawH = drawW / aspect;
        ctx.drawImage(img, (1080 - drawW) / 2, 230 + Math.max(0, (700 - drawH) / 2), drawW, drawH);

        // Footer specs pill
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.beginPath();
        ctx.roundRect(100, 1020, 880, 220, 36);
        ctx.fill();

        ctx.fillStyle = '#FFB020';
        ctx.font = '900 52px sans-serif';
        ctx.fillText(`${formatIQD(evalRes.unitPrice)}  ·  ~${evalRes.totalCalories} سعرة`, 540, 1105);

        ctx.fillStyle = '#FFF8F2';
        ctx.font = '600 28px sans-serif';
        const recipeLine = evalRes.summaryParts.slice(0, 6).join(' · ');
        ctx.fillText(recipeLine.slice(0, 68), 540, 1175);

        const a = document.createElement('a');
        a.href = out.toDataURL('image/png');
        a.download = `my-3d-burger-${Date.now().toString(36)}.png`;
        a.click();
        toast.success('تم حفظ بطاقة برجرك 3D للستوري 📸');
      };
      img.src = snap;
    } catch {
      toast.error('تعذّر حفظ الصورة');
    }
  }

  const cardSurface = isDark
    ? 'border-[var(--stage-text,#F6EFE4)]/16 bg-[var(--stage-card,#22503F)] text-[var(--stage-text,#F6EFE4)]'
    : 'border-[#E7E4DE] bg-white text-[#141413]';

  const cardActive = isDark
    ? 'border-[var(--stage-cta-bg,#FFB020)] bg-[var(--stage-card-hover,#285A48)] ring-1 ring-[var(--stage-cta-bg,#FFB020)]/60'
    : 'border-[var(--brand-accent,#C8281D)] bg-[#FFF7F2] ring-1 ring-[var(--brand-accent,#C8281D)]/35';

  const mutedText = isDark ? 'text-[var(--stage-text,#F6EFE4)]/70' : 'text-[#625E58]';

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          className="pointer-events-auto fixed inset-0 z-[90] bg-black/75 backdrop-blur-[3px]"
        />
        <DialogPrimitive.Content
          dir="rtl"
          style={styleVars}
          onPointerDown={(e) => e.stopPropagation()}
          onPointerMove={(e) => e.stopPropagation()}
          onPointerUp={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          className={cn(
            'pointer-events-auto fixed inset-x-0 bottom-0 z-[95] mx-auto flex h-[95dvh] max-h-[95dvh] w-full max-w-[920px] flex-col overflow-hidden rounded-t-[28px] shadow-2xl outline-none sm:inset-auto sm:top-1/2 sm:left-1/2 sm:h-[86dvh] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[28px]',
            isDark
              ? 'bg-[var(--stage-bg,#193F32)] text-[var(--stage-text,#F6EFE4)] border border-[var(--stage-text,#F6EFE4)]/15'
              : 'bg-[#FAF9F7] text-[#141413]'
          )}
        >
          <DialogPrimitive.Title className="sr-only">
            {builderConfig?.titleAr || 'اصنع برجرك بنفسك 3D'}
          </DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">
            {builderConfig?.subtitleAr || 'مختبر تصميم البرجر ثلاثي الأبعاد 360 درجة'}
          </DialogPrimitive.Description>

          {/* Responsive Studio Body: Stacked on Mobile (390px) -> Side-by-Side Split on Desktop */}
          <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
            {/* ==================== INTERACTIVE 360° 3D STAGE ==================== */}
            <div
              style={{
                background: isDark
                  ? 'radial-gradient(circle at 50% 42%, var(--stage-hero-top, #B52020) 0%, var(--stage-bg, #8E1616) 56%, var(--stage-deep, #5C0C0C) 100%)'
                  : 'radial-gradient(circle at 50% 42%, #3B1A16 0%, #200E0C 62%, #120807 100%)',
              }}
              className="relative h-[252px] w-full shrink-0 overflow-hidden border-b border-white/12 sm:h-full sm:w-[46%] sm:border-b-0 sm:border-l"
            >
              {/* Live Three.js 360° Canvas */}
              <BurgerScene3D
                ref={sceneRef}
                spec={spec}
                builderConfig={builderConfig}
                exploded={exploded}
                autoSpin={autoSpin}
                onUserInteract={() => setHasInteracted3D(true)}
              />

              {/* Top Overlay Bar: Title/Custom Name + Close */}
              <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex items-start justify-between gap-2">
                <div className="pointer-events-auto flex flex-col items-start gap-1">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-black/45 px-3 py-1 text-[11.5px] font-black text-white backdrop-blur-md ring-1 ring-white/15">
                    <Sparkle size={13} weight="fill" className="text-[#FFB020]" />
                    <span className="max-w-[200px] truncate">
                      {evalRes.customName
                        ? `«${evalRes.customName}»`
                        : builderConfig?.titleAr || 'مختبر البرجر 3D'}
                    </span>
                  </div>
                  {!hasInteracted3D && (
                    <div className="inline-flex items-center gap-1 rounded-full bg-white/14 px-2.5 py-0.5 text-[10px] font-bold text-white/90 backdrop-blur-sm">
                      <span>👆 اسحب بيدك لفرّ البرجر 360°</span>
                    </div>
                  )}
                </div>

                <DialogPrimitive.Close asChild>
                  <button
                    type="button"
                    aria-label="إغلاق مختبر البرجر"
                    className="pointer-events-auto grid h-9 w-9 shrink-0 place-items-center rounded-full bg-black/45 text-white backdrop-blur-md ring-1 ring-white/20 hover:bg-black/65"
                  >
                    <X size={18} weight="bold" />
                  </button>
                </DialogPrimitive.Close>
              </div>

              {/* Bottom Overlay HUD: Live Price/Calories (Right) + 3D Tools (Left) */}
              <div className="pointer-events-none absolute inset-x-3 bottom-2.5 z-20 flex items-end justify-between gap-2">
                {/* Live Readout Pill */}
                <div
                  aria-live="polite"
                  className="pointer-events-auto rounded-2xl bg-black/50 px-3 py-1.5 text-right text-white backdrop-blur-md ring-1 ring-white/15"
                >
                  <div className="tabular text-sm font-black text-[#FFB020]">
                    {formatIQD(evalRes.unitPrice)}
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px] font-bold text-white/85">
                    <span>{evalRes.layerCount} إضافات</span>
                    <span>·</span>
                    <span className="ltr-num">~{evalRes.totalCalories} سعرة</span>
                  </div>
                </div>

                {/* 3D Interactive Stage Tools */}
                <div className="pointer-events-auto flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setExploded((v) => !v)}
                    className={cn(
                      'inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-[10.5px] font-extrabold backdrop-blur-md transition-colors ring-1',
                      exploded
                        ? 'bg-[#FFB020] text-[#1D0B09] ring-[#FFB020]'
                        : 'bg-black/48 text-white ring-white/20 hover:bg-black/65'
                    )}
                  >
                    <Stack size={13} weight="bold" />
                    <span>{exploded ? 'ضمّ البرجر' : 'تفكيك 3D'}</span>
                  </button>

                  <button
                    type="button"
                    aria-label="تدوير تلقائي وإعادة الزاوية"
                    title="إعادة الزاوية وتدوير 360°"
                    onClick={() => {
                      sceneRef.current?.resetView();
                      setAutoSpin((v) => !v);
                    }}
                    className={cn(
                      'grid h-8 w-8 place-items-center rounded-full backdrop-blur-md ring-1 transition-colors',
                      autoSpin
                        ? 'bg-white/22 text-[#FFB020] ring-white/30'
                        : 'bg-black/48 text-white/80 ring-white/20'
                    )}
                  >
                    <ArrowsOutSimple size={14} weight="bold" />
                  </button>

                  <button
                    type="button"
                    aria-label="حفظ صورة برجرك للستوري"
                    title="حفظ بطاقة برجرك للستوري"
                    onClick={handleSaveStoryCard}
                    className="grid h-8 w-8 place-items-center rounded-full bg-black/48 text-white backdrop-blur-md ring-1 ring-white/20 hover:bg-black/65"
                  >
                    <Camera size={14} weight="bold" />
                  </button>
                </div>
              </div>
            </div>

            {/* ==================== RIGHT/BOTTOM CONTROLS STUDIO ==================== */}
            <div className="flex min-h-0 flex-1 flex-col">
              {/* 1-Tap Quick Presets Strip */}
              <div
                className={cn(
                  'no-scrollbar flex shrink-0 items-center gap-1.5 overflow-x-auto border-b px-3 py-2',
                  isDark ? 'border-[var(--stage-text,#F6EFE4)]/12 bg-[var(--stage-deep,#10291F)]' : 'border-[#ECEAE4] bg-white'
                )}
              >
                {(builderConfig?.presets || []).map((pr) => (
                  <button
                    key={pr.id}
                    type="button"
                    onClick={() => applyPreset(pr)}
                    className={cn(
                      'h-7 shrink-0 rounded-full border px-2.5 text-[11px] font-bold transition-colors',
                      isDark
                        ? 'border-[var(--stage-text,#F6EFE4)]/20 bg-[var(--stage-card,#22503F)] text-[var(--stage-text,#F6EFE4)] hover:bg-[var(--stage-card-hover,#285A48)]'
                        : 'border-[#E7E4DE] bg-[#FAF9F7] text-[#141413] hover:bg-[#F1EFEA]'
                    )}
                  >
                    {pr.nameAr}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setSpec(makeEmptyBuilderSpec(builderConfig));
                    toast.info('تم تصفير المكونات — ابدأ من الصفر');
                  }}
                  className={cn(
                    'inline-flex h-7 shrink-0 items-center gap-1 rounded-full border px-2.5 text-[11px] font-bold',
                    isDark
                      ? 'border-white/15 bg-black/25 text-white/75'
                      : 'border-[#E7E4DE] bg-white text-[#625E58]'
                  )}
                >
                  <ArrowCounterClockwise size={12} weight="bold" />
                  <span>تصفير</span>
                </button>
              </div>

              {/* Section Filter Tabs (Zero tedious scrolling!) */}
              <div
                className={cn(
                  'no-scrollbar flex shrink-0 items-center gap-1.5 overflow-x-auto border-b px-3 py-2',
                  isDark ? 'border-[var(--stage-text,#F6EFE4)]/12' : 'border-[#ECEAE4] bg-[#FAF9F7]'
                )}
              >
                {BUILDER_SECTIONS.map((sec) => {
                  const active = activeTab === sec.id;
                  const countBadge =
                    sec.id === 'proteins'
                      ? `${totalProteins}/${maxProteins}`
                      : sec.id === 'cheeses' && totalCheeses > 0
                      ? `${totalCheeses}/${maxCheeses}`
                      : sec.id === 'toppings' && (spec.toppings?.length || 0) > 0
                      ? `${spec.toppings.length}`
                      : sec.id === 'sauces' && totalSauces > 0
                      ? `${totalSauces}/${maxSauces}`
                      : sec.id === 'finish' && (spec.isComboMeal || spec.customName)
                      ? '✓'
                      : null;
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => setActiveTab(sec.id)}
                      className={cn(
                        'inline-flex h-8 shrink-0 items-center gap-1 rounded-full px-3 text-xs font-extrabold transition-colors',
                        active
                          ? isDark
                            ? 'bg-[var(--stage-text,#F6EFE4)] text-[var(--stage-bg,#193F32)]'
                            : 'bg-[#141413] text-white'
                          : isDark
                          ? 'bg-[var(--stage-card,#22503F)] text-[var(--stage-text,#F6EFE4)]/85'
                          : 'border border-[#E7E4DE] bg-white text-[#625E58]'
                      )}
                    >
                      <span>{sec.label}</span>
                      {countBadge && (
                        <span
                          className={cn(
                            'ltr-num rounded-full px-1.5 py-0.2 font-mono text-[10px] font-black',
                            active
                              ? isDark
                                ? 'bg-[var(--stage-bg,#193F32)]/15 text-[var(--stage-bg,#193F32)]'
                                : 'bg-white/20 text-white'
                              : 'bg-black/15'
                          )}
                        >
                          {countBadge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Scrollable Active Section Controls */}
              <div className="flex-1 overflow-y-auto px-3.5 py-3">
                {/* 1. BUNS */}
                {activeTab === 'buns' && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-extrabold">
                      <span>اختر نوع الخبز (الأساس {formatIQD(builderConfig?.basePrice || 3000)})</span>
                      <span className={cn('text-[11px] font-semibold', mutedText)}>اختر واحد</span>
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {(builderConfig?.buns || [])
                        .filter((b) => b.available !== false)
                        .map((bun) => {
                          const selected = spec.bunId === bun.id;
                          return (
                            <button
                              key={bun.id}
                              type="button"
                              onClick={() => setSpec((p) => ({ ...p, bunId: bun.id }))}
                              className={cn(
                                'flex items-center justify-between gap-2 rounded-2xl border p-3 text-right transition-all',
                                cardSurface,
                                selected && cardActive
                              )}
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-extrabold">{bun.nameAr}</div>
                                <div className={cn('mt-0.5 text-[11px]', mutedText)}>
                                  {bun.price > 0 ? `+${formatIQD(bun.price)}` : 'مشمول بالأساس'} · ~{bun.calories} سعرة
                                </div>
                              </div>
                              <span
                                className={cn(
                                  'grid h-6 w-6 shrink-0 place-items-center rounded-full border',
                                  selected
                                    ? 'border-[var(--stage-cta-bg,var(--brand-accent))] bg-[var(--stage-cta-bg,var(--brand-accent))] text-[var(--stage-cta-fg,#FFFFFF)]'
                                    : 'border-current/25'
                                )}
                              >
                                {selected && <Check size={13} weight="bold" />}
                              </span>
                            </button>
                          );
                        })}
                    </div>
                  </div>
                )}

                {/* 2. PROTEINS */}
                {activeTab === 'proteins' && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-extrabold">
                      <span>البروتين (اللحم أو الدجاج — إجباري {minProteins} على الأقل)</span>
                      <span className="ltr-num font-mono text-[11px] font-black text-[var(--stage-cta-bg,var(--brand-accent))]">
                        {totalProteins}/{maxProteins}
                      </span>
                    </div>
                    <div className="space-y-2">
                      {(builderConfig?.proteins || [])
                        .filter((p) => p.available !== false)
                        .map((prot) => {
                          const count = Number(spec.proteins?.[prot.id] || 0);
                          return (
                            <div
                              key={prot.id}
                              className={cn(
                                'flex items-center justify-between gap-3 rounded-2xl border p-3 transition-all',
                                cardSurface,
                                count > 0 && cardActive
                              )}
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-extrabold">{prot.nameAr}</div>
                                <div className={cn('mt-0.5 text-[11px]', mutedText)}>
                                  +{formatIQD(prot.price)} · ~{prot.calories} سعرة
                                </div>
                              </div>
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={count === 0}
                                  aria-label={`تقليل ${prot.nameAr}`}
                                  onClick={() => adjustCount('proteins', prot.id, -1, maxProteins)}
                                  className={cn(
                                    'grid h-8 w-8 place-items-center rounded-full border disabled:opacity-35',
                                    isDark
                                      ? 'border-white/20 bg-black/25 text-white'
                                      : 'border-[#E7E4DE] bg-[#FAF9F7] text-[#141413]'
                                  )}
                                >
                                  <Minus size={14} weight="bold" />
                                </button>
                                <span className="ltr-num min-w-[18px] text-center font-mono text-sm font-black">
                                  {count}
                                </span>
                                <button
                                  type="button"
                                  disabled={totalProteins >= maxProteins}
                                  aria-label={`إضافة ${prot.nameAr}`}
                                  onClick={() => adjustCount('proteins', prot.id, 1, maxProteins)}
                                  className="grid h-8 w-8 place-items-center rounded-full bg-[var(--stage-cta-bg,var(--brand-accent))] text-[var(--stage-cta-fg,#FFFFFF)] disabled:opacity-35"
                                >
                                  <Plus size={14} weight="bold" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  </div>
                )}

                {/* 3. CHEESES */}
                {activeTab === 'cheeses' && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-extrabold">
                      <span>الجبن الذائب (ينضاف تلقائياً فوق كل شريحة ساخنة)</span>
                      <span className="ltr-num font-mono text-[11px] font-black text-[var(--stage-cta-bg,var(--brand-accent))]">
                        {totalCheeses}/{maxCheeses}
                      </span>
                    </div>
                    <div className="space-y-2">
                      {(builderConfig?.cheeses || [])
                        .filter((c) => c.available !== false)
                        .map((ch) => {
                          const count = Number(spec.cheeses?.[ch.id] || 0);
                          return (
                            <div
                              key={ch.id}
                              className={cn(
                                'flex items-center justify-between gap-3 rounded-2xl border p-3 transition-all',
                                cardSurface,
                                count > 0 && cardActive
                              )}
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-extrabold">{ch.nameAr}</div>
                                <div className={cn('mt-0.5 text-[11px]', mutedText)}>
                                  +{formatIQD(ch.price)} · ~{ch.calories} سعرة
                                </div>
                              </div>
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={count === 0}
                                  aria-label={`تقليل ${ch.nameAr}`}
                                  onClick={() => adjustCount('cheeses', ch.id, -1, maxCheeses)}
                                  className={cn(
                                    'grid h-8 w-8 place-items-center rounded-full border disabled:opacity-35',
                                    isDark
                                      ? 'border-white/20 bg-black/25 text-white'
                                      : 'border-[#E7E4DE] bg-[#FAF9F7] text-[#141413]'
                                  )}
                                >
                                  <Minus size={14} weight="bold" />
                                </button>
                                <span className="ltr-num min-w-[18px] text-center font-mono text-sm font-black">
                                  {count}
                                </span>
                                <button
                                  type="button"
                                  disabled={totalCheeses >= maxCheeses}
                                  aria-label={`إضافة ${ch.nameAr}`}
                                  onClick={() => adjustCount('cheeses', ch.id, 1, maxCheeses)}
                                  className="grid h-8 w-8 place-items-center rounded-full bg-[var(--stage-cta-bg,var(--brand-accent))] text-[var(--stage-cta-fg,#FFFFFF)] disabled:opacity-35"
                                >
                                  <Plus size={14} weight="bold" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  </div>
                )}

                {/* 4. TOPPINGS & VEGGIES */}
                {activeTab === 'toppings' && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-extrabold">
                      <span>الإضافات المقرمشة والخضار الطازجة</span>
                      <span className={cn('text-[11px] font-semibold', mutedText)}>اختيار متعدد</span>
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {(builderConfig?.toppings || [])
                        .filter((t) => t.available !== false)
                        .map((top) => {
                          const active = (spec.toppings || []).includes(top.id);
                          return (
                            <button
                              key={top.id}
                              type="button"
                              onClick={() => toggleArrayOption('toppings', top.id)}
                              className={cn(
                                'flex items-center justify-between gap-2 rounded-2xl border p-2.5 text-right transition-all',
                                cardSurface,
                                active && cardActive
                              )}
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-1 text-xs font-extrabold">
                                  <span className="truncate">{top.nameAr}</span>
                                  {top.spicy && <Fire size={13} weight="fill" className="shrink-0 text-[#FF6B35]" />}
                                </div>
                                <div className={cn('mt-0.5 text-[11px]', mutedText)}>
                                  {top.price > 0 ? `+${formatIQD(top.price)}` : 'مجاني'} · ~{top.calories} سعرة
                                </div>
                              </div>
                              <span
                                className={cn(
                                  'grid h-6 w-6 shrink-0 place-items-center rounded-full border',
                                  active
                                    ? 'border-[var(--stage-cta-bg,var(--brand-accent))] bg-[var(--stage-cta-bg,var(--brand-accent))] text-[var(--stage-cta-fg,#FFFFFF)]'
                                    : 'border-current/25'
                                )}
                              >
                                {active ? <Check size={13} weight="bold" /> : <Plus size={12} weight="bold" />}
                              </span>
                            </button>
                          );
                        })}
                    </div>
                  </div>
                )}

                {/* 5. SAUCES */}
                {activeTab === 'sauces' && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-extrabold">
                      <span>الصوصات الخاصة</span>
                      <span className="ltr-num font-mono text-[11px] font-black text-[var(--stage-cta-bg,var(--brand-accent))]">
                        {totalSauces}/{maxSauces}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {(builderConfig?.sauces || [])
                        .filter((s) => s.available !== false)
                        .map((sauce) => {
                          const active = (spec.sauces || []).includes(sauce.id);
                          return (
                            <button
                              key={sauce.id}
                              type="button"
                              onClick={() => toggleArrayOption('sauces', sauce.id, maxSauces)}
                              className={cn(
                                'flex items-center justify-between gap-2 rounded-2xl border p-2.5 text-right transition-all',
                                cardSurface,
                                active && cardActive
                              )}
                            >
                              <div className="flex min-w-0 items-center gap-2.5">
                                <span
                                  className="h-7 w-7 shrink-0 rounded-full border border-black/15 shadow-inner"
                                  style={{ backgroundColor: sauce.color || '#E05A2B' }}
                                />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1 text-xs font-extrabold">
                                    <span className="truncate">{sauce.nameAr}</span>
                                    {sauce.spicy && (
                                      <Fire size={13} weight="fill" className="shrink-0 text-[#FF6B35]" />
                                    )}
                                  </div>
                                  <div className={cn('mt-0.5 text-[11px]', mutedText)}>
                                    +{formatIQD(sauce.price)} · ~{sauce.calories} سعرة
                                  </div>
                                </div>
                              </div>
                              <span
                                className={cn(
                                  'grid h-6 w-6 shrink-0 place-items-center rounded-full border',
                                  active
                                    ? 'border-[var(--stage-cta-bg,var(--brand-accent))] bg-[var(--stage-cta-bg,var(--brand-accent))] text-[var(--stage-cta-fg,#FFFFFF)]'
                                    : 'border-current/25'
                                )}
                              >
                                {active ? <Check size={13} weight="bold" /> : <Plus size={12} weight="bold" />}
                              </span>
                            </button>
                          );
                        })}
                    </div>
                  </div>
                )}

                {/* 6. COMBO MEAL 3D + CUSTOM BURGER NAME */}
                {activeTab === 'finish' && (
                  <div className="space-y-3">
                    <button
                      type="button"
                      onClick={() => setSpec((p) => ({ ...p, isComboMeal: !p.isComboMeal }))}
                      className={cn(
                        'flex w-full items-center justify-between gap-3 rounded-2xl border p-3.5 text-right transition-all',
                        cardSurface,
                        spec.isComboMeal && cardActive
                      )}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold">
                          🍟🥤 خله وجبة كاملة (فنكر مقرمش + مشروب بارد 3D)
                        </div>
                        <div className={cn('mt-0.5 text-[11px]', mutedText)}>
                          +{formatIQD(builderConfig?.comboPrice || 2500)} · يظهر بالمسرح ثلاثي الأبعاد مع برجرك!
                        </div>
                      </div>
                      <span
                        className={cn(
                          'grid h-6 w-6 shrink-0 place-items-center rounded-full border',
                          spec.isComboMeal
                            ? 'border-[var(--stage-cta-bg,var(--brand-accent))] bg-[var(--stage-cta-bg,var(--brand-accent))] text-[var(--stage-cta-fg,#FFFFFF)]'
                            : 'border-current/25'
                        )}
                      >
                        {spec.isComboMeal && <Check size={13} weight="bold" />}
                      </span>
                    </button>

                    <div className={cn('space-y-2 rounded-2xl border p-3.5', cardSurface)}>
                      <label className="block text-xs font-extrabold">
                        ✨ سمِّ برجرك باسمك (اختياري — ينطبع على وصل الكاشير والستوري!)
                      </label>
                      <input
                        maxLength={28}
                        placeholder="مثلاً: برجر صادق الناري..."
                        value={spec.customName || ''}
                        onChange={(e) => setSpec((p) => ({ ...p, customName: e.target.value }))}
                        className={cn(
                          'h-11 w-full rounded-xl border px-3 text-sm font-bold outline-none',
                          isDark
                            ? 'border-white/20 bg-black/25 text-white placeholder:text-white/45 focus:border-[#FFB020]'
                            : 'border-[#E7E4DE] bg-[#FAF9F7] text-[#141413] focus:border-[#141413]'
                        )}
                      />
                    </div>

                    {/* Concise Recipe Summary */}
                    <div className={cn('rounded-2xl border p-3 text-xs leading-relaxed', cardSurface)}>
                      <div className="mb-1 flex items-center gap-1 font-extrabold">
                        <Flame size={14} weight="fill" className="text-[#FFB020]" />
                        <span>ملخص وصفة برجرك:</span>
                      </div>
                      <div className={mutedText}>
                        {evalRes.summaryParts.join(' · ') || 'اختر مكونات برجرك'}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Pinned Bottom Checkout Footer */}
              <div
                className={cn(
                  'shrink-0 border-t px-3.5 pt-2.5 pb-safe',
                  isDark
                    ? 'border-[var(--stage-text,#F6EFE4)]/15 bg-[var(--stage-deep,#10291F)]'
                    : 'border-[#ECEAE4] bg-white'
                )}
              >
                <div className="flex items-center gap-2.5">
                  <div
                    className={cn(
                      'inline-flex h-12 items-center gap-1.5 rounded-full border px-1.5',
                      isDark
                        ? 'border-[var(--stage-text,#F6EFE4)]/20 bg-[var(--stage-card,#22503F)]'
                        : 'border-[#E7E4DE] bg-[#FAF9F7]'
                    )}
                  >
                    <button
                      type="button"
                      aria-label="تقليل العدد"
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      className="grid h-9 w-9 place-items-center rounded-full"
                    >
                      <Minus size={15} weight="bold" />
                    </button>
                    <span className="ltr-num min-w-[20px] text-center font-mono text-sm font-black">
                      {qty}
                    </span>
                    <button
                      type="button"
                      aria-label="زيادة العدد"
                      onClick={() => setQty((q) => Math.min(10, q + 1))}
                      className="grid h-9 w-9 place-items-center rounded-full"
                    >
                      <Plus size={15} weight="bold" />
                    </button>
                  </div>

                  <Button
                    type="button"
                    variant="brand"
                    size="lg"
                    disabled={!evalRes.valid}
                    onClick={() => {
                      if (!evalRes.valid) return;
                      onConfirm?.(spec, qty);
                      onOpenChange(false);
                    }}
                    className="h-12 flex-1 whitespace-nowrap rounded-full px-3 text-[13px] font-black"
                  >
                    {!evalRes.valid ? (
                      <span>اختر قطعة لحم أو دجاج واحدة على الأقل</span>
                    ) : (
                      <>
                        <span>{isEditing ? 'حفظ تعديل برجرك 3D' : 'أضف برجرك للسلة'}</span>
                        <span className="tabular">· {formatIQD(evalRes.unitPrice * qty)}</span>
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
