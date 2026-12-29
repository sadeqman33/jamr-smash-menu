/**
 * Client-side pure helper for the Photorealistic Stacked Burger Builder.
 * Mirrors `evaluateCustomBurger` in server/core.mjs down to the exact 1 IQD,
 * maps every ingredient to real commercial food-photography cutout assets,
 * and builds chef-anatomical layer stacks regardless of click order.
 */

export const BUILDER_COMBO_ASSETS = {
  fries: '/images/cutouts/jamr-fries.webp',
  drink: '/images/cutouts/jamr-cola-ice.webp',
};

/**
 * Calibrated visual geometry for every photorealistic layer cutout in /images/builder/*.webp
 * - widthPct: horizontal width relative to the burger stack stage
 * - overlapBottomPx: how deeply this layer hugs downward onto the layer directly beneath it (at base scale)
 * - flipY: used for keto-lettuce top/bottom wrap framing
 */
export const LAYER_ASSET_MAP = {
  'bun-top:brioche': { src: '/images/builder/bun-brioche-top.webp', widthPct: 92, overlapBottomPx: 14 },
  'bun-bottom:brioche': { src: '/images/builder/bun-brioche-bottom.webp', widthPct: 90, overlapBottomPx: 0 },
  'bun-top:potato': { src: '/images/builder/bun-potato-top.webp', widthPct: 92, overlapBottomPx: 14 },
  'bun-bottom:potato': { src: '/images/builder/bun-potato-bottom.webp', widthPct: 90, overlapBottomPx: 0 },
  'bun-top:charcoal': { src: '/images/builder/bun-charcoal-top.webp', widthPct: 92, overlapBottomPx: 14 },
  'bun-bottom:charcoal': { src: '/images/builder/bun-charcoal-bottom.webp', widthPct: 90, overlapBottomPx: 0 },
  'bun-top:keto-lettuce': { src: '/images/builder/top-lettuce.webp', widthPct: 98, overlapBottomPx: 16, flipY: true },
  'bun-bottom:keto-lettuce': { src: '/images/builder/top-lettuce.webp', widthPct: 98, overlapBottomPx: 0 },

  'protein:smash-beef': { src: '/images/builder/patty-smash-beef.webp', widthPct: 96, overlapBottomPx: 18 },
  'protein:crispy-chicken': { src: '/images/builder/patty-crispy-chicken.webp', widthPct: 96, overlapBottomPx: 18 },
  'protein:grilled-chicken': { src: '/images/builder/patty-grilled-chicken.webp', widthPct: 92, overlapBottomPx: 16 },

  'cheese:cheddar': { src: '/images/builder/cheese-cheddar.webp', widthPct: 95, overlapBottomPx: 26 },
  'cheese:swiss': { src: '/images/builder/cheese-swiss.webp', widthPct: 93, overlapBottomPx: 24 },
  'cheese:cheese-sauce': { src: '/images/builder/cheese-sauce.webp', widthPct: 91, overlapBottomPx: 22 },

  'topping:lettuce': { src: '/images/builder/top-lettuce.webp', widthPct: 98, overlapBottomPx: 18 },
  'topping:tomato': { src: '/images/builder/top-tomato.webp', widthPct: 86, overlapBottomPx: 16 },
  'topping:pickles': { src: '/images/builder/top-pickles.webp', widthPct: 84, overlapBottomPx: 15 },
  'topping:jalapeno': { src: '/images/builder/top-jalapeno.webp', widthPct: 82, overlapBottomPx: 15 },
  'topping:caramelized-onion': { src: '/images/builder/top-caramelized-onion.webp', widthPct: 86, overlapBottomPx: 16 },
  'topping:onion-rings': { src: '/images/builder/top-onion-rings.webp', widthPct: 88, overlapBottomPx: 18 },
  'topping:mushroom': { src: '/images/builder/top-mushroom.webp', widthPct: 86, overlapBottomPx: 16 },
  'topping:beef-bacon': { src: '/images/builder/top-beef-bacon.webp', widthPct: 92, overlapBottomPx: 16 },
  'topping:coleslaw': { src: '/images/builder/top-coleslaw.webp', widthPct: 88, overlapBottomPx: 16 },
};

/**
 * Thumbnail map for every ingredient row in the scrollable controls column.
 */
