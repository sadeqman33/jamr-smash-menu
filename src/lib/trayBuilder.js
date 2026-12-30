/**
 * Client-side pure helper for the Interactive Crispy Chicken & Iraqi Rizo Tray Builder
 * («صمّم صينية الكرسبي والريزو»).
 * Mirrors `evaluateCustomTray` in server/core.mjs down to the exact 1 IQD
 * and computes deterministic 2D tabletop spatial slots + auto-reflow across the kraft sheet pan.
 */

export const TRAY_PAN_ASSET = '/images/tray/tray-pan-kraft.webp';
export const TRAY_LOADED_OVERLAY_ASSET = '/images/tray/overlay-loaded-cheese.webp';

/**
 * Per-item and per-flavor real 35-degree tabletop food-photography cutouts.
 * When a batch switches flavor (classic -> nashville -> honey-bbq), its image updates live on the tray!
 */
export const TRAY_ITEM_ASSETS = {
  // Broasted bone-in chicken (3 full photo variants!)
  'broasted-3pc:classic': { src: '/images/tray/chicken-broasted-classic.webp' },
  'broasted-3pc:nashville': { src: '/images/tray/chicken-broasted-nashville.webp' },
  'broasted-3pc:honey-bbq': { src: '/images/tray/chicken-broasted-bbq.webp' },

  // Crispy tenders
  'tenders-3pc:classic': { src: '/images/tray/chicken-tenders-classic.webp' },
  'tenders-3pc:nashville': { src: '/images/tray/chicken-tenders-nashville.webp' },
  'tenders-3pc:honey-bbq': {
    src: '/images/tray/chicken-tenders-classic.webp',
    filter: 'sepia(0.38) saturate(1.55) brightness(0.76) contrast(1.14)',
  },

  // Crispy wings
  'wings-5pc:classic': { src: '/images/tray/chicken-wings-classic.webp' },
  'wings-5pc:nashville': { src: '/images/tray/chicken-wings-nashville.webp' },
  'wings-5pc:honey-bbq': {
    src: '/images/tray/chicken-wings-nashville.webp',
    filter: 'hue-rotate(-14deg) brightness(0.74) saturate(1.22) contrast(1.12)',
  },

  // Sandwiches & wraps
  'zinger-sand': { src: '/images/tray/zinger-sandwich.webp' },
  'twister-wrap': { src: '/images/tray/twister-wrap.webp' },

  // Iraqi Rizo bowls (3 dedicated sauce bowl photos!)
  'rizo-classic': { src: '/images/tray/rizo-classic.webp' },
  'rizo-spicy': { src: '/images/tray/rizo-spicy.webp' },
  'rizo-cheese': { src: '/images/tray/rizo-cheese.webp' },

  // Fries mounds
  curly: { src: '/images/tray/fries-curly.webp' },
  crinkle: { src: '/images/tray/fries-crinkle.webp' },

  // Sides
  coleslaw: { src: '/images/tray/side-coleslaw-cup.webp' },
  'garlic-toum': { src: '/images/tray/side-garlic-toum.webp' },
  'bun-rolls': { src: '/images/tray/side-bun-roll.webp' },
  'mozzarella-sticks': { src: '/images/cutouts/jamr-mozzarella.webp' },

  // Chilled drinks
  pepsi: { src: '/images/tray/drink-pepsi-blue.webp' },
  cola: { src: '/images/cutouts/jamr-cola-ice.webp' },
  mojito: { src: '/images/cutouts/jamr-mojito.webp' },
  'blue-mojito': { src: '/images/cutouts/jamr-blue-mojito.webp' },
};

