import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import {
  ArrowCounterClockwise,
  ArrowUUpLeft,
  Camera,
  Check,
  Fire,
  Flame,
  Minus,
  Plus,
  Sparkle,
  Trash,
  X,
} from '@phosphor-icons/react';
import { toast } from 'sonner';
import { TrayPhotoStage } from './TrayPhotoStage';
import { Button } from './ui/primitives';
import { cn } from '../lib/cn';
import { formatIQD } from '../lib/api';
import {
  TRAY_THUMB_MAP,
  cloneTraySpec,
  evaluateCustomTrayClient,
  makeDefaultTraySpec,
  makeEmptyTraySpec,
  sumTrayCounts,
} from '../lib/trayBuilder';

const TRAY_TABS = [
  { id: 'chicken', label: '🍗 الدجاج' },
  { id: 'rizo', label: '🍚 الريزو' },
  { id: 'flavor', label: '🌶️ النكهة' },
  { id: 'fries', label: '🍟 الفنجر' },
  { id: 'sides', label: '🥗 المقبلات' },
  { id: 'dips-drinks', label: '🥤 مشروبات' },
];

function PlusPrice({ amount }) {
  return (
    <>
      <span className="ltr-num">+{Number(amount || 0).toLocaleString('en-US')}</span> د.ع
    </>
  );
}

function DipMedallion({ color = '#F26A24', flecks = null }) {
  return (
    <span
      className="relative grid h-11 w-11 place-items-center rounded-full border border-[#E7DAC9] bg-[#FFFDF9] shadow-inner"
      aria-hidden="true"
    >
      <span
        className="relative h-7 w-7 rounded-full shadow-[0_3px_6px_rgba(38,18,8,0.28)]"
        style={{
          background: `radial-gradient(circle at 32% 28%, rgba(255,255,255,0.62) 0%, ${color} 40%, ${color} 100%)`,
        }}
      >
        {flecks && (
          <>
            <span
              className="absolute top-2 left-2 h-1 w-1 rounded-full opacity-80"
              style={{ backgroundColor: flecks }}
            />
            <span
              className="absolute right-2 bottom-2 h-1 w-1 rounded-full opacity-80"
              style={{ backgroundColor: flecks }}
            />
          </>
        )}
      </span>
    </span>
  );
}

function CircularFoodTile({
  imgSrc,
  customVisual = null,
  label,
  priceText,
  count = 0,
  selected = false,
  spicy = false,
  disabled = false,
  onAdd,
  onRemove,
}) {
  const active = count > 0 || selected;
  return (
    <div
      className={cn(
        'relative flex flex-col items-center rounded-2xl border p-2 text-center transition-all',
        active
          ? 'border-[#D41B2C] bg-[#FFF5F5] ring-1 ring-[#D41B2C]/30 shadow-[0_4px_12px_rgba(212,27,44,0.09)]'
          : 'border-[#ECE2D5] bg-white hover:border-[#DEC9B3]'
      )}
    >
      <button
        type="button"
        disabled={disabled && !active}
        onClick={onAdd}
        className="flex w-full flex-col items-center text-center outline-none disabled:opacity-40"
      >
        <div className="relative grid h-14 w-14 place-items-center rounded-full bg-[#FFF9F2] p-1.5 ring-1 ring-[#F0E3D3]">
          <span className="grid h-full w-full place-items-center overflow-hidden rounded-full">
            {customVisual ? (
              customVisual
            ) : imgSrc ? (
              <img
                src={imgSrc}
                alt={label}
                loading="lazy"
                draggable={false}
                className="max-h-full max-w-full object-contain drop-shadow-[0_3px_3px_rgba(42,18,8,0.2)]"
              />
            ) : (
              <Sparkle size={18} weight="fill" className="text-[#D41B2C]" />
            )}
          </span>

          {/* Active count badge (Carte style!) */}
          {count > 0 && (
            <span className="ltr-num absolute -top-1 -right-1 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#D41B2C] px-1 font-mono text-[10px] font-black text-white shadow-xs">
              {count}×
            </span>
          )}
          {selected && count === 0 && (
            <span className="absolute -top-1 -right-1 grid h-5 w-5 place-items-center rounded-full bg-[#D41B2C] text-white shadow-xs">
              <Check size={11} weight="bold" />
            </span>
          )}
          {spicy && (
            <span className="absolute -bottom-0.5 -left-0.5 grid h-4 w-4 place-items-center rounded-full bg-[#FF5722] text-white shadow-xs">
              <Fire size={9} weight="fill" />
            </span>
          )}
        </div>

        <div className="mt-1.5 line-clamp-2 min-h-[28px] text-[11px] font-extrabold leading-tight text-[#1E1410]">
          {label}
        </div>
        <div className="mt-0.5 text-[10px] font-bold text-[#7A6B60]">{priceText}</div>
      </button>

      {/* Inline quick decrement/remove pill when count > 0 */}
      {count > 0 && onRemove && (
        <button
          type="button"
          aria-label={`تقليل ${label}`}
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          className="mt-1.5 inline-flex h-6 items-center gap-1 rounded-full border border-[#F2C6CA] bg-white px-2 text-[10px] font-extrabold text-[#B81624] hover:bg-[#FFF0F1]"
        >
          {count === 1 ? <Trash size={11} weight="bold" /> : <Minus size={11} weight="bold" />}
          <span>{count === 1 ? 'حذف' : 'نقص'}</span>
        </button>
      )}
    </div>
  );
}

