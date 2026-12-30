/**
 * Client-side pure helper for the Photorealistic Top-Down Pizza Builder («اصنع بيتزتك عالحطب»).
 * Mirrors `evaluateCustomPizza` in server/core.mjs down to the exact 1 IQD
 * and computes organic deterministic topping placements for Full, Right Half, Left Half, and Double.
 */

export const PIZZA_COMBO_ASSETS = {
  fries: '/images/cutouts/jamr-fries.webp',
  drink: '/images/cutouts/jamr-cola-ice.webp',
};

export const PIZZA_BASE_ASSET_MAP = {
  neapolitan: '/images/pizza/base-neapolitan.webp',
  stuffed: '/images/pizza/base-stuffed.webp',
  thin: '/images/pizza/base-thin.webp',
};

export const PIZZA_CHEESE_ASSET = '/images/pizza/cheese-mozzarella.webp';

export const PIZZA_TOPPING_ASSET_MAP = {
  pepperoni: { src: '/images/pizza/top-pepperoni.webp', sizePct: 14.5, baseCount: 11, z: 22, angleOffset: 0.2 },
  'chicken-bbq': { src: '/images/pizza/top-chicken-bbq.webp', sizePct: 13.5, baseCount: 10, z: 22, angleOffset: 0.7 },
  meatballs: { src: '/images/pizza/top-meatballs.webp', sizePct: 12, baseCount: 11, z: 22, angleOffset: 1.2 },
  mushroom: { src: '/images/pizza/top-mushroom.webp', sizePct: 14, baseCount: 10, z: 24, angleOffset: 1.75 },
  peppers: { src: '/images/pizza/top-peppers.webp', sizePct: 14.5, baseCount: 10, z: 24, angleOffset: 2.3 },
  'red-onion': { src: '/images/pizza/top-red-onion.webp', sizePct: 13.5, baseCount: 9, z: 25, angleOffset: 2.85 },
  olives: { src: '/images/pizza/top-olives.webp', sizePct: 9.5, baseCount: 13, z: 26, angleOffset: 3.4 },
  jalapeno: { src: '/images/pizza/top-jalapeno.webp', sizePct: 10.5, baseCount: 11, z: 26, angleOffset: 4.0 },
  basil: { src: '/images/pizza/top-basil.webp', sizePct: 13.5, baseCount: 8, z: 28, angleOffset: 4.65 },
};

export const PIZZA_THUMB_MAP = {
  neapolitan: '/images/pizza/base-neapolitan.webp',
  stuffed: '/images/pizza/base-stuffed.webp',
  thin: '/images/pizza/base-thin.webp',
  mozzarella: '/images/pizza/cheese-mozzarella.webp',
  pepperoni: '/images/pizza/top-pepperoni.webp',
  'chicken-bbq': '/images/pizza/top-chicken-bbq.webp',
  meatballs: '/images/pizza/top-meatballs.webp',
  mushroom: '/images/pizza/top-mushroom.webp',
  olives: '/images/pizza/top-olives.webp',
  peppers: '/images/pizza/top-peppers.webp',
  'red-onion': '/images/pizza/top-red-onion.webp',
  jalapeno: '/images/pizza/top-jalapeno.webp',
  basil: '/images/pizza/top-basil.webp',
};

export const VALID_PLACEMENTS = ['full', 'right', 'left', 'double'];

export const PLACEMENT_LABELS = {
  full: 'كاملة',
  right: 'نص يمين',
  left: 'نص يسار',
  double: 'دبل 2×',
};

export function roundTo250(val) {
  return Math.max(0, Math.round((Number(val) || 0) / 250) * 250);
}

export function getPlacementMultiplier(placement) {
  if (placement === 'right' || placement === 'left') return 0.5;
  if (placement === 'double') return 1.75;
  return 1;
}

