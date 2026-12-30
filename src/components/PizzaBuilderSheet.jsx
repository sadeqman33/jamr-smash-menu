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
  X,
} from '@phosphor-icons/react';
import { toast } from 'sonner';
import { PizzaPhotoStage } from './PizzaPhotoStage';
import { Button } from './ui/primitives';
import { cn } from '../lib/cn';
import { formatIQD } from '../lib/api';
import {
  PIZZA_COMBO_ASSETS,
  PIZZA_THUMB_MAP,
  evaluateCustomPizzaClient,
  getPlacementMultiplier,
  makeDefaultPizzaSpec,
  makeEmptyPizzaSpec,
  roundTo250,
} from '../lib/pizzaBuilder';

const PIZZA_SECTIONS = [
  { id: 'size', label: 'الحجم والعجينة' },
  { id: 'base', label: 'الصوص والجبن' },
  { id: 'toppings', label: 'الإضافات (نص بنص)' },
  { id: 'drizzles', label: 'الرشّات النهائية' },
  { id: 'finish', label: 'وجبة واسمك' },
];

const PLACEMENT_OPTIONS = [
  { id: 'full', label: 'كاملة' },
  { id: 'right', label: 'نص يمين' },
  { id: 'left', label: 'نص يسار' },
  { id: 'double', label: 'دبل 2×' },
];

function PlusPrice({ amount }) {
  return (
    <>
      <span className="ltr-num">+{Number(amount || 0).toLocaleString('en-US')}</span> د.ع
    </>
  );
}