export const THUMB_ASSET_MAP = {
  brioche: '/images/builder/bun-brioche-top.webp',
  potato: '/images/builder/bun-potato-top.webp',
  charcoal: '/images/builder/bun-charcoal-top.webp',
  'keto-lettuce': '/images/builder/top-lettuce.webp',
  'smash-beef': '/images/builder/patty-smash-beef.webp',
  'crispy-chicken': '/images/builder/patty-crispy-chicken.webp',
  'grilled-chicken': '/images/builder/patty-grilled-chicken.webp',
  cheddar: '/images/builder/cheese-cheddar.webp',
  swiss: '/images/builder/cheese-swiss.webp',
  'cheese-sauce': '/images/builder/cheese-sauce.webp',
  lettuce: '/images/builder/top-lettuce.webp',
  tomato: '/images/builder/top-tomato.webp',
  pickles: '/images/builder/top-pickles.webp',
  jalapeno: '/images/builder/top-jalapeno.webp',
  'caramelized-onion': '/images/builder/top-caramelized-onion.webp',
  'onion-rings': '/images/builder/top-onion-rings.webp',
  mushroom: '/images/builder/top-mushroom.webp',
  'beef-bacon': '/images/builder/top-beef-bacon.webp',
  coleslaw: '/images/builder/top-coleslaw.webp',
};

export function getLayerAsset(layer) {
  if (!layer) return null;
  return LAYER_ASSET_MAP[`${layer.kind}:${layer.variant}`] || null;
}

export function makeDefaultBuilderSpec(cfg) {
  const firstBun = cfg?.buns?.find((b) => b.available !== false)?.id || 'brioche';
  const firstProtein = cfg?.proteins?.find((p) => p.available !== false)?.id || 'smash-beef';
  const firstCheese = cfg?.cheeses?.find((c) => c.available !== false)?.id || 'cheddar';
  const firstSauce = cfg?.sauces?.find((s) => s.available !== false)?.id || 'jamr-secret';
  return {
    bunId: firstBun,
    proteins: firstProtein ? { [firstProtein]: 1 } : {},
    cheeses: firstCheese ? { [firstCheese]: 1 } : {},
    toppings: ['lettuce', 'pickles'].filter((id) =>
      cfg?.toppings?.some((t) => t.id === id && t.available !== false)
    ),
    sauces: firstSauce ? [firstSauce] : [],
    isComboMeal: false,
    customName: '',
  };
}

export function makeEmptyBuilderSpec(cfg) {
  const firstBun = cfg?.buns?.find((b) => b.available !== false)?.id || 'brioche';
  return {
    bunId: firstBun,
    proteins: {},
    cheeses: {},
    toppings: [],
    sauces: [],
    isComboMeal: false,
    customName: '',
  };
}

export function sumCounts(map) {
  return Object.values(map || {}).reduce((sum, n) => sum + Math.max(0, Number(n) || 0), 0);
}