export function makeDefaultPizzaSpec(cfg) {
  const defaultSize =
    cfg?.sizes?.find((s) => s.id === 'medium' && s.available !== false)?.id ||
    cfg?.sizes?.find((s) => s.available !== false)?.id ||
    'medium';
  const defaultCrust = cfg?.crusts?.find((c) => c.available !== false)?.id || 'neapolitan';
  const defaultSauce = cfg?.baseSauces?.find((s) => s.available !== false)?.id || 'marinara';
  return {
    sizeId: defaultSize,
    crustId: defaultCrust,
    baseSauceId: defaultSauce,
    hasMozzarella: true,
    extraCheese: false,
    toppings: {
      pepperoni: 'full',
      basil: 'full',
    },
    drizzles: [],
    isComboMeal: false,
    customName: '',
  };
}

export function makeEmptyPizzaSpec(cfg) {
  const defaultSize =
    cfg?.sizes?.find((s) => s.id === 'medium' && s.available !== false)?.id ||
    cfg?.sizes?.find((s) => s.available !== false)?.id ||
    'medium';
  const defaultCrust = cfg?.crusts?.find((c) => c.available !== false)?.id || 'neapolitan';
  const defaultSauce = cfg?.baseSauces?.find((s) => s.available !== false)?.id || 'marinara';
  return {
    sizeId: defaultSize,
    crustId: defaultCrust,
    baseSauceId: defaultSauce,
    hasMozzarella: true,
    extraCheese: false,
    toppings: {},
    drizzles: [],
    isComboMeal: false,
    customName: '',
  };
}