export const TRAY_THUMB_MAP = {
  'broasted-3pc': '/images/tray/chicken-broasted-classic.webp',
  'tenders-3pc': '/images/tray/chicken-tenders-classic.webp',
  'wings-5pc': '/images/tray/chicken-wings-classic.webp',
  'zinger-sand': '/images/tray/zinger-sandwich.webp',
  'twister-wrap': '/images/tray/twister-wrap.webp',
  classic: '/images/tray/chicken-broasted-classic.webp',
  nashville: '/images/tray/chicken-broasted-nashville.webp',
  'honey-bbq': '/images/tray/chicken-broasted-bbq.webp',
  'rizo-classic': '/images/tray/rizo-classic.webp',
  'rizo-spicy': '/images/tray/rizo-spicy.webp',
  'rizo-cheese': '/images/tray/rizo-cheese.webp',
  curly: '/images/tray/fries-curly.webp',
  crinkle: '/images/tray/fries-crinkle.webp',
  'cheese-melt': '/images/tray/overlay-loaded-cheese.webp',
  'jalapeno-bits': '/images/builder/top-jalapeno.webp',
  'crispy-bits': '/images/builder/top-beef-bacon.webp',
  coleslaw: '/images/tray/side-coleslaw-cup.webp',
  'garlic-toum': '/images/tray/side-garlic-toum.webp',
  'bun-rolls': '/images/tray/side-bun-roll.webp',
  'mozzarella-sticks': '/images/cutouts/jamr-mozzarella.webp',
  pepsi: '/images/tray/drink-pepsi-blue.webp',
  cola: '/images/cutouts/jamr-cola-ice.webp',
  mojito: '/images/cutouts/jamr-mojito.webp',
  'blue-mojito': '/images/cutouts/jamr-blue-mojito.webp',
};

export function resolveChickenAsset(itemId, flavorId = 'classic') {
  return (
    TRAY_ITEM_ASSETS[`${itemId}:${flavorId}`] ||
    TRAY_ITEM_ASSETS[`${itemId}:classic`] ||
    TRAY_ITEM_ASSETS[itemId] ||
    null
  );
}

export function sumTrayCounts(map) {
  return Object.values(map || {}).reduce((sum, n) => sum + Math.max(0, Math.round(Number(n) || 0)), 0);
}

export function makeDefaultTraySpec(cfg) {
  const firstPreset = cfg?.presets?.[0];
  if (firstPreset) {
    return cloneTraySpec({
      chickenBatches: firstPreset.chickenBatches || [],
      rizoBatches: firstPreset.rizoBatches || [],
      friesBatches: firstPreset.friesBatches || [],
      sides: firstPreset.sides || {},
      dips: firstPreset.dips || {},
      drinks: firstPreset.drinks || {},
      dineMode: 'dine_in',
      customName: '',
    });
  }
  return {
    chickenBatches: [{ uid: 'c-1', itemId: 'tenders-3pc', flavorId: 'classic', heatId: 'mild' }],
    rizoBatches: [{ uid: 'r-1', itemId: 'rizo-classic' }],
    friesBatches: [{ uid: 'f-1', itemId: 'crinkle', toppings: [] }],
    sides: { 'garlic-toum': 1 },
    dips: { 'dynamite-dip': 1 },
    drinks: { pepsi: 1 },
    dineMode: 'dine_in',
    customName: '',
  };
}

export function makeEmptyTraySpec() {
  return {
    chickenBatches: [],
    rizoBatches: [],
    friesBatches: [],
    sides: {},
    dips: {},
    drinks: {},
    dineMode: 'dine_in',
    customName: '',
  };
}

export function cloneTraySpec(spec) {
  const s = spec || {};
  return {
    chickenBatches: (Array.isArray(s.chickenBatches) ? s.chickenBatches : []).map((b, i) => ({
      uid: String(b?.uid || `c-${i + 1}`),
      itemId: String(b?.itemId || 'broasted-3pc'),
      flavorId: String(b?.flavorId || 'classic'),
      heatId: String(b?.heatId || 'mild'),
    })),
    rizoBatches: (Array.isArray(s.rizoBatches) ? s.rizoBatches : []).map((b, i) => ({
      uid: String(b?.uid || `r-${i + 1}`),
      itemId: String(b?.itemId || 'rizo-classic'),
    })),
    friesBatches: (Array.isArray(s.friesBatches) ? s.friesBatches : []).map((b, i) => ({
      uid: String(b?.uid || `f-${i + 1}`),
      itemId: String(b?.itemId || 'curly'),
      toppings: Array.isArray(b?.toppings) ? [...new Set(b.toppings)] : [],
    })),
    sides: { ...(s.sides || {}) },
    dips: { ...(s.dips || {}) },
    drinks: { ...(s.drinks || {}) },
    dineMode: s.dineMode === 'takeaway' ? 'takeaway' : 'dine_in',
    customName: String(s.customName || ''),
  };
}