export function evaluateCustomBurgerClient(spec, cfg) {
  if (!cfg || !spec) {
    return {
      valid: false,
      unitPrice: 0,
      totalCalories: 0,
      layerCount: 0,
      proteinCount: 0,
      cheeseCount: 0,
      titleAr: 'برجر مخصّص',
      summaryParts: [],
      modifiers: [],
      addons: [],
    };
  }

  const bun =
    (cfg.buns || []).find((b) => b.id === spec.bunId && b.available !== false) ||
    (cfg.buns || []).find((b) => b.available !== false) ||
    { id: 'brioche', nameAr: 'خبز بريوش بالزبدة', price: 0, calories: 210 };

  let unitPrice = Number(cfg.basePrice || 3000) + Number(bun.price || 0);
  let totalCalories = Number(bun.calories ?? cfg.baseCalories ?? 210);
  let layerCount = 0;
  let proteinCount = 0;
  let cheeseCount = 0;

  const modifiers = [
    { groupId: 'builder-bun', optionId: bun.id, nameAr: bun.nameAr, price: Number(bun.price || 0) },
  ];
  const addons = [];
  const summaryParts = [bun.nameAr];

  for (const [pid, raw] of Object.entries(spec.proteins || {})) {
    const count = Math.max(0, Math.round(Number(raw) || 0));
    if (!count) continue;
    const opt = (cfg.proteins || []).find((p) => p.id === pid && p.available !== false);
    if (!opt) continue;
    proteinCount += count;
    layerCount += count;
    unitPrice += Number(opt.price || 0) * count;
    totalCalories += Number(opt.calories || 0) * count;
    const label = count > 1 ? `${count}× ${opt.nameAr}` : opt.nameAr;
    modifiers.push({
      groupId: 'builder-protein',
      optionId: opt.id,
      nameAr: label,
      price: Number(opt.price || 0) * count,
    });
    summaryParts.push(label);
  }

  for (const [cid, raw] of Object.entries(spec.cheeses || {})) {
    const count = Math.max(0, Math.round(Number(raw) || 0));
    if (!count) continue;
    const opt = (cfg.cheeses || []).find((c) => c.id === cid && c.available !== false);
    if (!opt) continue;
    cheeseCount += count;
    layerCount += count;
    unitPrice += Number(opt.price || 0) * count;
    totalCalories += Number(opt.calories || 0) * count;
    const label = count > 1 ? `${count}× ${opt.nameAr}` : opt.nameAr;
    modifiers.push({
      groupId: 'builder-cheese',
      optionId: opt.id,
      nameAr: label,
      price: Number(opt.price || 0) * count,
    });
    summaryParts.push(label);
  }

  for (const tid of spec.toppings || []) {
    const opt = (cfg.toppings || []).find((t) => t.id === tid && t.available !== false);
    if (!opt) continue;
    layerCount += 1;
    unitPrice += Number(opt.price || 0);
    totalCalories += Number(opt.calories || 0);
    addons.push({ id: opt.id, nameAr: opt.nameAr, price: Number(opt.price || 0) });
    summaryParts.push(opt.nameAr);
  }

  for (const sid of spec.sauces || []) {
    const opt = (cfg.sauces || []).find((s) => s.id === sid && s.available !== false);
    if (!opt) continue;
    layerCount += 1;
    unitPrice += Number(opt.price || 0);
    totalCalories += Number(opt.calories || 0);
    addons.push({ id: opt.id, nameAr: opt.nameAr, price: Number(opt.price || 0) });
    summaryParts.push(opt.nameAr);
  }

  if (spec.isComboMeal) {
    unitPrice += Number(cfg.comboPrice || 2500);
    totalCalories += Number(cfg.comboCalories || 420);
    modifiers.push({
      groupId: 'builder-combo',
      optionId: 'combo-meal',
      nameAr: 'وجبة كاملة (فنكر + مشروب بارد)',
      price: Number(cfg.comboPrice || 2500),
    });
    summaryParts.push('وجبة كاملة (فنكر + مشروب)');
  }

  const customName = String(spec.customName || '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, 28);
  const titleAr = customName ? `برجر مخصّص («${customName}»)` : 'برجر مخصّص (اصنع برجرك)';
  const minProteins = Number(cfg.minProteins || 1);

  return {
    valid: proteinCount >= minProteins && proteinCount <= Number(cfg.maxProteins || 5),
    unitPrice,
    totalCalories,
    layerCount,
    proteinCount,
    cheeseCount,
    customName,
    titleAr,
    summaryParts,
    modifiers,
    addons,
  };
}

export function serializeCustomBurgerKey(spec) {
  const prots = Object.entries(spec.proteins || {})
    .filter(([, c]) => Number(c) > 0)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, c]) => `${k}:${c}`)
    .join(',');
  const chs = Object.entries(spec.cheeses || {})
    .filter(([, c]) => Number(c) > 0)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, c]) => `${k}:${c}`)
    .join(',');
  const tops = [...(spec.toppings || [])].sort().join(',');
  const sauces = [...(spec.sauces || [])].sort().join(',');
  const name = String(spec.customName || '').trim();
  return `__custom_burger__::${spec.bunId || 'brioche'}::${prots}::${chs}::${tops}::${sauces}::${
    spec.isComboMeal ? 'combo' : 'solo'
  }::${name}`;
}

/**
 * Builds the chef-anatomical ordered 3D stack from bottom to top:
 * Bottom Bun -> Base Sauce -> Interleaved (Patty + Melted Cheese) pairs ->
 * Hot Toppings -> Cold Crisp Veggies -> Crown Sauce -> Top Bun.
 */