export function evaluateCustomPizzaClient(spec, cfg) {
  if (!cfg || !spec) {
    return {
      valid: false,
      unitPrice: 0,
      totalCalories: 0,
      toppingCount: 0,
      hasHalfAndHalf: false,
      titleAr: 'بيتزا مخصّصة',
      summaryParts: [],
      modifiers: [],
      addons: [],
    };
  }

  const size =
    (cfg.sizes || []).find((s) => s.id === spec.sizeId && s.available !== false) ||
    (cfg.sizes || []).find((s) => s.available !== false) ||
    { id: 'medium', nameAr: 'وسط M (٨ قطع · ٣٠ سم)', shortAr: 'وسط M', basePrice: 11000, toppingMultiplier: 1, calories: 760 };

  const crust =
    (cfg.crusts || []).find((c) => c.id === spec.crustId && c.available !== false) ||
    (cfg.crusts || []).find((c) => c.available !== false) ||
    { id: 'neapolitan', nameAr: 'عجينة نابوليتانا عالحطب', price: 0, calories: 0 };

  const baseSauce =
    (cfg.baseSauces || []).find((s) => s.id === spec.baseSauceId && s.available !== false) ||
    (cfg.baseSauces || []).find((s) => s.available !== false) ||
    { id: 'marinara', nameAr: 'صوص طماطم سان مارزانو', price: 0, calories: 45 };

  const sizeMult = Number(size.toppingMultiplier || 1);
  let unitPrice = Number(size.basePrice || 11000) + Number(crust.price || 0) + Number(baseSauce.price || 0);
  let totalCalories = Number(size.calories || 760) + Number(crust.calories || 0) + Number(baseSauce.calories || 0);

  const modifiers = [
    { groupId: 'pizza-size', optionId: size.id, nameAr: size.nameAr, price: 0 },
  ];
  const summaryParts = [size.shortAr || size.nameAr, crust.nameAr, baseSauce.nameAr];

  if (Number(crust.price || 0) > 0 || crust.id !== 'neapolitan') {
    modifiers.push({
      groupId: 'pizza-crust',
      optionId: crust.id,
      nameAr: crust.nameAr,
      price: Number(crust.price || 0),
    });
  }
  if (Number(baseSauce.price || 0) > 0 || baseSauce.id !== 'marinara') {
    modifiers.push({
      groupId: 'pizza-base-sauce',
      optionId: baseSauce.id,
      nameAr: baseSauce.nameAr,
      price: Number(baseSauce.price || 0),
    });
  }

  if (spec.hasMozzarella === false) {
    modifiers.push({ groupId: 'pizza-cheese', optionId: 'no-cheese', nameAr: 'بدون جبن موزاريلا', price: 0 });
    totalCalories = Math.max(200, totalCalories - 160);
    summaryParts.push('بدون جبن');
  } else if (spec.extraCheese) {
    const extraPrice = roundTo250(Number(cfg.extraCheesePrice || 1500) * sizeMult);
    unitPrice += extraPrice;
    totalCalories += Number(cfg.extraCheeseCalories || 160);
    modifiers.push({
      groupId: 'pizza-cheese',
      optionId: 'extra-mozzarella',
      nameAr: 'دبل جبن موزاريلا إيطالية',
      price: extraPrice,
    });
    summaryParts.push('دبل موزاريلا');
  }

  const addons = [];
  const toppingsMap = spec.toppings && typeof spec.toppings === 'object' ? spec.toppings : {};
  let toppingCount = 0;
  let hasHalfAndHalf = false;

  for (const [tid, rawPlacement] of Object.entries(toppingsMap)) {
    if (!rawPlacement || rawPlacement === 'none') continue;
    const placement = VALID_PLACEMENTS.includes(rawPlacement) ? rawPlacement : 'full';
    const opt = (cfg.toppings || []).find((t) => t.id === tid && t.available !== false);
    if (!opt) continue;
    toppingCount += 1;
    if (placement === 'right' || placement === 'left') hasHalfAndHalf = true;

    const pMult = getPlacementMultiplier(placement);
    const price = roundTo250(Number(opt.price || 0) * sizeMult * pMult);
    const cals = Math.round(Number(opt.calories || 0) * sizeMult * pMult);
    unitPrice += price;
    totalCalories += cals;

    const label =
      placement === 'full' ? opt.nameAr : `${opt.nameAr} (${PLACEMENT_LABELS[placement]})`;
    addons.push({ id: `${opt.id}:${placement}`, nameAr: label, price });
    summaryParts.push(label);
  }

  for (const did of spec.drizzles || []) {
    const opt = (cfg.drizzles || []).find((d) => d.id === did && d.available !== false);
    if (!opt) continue;
    const price = Number(opt.price || 0);
    unitPrice += price;
    totalCalories += Number(opt.calories || 0);
    addons.push({ id: opt.id, nameAr: opt.nameAr, price });
    summaryParts.push(opt.nameAr);
  }

  if (spec.isComboMeal) {
    const comboPrice = Number(cfg.comboPrice || 2500);
    unitPrice += comboPrice;
    totalCalories += Number(cfg.comboCalories || 380);
    modifiers.push({
      groupId: 'pizza-combo',
      optionId: 'combo-meal',
      nameAr: 'وجبة كاملة (بطاطا مقرمشة + مشروب بارد)',
      price: comboPrice,
    });
    summaryParts.push('وجبة كاملة (بطاطا + مشروب)');
  }

  const customName = String(spec.customName || '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, 28);
  const titleAr = customName
    ? `بيتزا مخصّصة («${customName}»)`
    : `بيتزا مخصّصة (${size.shortAr || size.nameAr})`;

  const maxToppings = Number(cfg.maxToppings || 8);

  return {
    valid: toppingCount <= maxToppings,
    unitPrice,
    totalCalories,
    toppingCount,
    hasHalfAndHalf,
    customName,
    titleAr,
    summaryParts,
    modifiers,
    addons,
  };
}

export function serializeCustomPizzaKey(spec) {
  const tops = Object.entries(spec?.toppings || {})
    .filter(([, p]) => VALID_PLACEMENTS.includes(p))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, p]) => `${k}:${p}`)
    .join(',');
  const drizzles = [...(spec?.drizzles || [])].sort().join(',');
  const name = String(spec?.customName || '').trim();
  return `__custom_pizza__::${spec?.sizeId || 'medium'}::${spec?.crustId || 'neapolitan'}::${
    spec?.baseSauceId || 'marinara'
  }::${spec?.hasMozzarella === false ? 'noch' : spec?.extraCheese ? 'xch' : 'ch'}::${tops}::${drizzles}::${
    spec?.isComboMeal ? 'combo' : 'solo'
  }::${name}`;
}