export function evaluateCustomTrayClient(spec, cfg) {
  if (!cfg || !spec) {
    return {
      valid: false,
      unitPrice: 0,
      subtotalBeforeCombo: 0,
      comboDiscountApplied: 0,
      eligibleForComboUpsell: false,
      totalCalories: 0,
      itemCount: 0,
      chickenCount: 0,
      rizoCount: 0,
      friesCount: 0,
      sidesCount: 0,
      dipsCount: 0,
      drinksCount: 0,
      titleAr: 'صينية كرسبي وريزو مخصّصة',
      summaryParts: [],
      modifiers: [],
      addons: [],
    };
  }

  const maxMains = Number(cfg.maxMains || 6);
  const maxRizos = Number(cfg.maxRizos || 4);
  const maxFries = Number(cfg.maxFries || 4);
  const maxSides = Number(cfg.maxSides || 6);
  const maxDips = Number(cfg.maxDips || 8);
  const maxDrinks = Number(cfg.maxDrinks || 6);
  const comboDiscount = Math.max(0, Number(cfg.comboDiscount ?? 1000));

  let subtotal = 0;
  let totalCalories = 0;
  let itemCount = 0;

  const modifiers = [];
  const addons = [];
  const summaryParts = [];

  // 1. Chicken & Sandwiches batches
  const chickenBatches = Array.isArray(spec.chickenBatches) ? spec.chickenBatches : [];
  let chickenCount = 0;
  const batchIndexByItem = {};
  for (const batch of chickenBatches) {
    const opt = (cfg.chickenItems || []).find((x) => x.id === batch?.itemId && x.available !== false);
    if (!opt) continue;
    chickenCount += 1;
    itemCount += 1;
    batchIndexByItem[opt.id] = (batchIndexByItem[opt.id] || 0) + 1;

    let price = Number(opt.price || 0);
    let cals = Number(opt.calories || 0);
    const notes = [];

    if (opt.hasFlavor !== false) {
      const flv = (cfg.flavors || []).find((f) => f.id === batch?.flavorId && f.available !== false);
      if (flv && flv.id !== 'classic') {
        price += Number(flv.price || 0);
        cals += Number(flv.calories || 0);
        notes.push(flv.shortAr || flv.nameAr);
      }
      const heat = (cfg.heatLevels || []).find((h) => h.id === batch?.heatId && h.available !== false);
      if (heat && heat.id !== 'mild') {
        price += Number(heat.price || 0);
        notes.push(heat.shortAr || heat.nameAr);
      }
    }

    subtotal += price;
    totalCalories += cals;
    const label = notes.length ? `${opt.nameAr} (${notes.join(' · ')})` : opt.nameAr;
    modifiers.push({
      groupId: 'tray-chicken',
      optionId: `${opt.id}:${batch.flavorId || 'classic'}:${batch.heatId || 'mild'}`,
      nameAr: label,
      price,
    });
    summaryParts.push(label);
  }

  // 2. Iraqi Rizo bowls
  const rizoBatches = Array.isArray(spec.rizoBatches) ? spec.rizoBatches : [];
  let rizoCount = 0;
  for (const batch of rizoBatches) {
    const opt = (cfg.rizoItems || []).find((x) => x.id === batch?.itemId && x.available !== false);
    if (!opt) continue;
    rizoCount += 1;
    itemCount += 1;
    const price = Number(opt.price || 0);
    subtotal += price;
    totalCalories += Number(opt.calories || 0);
    modifiers.push({
      groupId: 'tray-rizo',
      optionId: opt.id,
      nameAr: opt.nameAr,
      price,
    });
    summaryParts.push(opt.nameAr);
  }

  // 3. Fries & Loaded toppings
  const friesBatches = Array.isArray(spec.friesBatches) ? spec.friesBatches : [];
  let friesCount = 0;
  for (const batch of friesBatches) {
    const opt = (cfg.friesItems || []).find((x) => x.id === batch?.itemId && x.available !== false);
    if (!opt) continue;
    friesCount += 1;
    itemCount += 1;
    let price = Number(opt.price || 0);
    let cals = Number(opt.calories || 0);
    const loadedNames = [];
    const tops = Array.isArray(batch?.toppings) ? [...new Set(batch.toppings)] : [];
    for (const tid of tops) {
      const topOpt = (cfg.loadedToppings || []).find((t) => t.id === tid && t.available !== false);
      if (!topOpt) continue;
      price += Number(topOpt.price || 0);
      cals += Number(topOpt.calories || 0);
      loadedNames.push(topOpt.shortAr || topOpt.nameAr);
    }
    subtotal += price;
    totalCalories += cals;
    const label = loadedNames.length ? `${opt.nameAr} + ${loadedNames.join(' و')}` : opt.nameAr;
    addons.push({ id: `fries:${opt.id}`, nameAr: label, price });
    summaryParts.push(label);
  }

  // 4. Sides
  let sidesCount = 0;
  for (const [sid, raw] of Object.entries(spec.sides || {})) {
    const count = Math.max(0, Math.round(Number(raw) || 0));
    if (!count) continue;
    const opt = (cfg.sides || []).find((s) => s.id === sid && s.available !== false);
    if (!opt) continue;
    sidesCount += count;
    itemCount += count;
    const price = Number(opt.price || 0) * count;
    subtotal += price;
    totalCalories += Number(opt.calories || 0) * count;
    const label = count > 1 ? `${count}× ${opt.nameAr}` : opt.nameAr;
    addons.push({ id: `side:${opt.id}`, nameAr: label, price });
    summaryParts.push(label);
  }

  // 5. Dips
  let dipsCount = 0;
  for (const [did, raw] of Object.entries(spec.dips || {})) {
    const count = Math.max(0, Math.round(Number(raw) || 0));
    if (!count) continue;
    const opt = (cfg.dips || []).find((d) => d.id === did && d.available !== false);
    if (!opt) continue;
    dipsCount += count;
    itemCount += count;
    const price = Number(opt.price || 0) * count;
    subtotal += price;
    totalCalories += Number(opt.calories || 0) * count;
    const label = count > 1 ? `${count}× صوص ${opt.nameAr}` : `صوص ${opt.nameAr}`;
    addons.push({ id: `dip:${opt.id}`, nameAr: label, price });
    summaryParts.push(label);
  }

  // 6. Drinks
  let drinksCount = 0;
  for (const [kid, raw] of Object.entries(spec.drinks || {})) {
    const count = Math.max(0, Math.round(Number(raw) || 0));
    if (!count) continue;
    const opt = (cfg.drinks || []).find((d) => d.id === kid && d.available !== false);
    if (!opt) continue;
    drinksCount += count;
    itemCount += count;
    const price = Number(opt.price || 0) * count;
    subtotal += price;
    totalCalories += Number(opt.calories || 0) * count;
    const label = count > 1 ? `${count}× ${opt.nameAr}` : opt.nameAr;
    addons.push({ id: `drink:${opt.id}`, nameAr: label, price });
    summaryParts.push(label);
  }

  const mainTotal = chickenCount + rizoCount;
  const comboDiscountApplied =
    comboDiscount > 0 && mainTotal >= 1 && friesCount >= 1 && drinksCount >= 1
      ? Math.min(subtotal, comboDiscount)
      : 0;
  const unitPrice = Math.max(0, subtotal - comboDiscountApplied);

  if (comboDiscountApplied > 0) {
    modifiers.push({
      groupId: 'tray-combo',
      optionId: 'combo-savings',
      nameAr: `خصم كومبو الصينية (-${comboDiscountApplied.toLocaleString('en-US')} د.ع)`,
      price: -comboDiscountApplied,
    });
  }

  const customName = String(spec.customName || '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, 28);
  const titleAr = customName
    ? `صينية كرسبي مخصّصة («${customName}»)`
    : 'صينية كرسبي وريزو (صمّم صينيتك)';

  const valid =
    mainTotal >= 1 &&
    chickenCount <= maxMains &&
    rizoCount <= maxRizos &&
    friesCount <= maxFries &&
    sidesCount <= maxSides &&
    dipsCount <= maxDips &&
    drinksCount <= maxDrinks;

  return {
    valid,
    unitPrice,
    subtotalBeforeCombo: subtotal,
    comboDiscountApplied,
    eligibleForComboUpsell: comboDiscount > 0 && mainTotal >= 1 && friesCount >= 1 && drinksCount === 0,
    totalCalories,
    itemCount,
    chickenCount,
    rizoCount,
    friesCount,
    sidesCount,
    dipsCount,
    drinksCount,
    customName,
    titleAr,
    summaryParts,
    modifiers,
    addons,
  };
}

export function serializeCustomTrayKey(spec) {
  const s = cloneTraySpec(spec);
  const ch = s.chickenBatches.map((b) => `${b.itemId}:${b.flavorId}:${b.heatId}`).sort().join(',');
  const rz = s.rizoBatches.map((b) => b.itemId).sort().join(',');
  const fr = s.friesBatches
    .map((b) => `${b.itemId}:${[...(b.toppings || [])].sort().join('+')}`)
    .sort()
    .join(',');
  const mapStr = (m) =>
    Object.entries(m || {})
      .filter(([, c]) => Number(c) > 0)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, c]) => `${k}:${c}`)
      .join(',');
  return `__custom_tray__::${ch}::${rz}::${fr}::${mapStr(s.sides)}::${mapStr(s.dips)}::${mapStr(s.drinks)}::${s.customName.trim()}`;
}