function PizzaThumb({ assetId, alt }) {
  const src = PIZZA_THUMB_MAP[assetId];
  return (
    <div className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-xl border border-[#EFE4D6] bg-[#FFFDF9] p-1 shadow-[inset_0_1px_2px_rgba(80,40,12,0.06)]">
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

function DrizzleSwatch({ color = '#F6F4EC' }) {
  return (
    <span
      className="relative grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-xl border border-black/10 bg-[#FFF9F2] shadow-inner"
      aria-hidden="true"
    >
      <span
        className="h-6 w-6 rounded-full shadow-[0_3px_6px_rgba(32,12,4,0.28)]"
        style={{
          background: `radial-gradient(circle at 32% 28%, rgba(255,255,255,0.65) 0%, ${color} 40%, ${color} 100%)`,
        }}
      />
    </span>
  );
}

export default function PizzaBuilderSheet({
  open,
  onOpenChange,
  pizzaConfig,
  storeInfo,
  styleVars,
  initialSpec = null,
  initialQty = 1,
  isEditing = false,
  onConfirm,
}) {
  const stageRef = useRef(null);
  const scrollColRef = useRef(null);
  const sectionRefs = useRef({});
  const pillRefs = useRef({});
  const wasOpenRef = useRef(false);
  const scrollLockUntilRef = useRef(0);

  const [spec, setSpec] = useState(() => initialSpec || makeDefaultPizzaSpec(pizzaConfig));
  const [qty, setQty] = useState(initialQty || 1);
  const [activeSection, setActiveSection] = useState('size');
  const [exportingCard, setExportingCard] = useState(false);

  // Sync incoming spec ONLY when opening (false -> true) so 12s bootstrap polling never resets customer pizza
  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setSpec(initialSpec ? structuredClone(initialSpec) : makeDefaultPizzaSpec(pizzaConfig));
      setQty(initialQty || 1);
      setActiveSection('size');
      if (scrollColRef.current) scrollColRef.current.scrollTop = 0;
    }
    wasOpenRef.current = open;
  }, [open, initialSpec, initialQty, pizzaConfig]);

  const evalRes = useMemo(
    () => evaluateCustomPizzaClient(spec, pizzaConfig),
    [spec, pizzaConfig]
  );

  const activeSize = useMemo(
    () =>
      (pizzaConfig?.sizes || []).find((s) => s.id === spec.sizeId) ||
      (pizzaConfig?.sizes || [])[1] || {
        id: 'medium',
        code: 'M',
        shortAr: 'وسط M',
        cm: 30,
        slices: 8,
        toppingMultiplier: 1,
      },
    [pizzaConfig?.sizes, spec.sizeId]
  );

  const maxToppings = Number(pizzaConfig?.maxToppings || 8);
  const sizeMult = Number(activeSize?.toppingMultiplier || 1);

  function toggleTopping(tid) {
    setSpec((prev) => {
      const nextMap = { ...(prev.toppings || {}) };
      if (nextMap[tid]) {
        delete nextMap[tid];
        return { ...prev, toppings: nextMap };
      }
      if (Object.keys(nextMap).length >= maxToppings) {
        toast.info(`الحد الأقصى للإضافات على البيتزا هو ${maxToppings}`);
        return prev;
      }
      nextMap[tid] = 'full';
      return { ...prev, toppings: nextMap };
    });
  }

  function setToppingPlacement(tid, placement) {
    setSpec((prev) => ({
      ...prev,
      toppings: { ...(prev.toppings || {}), [tid]: placement },
    }));
  }

  function toggleDrizzle(did) {
    setSpec((prev) => {
      const list = Array.isArray(prev.drizzles) ? prev.drizzles : [];
      if (list.includes(did)) {
        return { ...prev, drizzles: list.filter((x) => x !== did) };
      }
      if (list.length >= 2) {
        toast.info('يمكنك اختيار رشّتين نهائيتين كحد أقصى');
        return prev;
      }
      return { ...prev, drizzles: [...list, did] };
    });
  }

  function applyPreset(pr) {
    setSpec((prev) => ({
      sizeId: pr.sizeId || 'medium',
      crustId: pr.crustId || 'neapolitan',
      baseSauceId: pr.baseSauceId || 'marinara',
      hasMozzarella: pr.hasMozzarella !== false,
      extraCheese: Boolean(pr.extraCheese),
      toppings: { ...(pr.toppings || {}) },
      drizzles: [...(pr.drizzles || [])],
      isComboMeal: Boolean(pr.isComboMeal),
      customName: prev.customName || '',
    }));
    toast.success(`تم تجهيز بيتزا ${pr.nameAr} 🍕`);
  }

  function jumpToSection(secId) {
    scrollLockUntilRef.current = Date.now() + 550;
    setActiveSection(secId);
    pillRefs.current[secId]?.scrollIntoView({
      behavior: 'smooth',
      inline: 'nearest',
      block: 'nearest',
    });
    sectionRefs.current[secId]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function handleScroll() {
    if (Date.now() < scrollLockUntilRef.current) return;
    const container = scrollColRef.current;
    if (!container) return;
    const containerTop = container.getBoundingClientRect().top;
    let current = PIZZA_SECTIONS[0].id;
    for (const sec of PIZZA_SECTIONS) {
      const node = sectionRefs.current[sec.id];
      if (node && node.getBoundingClientRect().top - containerTop <= 72) current = sec.id;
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
      if (ok) toast.success('تم حفظ بطاقة بيتزتك للستوري 📸');
      else toast.error('تعذّر حفظ الصورة');
    } catch {
      toast.error('تعذّر حفظ الصورة');
    } finally {
      setExportingCard(false);
    }
  }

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
          className="pointer-events-auto fixed inset-x-0 bottom-0 z-[95] mx-auto flex h-[96dvh] max-h-[96dvh] w-full max-w-[940px] flex-col overflow-hidden rounded-t-[26px] bg-[#FAF6F0] text-[#1E1410] shadow-2xl outline-none sm:inset-auto sm:top-1/2 sm:left-1/2 sm:h-[88dvh] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[28px]"
        >
          <DialogPrimitive.Title className="sr-only">
            {pizzaConfig?.titleAr || 'اصنع بيتزتك عالحطب'}
          </DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">
            {pizzaConfig?.subtitleAr ||
              'اختار الحجم والعجينة والصوص ورتّب إضافاتك كاملة أو نص بنص قدّام عينك'}
          </DialogPrimitive.Description>

          {/* ==================== TOP BRANDED HEADER ==================== */}
          <div
            style={{ background: 'linear-gradient(270deg, #B52315 0%, #8E1616 55%, #5C0C0C 100%)' }}
            className="flex shrink-0 items-center justify-between gap-2 px-3.5 py-2.5 text-white shadow-sm"
          >
            <div className="flex min-w-0 items-center gap-2">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-white/15 text-base ring-1 ring-white/20">
                🍕
              </span>
              <div className="min-w-0">
                <div className="truncate text-[14.5px] font-black leading-tight">
                  {pizzaConfig?.titleAr || 'اصنع بيتزتك عالحطب'}
                </div>
                <div className="truncate text-[10.5px] font-semibold text-white/80">
                  {evalRes.customName
                    ? `بيتزتك: «${evalRes.customName}»`
                    : 'كاملة أو نص بنص — وشوفها تنبني قدّامك'}
                </div>
              </div>
            </div>

            <DialogPrimitive.Close asChild>
              <button
                type="button"
                aria-label="إغلاق صانع البيتزا"
                className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-black/28 text-white ring-1 ring-white/20 hover:bg-black/45"
              >
                <X size={17} weight="bold" />
              </button>
            </DialogPrimitive.Close>
          </div>

          {/* ==================== 1-TAP CHEF PRESETS STRIP ==================== */}
          <div className="no-scrollbar flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-[#EFE6DA] bg-[#FFFDF9] px-3 py-1.5">
            {(pizzaConfig?.presets || []).map((pr) => (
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
                setSpec(makeEmptyPizzaSpec(pizzaConfig));
                toast.info('تم تصفير الإضافات — ابدأ من عجينة مارغريتا صافية');
              }}
              className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full border border-[#E7DAC9] bg-white px-2.5 text-[11px] font-bold text-[#6B5D54] hover:bg-[#F5EFE7]"
            >
              <ArrowCounterClockwise size={12} weight="bold" />
              <span>تصفير</span>
            </button>
          </div>

          {/* ==================== BODY: TOP CIRCULAR STAGE ON MOBILE / SPLIT-PANE ON DESKTOP ==================== */}
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden sm:flex-row">
            {/* -------- OVERHEAD WOOD-FIRED PIZZA STAGE -------- */}
            <div
              style={{
                background:
                  'radial-gradient(ellipse at 50% 48%, #FFFDF9 0%, #FBF1E3 58%, #EFE0CA 100%)',
              }}
              className="relative flex h-[242px] w-full shrink-0 flex-col justify-between overflow-hidden border-b border-[#E8DBCA] sm:h-full sm:w-[46%] sm:border-b-0 sm:border-l"
            >
              {/* Top Floating HUD inside Stage: S/M/L Quick Pills (Right) + Custom Name / Camera (Left) */}
              <div className="pointer-events-none absolute inset-x-2.5 top-2 z-20 flex items-center justify-between gap-2">
                {/* S / M / L Tactile Size Switcher */}
                <div className="pointer-events-auto inline-flex items-center gap-0.5 rounded-full border border-[#E4D5C0] bg-white/92 p-0.5 shadow-xs backdrop-blur-xs">
                  {(pizzaConfig?.sizes || [])
                    .filter((s) => s.available !== false)
                    .map((sz) => {
                      const active = spec.sizeId === sz.id;
                      return (
                        <button
                          key={sz.id}
                          type="button"
                          onClick={() => setSpec((p) => ({ ...p, sizeId: sz.id }))}
                          className={cn(
                            'h-7 min-w-[30px] rounded-full px-2 font-mono text-[11px] font-black transition-all',
                            active
                              ? 'bg-[#C8281D] text-white shadow-xs'
                              : 'text-[#5C493D] hover:bg-[#FAF2E8]'
                          )}
                        >
                          {sz.code}
                        </button>
                      );
                    })}
                </div>

                {/* Right-to-Left Left side: Slices / Calories + Story Camera */}
                <div className="pointer-events-auto flex items-center gap-1.5">
                  <div className="rounded-full border border-[#E6D6C3] bg-white/90 px-2.5 py-1 text-[10px] font-extrabold text-[#5E4A3C] backdrop-blur-xs">
                    <span>{activeSize.slices || 8} قطع</span>
                    <span> · </span>
                    <span className="ltr-num">~{evalRes.totalCalories}</span> سعرة
                  </div>
                  <button
                    type="button"
                    disabled={exportingCard}
                    onClick={handleSaveStoryCard}
                    aria-label="حفظ صورة بيتزتك للستوري"
                    title="حفظ صورة بيتزتك للستوري"
                    className="grid h-7 w-7 place-items-center rounded-full border border-[#DFCEB8] bg-white/92 text-[#4F3B2E] shadow-xs hover:bg-white disabled:opacity-50"
                  >
                    <Camera size={13} weight="bold" />
                  </button>
                </div>
              </div>

              {/* Center Interactive Overhead Pizza */}
              <div className="min-h-0 flex-1">
                <PizzaPhotoStage
                  ref={stageRef}
                  spec={spec}
                  builderConfig={pizzaConfig}
                  showHalfLabels
                />
              </div>

              {/* Bottom Floating Live Price & Half-and-Half Pill */}
              <div className="pointer-events-none absolute inset-x-2.5 bottom-2 z-20 flex items-end justify-between gap-2">
                <div
                  aria-live="polite"
                  className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-[#E5D4BF] bg-white/95 px-3 py-1 shadow-sm"
                >
                  <span className="tabular text-[13.5px] font-black text-[#8E1616]">
                    {formatIQD(evalRes.unitPrice)}
                  </span>
                  <span className="text-[10px] font-bold text-[#7A6B60]">
                    {activeSize.shortAr} ({activeSize.cm} سم)
                  </span>
                </div>

                {evalRes.customName ? (
                  <span className="pointer-events-auto max-w-[140px] truncate rounded-full bg-[#8E1616] px-2.5 py-1 text-[10px] font-black text-white shadow-xs">
                    «{evalRes.customName}»
                  </span>
                ) : evalRes.hasHalfAndHalf ? (
                  <span className="pointer-events-auto rounded-full bg-[#1E1410] px-2.5 py-1 text-[10px] font-extrabold text-[#FFB020] shadow-xs">
                    🌓 نص بنص
                  </span>
                ) : null}
              </div>
            </div>

            {/* -------- SCROLLABLE INGREDIENTS STUDIO -------- */}
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
              {/* Section Quick-Jump Pills */}
              <div className="no-scrollbar flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-[#ECE2D5] bg-[#FAF6F0] px-3 py-1.5">
                {PIZZA_SECTIONS.map((sec) => {
                  const active = activeSection === sec.id;
                  const badge =
                    sec.id === 'toppings' && evalRes.toppingCount > 0
                      ? `${evalRes.toppingCount}/${maxToppings}`
                      : sec.id === 'drizzles' && (spec.drizzles?.length || 0) > 0
                      ? `${spec.drizzles.length}`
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

              {/* Continuous Vertical Ingredient List */}
              <div
                ref={scrollColRef}
                onScroll={handleScroll}
                className="relative min-h-0 flex-1 space-y-5 overflow-y-auto bg-[#FAF6F0] px-3 py-3 sm:px-4"
              >
                {/* 1. SIZE & CRUST */}
                <section
                  ref={(el) => {
                    sectionRefs.current.size = el;
                  }}
                  className="scroll-mt-2 space-y-2.5"
                >
                  <div className="flex items-center justify-between px-0.5">
                    <h4 className="m-0 text-[12px] font-black text-[#261812]">١. الحجم ونوع العجينة</h4>
                    <span className="text-[10px] font-bold text-[#7D6E64]">تخمير ٤٨ ساعة</span>
                  </div>

                  {/* Size 3-Card Row */}
                  <div className="grid grid-cols-3 gap-2">
                    {(pizzaConfig?.sizes || [])
                      .filter((s) => s.available !== false)
                      .map((sz) => {
                        const selected = spec.sizeId === sz.id;
                        return (
                          <button
                            key={sz.id}
                            type="button"
                            onClick={() => setSpec((p) => ({ ...p, sizeId: sz.id }))}
                            className={cn(
                              'flex flex-col items-center rounded-2xl border px-2 py-2.5 text-center transition-all',
                              selected ? rowActive : rowIdle
                            )}
                          >
                            <span
                              className={cn(
                                'grid h-7 w-7 place-items-center rounded-full font-mono text-xs font-black',
                                selected ? 'bg-[#C8281D] text-white' : 'bg-[#F4EDE3] text-[#3A281E]'
                              )}
                            >
                              {sz.code}
                            </span>
                            <div className="mt-1 text-[11px] font-extrabold leading-tight">
                              {sz.shortAr}
                            </div>
                            <div className="text-[9.5px] font-semibold text-[#7A6B60]">
                              {sz.slices} قطع · {sz.cm} سم
                            </div>
                            <div className="tabular mt-1 text-[11px] font-black text-[#8E1616]">
                              {formatIQD(sz.basePrice)}
                            </div>
                          </button>
                        );
                      })}
                  </div>

                  {/* Crusts */}
                  <div className="space-y-1.5">
                    {(pizzaConfig?.crusts || [])
                      .filter((c) => c.available !== false)
                      .map((cr) => {
                        const selected = spec.crustId === cr.id;
                        return (
                          <button
                            key={cr.id}
                            type="button"
                            onClick={() => setSpec((p) => ({ ...p, crustId: cr.id }))}
                            className={cn(
                              'flex w-full items-center justify-between gap-2 rounded-2xl border px-2.5 py-2 text-right transition-all',
                              selected ? rowActive : rowIdle
                            )}
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <PizzaThumb assetId={cr.id} alt={cr.nameAr} />
                              <div className="min-w-0">
                                <div className="text-[12px] font-extrabold leading-snug">
                                  {cr.nameAr}
                                </div>
                                <div className="mt-0.5 text-[10.5px] font-semibold text-[#7A6B60]">
                                  {cr.price > 0 ? <PlusPrice amount={cr.price} /> : 'مشمولة بالأساس'}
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

                {/* 2. BASE SAUCE & MOZZARELLA */}
                <section
                  ref={(el) => {
                    sectionRefs.current.base = el;
                  }}
                  className="scroll-mt-2 space-y-2"
                >
                  <div className="flex items-center justify-between px-0.5">
                    <h4 className="m-0 text-[12px] font-black text-[#261812]">٢. الصوص الأساسي وجبن الموزاريلا</h4>
                  </div>

                  <div className="space-y-1.5">
                    {(pizzaConfig?.baseSauces || [])
                      .filter((s) => s.available !== false)
                      .map((sc) => {
                        const selected = spec.baseSauceId === sc.id;
                        return (
                          <button
                            key={sc.id}
                            type="button"
                            onClick={() => setSpec((p) => ({ ...p, baseSauceId: sc.id }))}
                            className={cn(
                              'flex w-full items-center justify-between gap-2 rounded-2xl border px-2.5 py-2 text-right transition-all',
                              selected ? rowActive : rowIdle
                            )}
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <DrizzleSwatch color={sc.color} />
                              <div className="min-w-0">
                                <div className="text-[12px] font-extrabold leading-snug">
                                  {sc.nameAr}
                                </div>
                                <div className="mt-0.5 text-[10.5px] font-semibold text-[#7A6B60]">
                                  {sc.price > 0 ? <PlusPrice amount={sc.price} /> : 'مشمول'}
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

                  {/* Mozzarella 3-State Row (Normal / Extra Double / No Cheese) */}
                  <div className="rounded-2xl border border-[#EDE5DA] bg-white p-2.5">
                    <div className="flex items-center gap-2.5">
                      <PizzaThumb assetId="mozzarella" alt="جبن موزاريلا" />
                      <div className="min-w-0 flex-1">
                        <div className="text-[12px] font-extrabold">جبن موزاريلا إيطالية ذائبة</div>
                        <div className="text-[10.5px] font-semibold text-[#7A6B60]">
                          اختر مستوى الجبن المفضّل
                        </div>
                      </div>
                    </div>
                    <div className="mt-2 grid grid-cols-3 gap-1.5">
                      {[
                        {
                          id: 'normal',
                          label: 'موزاريلا عادي',
                          sub: 'مشمول',
                          active: spec.hasMozzarella !== false && !spec.extraCheese,
                          onClick: () =>
                            setSpec((p) => ({ ...p, hasMozzarella: true, extraCheese: false })),
                        },
                        {
                          id: 'extra',
                          label: 'دبل موزاريلا 🧀',
                          sub: `+${roundTo250(Number(pizzaConfig?.extraCheesePrice || 1500) * sizeMult).toLocaleString('en-US')} د.ع`,
                          active: spec.hasMozzarella !== false && Boolean(spec.extraCheese),
                          onClick: () =>
                            setSpec((p) => ({ ...p, hasMozzarella: true, extraCheese: true })),
                        },
                        {
                          id: 'none',
                          label: 'بدون جبن',
                          sub: 'نباتي',
                          active: spec.hasMozzarella === false,
                          onClick: () =>
                            setSpec((p) => ({ ...p, hasMozzarella: false, extraCheese: false })),
                        },
                      ].map((ch) => (
                        <button
                          key={ch.id}
                          type="button"
                          onClick={ch.onClick}
                          className={cn(
                            'rounded-xl border px-2 py-1.5 text-center transition-all',
                            ch.active
                              ? 'border-[#C8281D] bg-[#FFF4EE] text-[#8E1616]'
                              : 'border-[#EAE0D3] bg-[#FAF6F0] text-[#5B4D43]'
                          )}
                        >
                          <div className="text-[10.5px] font-extrabold">{ch.label}</div>
                          <div className="mt-0.5 text-[9.5px] font-bold opacity-80">{ch.sub}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                </section>

                {/* 3. TOPPINGS WITH INLINE FULL / HALF RIGHT / HALF LEFT / DOUBLE SELECTOR! */}
                <section
                  ref={(el) => {
                    sectionRefs.current.toppings = el;
                  }}
                  className="scroll-mt-2 space-y-2"
                >
                  <div className="flex items-center justify-between px-0.5">
                    <h4 className="m-0 text-[12px] font-black text-[#261812]">
                      ٣. الإضافات (كاملة أو نص بنص 🌓)
                    </h4>
                    <span className="ltr-num rounded-full bg-[#FFE9DF] px-2 py-0.5 font-mono text-[10px] font-black text-[#B82015]">
                      {evalRes.toppingCount}/{maxToppings}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {(pizzaConfig?.toppings || [])
                      .filter((t) => t.available !== false)
                      .map((top) => {
                        const placement = spec.toppings?.[top.id] || null;
                        const active = Boolean(placement);
                        const fullPrice = roundTo250(Number(top.price || 0) * sizeMult);
                        const shownPrice = active
                          ? roundTo250(
                              Number(top.price || 0) * sizeMult * getPlacementMultiplier(placement)
                            )
                          : fullPrice;
                        return (
                          <div
                            key={top.id}
                            className={cn(
                              'rounded-2xl border px-2.5 py-2 transition-all',
                              active ? rowActive : rowIdle
                            )}
                          >
                            <button
                              type="button"
                              onClick={() => toggleTopping(top.id)}
                              className="flex w-full items-center justify-between gap-2 text-right"
                            >
                              <div className="flex min-w-0 items-center gap-2.5">
                                <PizzaThumb assetId={top.id} alt={top.nameAr} />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1 text-[12px] font-extrabold leading-snug">
                                    <span>{top.nameAr}</span>
                                    {top.spicy && (
                                      <Fire size={12} weight="fill" className="shrink-0 text-[#FF5722]" />
                                    )}
                                  </div>
                                  <div className="mt-0.5 text-[10.5px] font-semibold text-[#7A6B60]">
                                    <PlusPrice amount={shownPrice} />
                                    {active && (placement === 'right' || placement === 'left') && (
                                      <span className="mr-1 text-[#15803D]"> (نصف السعر)</span>
                                    )}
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
                                {active ? <Check size={12} weight="bold" /> : <Plus size={12} weight="bold" />}
                              </span>
                            </button>

                            {/* Sleek Inline Half & Half / Double Segmented Control when Topping is Active */}
                            {active && (
                              <div className="mt-2 grid grid-cols-4 gap-1 border-t border-[#F3DDD4] pt-2">
                                {PLACEMENT_OPTIONS.map((po) => {
                                  const sel = placement === po.id;
                                  return (
                                    <button
                                      key={po.id}
                                      type="button"
                                      onClick={() => setToppingPlacement(top.id, po.id)}
                                      className={cn(
                                        'h-7 rounded-lg text-[10.5px] font-extrabold transition-colors',
                                        sel
                                          ? 'bg-[#8E1616] text-white shadow-xs'
                                          : 'bg-white text-[#5D4C42] ring-1 ring-[#E6D6C6] hover:bg-[#FAF2E8]'
                                      )}
                                    >
                                      {po.label}
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                  </div>
                </section>

                {/* 4. FINISH DRIZZLES */}
                <section
                  ref={(el) => {
                    sectionRefs.current.drizzles = el;
                  }}
                  className="scroll-mt-2 space-y-2"
                >
                  <div className="flex items-center justify-between px-0.5">
                    <h4 className="m-0 text-[12px] font-black text-[#261812]">٤. الرشّات النهائية فوق البيتزا</h4>
                    <span className="text-[10px] font-bold text-[#7D6E64]">حد أقصى ٢</span>
                  </div>
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {(pizzaConfig?.drizzles || [])
                      .filter((d) => d.available !== false)
                      .map((dr) => {
                        const active = (spec.drizzles || []).includes(dr.id);
                        return (
                          <button
                            key={dr.id}
                            type="button"
                            onClick={() => toggleDrizzle(dr.id)}
                            className={cn(
                              'flex items-center justify-between gap-2 rounded-2xl border px-2.5 py-2 text-right transition-all',
                              active ? rowActive : rowIdle
                            )}
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <DrizzleSwatch color={dr.color} />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1 text-[11.5px] font-extrabold leading-snug">
                                  <span>{dr.nameAr}</span>
                                  {dr.spicy && (
                                    <Fire size={12} weight="fill" className="shrink-0 text-[#FF5722]" />
                                  )}
                                </div>
                                <div className="mt-0.5 text-[10px] font-semibold text-[#7A6B60]">
                                  <PlusPrice amount={dr.price} />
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

                {/* 5. COMBO MEAL + CUSTOM PIZZA NAME */}
                <section
                  ref={(el) => {
                    sectionRefs.current.finish = el;
                  }}
                  className="scroll-mt-2 space-y-2.5 pb-4"
                >
                  <div className="flex items-center justify-between px-0.5">
                    <h4 className="m-0 text-[12px] font-black text-[#261812]">٥. وجبة كاملة واسمك</h4>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSpec((p) => ({ ...p, isComboMeal: !p.isComboMeal }))}
                    className={cn(
                      'flex w-full items-center justify-between gap-2 rounded-2xl border px-2.5 py-2.5 text-right transition-all',
                      spec.isComboMeal ? rowActive : rowIdle
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#EFE4D6] bg-[#FFFDF9] p-1">
                        <img
                          src={PIZZA_COMBO_ASSETS.fries}
                          alt="بطاطا"
                          className="h-8 w-8 -translate-x-1 object-contain"
                        />
                        <img
                          src={PIZZA_COMBO_ASSETS.drink}
                          alt="مشروب"
                          className="absolute right-0.5 bottom-0.5 h-7 w-7 object-contain"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[12px] font-extrabold leading-snug">
                          خله وجبة كاملة (بطاطا مقرمشة + مشروب بارد)
                        </div>
                        <div className="mt-0.5 text-[10.5px] font-semibold text-[#7A6B60]">
                          <PlusPrice amount={pizzaConfig?.comboPrice || 2500} />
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
                      ✨ سمِّ بيتزتك باسمك (ينطبع عالوصل والستوري!)
                    </label>
                    <input
                      maxLength={28}
                      placeholder="مثلاً: بيتزا صادق النابولية..."
                      value={spec.customName || ''}
                      onChange={(e) => setSpec((p) => ({ ...p, customName: e.target.value }))}
                      className="h-10 w-full rounded-xl border border-[#E4D8C9] bg-[#FAF6F0] px-2.5 text-xs font-bold text-[#1E1410] placeholder:text-[#9A8C81] outline-none focus:border-[#C8281D] focus:bg-white"
                    />
                  </div>

                  <div className="rounded-2xl border border-[#EDE5DA] bg-white p-2.5 text-[11px] leading-relaxed">
                    <div className="mb-1 flex items-center gap-1 font-extrabold text-[#261812]">
                      <Flame size={13} weight="fill" className="text-[#C8281D]" />
                      <span>مكونات بيتزتك:</span>
                    </div>
                    <div className="text-[#6B5D54]">{evalRes.summaryParts.join(' · ')}</div>
                  </div>
                </section>
              </div>
            </div>
          </div>

          {/* ==================== PINNED BOTTOM CHECKOUT FOOTER ==================== */}
          <div className="shrink-0 border-t border-[#E6DACB] bg-white px-3.5 pt-2.5 pb-safe shadow-[0_-4px_16px_rgba(32,16,8,0.06)]">
            <div className="flex items-center gap-2.5">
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