export function buildAnatomicalLayers(spec, cfg) {
  const layers = [];
  const bunId = spec?.bunId || 'brioche';
  const saucesMeta = cfg?.sauces || [];

  // 1. Bottom Bun / Keto Bottom Cup
  layers.push({
    key: `bun-bottom-${bunId}`,
    kind: 'bun-bottom',
    variant: bunId,
    thickness: bunId === 'keto-lettuce' ? 0.14 : 0.28,
  });

  // 2. Base Sauce (first selected sauce spreads on bottom bun)
  const selectedSauces = Array.isArray(spec?.sauces) ? spec.sauces : [];
  if (selectedSauces.length >= 1) {
    const sMeta = saucesMeta.find((s) => s.id === selectedSauces[0]) || {
      id: selectedSauces[0],
      color: '#E05A2B',
    };
    layers.push({
      key: `sauce-base-${sMeta.id}`,
      kind: 'sauce',
      variant: sMeta.id,
      color: sMeta.color || '#E05A2B',
      flecks: sMeta.flecks || null,
      thickness: 0.055,
    });
  }

  // 3. Expand proteins & cheeses and interleave melted cheese directly over each hot patty!
  const proteinStack = [];
  for (const [pid, rawCount] of Object.entries(spec?.proteins || {})) {
    const c = Math.max(0, Math.round(Number(rawCount) || 0));
    for (let i = 0; i < c; i += 1) {
      proteinStack.push({ id: pid, idx: i });
    }
  }
  const cheeseStack = [];
  for (const [cid, rawCount] of Object.entries(spec?.cheeses || {})) {
    const c = Math.max(0, Math.round(Number(rawCount) || 0));
    for (let i = 0; i < c; i += 1) {
      cheeseStack.push({ id: cid, idx: i });
    }
  }

  let cheeseCursor = 0;
  const maxPairs = Math.max(proteinStack.length, 0);
  for (let i = 0; i < maxPairs; i += 1) {
    const p = proteinStack[i];
    layers.push({
      key: `protein-${p.id}-${i}`,
      kind: 'protein',
      variant: p.id,
      seed: i + 1,
      thickness: p.id === 'crispy-chicken' ? 0.28 : p.id === 'grilled-chicken' ? 0.24 : 0.24,
    });

    if (cheeseCursor < cheeseStack.length) {
      const ch = cheeseStack[cheeseCursor];
      layers.push({
        key: `cheese-${ch.id}-${cheeseCursor}`,
        kind: 'cheese',
        variant: ch.id,
        seed: cheeseCursor,
        thickness: ch.id === 'cheese-sauce' ? 0.065 : 0.05,
      });
      cheeseCursor += 1;
    }
  }

  // Any remaining extra cheese slices sit neatly on top of the topmost patty
  while (cheeseCursor < cheeseStack.length) {
    const ch = cheeseStack[cheeseCursor];
    layers.push({
      key: `cheese-${ch.id}-${cheeseCursor}`,
      kind: 'cheese',
      variant: ch.id,
      seed: cheeseCursor,
      thickness: ch.id === 'cheese-sauce' ? 0.065 : 0.05,
    });
    cheeseCursor += 1;
  }

  // 4. Hot Toppings (Bacon -> Mushroom -> Caramelized Onion -> Crispy Onion Rings)
  const toppingSet = new Set(spec?.toppings || []);
  const hotOrder = [
    { id: 'beef-bacon', thickness: 0.085 },
    { id: 'mushroom', thickness: 0.11 },
    { id: 'caramelized-onion', thickness: 0.095 },
    { id: 'onion-rings', thickness: 0.17 },
  ];
  for (const h of hotOrder) {
    if (toppingSet.has(h.id)) {
      layers.push({
        key: `topping-${h.id}`,
        kind: 'topping',
        variant: h.id,
        thickness: h.thickness,
      });
    }
  }

  // 5. Cold Crisp Veggies (Coleslaw -> Tomato -> Pickles -> Jalapeño -> Lettuce)
  const coldOrder = [
    { id: 'coleslaw', thickness: 0.12 },
    { id: 'tomato', thickness: 0.11 },
    { id: 'pickles', thickness: 0.08 },
    { id: 'jalapeno', thickness: 0.075 },
    { id: 'lettuce', thickness: 0.12 },
  ];
  for (const c of coldOrder) {
    if (toppingSet.has(c.id)) {
      layers.push({
        key: `topping-${c.id}`,
        kind: 'topping',
        variant: c.id,
        thickness: c.thickness,
      });
    }
  }

  // 6. Additional Sauces swirled right below the crown bun
  for (let i = 1; i < selectedSauces.length; i += 1) {
    const sMeta = saucesMeta.find((s) => s.id === selectedSauces[i]) || {
      id: selectedSauces[i],
      color: '#F27427',
    };
    layers.push({
      key: `sauce-top-${sMeta.id}-${i}`,
      kind: 'sauce',
      variant: sMeta.id,
      color: sMeta.color || '#F27427',
      flecks: sMeta.flecks || null,
      seed: i,
      thickness: 0.055,
    });
  }

  // 7. Crown Top Bun / Top Lettuce Cup
  layers.push({
    key: `bun-top-${bunId}`,
    kind: 'bun-top',
    variant: bunId,
    thickness: bunId === 'keto-lettuce' ? 0.18 : 0.44,
  });

  return layers;
}