function distributeX(count, minX, maxX) {
  if (count <= 0) return [];
  if (count === 1) return [(minX + maxX) / 2];
  const step = (maxX - minX) / (count - 1);
  return Array.from({ length: count }, (_, i) => Number((minX + i * step).toFixed(1)));
}

/**
 * Deterministic 2D Tabletop Spatial Slot & Auto-Reflow Layout Engine.
 * Organizes every tapped item into natural perspective zones on the 35° kraft sheet pan
 * with strict back-to-front zIndex ordering and smooth density scaling.
 */
export function computeTrayLayout(spec, cfg) {
  const s = cloneTraySpec(spec);
  const items = [];

  const backLeftEntries = [];
  const centerHeroEntries = [];

  // Split chicken batches into sandwiches/wraps (back-left) vs bone-in/tenders/wings (center hero)
  s.chickenBatches.forEach((b, idx) => {
    const isSand = b.itemId === 'zinger-sand' || b.itemId === 'twister-wrap';
    const asset = resolveChickenAsset(b.itemId, b.flavorId);
    if (!asset) return;
    const entry = {
      key: `ch-${b.uid}`,
      uid: b.uid,
      targetKind: isSand ? 'sandwich' : 'chicken',
      itemId: b.itemId,
      flavorId: b.flavorId,
      heatId: b.heatId,
      src: asset.src,
      filter: asset.filter || '',
      isSpicy: b.flavorId === 'nashville' || b.heatId === 'hot' || b.heatId === 'extra-hot',
      isExtraHot: b.heatId === 'extra-hot',
      baseWidthPct:
        b.itemId === 'broasted-3pc'
          ? 27
          : b.itemId === 'zinger-sand'
          ? 21
          : b.itemId === 'twister-wrap'
          ? 23
          : 25,
      idx,
    };
    if (isSand) backLeftEntries.push(entry);
    else centerHeroEntries.push(entry);
  });

  // Add warm brioche rolls to back-left zone
  const rollCount = Math.max(0, Math.round(Number(s.sides?.['bun-rolls'] || 0)));
  for (let i = 0; i < Math.min(rollCount, 3); i += 1) {
    backLeftEntries.push({
      key: `side-bun-rolls-${i}`,
      targetKind: 'side',
      itemId: 'bun-rolls',
      src: TRAY_ITEM_ASSETS['bun-rolls'].src,
      baseWidthPct: 18,
    });
  }

  // Add Iraqi Rizo bowls to center hero zone (prominent & appetizing!)
  s.rizoBatches.forEach((b, idx) => {
    const asset = TRAY_ITEM_ASSETS[b.itemId] || TRAY_ITEM_ASSETS['rizo-classic'];
    centerHeroEntries.push({
      key: `rz-${b.uid}`,
      uid: b.uid,
      targetKind: 'rizo',
      itemId: b.itemId,
      src: asset.src,
      isSpicy: b.itemId === 'rizo-spicy',
      baseWidthPct: 24.5,
      idx,
    });
  });

  // Expand drinks (back-right standing corner)
  const drinkEntries = [];
  for (const [did, raw] of Object.entries(s.drinks || {})) {
    const count = Math.max(0, Math.round(Number(raw) || 0));
    const asset = TRAY_ITEM_ASSETS[did];
    if (!asset) continue;
    for (let i = 0; i < Math.min(count, 4); i += 1) {
      drinkEntries.push({
        key: `dr-${did}-${i}`,
        targetKind: 'drink',
        itemId: did,
        src: asset.src,
        baseWidthPct: did.includes('mojito') ? 13.5 : 11.5,
      });
    }
  }

  // Fries batches (front-left & front-center)
  const friesEntries = s.friesBatches
    .map((b) => {
      const asset = TRAY_ITEM_ASSETS[b.itemId];
      if (!asset) return null;
      return {
        key: `fr-${b.uid}`,
        uid: b.uid,
        targetKind: 'fries',
        itemId: b.itemId,
        src: asset.src,
        toppings: b.toppings || [],
        baseWidthPct: 25.5,
      };
    })
    .filter(Boolean);

  // Front-right sides (coleslaw, garlic toum, mozzarella)
  const frontSideEntries = [];
  for (const [sid, raw] of Object.entries(s.sides || {})) {
    if (sid === 'bun-rolls') continue;
    const count = Math.max(0, Math.round(Number(raw) || 0));
    const asset = TRAY_ITEM_ASSETS[sid];
    if (!asset) continue;
    for (let i = 0; i < Math.min(count, 3); i += 1) {
      frontSideEntries.push({
        key: `sd-${sid}-${i}`,
        targetKind: 'side',
        itemId: sid,
        src: asset.src,
        baseWidthPct: sid === 'mozzarella-sticks' ? 21 : 15,
      });
    }
  }

  // Front-rim glossy sauce dips
  const dipEntries = [];
  const dipsCatalog = cfg?.dips || [];
  for (const [did, raw] of Object.entries(s.dips || {})) {
    const count = Math.max(0, Math.round(Number(raw) || 0));
    const meta = dipsCatalog.find((d) => d.id === did) || { id: did, nameAr: did, color: '#F26A24' };
    for (let i = 0; i < Math.min(count, 4); i += 1) {
      dipEntries.push({
        key: `dp-${did}-${i}`,
        targetKind: 'dip',
        itemId: did,
        color: meta.color || '#F26A24',
        flecks: meta.flecks || null,
        nameAr: meta.nameAr,
      });
    }
  }

  // Smooth density auto-scale so crowded family feasts stay neatly inside the aluminum rim
  const totalVisualItems =
    backLeftEntries.length +
    centerHeroEntries.length +
    friesEntries.length +
    frontSideEntries.length;
  const densityScale =
    totalVisualItems >= 9
      ? 0.8
      : totalVisualItems >= 7
      ? 0.86
      : totalVisualItems >= 5
      ? 0.92
      : totalVisualItems <= 2
      ? 1.08
      : 1;

  const hasFrontItems = friesEntries.length > 0 || frontSideEntries.length > 0 || dipEntries.length > 0;
  const hasBackLeft = backLeftEntries.length > 0;

  // 1. Place Back-Left Sandwiches / Wraps / Rolls
  if (backLeftEntries.length) {
    const maxX = drinkEntries.length ? 60 : 68;
    const xs = distributeX(backLeftEntries.length, 24, backLeftEntries.length === 1 ? 34 : maxX);
    backLeftEntries.forEach((e, i) => {
      items.push({
        ...e,
        xPct: xs[i],
        yPct: 28 + (i % 2) * 3.5,
        widthPct: Number((e.baseWidthPct * densityScale).toFixed(1)),
        zIndex: 14 + i,
        rotDeg: i % 2 === 0 ? -3 : 3,
      });
    });
  }

  // 2. Place Back-Right Standing Drinks neatly inside back-right corner (never clipped at top)
  if (drinkEntries.length) {
    const minX = drinkEntries.length >= 3 ? 68 : drinkEntries.length === 2 ? 75 : 83;
    const xs = distributeX(drinkEntries.length, minX, 86);
    drinkEntries.forEach((e, i) => {
      items.push({
        ...e,
        xPct: xs[i],
        yPct: 29 + (i % 2) * 4,
        widthPct: Number((e.baseWidthPct * Math.min(0.94, densityScale)).toFixed(1)),
        zIndex: 13 + i,
        rotDeg: 0,
      });
    });
  }

  // 3. Place Center Hero (Broasted, Tenders, Wings, Iraqi Rizo Bowls)
  if (centerHeroEntries.length) {
    const n = centerHeroEntries.length;
    const baseY = hasFrontItems ? (hasBackLeft ? 46 : 43) : hasBackLeft ? 54 : 50;
    const maxRight = drinkEntries.length && !hasBackLeft ? 74 : 76;

    if (n <= 3) {
      const minX = n === 1 ? 50 : n === 2 ? 34 : 25;
      const maxX = n === 1 ? 50 : n === 2 ? 66 : maxRight;
      const xs = distributeX(n, minX, maxX);
      centerHeroEntries.forEach((e, i) => {
        const yOff = n === 3 && i === 1 ? 4 : i % 2 === 1 ? 2.5 : -1;
        items.push({
          ...e,
          xPct: xs[i],
          yPct: baseY + yOff,
          widthPct: Number((e.baseWidthPct * (n === 1 && !hasFrontItems ? 1.18 : densityScale)).toFixed(1)),
          zIndex: 24 + Math.round(yOff) + i,
          rotDeg: (i - Math.floor(n / 2)) * 2.5,
        });
      });
    } else {
      // Two neat staggered perspective rows inside the hero pan area
      const topRowCount = Math.ceil(n / 2);
      const botRowCount = n - topRowCount;
      const topXs = distributeX(topRowCount, 24, 74);
      const botXs = distributeX(botRowCount, 28, 72);
      centerHeroEntries.forEach((e, i) => {
        const isTop = i < topRowCount;
        const rowIdx = isTop ? i : i - topRowCount;
        items.push({
          ...e,
          xPct: isTop ? topXs[rowIdx] : botXs[rowIdx],
          yPct: isTop ? baseY - 6 : baseY + 6,
          widthPct: Number((e.baseWidthPct * densityScale * 0.94).toFixed(1)),
          zIndex: isTop ? 22 + rowIdx : 30 + rowIdx,
          rotDeg: rowIdx % 2 === 0 ? -2 : 2,
        });
      });
    }
  }

  // 4. Place Front-Left / Center Fries Mounds
  if (friesEntries.length) {
    const hasRightSides = frontSideEntries.length > 0;
    const minX = 24;
    const maxX = hasRightSides ? 57 : friesEntries.length === 1 ? 46 : 70;
    const xs = distributeX(friesEntries.length, minX, maxX);
    friesEntries.forEach((e, i) => {
      items.push({
        ...e,
        xPct: friesEntries.length === 1 && !hasRightSides ? 42 : xs[i],
        yPct: 66 + (i % 2) * 3,
        widthPct: Number((e.baseWidthPct * densityScale).toFixed(1)),
        zIndex: 40 + i,
        rotDeg: i % 2 === 0 ? -2 : 2,
      });
    });
  }

  // 5. Place Front-Right Sides (Coleslaw, Garlic Toum, Mozzarella Sticks)
  if (frontSideEntries.length) {
    const minX = friesEntries.length ? 68 : 56;
    const xs = distributeX(frontSideEntries.length, minX, 82);
    frontSideEntries.forEach((e, i) => {
      items.push({
        ...e,
        xPct: frontSideEntries.length === 1 ? 76 : xs[i],
        yPct: 66 + (i % 2) * 4,
        widthPct: Number((e.baseWidthPct * Math.min(1, densityScale + 0.04)).toFixed(1)),
        zIndex: 47 + i,
        rotDeg: 0,
      });
    });
  }

  // 6. Place Front-Rim Glossy Sauce Ramekin Dips
  if (dipEntries.length) {
    const span = Math.min(54, dipEntries.length * 10);
    const minX = 50 - span / 2;
    const maxX = 50 + span / 2;
    const xs = distributeX(dipEntries.length, minX, maxX);
    dipEntries.forEach((e, i) => {
      items.push({
        ...e,
        xPct: xs[i],
        yPct: 80.5 + (i % 2) * 1.2,
        widthPct: 9.2,
        zIndex: 56 + i,
        rotDeg: 0,
      });
    });
  }

  return items;
}