export default function TrayBuilderSheet({
  open,
  onOpenChange,
  trayConfig,
  storeInfo,
  styleVars,
  initialSpec = null,
  initialQty = 1,
  isEditing = false,
  onConfirm,
}) {
  const stageRef = useRef(null);
  const wasOpenRef = useRef(false);
  const uidCounterRef = useRef(100);
  const prevPriceRef = useRef(null);
  const deltaTimerRef = useRef(null);

  const [spec, setSpec] = useState(() =>
    initialSpec ? cloneTraySpec(initialSpec) : makeDefaultTraySpec(trayConfig)
  );
  const [history, setHistory] = useState([]);
  const [qty, setQty] = useState(initialQty || 1);
  const [activeTab, setActiveTab] = useState('chicken');
  const [flavorTargetUid, setFlavorTargetUid] = useState('all'); // 'all' or specific chicken batch uid
  const [friesTargetUid, setFriesTargetUid] = useState('all'); // 'all' or specific fries batch uid
  const [priceDelta, setPriceDelta] = useState(null); // { key, diff }
  const [exportingCard, setExportingCard] = useState(false);

  // Sync incoming spec ONLY when opening (false -> true) so 12s bootstrap polling never resets customer tray
  useEffect(() => {
    if (open && !wasOpenRef.current) {
      const next = initialSpec ? cloneTraySpec(initialSpec) : makeDefaultTraySpec(trayConfig);
      setSpec(next);
      setHistory([]);
      setQty(initialQty || 1);
      setActiveTab('chicken');
      setFlavorTargetUid('all');
      setFriesTargetUid('all');
      setPriceDelta(null);
      prevPriceRef.current = null;
    }
    wasOpenRef.current = open;
  }, [open, initialSpec, initialQty, trayConfig]);

  const evalRes = useMemo(
    () => evaluateCustomTrayClient(spec, trayConfig),
    [spec, trayConfig]
  );

  // Trigger Carte-style live floating price delta (+3,500 د.ع / -1,000 د.ع) whenever unitPrice changes
  useEffect(() => {
    if (!open) return;
    if (prevPriceRef.current !== null && prevPriceRef.current !== evalRes.unitPrice) {
      const diff = evalRes.unitPrice - prevPriceRef.current;
      setPriceDelta({ key: Date.now(), diff });
      if (deltaTimerRef.current) clearTimeout(deltaTimerRef.current);
      deltaTimerRef.current = setTimeout(() => setPriceDelta(null), 1200);
    }
    prevPriceRef.current = evalRes.unitPrice;
  }, [evalRes.unitPrice, open]);

  useEffect(() => () => deltaTimerRef.current && clearTimeout(deltaTimerRef.current), []);

  const maxMains = Number(trayConfig?.maxMains || 6);
  const maxRizos = Number(trayConfig?.maxRizos || 4);
  const maxFries = Number(trayConfig?.maxFries || 4);
  const maxSides = Number(trayConfig?.maxSides || 6);
  const maxDips = Number(trayConfig?.maxDips || 8);
  const maxDrinks = Number(trayConfig?.maxDrinks || 6);

  // Flavorable chicken batches on the tray right now (broasted / tenders / wings)
  const flavorableBatches = useMemo(() => {
    const itemsMeta = trayConfig?.chickenItems || [];
    const seenPerType = {};
    return (spec.chickenBatches || [])
      .map((b) => {
        const meta = itemsMeta.find((x) => x.id === b.itemId);
        if (!meta || meta.hasFlavor === false) return null;
        seenPerType[b.itemId] = (seenPerType[b.itemId] || 0) + 1;
        const flv = (trayConfig?.flavors || []).find((f) => f.id === b.flavorId);
        return {
          ...b,
          meta,
          indexInType: seenPerType[b.itemId],
          flavorLabel: flv?.shortAr || flv?.nameAr || 'أصلي',
        };
      })
      .filter(Boolean);
  }, [spec.chickenBatches, trayConfig]);

  // Fries batches labeled cleanly for Loaded sub-targeting
  const labeledFriesBatches = useMemo(() => {
    const friesMeta = trayConfig?.friesItems || [];
    const seen = {};
    return (spec.friesBatches || []).map((b) => {
      const meta = friesMeta.find((x) => x.id === b.itemId);
      seen[b.itemId] = (seen[b.itemId] || 0) + 1;
      return {
        ...b,
        meta,
        indexInType: seen[b.itemId],
      };
    });
  }, [spec.friesBatches, trayConfig]);

  // Auto-reset stale sub-target uids if removed
  useEffect(() => {
    if (flavorTargetUid !== 'all' && !flavorableBatches.some((b) => b.uid === flavorTargetUid)) {
      setFlavorTargetUid('all');
    }
  }, [flavorableBatches, flavorTargetUid]);

  useEffect(() => {
    if (friesTargetUid !== 'all' && !labeledFriesBatches.some((b) => b.uid === friesTargetUid)) {
      setFriesTargetUid('all');
    }
  }, [labeledFriesBatches, friesTargetUid]);

  function nextUid(prefix) {
    uidCounterRef.current += 1;
    return `${prefix}-${uidCounterRef.current}`;
  }

  function updateSpecWithUndo(updater) {
    setSpec((prev) => {
      const next = updater(prev);
      if (next === prev) return prev;
      setHistory((h) => [...h.slice(-24), cloneTraySpec(prev)]);
      return next;
    });
  }

  function handleUndo() {
    setHistory((h) => {
      if (!h.length) return h;
      const last = h[h.length - 1];
      setSpec(last);
      return h.slice(0, -1);
    });
  }

  function addChickenBatch(itemId) {
    updateSpecWithUndo((prev) => {
      if ((prev.chickenBatches || []).length >= maxMains) {
        toast.info(`الحد الأقصى للدجاج بالصينية الواحدة هو ${maxMains} وجبات`);
        return prev;
      }
      const newUid = nextUid('c');
      return {
        ...prev,
        chickenBatches: [
          ...(prev.chickenBatches || []),
          { uid: newUid, itemId, flavorId: 'classic', heatId: 'mild' },
        ],
      };
    });
  }

  function removeLastChickenBatch(itemId) {
    updateSpecWithUndo((prev) => {
      const list = [...(prev.chickenBatches || [])];
      for (let i = list.length - 1; i >= 0; i -= 1) {
        if (list[i].itemId === itemId) {
          list.splice(i, 1);
          return { ...prev, chickenBatches: list };
        }
      }
      return prev;
    });
  }

  function addRizoBatch(itemId) {
    updateSpecWithUndo((prev) => {
      if ((prev.rizoBatches || []).length >= maxRizos) {
        toast.info(`الحد الأقصى للريزو بالصينية الواحدة هو ${maxRizos} أطباق`);
        return prev;
      }
      return {
        ...prev,
        rizoBatches: [...(prev.rizoBatches || []), { uid: nextUid('r'), itemId }],
      };
    });
  }

  function removeLastRizoBatch(itemId) {
    updateSpecWithUndo((prev) => {
      const list = [...(prev.rizoBatches || [])];
      for (let i = list.length - 1; i >= 0; i -= 1) {
        if (list[i].itemId === itemId) {
          list.splice(i, 1);
          return { ...prev, rizoBatches: list };
        }
      }
      return prev;
    });
  }

  function applyFlavorToTarget(flavorId) {
    if (!flavorableBatches.length) {
      toast.info('أضف بروستد أو ستربس أو أجنحة أولاً لتغيير التتبيلة');
      return;
    }
    const flavorableSet = new Set(flavorableBatches.map((b) => b.uid));
    updateSpecWithUndo((prev) => ({
      ...prev,
      chickenBatches: (prev.chickenBatches || []).map((b) => {
        if (!flavorableSet.has(b.uid)) return b;
        if (flavorTargetUid !== 'all' && b.uid !== flavorTargetUid) return b;
        return { ...b, flavorId };
      }),
    }));
  }

  function applyHeatToTarget(heatId) {
    if (!flavorableBatches.length) {
      toast.info('أضف بروستد أو ستربس أو أجنحة أولاً لضبط درجة الحرارة');
      return;
    }
    const flavorableSet = new Set(flavorableBatches.map((b) => b.uid));
    updateSpecWithUndo((prev) => ({
      ...prev,
      chickenBatches: (prev.chickenBatches || []).map((b) => {
        if (!flavorableSet.has(b.uid)) return b;
        if (flavorTargetUid !== 'all' && b.uid !== flavorTargetUid) return b;
        return { ...b, heatId };
      }),
    }));
  }

  function addFriesBatch(itemId) {
    updateSpecWithUndo((prev) => {
      if ((prev.friesBatches || []).length >= maxFries) {
        toast.info(`الحد الأقصى للفنجر بالصينية الواحدة هو ${maxFries}`);
        return prev;
      }
      const uid = nextUid('f');
      return {
        ...prev,
        friesBatches: [...(prev.friesBatches || []), { uid, itemId, toppings: [] }],
      };
    });
  }

  function removeLastFriesBatch(itemId) {
    updateSpecWithUndo((prev) => {
      const list = [...(prev.friesBatches || [])];
      for (let i = list.length - 1; i >= 0; i -= 1) {
        if (list[i].itemId === itemId) {
          list.splice(i, 1);
          return { ...prev, friesBatches: list };
        }
      }
      return prev;
    });
  }

  function toggleLoadedTopping(toppingId) {
    if (!spec.friesBatches?.length) {
      toast.info('أضف فنجر أولاً حتى تغرّقه بالجبن والإضافات 🍟');
      return;
    }
    updateSpecWithUndo((prev) => {
      const targets =
        friesTargetUid === 'all'
          ? prev.friesBatches
          : prev.friesBatches.filter((b) => b.uid === friesTargetUid);
      const allHave = targets.length > 0 && targets.every((b) => (b.toppings || []).includes(toppingId));
      return {
        ...prev,
        friesBatches: (prev.friesBatches || []).map((b) => {
          if (friesTargetUid !== 'all' && b.uid !== friesTargetUid) return b;
          const curr = Array.isArray(b.toppings) ? b.toppings : [];
          const nextTops = allHave
            ? curr.filter((x) => x !== toppingId)
            : [...new Set([...curr, toppingId])];
          return { ...b, toppings: nextTops };
        }),
      };
    });
  }

  function adjustCountMap(groupKey, itemId, delta, maxCap) {
    updateSpecWithUndo((prev) => {
      const currMap = { ...(prev[groupKey] || {}) };
      const currTotal = sumTrayCounts(currMap);
      const currVal = Math.max(0, Number(currMap[itemId] || 0));
      if (delta > 0 && currTotal >= maxCap) {
        toast.info(`الحد الأقصى لهذا القسم هو ${maxCap}`);
        return prev;
      }
      const nextVal = Math.max(0, currVal + delta);
      if (nextVal === 0) delete currMap[itemId];
      else currMap[itemId] = nextVal;
      return { ...prev, [groupKey]: currMap };
    });
  }

  function applyPreset(preset) {
    updateSpecWithUndo((prev) =>
      cloneTraySpec({
        chickenBatches: preset.chickenBatches || [],
        rizoBatches: preset.rizoBatches || [],
        friesBatches: preset.friesBatches || [],
        sides: preset.sides || {},
        dips: preset.dips || {},
        drinks: preset.drinks || {},
        dineMode: prev.dineMode || 'dine_in',
        customName: prev.customName || '',
      })
    );
    setFlavorTargetUid('all');
    setFriesTargetUid('all');
    toast.success(`تم تجهيز ${preset.nameAr} 🔥`);
  }

  function handleSelectTrayItem(targetKind, uid) {
    if (targetKind === 'chicken') {
      setActiveTab('flavor');
      setFlavorTargetUid(uid);
      toast.info('اختر التتبيلة أو الحرارة لهذه القطعة مباشرةً 🌶️');
    } else if (targetKind === 'fries') {
      setActiveTab('fries');
      setFriesTargetUid(uid);
      toast.info('اختر تغريق الجبن أو الإضافات لهذا الفنجر 🍟');
    }
  }

  async function handleSaveStoryCard() {
    if (exportingCard || !stageRef.current?.exportStoryCardPng) return;
    setExportingCard(true);
    try {
      const ok = await stageRef.current.exportStoryCardPng(evalRes, storeInfo);
      if (ok) toast.success('تم حفظ بطاقة صينيتك للستوري 📸');
      else toast.error('تعذّر حفظ الصورة');
    } catch {
      toast.error('تعذّر حفظ الصورة');
    } finally {
      setExportingCard(false);
    }
  }

  // Active highlight helper for flavor / heat / loaded tabs
  const activeFlavorIds = useMemo(() => {
    const targets =
      flavorTargetUid === 'all'
        ? flavorableBatches
        : flavorableBatches.filter((b) => b.uid === flavorTargetUid);
    return new Set(targets.map((b) => b.flavorId));
  }, [flavorableBatches, flavorTargetUid]);

  const activeHeatIds = useMemo(() => {
    const targets =
      flavorTargetUid === 'all'
        ? flavorableBatches
        : flavorableBatches.filter((b) => b.uid === flavorTargetUid);
    return new Set(targets.map((b) => b.heatId));
  }, [flavorableBatches, flavorTargetUid]);

  const activeLoadedSet = useMemo(() => {
    const targets =
      friesTargetUid === 'all'
        ? labeledFriesBatches
        : labeledFriesBatches.filter((b) => b.uid === friesTargetUid);
    const set = new Set();
    if (!targets.length) return set;
    for (const top of trayConfig?.loadedToppings || []) {
      if (targets.every((b) => (b.toppings || []).includes(top.id))) {
        set.add(top.id);
      }
    }
    return set;
  }, [labeledFriesBatches, friesTargetUid, trayConfig]);

  const highlightedStageUid =
    activeTab === 'flavor' && flavorTargetUid !== 'all'
      ? flavorTargetUid
      : activeTab === 'fries' && friesTargetUid !== 'all'
      ? friesTargetUid
      : null;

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
          className="pointer-events-auto fixed inset-x-0 bottom-0 z-[95] mx-auto flex h-[96dvh] max-h-[96dvh] w-full max-w-[980px] flex-col overflow-hidden rounded-t-[26px] bg-[#FAF6F0] text-[#1E1410] shadow-2xl outline-none sm:inset-auto sm:top-1/2 sm:left-1/2 sm:h-[88dvh] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[28px]"
        >
          <DialogPrimitive.Title className="sr-only">
            {trayConfig?.titleAr || 'صمّم صينية الكرسبي والريزو'}
          </DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">
            {trayConfig?.subtitleAr ||
              'اختار الدجاج والريزو ونكهة كل قطعة والفنجر وشوف صينيتك تتعبّى قدّامك'}
          </DialogPrimitive.Description>

          {/* ==================== TOP KFC-INSPIRED HEADER WITH UNDO / RESET / STORY ==================== */}
          <div className="flex shrink-0 items-center justify-between gap-2 bg-gradient-to-l from-[#B91422] via-[#D41B2C] to-[#9E101C] px-3 py-2.5 text-white shadow-sm">
            <div className="flex min-w-0 items-center gap-2">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-white/16 ring-1 ring-white/25">
                <Flame size={17} weight="fill" className="text-[#FFD166]" />
              </span>
              <div className="min-w-0">
                <div className="truncate text-[14px] font-black leading-tight">
                  <span className="sm:hidden">صمّم صينيتك</span>
                  <span className="hidden sm:inline">
                    {trayConfig?.titleAr || 'صمّم صينية الكرسبي والريزو'}
                  </span>
                </div>
                <div className="truncate text-[10px] font-semibold text-white/85">
                  {evalRes.customName
                    ? `صينيتك: «${evalRes.customName}»`
                    : 'اضغط وتعبّى صينيتك لايف'}
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                disabled={history.length === 0}
                onClick={handleUndo}
                title="تراجع عن آخر حركة"
                className="inline-flex h-8 items-center gap-1 rounded-full bg-white/16 px-2.5 text-[11px] font-extrabold text-white ring-1 ring-white/22 hover:bg-white/24 disabled:opacity-35"
              >
                <ArrowUUpLeft size={13} weight="bold" />
                <span>تراجع</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  updateSpecWithUndo(() => makeEmptyTraySpec());
                  toast.info('تم تفريغ الصينية — ابدأ من الصفر');
                }}
                aria-label="تصفير الصينية"
                title="تصفير الصينية"
                className="grid h-8 w-8 place-items-center rounded-full bg-white/16 text-white ring-1 ring-white/22 hover:bg-white/24"
              >
                <ArrowCounterClockwise size={14} weight="bold" />
              </button>
              <button
                type="button"
                disabled={exportingCard}
                onClick={handleSaveStoryCard}
                aria-label="حفظ صورة صينيتك للستوري"
                title="حفظ صورة صينيتك للستوري"
                className="grid h-8 w-8 place-items-center rounded-full bg-white/16 text-white ring-1 ring-white/22 hover:bg-white/24 disabled:opacity-45"
              >
                <Camera size={14} weight="bold" />
              </button>
              <DialogPrimitive.Close asChild>
                <button
                  type="button"
                  aria-label="إغلاق مصمم الصينية"
                  className="grid h-8 w-8 place-items-center rounded-full bg-black/28 text-white ring-1 ring-white/20 hover:bg-black/45"
                >
                  <X size={16} weight="bold" />
                </button>
              </DialogPrimitive.Close>
            </div>
          </div>

          {/* ==================== 1-TAP FEAST PRESETS STRIP ==================== */}
          <div className="no-scrollbar flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-[#EFE4D5] bg-[#FFFDF9] px-3 py-1.5">
            {(trayConfig?.presets || []).map((pr) => (
              <button
                key={pr.id}
                type="button"
                onClick={() => applyPreset(pr)}
                className="h-7 shrink-0 rounded-full border border-[#E7D8C5] bg-[#FAF4EC] px-2.5 text-[11px] font-extrabold text-[#2A1B14] transition-colors hover:border-[#D41B2C]/45 hover:bg-[#FFF2F2]"
              >
                {pr.nameAr}
              </button>
            ))}
          </div>

          {/* ==================== RESPONSIVE CARTE-STYLE BODY (TOP TRAY ON MOBILE / SPLIT ON DESKTOP) ==================== */}
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden sm:flex-row">
            {/* -------- PINNED WIDE PHOTOREALISTIC TRAY STAGE -------- */}
            <div
              style={{
                background:
                  'radial-gradient(ellipse at 50% 52%, #FFFDF9 0%, #FAF0E2 62%, #EFE0CC 100%)',
              }}
              className="relative flex h-[218px] w-full shrink-0 flex-col justify-between border-b border-[#E8D9C5] sm:h-full sm:w-[47%] sm:border-b-0 sm:border-l"
            >
              {/* Subtle top overlay strip inside stage: Item count & kcal (Right) + Dine-in / Takeaway pill (Left) */}
              <div className="pointer-events-none absolute inset-x-2.5 top-2 z-30 flex items-center justify-between gap-2">
                <div className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-[#E6D5BF] bg-white/90 px-2.5 py-0.5 text-[10px] font-extrabold text-[#5A4232] shadow-2xs backdrop-blur-xs">
                  <span>{evalRes.itemCount} أصناف</span>
                  <span>·</span>
                  <span>
                    <span className="ltr-num">~{evalRes.totalCalories}</span> سعرة
                  </span>
                </div>

                <div className="pointer-events-auto inline-flex rounded-full border border-[#E6D5BF] bg-white/90 p-0.5 text-[10px] font-extrabold shadow-2xs backdrop-blur-xs">
                  <button
                    type="button"
                    onClick={() => setSpec((p) => ({ ...p, dineMode: 'dine_in' }))}
                    className={cn(
                      'rounded-full px-2 py-0.5 transition-colors',
                      spec.dineMode !== 'takeaway'
                        ? 'bg-[#D41B2C] text-white'
                        : 'text-[#6A584C]'
                    )}
                  >
                    صالة
                  </button>
                  <button
                    type="button"
                    onClick={() => setSpec((p) => ({ ...p, dineMode: 'takeaway' }))}
                    className={cn(
                      'rounded-full px-2 py-0.5 transition-colors',
                      spec.dineMode === 'takeaway'
                        ? 'bg-[#D41B2C] text-white'
                        : 'text-[#6A584C]'
                    )}
                  >
                    سفري
                  </button>
                </div>
              </div>

              {/* Center Interactive Tray Photo Canvas */}
              <div className="min-h-0 flex-1 pt-4 pb-1">
                <TrayPhotoStage
                  ref={stageRef}
                  spec={spec}
                  trayConfig={trayConfig}
                  selectedBatchUid={highlightedStageUid}
                  onSelectTrayItem={handleSelectTrayItem}
                />
              </div>

              {/* Smart Combo Savings / Upsell Micro-Strip at Bottom of Tray */}
              {(evalRes.eligibleForComboUpsell || evalRes.comboDiscountApplied > 0) && (
                <div className="z-30 flex justify-center px-3 pb-1.5">
                  {evalRes.comboDiscountApplied > 0 ? (
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-[#15803D] px-3 py-0.5 text-[10.5px] font-black text-white shadow-xs">
                      <Check size={12} weight="bold" />
                      <span>
                        تم تفعيل خصم الكومبو (-
                        <span className="ltr-num">
                          {evalRes.comboDiscountApplied.toLocaleString('en-US')}
                        </span>{' '}
                        د.ع) 🎉
                      </span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setActiveTab('dips-drinks')}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#F3C669] bg-[#FFF8E6] px-3 py-0.5 text-[10.5px] font-extrabold text-[#9A5B06] shadow-2xs hover:bg-[#FFF0CC]"
                    >
                      <Sparkle size={12} weight="fill" className="text-[#D97706]" />
                      <span>
                        أضف مشروباً بارداً ووفّر{' '}
                        <span className="ltr-num">
                          {Number(trayConfig?.comboDiscount || 1000).toLocaleString('en-US')}
                        </span>{' '}
                        د.ع خصم كومبو! 🥤
                      </span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* -------- BOTTOM / LEFT CONTROLS PANEL -------- */}
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-[#FAF6F0]">
              {/* 6 Category Pills Bar — 3x2 grid on mobile so all 6 tabs are visible without hidden scroll */}
              <div className="grid shrink-0 grid-cols-3 gap-1.5 border-b border-[#ECE1D3] bg-white px-2.5 py-2 sm:flex sm:flex-wrap sm:items-center sm:px-3">
                {TRAY_TABS.map((tab) => {
                  const active = activeTab === tab.id;
                  const countBadge =
                    tab.id === 'chicken' && evalRes.chickenCount > 0
                      ? evalRes.chickenCount
                      : tab.id === 'rizo' && evalRes.rizoCount > 0
                      ? evalRes.rizoCount
                      : tab.id === 'flavor' &&
                        flavorableBatches.some((b) => b.flavorId !== 'classic' || b.heatId !== 'mild')
                      ? flavorableBatches.filter((b) => b.flavorId !== 'classic' || b.heatId !== 'mild').length
                      : tab.id === 'fries' && evalRes.friesCount > 0
                      ? evalRes.friesCount
                      : tab.id === 'sides' && evalRes.sidesCount > 0
                      ? evalRes.sidesCount
                      : tab.id === 'dips-drinks' && evalRes.dipsCount + evalRes.drinksCount > 0
                      ? evalRes.dipsCount + evalRes.drinksCount
                      : null;

                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={cn(
                        'inline-flex h-8 w-full items-center justify-center gap-1 rounded-xl px-1.5 text-[11px] font-extrabold transition-colors sm:w-auto sm:rounded-full sm:px-3 sm:text-[11.5px]',
                        active
                          ? 'bg-[#D41B2C] text-white shadow-xs'
                          : 'border border-[#E6D9C9] bg-[#FAF6F0] text-[#4E3E34] hover:bg-[#F3EAE0]'
                      )}
                    >
                      <span className="truncate">{tab.label}</span>
                      {countBadge && (
                        <span
                          className={cn(
                            'ltr-num inline-flex h-4 min-w-[16px] shrink-0 items-center justify-center rounded-full px-1 font-mono text-[10px] font-black',
                            active ? 'bg-white/25 text-white' : 'bg-[#D41B2C] text-white'
                          )}
                        >
                          {countBadge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Active Tab Scrollable Grid */}
              <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
                {/* === TAB 1: CHICKEN & SANDWICHES === */}
                {activeTab === 'chicken' && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-xs font-extrabold text-[#2B1D16]">
                      <span>اختر قطع الدجاج المقرمش والساندويتشات</span>
                      <span className="ltr-num rounded-full bg-[#FFE9EB] px-2 py-0.5 font-mono text-[10.5px] font-black text-[#B81624]">
                        {evalRes.chickenCount}/{maxMains}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-3">
                      {(trayConfig?.chickenItems || [])
                        .filter((x) => x.available !== false)
                        .map((item) => {
                          const count = (spec.chickenBatches || []).filter(
                            (b) => b.itemId === item.id
                          ).length;
                          return (
                            <CircularFoodTile
                              key={item.id}
                              imgSrc={TRAY_THUMB_MAP[item.id]}
                              label={item.nameAr}
                              priceText={<PlusPrice amount={item.price} />}
                              count={count}
                              disabled={evalRes.chickenCount >= maxMains}
                              onAdd={() => addChickenBatch(item.id)}
                              onRemove={() => removeLastChickenBatch(item.id)}
                            />
                          );
                        })}
                    </div>
                    {flavorableBatches.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('flavor')}
                        className="flex w-full items-center justify-between rounded-2xl border border-[#F5C2C7] bg-[#FFF5F5] px-3 py-2 text-xs font-extrabold text-[#B81624]"
                      >
                        <span>🌶️ تقدر تلوّن وتتبّل كل وجبة دجاج بنكهة مختلفة (ناشفيل حار / باربيكيو)</span>
                        <span>←</span>
                      </button>
                    )}
                  </div>
                )}

                {/* === TAB 2: IRAQI RIZO BOWLS === */}
                {activeTab === 'rizo' && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-xs font-extrabold text-[#2B1D16]">
                      <span>أطباق الريزو العراقي بالكرسبي والصوصات</span>
                      <span className="ltr-num rounded-full bg-[#FFF2D6] px-2 py-0.5 font-mono text-[10.5px] font-black text-[#9A5B06]">
                        {evalRes.rizoCount}/{maxRizos}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {(trayConfig?.rizoItems || [])
                        .filter((x) => x.available !== false)
                        .map((item) => {
                          const count = (spec.rizoBatches || []).filter(
                            (b) => b.itemId === item.id
                          ).length;
                          return (
                            <CircularFoodTile
                              key={item.id}
                              imgSrc={TRAY_THUMB_MAP[item.id]}
                              label={item.nameAr}
                              priceText={<PlusPrice amount={item.price} />}
                              count={count}
                              spicy={Boolean(item.spicy)}
                              disabled={evalRes.rizoCount >= maxRizos}
                              onAdd={() => addRizoBatch(item.id)}
                              onRemove={() => removeLastRizoBatch(item.id)}
                            />
                          );
                        })}
                    </div>
                    <p className="m-0 rounded-xl bg-white/80 px-3 py-2 text-[11px] font-semibold text-[#6E5E53]">
                      💡 تمن بسمتي عراقي مبهر + قطع كرسبي مقرمشة + الصوص اللي تختاره — ينزل الطبق مباشرة بصينيتك!
                    </p>
                  </div>
                )}

                {/* === TAB 3: PER-BATCH FLAVOUR & HEAT (CARTE SIGNATURE MECHANIC!) === */}
                {activeTab === 'flavor' && (
                  <div className="space-y-3">
                    {flavorableBatches.length === 0 ? (
                      <div className="rounded-2xl border border-[#ECE1D3] bg-white p-4 text-center">
                        <div className="text-xs font-extrabold text-[#2B1D16]">
                          أضف بروستد أو ستربس أو أجنحة أولاً حتى تختار تتبيلتها!
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveTab('chicken')}
                          className="mt-2.5 inline-flex h-8 items-center rounded-full bg-[#D41B2C] px-4 text-xs font-extrabold text-white"
                        >
                          العودة للدجاج 🍗
                        </button>
                      </div>
                    ) : (
                      <>
                        {/* Sub-Target Batch Selector Pills */}
                        <div>
                          <div className="mb-1.5 text-[11px] font-extrabold text-[#6A5A4F]">
                            اختر الوجبة التي تريد تغيير نكهتها (أو اضغط عليها مباشرةً في الصينية!):
                          </div>
                          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
                            <button
                              type="button"
                              onClick={() => setFlavorTargetUid('all')}
                              className={cn(
                                'h-9 shrink-0 rounded-full border px-3 text-[11px] font-extrabold transition-colors',
                                flavorTargetUid === 'all'
                                  ? 'border-[#1E1410] bg-[#1E1410] text-white'
                                  : 'border-[#E3D5C5] bg-white text-[#4E3E34]'
                              )}
                            >
                              كل الدجاج ({flavorableBatches.length})
                            </button>
                            {flavorableBatches.map((b) => {
                              const selected = flavorTargetUid === b.uid;
                              return (
                                <button
                                  key={b.uid}
                                  type="button"
                                  onClick={() => setFlavorTargetUid(b.uid)}
                                  className={cn(
                                    'flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-right transition-all',
                                    selected
                                      ? 'border-[#D41B2C] bg-[#FFF2F3] ring-1 ring-[#D41B2C]/40'
                                      : 'border-[#E3D5C5] bg-white'
                                  )}
                                >
                                  <img
                                    src={
                                      b.flavorId === 'nashville'
                                        ? '/images/tray/chicken-broasted-nashville.webp'
                                        : b.flavorId === 'honey-bbq'
                                        ? '/images/tray/chicken-broasted-bbq.webp'
                                        : TRAY_THUMB_MAP[b.itemId]
                                    }
                                    alt={b.meta.nameAr}
                                    className="h-6 w-6 object-contain"
                                  />
                                  <div className="leading-tight">
                                    <div className="text-[10.5px] font-black text-[#1E1410]">
                                      {b.meta.shortAr || b.meta.nameAr} #{b.indexInType}
                                    </div>
                                    <div className="text-[9.5px] font-bold text-[#B81624]">
                                      {b.flavorLabel}
                                    </div>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Visual Flavor Grid */}
                        <div>
                          <div className="mb-1.5 text-xs font-extrabold text-[#2B1D16]">
                            ١. التتبيلة والتغميسة (تتغير الصورة بالصينية فوراً!)
                          </div>
                          <div className="grid grid-cols-3 gap-2">
                            {(trayConfig?.flavors || [])
                              .filter((f) => f.available !== false)
                              .map((flv) => (
                                <CircularFoodTile
                                  key={flv.id}
                                  imgSrc={TRAY_THUMB_MAP[flv.id]}
                                  label={flv.nameAr}
                                  priceText={flv.price > 0 ? <PlusPrice amount={flv.price} /> : 'مشمول'}
                                  selected={activeFlavorIds.has(flv.id)}
                                  spicy={Boolean(flv.spicy)}
                                  onAdd={() => applyFlavorToTarget(flv.id)}
                                />
                              ))}
                          </div>
                        </div>

                        {/* Heat Level Selector */}
                        <div>
                          <div className="mb-1.5 text-xs font-extrabold text-[#2B1D16]">
                            ٢. درجة الحرارة
                          </div>
                          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                            {(trayConfig?.heatLevels || [])
                              .filter((h) => h.available !== false)
                              .map((h) => {
                                const isSel = activeHeatIds.has(h.id);
                                return (
                                  <button
                                    key={h.id}
                                    type="button"
                                    onClick={() => applyHeatToTarget(h.id)}
                                    className={cn(
                                      'flex items-center justify-between gap-1.5 rounded-2xl border px-3 py-2.5 text-right transition-all',
                                      isSel
                                        ? 'border-[#D41B2C] bg-[#FFF5F5] ring-1 ring-[#D41B2C]/35'
                                        : 'border-[#ECE1D3] bg-white'
                                    )}
                                  >
                                    <div>
                                      <div className="text-[11.5px] font-extrabold text-[#1E1410]">
                                        {h.nameAr}
                                      </div>
                                      <div className="mt-0.5 text-[10px] font-bold text-[#7A6B60]">
                                        {h.price > 0 ? <PlusPrice amount={h.price} /> : 'مجاناً'}
                                      </div>
                                    </div>
                                    {h.spicy && (
                                      <Fire size={15} weight="fill" className="shrink-0 text-[#D41B2C]" />
                                    )}
                                  </button>
                                );
                              })}
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                )}

                {/* === TAB 4: FRIES & LOADED TOPPINGS (SUB-TARGETED!) === */}
                {activeTab === 'fries' && (
                  <div className="space-y-3">
                    <div>
                      <div className="mb-1.5 flex items-center justify-between text-xs font-extrabold text-[#2B1D16]">
                        <span>١. اختر نوع الفنجر</span>
                        <span className="ltr-num rounded-full bg-[#FFF2D6] px-2 py-0.5 font-mono text-[10.5px] font-black text-[#9A5B06]">
                          {evalRes.friesCount}/{maxFries}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {(trayConfig?.friesItems || [])
                          .filter((x) => x.available !== false)
                          .map((item) => {
                            const count = (spec.friesBatches || []).filter(
                              (b) => b.itemId === item.id
                            ).length;
                            return (
                              <CircularFoodTile
                                key={item.id}
                                imgSrc={TRAY_THUMB_MAP[item.id]}
                                label={item.nameAr}
                                priceText={<PlusPrice amount={item.price} />}
                                count={count}
                                disabled={evalRes.friesCount >= maxFries}
                                onAdd={() => addFriesBatch(item.id)}
                                onRemove={() => removeLastFriesBatch(item.id)}
                              />
                            );
                          })}
                      </div>
                    </div>

                    {/* Loaded Toppings targeting All Fries or Specific Fries Batch */}
                    {labeledFriesBatches.length > 0 && (
                      <div className="space-y-2 border-t border-[#EAE0D2] pt-2.5">
                        <div className="text-xs font-extrabold text-[#2B1D16]">
                          ٢. غرّق الفنجر بالإضافات (Loaded Fries):
                        </div>
                        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
                          <button
                            type="button"
                            onClick={() => setFriesTargetUid('all')}
                            className={cn(
                              'h-8 shrink-0 rounded-full border px-3 text-[11px] font-extrabold',
                              friesTargetUid === 'all'
                                ? 'border-[#1E1410] bg-[#1E1410] text-white'
                                : 'border-[#E3D5C5] bg-white text-[#4E3E34]'
                            )}
                          >
                            كل الفنجر ({labeledFriesBatches.length})
                          </button>
                          {labeledFriesBatches.map((b) => (
                            <button
                              key={b.uid}
                              type="button"
                              onClick={() => setFriesTargetUid(b.uid)}
                              className={cn(
                                'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-extrabold',
                                friesTargetUid === b.uid
                                  ? 'border-[#D41B2C] bg-[#FFF2F3] text-[#B81624]'
                                  : 'border-[#E3D5C5] bg-white text-[#4E3E34]'
                              )}
                            >
                              <img
                                src={TRAY_THUMB_MAP[b.itemId]}
                                alt={b.meta?.nameAr || b.itemId}
                                className="h-5 w-5 object-contain"
                              />
                              <span>
                                {b.meta?.shortAr || b.meta?.nameAr} #{b.indexInType}
                              </span>
                            </button>
                          ))}
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                          {(trayConfig?.loadedToppings || [])
                            .filter((t) => t.available !== false)
                            .map((top) => (
                              <CircularFoodTile
                                key={top.id}
                                imgSrc={TRAY_THUMB_MAP[top.id]}
                                label={top.nameAr}
                                priceText={<PlusPrice amount={top.price} />}
                                selected={activeLoadedSet.has(top.id)}
                                spicy={Boolean(top.spicy)}
                                onAdd={() => toggleLoadedTopping(top.id)}
                              />
                            ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* === TAB 5: SIDES & BUNS === */}
                {activeTab === 'sides' && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-xs font-extrabold text-[#2B1D16]">
                      <span>مقبلات كنتاكي والصمون الحار</span>
                      <span className="ltr-num rounded-full bg-[#FFE9EB] px-2 py-0.5 font-mono text-[10.5px] font-black text-[#B81624]">
                        {evalRes.sidesCount}/{maxSides}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {(trayConfig?.sides || [])
                        .filter((s) => s.available !== false)
                        .map((side) => {
                          const count = Number(spec.sides?.[side.id] || 0);
                          return (
                            <CircularFoodTile
                              key={side.id}
                              imgSrc={TRAY_THUMB_MAP[side.id]}
                              label={side.nameAr}
                              priceText={<PlusPrice amount={side.price} />}
                              count={count}
                              disabled={evalRes.sidesCount >= maxSides}
                              onAdd={() => adjustCountMap('sides', side.id, 1, maxSides)}
                              onRemove={() => adjustCountMap('sides', side.id, -1, maxSides)}
                            />
                          );
                        })}
                    </div>
                  </div>
                )}

                {/* === TAB 6: DIPS, DRINKS & CUSTOM TRAY NAME === */}
                {activeTab === 'dips-drinks' && (
                  <div className="space-y-4 pb-3">
                    {/* Sauce Dips */}
                    <div>
                      <div className="mb-1.5 flex items-center justify-between text-xs font-extrabold text-[#2B1D16]">
                        <span>١. أكواب الصوصات (تنزل بصف أنيق بمقدمة الصينية)</span>
                        <span className="ltr-num rounded-full bg-[#FFE9EB] px-2 py-0.5 font-mono text-[10.5px] font-black text-[#B81624]">
                          {evalRes.dipsCount}/{maxDips}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        {(trayConfig?.dips || [])
                          .filter((d) => d.available !== false)
                          .map((dip) => {
                            const count = Number(spec.dips?.[dip.id] || 0);
                            return (
                              <CircularFoodTile
                                key={dip.id}
                                customVisual={<DipMedallion color={dip.color} flecks={dip.flecks} />}
                                label={dip.nameAr}
                                priceText={<PlusPrice amount={dip.price} />}
                                count={count}
                                spicy={Boolean(dip.spicy)}
                                disabled={evalRes.dipsCount >= maxDips}
                                onAdd={() => adjustCountMap('dips', dip.id, 1, maxDips)}
                                onRemove={() => adjustCountMap('dips', dip.id, -1, maxDips)}
                              />
                            );
                          })}
                      </div>
                    </div>

                    {/* Cold Drinks */}
                    <div>
                      <div className="mb-1.5 flex items-center justify-between text-xs font-extrabold text-[#2B1D16]">
                        <span>٢. المشروبات الباردة (تفعّل خصم الكومبو تلقائياً!)</span>
                        <span className="ltr-num rounded-full bg-[#EEFBF3] px-2 py-0.5 font-mono text-[10.5px] font-black text-[#15803D]">
                          {evalRes.drinksCount}/{maxDrinks}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        {(trayConfig?.drinks || [])
                          .filter((d) => d.available !== false)
                          .map((drink) => {
                            const count = Number(spec.drinks?.[drink.id] || 0);
                            return (
                              <CircularFoodTile
                                key={drink.id}
                                imgSrc={TRAY_THUMB_MAP[drink.id]}
                                label={drink.nameAr}
                                priceText={<PlusPrice amount={drink.price} />}
                                count={count}
                                disabled={evalRes.drinksCount >= maxDrinks}
                                onAdd={() => adjustCountMap('drinks', drink.id, 1, maxDrinks)}
                                onRemove={() => adjustCountMap('drinks', drink.id, -1, maxDrinks)}
                              />
                            );
                          })}
                      </div>
                    </div>

                    {/* Custom Tray Naming */}
                    <div className="space-y-1.5 rounded-2xl border border-[#ECE1D3] bg-white p-3">
                      <label className="block text-[11.5px] font-extrabold text-[#261812]">
                        ✨ سمِّ صينيتك باسمك (اختياري — ينطبع عالوصل والستوري!)
                      </label>
                      <input
                        maxLength={28}
                        placeholder="مثلاً: وليمة صادق النارية..."
                        value={spec.customName || ''}
                        onChange={(e) => setSpec((p) => ({ ...p, customName: e.target.value }))}
                        className="h-10 w-full rounded-xl border border-[#E4D8C9] bg-[#FAF6F0] px-3 text-xs font-bold text-[#1E1410] placeholder:text-[#9A8C81] outline-none focus:border-[#D41B2C] focus:bg-white"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* ==================== PINNED BOTTOM CHECKOUT FOOTER WITH LIVE PRICE DELTA ==================== */}
          <div className="shrink-0 border-t border-[#E6DACB] bg-white px-3.5 pt-2.5 pb-safe shadow-[0_-4px_16px_rgba(32,16,8,0.06)]">
            {!evalRes.valid && (
              <div className="mb-2 rounded-xl bg-[#FFF2F3] px-3 py-1.5 text-center text-[11px] font-bold text-[#B81624]">
                اختر قطعة دجاج أو طبق ريزو واحد على الأقل لبناء صينيتك 🍗🍚
              </div>
            )}
            <div className="flex items-center gap-2.5">
              {/* Quantity Stepper */}
              <div className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-2xl border border-[#E4D8C9] bg-[#FAF6F0] px-1.5">
                <button
                  type="button"
                  aria-label="تقليل عدد الصواني"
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
                  aria-label="زيادة عدد الصواني"
                  onClick={() => setQty((q) => Math.min(15, q + 1))}
                  className="grid h-8 w-8 place-items-center rounded-xl text-[#2A1B14] hover:bg-white"
                >
                  <Plus size={14} weight="bold" />
                </button>
              </div>

              {/* Crimson CTA with Live Floating Delta (+3,500 د.ع) like Carte! */}
              <Button
                type="button"
                size="lg"
                disabled={!evalRes.valid}
                onClick={() => {
                  if (!evalRes.valid) return;
                  onConfirm?.(spec, qty, evalRes);
                  onOpenChange?.(false);
                }}
                className="relative flex h-11 flex-1 items-center justify-between rounded-2xl bg-[#D41B2C] px-4 text-[13.5px] font-black text-white shadow-md hover:bg-[#B41422] disabled:opacity-45"
              >
                <span className="truncate">
                  {isEditing ? 'حفظ التعديل' : 'أضف للسلة'}
                </span>
                <span className="flex shrink-0 items-center gap-1.5">
                  {priceDelta && (
                    <span
                      key={priceDelta.key}
                      className="tray-delta-pop ltr-num rounded-full bg-white/22 px-2 py-0.5 font-mono text-[10.5px] font-black text-[#FFE082]"
                    >
                      {priceDelta.diff > 0
                        ? `+${priceDelta.diff.toLocaleString('en-US')}`
                        : priceDelta.diff.toLocaleString('en-US')}
                    </span>
                  )}
                  <span className="tabular font-black">
                    {formatIQD(evalRes.unitPrice * qty)}
                  </span>
                </span>
              </Button>
            </div>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