/** Deterministic pseudo-random in [0, 1) for organic natural topping placement */
function hash01(seed) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/**
 * Generates deterministic organic polar-coordinate instances for each active topping.
 * Every piece stays strictly within the inner sauce/cheese radius (<= 33% from center 50%,50%)
 * and cleanly respects Full, Right Half (x >= 52%), Left Half (x <= 48%), and Double (1.6x density).
 */
export function computeToppingPlacements(spec) {
  const toppingsMap = spec?.toppings && typeof spec.toppings === 'object' ? spec.toppings : {};
  const pieces = [];

  const activeEntries = Object.entries(toppingsMap)
    .filter(([id, placement]) => PIZZA_TOPPING_ASSET_MAP[id] && VALID_PLACEMENTS.includes(placement))
    .sort(([a], [b]) => (PIZZA_TOPPING_ASSET_MAP[a].z || 22) - (PIZZA_TOPPING_ASSET_MAP[b].z || 22));

  activeEntries.forEach(([id, placement], groupIdx) => {
    const meta = PIZZA_TOPPING_ASSET_MAP[id];
    const targetFullCount =
      placement === 'double' ? Math.round(meta.baseCount * 1.6) : meta.baseCount;

    const goldenAngle = 2.399963229728653; // ~137.508 deg Vogel phyllotaxis spiral for even, organic coverage
    const candidateTotal = placement === 'right' || placement === 'left' ? targetFullCount * 2 : targetFullCount;

    let placedIdx = 0;
    for (let i = 0; i < candidateTotal; i += 1) {
      const seed = (groupIdx + 1) * 97 + i * 19 + meta.angleOffset * 31;
      // Radial distribution from r=7% to r=32% (steeper density toward outer ring just like real pizza)
      const norm = (i + 0.55) / candidateTotal;
      const baseR = 7 + Math.sqrt(norm) * 25;
      const jitterR = (hash01(seed + 1) - 0.5) * 3.2;
      const r = Math.max(5.5, Math.min(32.5, baseR + jitterR));
      const theta = meta.angleOffset + i * goldenAngle + (hash01(seed + 2) - 0.5) * 0.28;

      const x = 50 + Math.cos(theta) * r;
      const y = 50 + Math.sin(theta) * r;

      if (placement === 'right' && x < 52.5) continue;
      if (placement === 'left' && x > 47.5) continue;

      const rot = Math.round(hash01(seed + 3) * 360);
      const scale = Number((0.88 + hash01(seed + 4) * 0.24).toFixed(2));

      pieces.push({
        key: `${id}-${placement}-${placedIdx}`,
        toppingId: id,
        src: meta.src,
        xPct: Number(x.toFixed(2)),
        yPct: Number(y.toFixed(2)),
        sizePct: Number((meta.sizePct * scale).toFixed(2)),
        rotDeg: rot,
        zIndex: meta.z,
        delayMs: Math.min(240, placedIdx * 20),
      });
      placedIdx += 1;
    }
  });

  return pieces;
}

/** Deterministic bubbly melted mozzarella patches across the inner pizza disc */
export function computeMozzarellaPatches(extraCheese = false) {
  const count = extraCheese ? 16 : 9;
  const patches = [];
  const goldenAngle = 2.399963229728653;
  for (let i = 0; i < count; i += 1) {
    const norm = (i + 0.45) / count;
    const r = 4 + Math.sqrt(norm) * 24.5;
    const theta = 0.4 + i * goldenAngle;
    const x = 50 + Math.cos(theta) * r;
    const y = 50 + Math.sin(theta) * r;
    const rot = Math.round(hash01(i * 41 + 7) * 360);
    const sizePct = extraCheese ? 26 + (i % 3) * 3 : 22 + (i % 3) * 2.5;
    patches.push({
      key: `mozz-${i}`,
      xPct: Number(x.toFixed(2)),
      yPct: Number(y.toFixed(2)),
      sizePct,
      rotDeg: rot,
    });
  }
  return patches;
}
