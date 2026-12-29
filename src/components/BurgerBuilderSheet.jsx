import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import {
  ArrowCounterClockwise,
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
import { BurgerPhotoStack } from './BurgerPhotoStack';
import { Button } from './ui/primitives';
import { cn } from '../lib/cn';
import { formatIQD } from '../lib/api';
import {
  BUILDER_COMBO_ASSETS,
  THUMB_ASSET_MAP,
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

/** Glossy realistic culinary sauce-drop medallion for sauce selector rows */
function SauceSwatch({ color = '#E05A2B', flecks = null }) {
  return (
    <span
      className="relative grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-xl border border-black/10 bg-[#FFF9F2] shadow-inner"
      aria-hidden="true"
    >
      <span
        className="relative h-6 w-6 rounded-full shadow-[0_3px_6px_rgba(32,12,4,0.28)]"
        style={{
          background: `radial-gradient(circle at 32% 28%, rgba(255,255,255,0.65) 0%, ${color} 38%, ${color} 100%)`,
        }}
      >
        {flecks && (
          <>
            <span
              className="absolute top-1.5 left-1.5 h-1 w-1 rounded-full opacity-80"
              style={{ backgroundColor: flecks }}
            />
            <span
              className="absolute right-1.5 bottom-1.5 h-1 w-1 rounded-full opacity-80"
              style={{ backgroundColor: flecks }}
            />
            <span
              className="absolute top-3 left-3 h-0.5 w-0.5 rounded-full opacity-75"
              style={{ backgroundColor: flecks }}
            />
          </>
        )}
      </span>
    </span>
  );
}

/** Clean bidi helper so '+3,500 د.ع' never flips the plus sign in RTL */
function PlusPrice({ amount }) {
  return (
    <>
      <span className="ltr-num">+{Number(amount || 0).toLocaleString('en-US')}</span> د.ع
    </>
  );
}

/** Real food-photography thumbnail tile shown on every ingredient row */
function IngredientThumb({ assetId, alt }) {
  const src = THUMB_ASSET_MAP[assetId];
  return (
    <div className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-xl border border-[#EFE4D6] bg-[#FFFDF9] p-1 shadow-[inset_0_1px_2px_rgba(80,40,12,0.06)] sm:h-10 sm:w-10">
      {src ? (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          draggable={false}
          className="h-full w-full object-contain drop-shadow-[0_2px_3px_rgba(38,18,8,0.18)]"
        />
      ) : (
        <Sparkle size={16} weight="fill" className="text-[#C8281D]" />
      )}
    </div>
  );
}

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
  const stageRef = useRef(null);
  const scrollColRef = useRef(null);
  const sectionRefs = useRef({});
  const pillRefs = useRef({});
  const wasOpenRef = useRef(false);

  const [spec, setSpec] = useState(() => initialSpec || makeDefaultBuilderSpec(builderConfig));
  const [qty, setQty] = useState(initialQty || 1);
  const [activeSection, setActiveSection] = useState('buns');
  const [spread, setSpread] = useState(false);
  const [exportingCard, setExportingCard] = useState(false);

  // Sync incoming spec ONLY when opening (false -> true) so 12s background bootstrap polling NEVER resets the customer's burger!
  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setSpec(initialSpec ? structuredClone(initialSpec) : makeDefaultBuilderSpec(builderConfig));
      setQty(initialQty || 1);
      setSpread(false);
      setActiveSection('buns');
      if (scrollColRef.current) scrollColRef.current.scrollTop = 0;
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

  function jumpToSection(secId) {
    setActiveSection(secId);
    const el = sectionRefs.current[secId];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function handleIngredientScroll() {
    const container = scrollColRef.current;
    if (!container) return;
    const scrollTop = container.scrollTop + 44;
    let current = BUILDER_SECTIONS[0].id;
    for (const sec of BUILDER_SECTIONS) {
      const node = sectionRefs.current[sec.id];
      if (node && node.offsetTop <= scrollTop) {
        current = sec.id;
      }
    }
    setActiveSection((prev) => {
      if (prev === current) return prev;
      pillRefs.current[current]?.scrollIntoView({
        behavior: 'smooth',
        inline: 'nearest',
        block: 'nearest',
      });
      return current;
    });
  }

  async function handleSaveStoryCard() {
    if (exportingCard || !stageRef.current?.exportStoryCardPng) return;
    setExportingCard(true);
    try {
      const ok = await stageRef.current.exportStoryCardPng(evalRes, storeInfo);
      if (ok) toast.success('تم حفظ بطاقة برجرك للستوري 📸');
      else toast.error('تعذّر حفظ الصورة');
    } catch {
      toast.error('تعذّر حفظ الصورة');
    } finally {
      setExportingCard(false);
    }
  }

  // Clean appetizing surfaces: warm light cards in the scrollable column so real food thumbnails POP!
  const rowIdle = 'border-[#EDE5DA] bg-white text-[#1E1410] hover:border-[#DECBB5]';
  const rowActive =
    'border-[#C8281D] bg-[#FFF6F2] text-[#1E1410] ring-1 ring-[#C8281D]/30 shadow-[0_3px_10px_rgba(200,40,29,0.08)]';

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          className="pointer-events-auto fixed inset-0 z-[90] bg-black/72 backdrop-blur-[3px]"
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
            'pointer-events-auto fixed inset-x-0 bottom-0 z-[95] mx-auto flex h-[96dvh] max-h-[96dvh] w-full max-w-[940px] flex-col overflow-hidden rounded-t-[26px] bg-[#FAF6F0] text-[#1E1410] shadow-2xl outline-none sm:inset-auto sm:top-1/2 sm:left-1/2 sm:h-[88dvh] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[28px]'
          )}
        >
          <DialogPrimitive.Title className="sr-only">
            {builderConfig?.titleAr || 'اصنع برجرك بنفسك'}
          </DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">
            {builderConfig?.subtitleAr ||
              'اختار الخبز واللحم والجبن والصوصات وشوف برجرك ينبني قدّامك طبقة بطبقة'}
          </DialogPrimitive.Description>

          {/* ==================== TOP BRANDED HEADER ==================== */}
          <div
            style={{
              background: isDark
                ? 'linear-gradient(270deg, var(--stage-hero-top, #B52020) 0%, var(--stage-bg, #8E1616) 55%, var(--stage-deep, #5C0C0C) 100%)'
                : 'linear-gradient(270deg, #9E1B16 0%, #7C120E 100%)',
            }}
            className="flex shrink-0 items-center justify-between gap-2 px-3.5 py-2.5 text-white shadow-sm"
          >
            <div className="flex min-w-0 items-center gap-2">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-white/15 ring-1 ring-white/20">
                <Sparkle size={16} weight="fill" className="text-[#FFB020]" />
              </span>
              <div className="min-w-0">
                <div className="truncate text-[14.5px] font-black leading-tight">
                  {builderConfig?.titleAr || 'اصنع برجرك بنفسك'}
                </div>
                <div className="truncate text-[10.5px] font-semibold text-white/80">
                  {evalRes.customName
                    ? `برجرك: «${evalRes.customName}»`
                    : 'اختار مكوناتك وشوف برجرك ينبني قدّامك'}
                </div>
              </div>
            </div>

            <DialogPrimitive.Close asChild>
              <button
                type="button"
                aria-label="إغلاق صانع البرجر"
                className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-black/28 text-white ring-1 ring-white/20 hover:bg-black/45"
              >
                <X size={17} weight="bold" />
              </button>
            </DialogPrimitive.Close>
          </div>

          {/* ==================== 1-TAP CHEF PRESETS STRIP ==================== */}
          <div className="no-scrollbar flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-[#EFE6DA] bg-[#FFFDF9] px-3 py-1.5">
            {(builderConfig?.presets || []).map((pr) => (
              <button
                key={pr.id}
                type="button"
                onClick={() => applyPreset(pr)}
                className="h-7 shrink-0 rounded-full border border-[#E7DAC9] bg-[#FAF4EC] px-2.5 text-[11px] font-extrabold text-[#2A1B14] transition-colors hover:border-[#C8281D]/45 hover:bg-[#FFF2EB]"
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
              className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full border border-[#E7DAC9] bg-white px-2.5 text-[11px] font-bold text-[#6B5D54] hover:bg-[#F5EFE7]"
            >
              <ArrowCounterClockwise size={12} weight="bold" />
              <span>تصفير</span>
            </button>
          </div>

          {/* ==================== SECTION QUICK-JUMP PILLS ==================== */}
          <div className="no-scrollbar flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-[#ECE2D5] bg-[#FAF6F0] px-3 py-1.5">
            {BUILDER_SECTIONS.map((sec) => {
              const active = activeSection === sec.id;
              const badge =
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
                  ref={(el) => {
                    pillRefs.current[sec.id] = el;
                  }}
                  type="button"
                  onClick={() => jumpToSection(sec.id)}
                  className={cn(
                    'inline-flex h-7 shrink-0 items-center gap-1 rounded-full px-2.5 text-[11px] font-extrabold transition-colors',
                    active
                      ? 'bg-[#8E1616] text-white shadow-xs'
                      : 'border border-[#E5D9CA] bg-white text-[#5D5047]'
                  )}
                >
                  <span>{sec.label}</span>
                  {badge && (
                    <span
                      className={cn(
                        'ltr-num rounded-full px-1.5 font-mono text-[9.5px] font-black',
                        active ? 'bg-white/22 text-white' : 'bg-[#F3EAE0] text-[#5D5047]'
                      )}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* ==================== 2-COLUMN SPLIT-PANE STUDIO (MOBILE + DESKTOP!) ==================== */}
          <div className="flex min-h-0 flex-1 flex-row overflow-hidden">
            {/* -------- RIGHT COLUMN (41% mobile / 44% desktop): PINNED PHOTO BURGER PEDESTAL -------- */}
            <div
              style={{
                background:
                  'radial-gradient(ellipse at 50% 46%, #FFFDF9 0%, #FBF3E8 56%, #F2E3D0 100%)',
              }}
              className="relative flex w-[41%] shrink-0 flex-col justify-between overflow-hidden border-l border-[#E8DBCA] sm:w-[44%]"
            >
              {/* Top Mini Status Strip inside Pedestal */}
              <div className="z-20 flex flex-col items-center gap-1 px-2 pt-2 text-center">
                {evalRes.customName && (
                  <span className="max-w-full truncate rounded-full bg-[#8E1616] px-2.5 py-0.5 text-[10px] font-black text-white shadow-xs">
                    «{evalRes.customName}»
                  </span>
                )}
                <div className="inline-flex items-center gap-1 rounded-full border border-[#E6D6C3] bg-white/85 px-2 py-0.5 text-[10px] font-extrabold text-[#5E4A3C] backdrop-blur-xs">
                  <span>{evalRes.layerCount} إضافات</span>
                  <span>·</span>
                  <span>
                    <span className="ltr-num">~{evalRes.totalCalories}</span> سعرة
                  </span>
                </div>
              </div>

              {/* Center Live Photorealistic Stacked Burger */}
              <div className="min-h-0 flex-1">
                <BurgerPhotoStack
                  ref={stageRef}
                  spec={spec}
                  builderConfig={builderConfig}
                  spread={spread}
                  onToggleSpread={() => setSpread((v) => !v)}
                />
              </div>

              {/* Bottom Pedestal Live Price Pill + Spread/Story Buttons */}
              <div className="z-20 flex flex-col items-center gap-1.5 px-2 pb-2.5">
                <div
                  aria-live="polite"
                  className="w-full rounded-2xl border border-[#E5D4BF] bg-white/95 px-2.5 py-1.5 text-center shadow-[0_6px_16px_rgba(72,34,12,0.08)]"
                >
                  <div className="tabular text-[13.5px] font-black text-[#8E1616] sm:text-base">
                    {formatIQD(evalRes.unitPrice)}
                  </div>
                  {spec.isComboMeal && (
                    <div className="text-[9.5px] font-extrabold text-[#B45309]">
                      شامل فنكر + مشروب بارد 🍟🥤
                    </div>
                  )}
                </div>

                <div className="flex w-full items-center justify-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSpread((v) => !v)}
                    className={cn(
                      'inline-flex h-7 flex-1 items-center justify-center gap-1 rounded-full border px-2 text-[10px] font-extrabold transition-colors',
                      spread
                        ? 'border-[#8E1616] bg-[#8E1616] text-white'
                        : 'border-[#DFCEB8] bg-white/90 text-[#4F3B2E] hover:bg-white'
                    )}
                  >
                    <Stack size={12} weight="bold" />
                    <span>{spread ? 'ضمّ البرجر' : 'تفصيل'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={exportingCard}
                    onClick={handleSaveStoryCard}
                    aria-label="حفظ صورة برجرك للستوري"
                    title="حفظ صورة برجرك للستوري"
                    className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-[#DFCEB8] bg-white/90 text-[#4F3B2E] hover:bg-white disabled:opacity-50"
                  >
                    <Camera size={13} weight="bold" />
                  </button>
                </div>
              </div>
            </div>

            {/* -------- LEFT COLUMN (59% mobile / 56% desktop): CONTINUOUS SCROLLABLE INGREDIENTS -------- */}
            <div
              ref={scrollColRef}
              onScroll={handleIngredientScroll}
              className="relative min-h-0 flex-1 space-y-5 overflow-y-auto bg-[#FAF6F0] px-2 py-2.5 sm:px-4"
            >
              {/* 1. BUNS */}
              <section
                ref={(el) => {
                  sectionRefs.current.buns = el;
                }}
                className="scroll-mt-2 space-y-2"
              >
                <div className="flex items-center justify-between px-0.5">
                  <h4 className="m-0 text-[12px] font-black text-[#261812]">١. الخبز</h4>
                  <span className="text-[10px] font-bold text-[#7D6E64]">
                    الأساس {formatIQD(builderConfig?.basePrice || 3000)}
                  </span>
                </div>
                <div className="space-y-1.5">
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
                            'flex w-full items-center justify-between gap-2 rounded-2xl border px-2 py-2 text-right transition-all',
                            selected ? rowActive : rowIdle
                          )}
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <IngredientThumb assetId={bun.id} alt={bun.nameAr} />
                            <div className="min-w-0">
                              <div className="text-[11.5px] font-extrabold leading-tight">
                                {bun.nameAr}
                              </div>
                              <div className="mt-0.5 text-[10px] font-semibold text-[#7A6B60]">
                                {bun.price > 0 ? <PlusPrice amount={bun.price} /> : 'مشمول'} ·{' '}
                                <span className="ltr-num">~{bun.calories}</span> سعرة
                              </div>
                            </div>
                          </div>
                          <span
                            className={cn(
                              'grid h-5 w-5 shrink-0 place-items-center rounded-full border',
                              selected
                                ? 'border-[#C8281D] bg-[#C8281D] text-white'
                                : 'border-[#D5C9BC] bg-white'
                            )}
                          >
                            {selected && <Check size={11} weight="bold" />}
                          </span>
                        </button>
                      );
                    })}
                </div>
              </section>

              {/* 2. PROTEINS */}
              <section
                ref={(el) => {
                  sectionRefs.current.proteins = el;
                }}
                className="scroll-mt-2 space-y-2"
              >
                <div className="flex items-center justify-between px-0.5">
                  <h4 className="m-0 text-[12px] font-black text-[#261812]">٢. اللحم والدجاج</h4>
                  <span className="ltr-num rounded-full bg-[#FFE9DF] px-2 py-0.5 font-mono text-[10px] font-black text-[#B82015]">
                    {totalProteins}/{maxProteins}
                  </span>
                </div>
                <div className="space-y-1.5">
                  {(builderConfig?.proteins || [])
                    .filter((p) => p.available !== false)
                    .map((prot) => {
                      const count = Number(spec.proteins?.[prot.id] || 0);
                      return (
                        <div
                          key={prot.id}
                          className={cn(
                            'flex items-center justify-between gap-1.5 rounded-2xl border px-2 py-2 transition-all',
                            count > 0 ? rowActive : rowIdle
                          )}
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <IngredientThumb assetId={prot.id} alt={prot.nameAr} />
                            <div className="min-w-0">
                              <div className="text-[11.5px] font-extrabold leading-tight">
                                {prot.nameAr}
                              </div>
                              <div className="mt-0.5 text-[10px] font-semibold text-[#7A6B60]">
                                <PlusPrice amount={prot.price} />
                              </div>
                            </div>
                          </div>
                          <div className="inline-flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              disabled={count === 0}
                              aria-label={`تقليل ${prot.nameAr}`}
                              onClick={() => adjustCount('proteins', prot.id, -1, maxProteins)}
                              className="grid h-[26px] w-[26px] place-items-center rounded-full border border-[#DFD4C6] bg-[#FAF6F0] text-[#2B1D16] disabled:opacity-30 sm:h-7 sm:w-7"
                            >
                              <Minus size={11} weight="bold" />
                            </button>
                            <span className="ltr-num min-w-[14px] text-center font-mono text-[11.5px] font-black">
                              {count}
                            </span>
                            <button
                              type="button"
                              disabled={totalProteins >= maxProteins}
                              aria-label={`إضافة ${prot.nameAr}`}
                              onClick={() => adjustCount('proteins', prot.id, 1, maxProteins)}
                              className="grid h-[26px] w-[26px] place-items-center rounded-full bg-[#C8281D] text-white shadow-xs disabled:opacity-35 sm:h-7 sm:w-7"
                            >
                              <Plus size={11} weight="bold" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </section>

              {/* 3. CHEESES */}
              <section
                ref={(el) => {
                  sectionRefs.current.cheeses = el;
                }}
                className="scroll-mt-2 space-y-2"
              >
                <div className="flex items-center justify-between px-0.5">
                  <h4 className="m-0 text-[12px] font-black text-[#261812]">٣. الجبن الذائب</h4>
                  <span className="ltr-num rounded-full bg-[#FFF2D6] px-2 py-0.5 font-mono text-[10px] font-black text-[#9A5B06]">
                    {totalCheeses}/{maxCheeses}
                  </span>
                </div>
                <div className="space-y-1.5">
                  {(builderConfig?.cheeses || [])
                    .filter((c) => c.available !== false)
                    .map((ch) => {
                      const count = Number(spec.cheeses?.[ch.id] || 0);
                      return (
                        <div
                          key={ch.id}
                          className={cn(
                            'flex items-center justify-between gap-1.5 rounded-2xl border px-2 py-2 transition-all',
                            count > 0 ? rowActive : rowIdle
                          )}
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <IngredientThumb assetId={ch.id} alt={ch.nameAr} />
                            <div className="min-w-0">
                              <div className="text-[11.5px] font-extrabold leading-tight">
                                {ch.nameAr}
                              </div>
                              <div className="mt-0.5 text-[10px] font-semibold text-[#7A6B60]">
                                <PlusPrice amount={ch.price} />
                              </div>
                            </div>
                          </div>
                          <div className="inline-flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              disabled={count === 0}
                              aria-label={`تقليل ${ch.nameAr}`}
                              onClick={() => adjustCount('cheeses', ch.id, -1, maxCheeses)}
                              className="grid h-[26px] w-[26px] place-items-center rounded-full border border-[#DFD4C6] bg-[#FAF6F0] text-[#2B1D16] disabled:opacity-30 sm:h-7 sm:w-7"
                            >
                              <Minus size={11} weight="bold" />
                            </button>
                            <span className="ltr-num min-w-[14px] text-center font-mono text-[11.5px] font-black">
                              {count}
                            </span>
                            <button
                              type="button"
                              disabled={totalCheeses >= maxCheeses}
                              aria-label={`إضافة ${ch.nameAr}`}
                              onClick={() => adjustCount('cheeses', ch.id, 1, maxCheeses)}
                              className="grid h-[26px] w-[26px] place-items-center rounded-full bg-[#C8281D] text-white shadow-xs disabled:opacity-35 sm:h-7 sm:w-7"
                            >
                              <Plus size={11} weight="bold" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </section>

              {/* 4. TOPPINGS & VEGGIES */}
              <section
                ref={(el) => {
                  sectionRefs.current.toppings = el;
                }}
                className="scroll-mt-2 space-y-2"
              >
                <div className="flex items-center justify-between px-0.5">
                  <h4 className="m-0 text-[12px] font-black text-[#261812]">٤. الإضافات والخضار</h4>
                  <span className="text-[10px] font-bold text-[#7D6E64]">اختيار متعدد</span>
                </div>
                <div className="space-y-1.5">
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
                            'flex w-full items-center justify-between gap-2 rounded-2xl border px-2 py-2 text-right transition-all',
                            active ? rowActive : rowIdle
                          )}
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <IngredientThumb assetId={top.id} alt={top.nameAr} />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1 text-[11.5px] font-extrabold leading-snug">
                                <span>{top.nameAr}</span>
                                {top.spicy && (
                                  <Fire size={12} weight="fill" className="shrink-0 text-[#FF5722]" />
                                )}
                              </div>
                              <div className="mt-0.5 text-[10px] font-semibold text-[#7A6B60]">
                                {top.price > 0 ? <PlusPrice amount={top.price} /> : 'مجاني'}
                              </div>
                            </div>
                          </div>
                          <span
                            className={cn(
                              'grid h-6 w-6 shrink-0 place-items-center rounded-full border',
                              active
                                ? 'border-[#C8281D] bg-[#C8281D] text-white'
                                : 'border-[#D5C9BC] bg-white text-[#7A6B60]'
                            )}
                          >
                            {active ? <Check size={12} weight="bold" /> : <Plus size={11} weight="bold" />}
                          </span>
                        </button>
                      );
                    })}
                </div>
              </section>

              {/* 5. SAUCES */}
              <section
                ref={(el) => {
                  sectionRefs.current.sauces = el;
                }}
                className="scroll-mt-2 space-y-2"
              >
                <div className="flex items-center justify-between px-0.5">
                  <h4 className="m-0 text-[12px] font-black text-[#261812]">٥. الصوصات الخاصة</h4>
                  <span className="ltr-num rounded-full bg-[#FFE9DF] px-2 py-0.5 font-mono text-[10px] font-black text-[#B82015]">
                    {totalSauces}/{maxSauces}
                  </span>
                </div>
                <div className="space-y-1.5">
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
                            'flex w-full items-center justify-between gap-2 rounded-2xl border px-2 py-2 text-right transition-all',
                            active ? rowActive : rowIdle
                          )}
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <SauceSwatch color={sauce.color} flecks={sauce.flecks} />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1 text-[11.5px] font-extrabold leading-snug">
                                <span>{sauce.nameAr}</span>
                                {sauce.spicy && (
                                  <Fire size={12} weight="fill" className="shrink-0 text-[#FF5722]" />
                                )}
                              </div>
                              <div className="mt-0.5 text-[10px] font-semibold text-[#7A6B60]">
                                <PlusPrice amount={sauce.price} />
                              </div>
                            </div>
                          </div>
                          <span
                            className={cn(
                              'grid h-6 w-6 shrink-0 place-items-center rounded-full border',
                              active
                                ? 'border-[#C8281D] bg-[#C8281D] text-white'
                                : 'border-[#D5C9BC] bg-white text-[#7A6B60]'
                            )}
                          >
                            {active ? <Check size={12} weight="bold" /> : <Plus size={11} weight="bold" />}
                          </span>
                        </button>
                      );
                    })}
                </div>
              </section>

              {/* 6. COMBO MEAL + CUSTOM BURGER NAME */}
              <section
                ref={(el) => {
                  sectionRefs.current.finish = el;
                }}
                className="scroll-mt-2 space-y-2.5 pb-4"
              >
                <div className="flex items-center justify-between px-0.5">
                  <h4 className="m-0 text-[12px] font-black text-[#261812]">٦. وجبة كاملة واسمك</h4>
                </div>

                <button
                  type="button"
                  onClick={() => setSpec((p) => ({ ...p, isComboMeal: !p.isComboMeal }))}
                  className={cn(
                    'flex w-full items-center justify-between gap-2 rounded-2xl border px-2.5 py-2.5 text-right transition-all',
                    spec.isComboMeal ? rowActive : rowIdle
                  )}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#EFE4D6] bg-[#FFFDF9] p-1">
                      <img
                        src={BUILDER_COMBO_ASSETS.fries}
                        alt="فنكر"
                        className="h-8 w-8 -translate-x-1 object-contain"
                      />
                      <img
                        src={BUILDER_COMBO_ASSETS.drink}
                        alt="مشروب"
                        className="absolute right-0.5 bottom-0.5 h-7 w-7 object-contain"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11.5px] font-extrabold leading-tight">
                        خله وجبة كاملة (فنكر + مشروب بارد)
                      </div>
                      <div className="mt-0.5 text-[10px] font-semibold text-[#7A6B60]">
                        <PlusPrice amount={builderConfig?.comboPrice || 2500} />
                      </div>
                    </div>
                  </div>
                  <span
                    className={cn(
                      'grid h-6 w-6 shrink-0 place-items-center rounded-full border',
                      spec.isComboMeal
                        ? 'border-[#C8281D] bg-[#C8281D] text-white'
                        : 'border-[#D5C9BC] bg-white'
                    )}
                  >
                    {spec.isComboMeal && <Check size={12} weight="bold" />}
                  </span>
                </button>

                <div className="space-y-1.5 rounded-2xl border border-[#EDE5DA] bg-white p-2.5">
                  <label className="block text-[11px] font-extrabold text-[#261812]">
                    ✨ سمِّ برجرك باسمك (ينطبع عالوصل والستوري!)
                  </label>
                  <input
                    maxLength={28}
                    placeholder="مثلاً: برجر صادق الناري..."
                    value={spec.customName || ''}
                    onChange={(e) => setSpec((p) => ({ ...p, customName: e.target.value }))}
                    className="h-10 w-full rounded-xl border border-[#E4D8C9] bg-[#FAF6F0] px-2.5 text-xs font-bold text-[#1E1410] placeholder:text-[#9A8C81] outline-none focus:border-[#C8281D] focus:bg-white"
                  />
                </div>

                {/* Compact Live Recipe Summary */}
                <div className="rounded-2xl border border-[#EDE5DA] bg-white p-2.5 text-[11px] leading-relaxed">
                  <div className="mb-1 flex items-center gap-1 font-extrabold text-[#261812]">
                    <Flame size={13} weight="fill" className="text-[#C8281D]" />
                    <span>مكونات برجرك:</span>
                  </div>
                  <div className="text-[#6B5D54]">
                    {evalRes.summaryParts.join(' · ') || 'اختر مكونات برجرك'}
                  </div>
                </div>
              </section>
            </div>
          </div>

          {/* ==================== PINNED BOTTOM CHECKOUT FOOTER ==================== */}
          <div className="shrink-0 border-t border-[#E6DACB] bg-white px-3.5 pt-2.5 pb-safe shadow-[0_-4px_16px_rgba(32,16,8,0.06)]">
            {!evalRes.valid && (
              <div className="mb-2 rounded-xl bg-[#FDF2F1] px-3 py-1.5 text-center text-[11px] font-bold text-[#B82015]">
                اختر شريحة لحم أو دجاج واحدة على الأقل حتى تقدر تطلب برجرك
              </div>
            )}
            <div className="flex items-center gap-2.5">
              {/* Quantity Stepper */}
              <div className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-2xl border border-[#E4D8C9] bg-[#FAF6F0] px-1.5">
                <button
                  type="button"
                  aria-label="تقليل الكمية"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="grid h-8 w-8 place-items-center rounded-xl text-[#2A1B14] hover:bg-white"
                >
                  <Minus size={14} weight="bold" />
                </button>
                <span className="ltr-num min-w-[20px] text-center font-mono text-sm font-black">
                  {qty}
                </span>
                <button
                  type="button"
                  aria-label="زيادة الكمية"
                  onClick={() => setQty((q) => Math.min(20, q + 1))}
                  className="grid h-8 w-8 place-items-center rounded-xl text-[#2A1B14] hover:bg-white"
                >
                  <Plus size={14} weight="bold" />
                </button>
              </div>

              {/* Confirm CTA */}
              <Button
                type="button"
                size="lg"
                disabled={!evalRes.valid}
                onClick={() => {
                  if (!evalRes.valid) return;
                  onConfirm?.(spec, qty, evalRes);
                  onOpenChange?.(false);
                }}
                className="h-11 flex-1 rounded-2xl bg-[#8E1616] px-4 text-[13.5px] font-black text-white shadow-md hover:bg-[#741111] disabled:opacity-45"
              >
                <span className="truncate">
                  {isEditing ? 'حفظ التعديل' : 'أضف للسلة'} · {formatIQD(evalRes.unitPrice * qty)}
                </span>
              </Button>
            </div>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
