import crypto from 'node:crypto';
import {
  DEFAULT_BURGER_BUILDER_CONFIG,
  DEFAULT_DISTANCE_TIERS,
  DEFAULT_MODIFIER_GROUPS,
  DEFAULT_PIZZA_BUILDER_CONFIG,
  DEFAULT_TRAY_BUILDER_CONFIG,
  INITIAL_PLATFORM_CONFIG,
  INITIAL_STORE,
  PLAN_CATALOG,
  PLAN_FEATURES,
} from './seed.mjs';

export const VALID_THEMES = ['clean', 'joeburger', 'twoguys', 'stage'];
export const VALID_STAGE_PALETTES = ['red', 'burgundy', 'forest', 'obsidian', 'custom'];
export const VALID_PLANS = ['dhiyafa', 'azeema', 'diwan', 'signature'];
export const VALID_BILLING_CYCLES = ['monthly', 'annual', 'lifetime'];
export const VALID_STATUSES = ['new', 'preparing', 'ready', 'completed', 'cancelled'];
export const VALID_LOYALTY_REWARDS = ['free_delivery', 'fixed_discount', 'free_item'];
export const VALID_WHATSAPP_MODES = ['manual', 'ultramsg', 'cloud_api', 'webhook'];
export const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;
export const SLUG_RE = /^[a-z0-9-]{2,32}$/;

const SECRET_KEY =
  process.env.ADMIN_SECRET ||
  process.env.DATABASE_URL ||
  'maazab-ms-group-signing-secret-2026';

export const BAGHDAD_NEIGHBORHOODS = [
  { nameAr: 'المنصور', side: 'الكرخ', lat: 33.3152, lng: 44.3468 },
  { nameAr: 'الحارثية', side: 'الكرخ', lat: 33.3065, lng: 44.3555 },
  { nameAr: 'اليرموك', side: 'الكرخ', lat: 33.3016, lng: 44.3397 },
  { nameAr: 'القادسية', side: 'الكرخ', lat: 33.2932, lng: 44.3558 },
  { nameAr: 'حي الجامعة', side: 'الكرخ', lat: 33.3219, lng: 44.3247 },
  { nameAr: 'الخضراء', side: 'الكرخ', lat: 33.3175, lng: 44.3075 },
  { nameAr: 'العامرية', side: 'الكرخ', lat: 33.3036, lng: 44.2947 },
  { nameAr: 'الغزالية', side: 'الكرخ', lat: 33.3418, lng: 44.2874 },
  { nameAr: 'العدل', side: 'الكرخ', lat: 33.3379, lng: 44.3168 },
  { nameAr: 'حي حطين', side: 'الكرخ', lat: 33.3049, lng: 44.3162 },
  { nameAr: 'السيدية', side: 'الكرخ', lat: 33.2598, lng: 44.3612 },
  { nameAr: 'الدورة', side: 'الكرخ', lat: 33.2389, lng: 44.3917 },
  { nameAr: 'البياع', side: 'الكرخ', lat: 33.2665, lng: 44.3372 },
  { nameAr: 'حي الجهاد', side: 'الكرخ', lat: 33.2797, lng: 44.2981 },
  { nameAr: 'الإسكان', side: 'الكرخ', lat: 33.3363, lng: 44.3422 },
  { nameAr: 'الكاظمية', side: 'الكرخ', lat: 33.3792, lng: 44.3396 },
  { nameAr: 'العطيفية', side: 'الكرخ', lat: 33.3563, lng: 44.3614 },
  { nameAr: 'الصالحية / شارع حيفا', side: 'الكرخ', lat: 33.3323, lng: 44.3901 },
  { nameAr: 'الكرادة', side: 'الرصافة', lat: 33.2985, lng: 44.4328 },
  { nameAr: 'الجادرية', side: 'الرصافة', lat: 33.2804, lng: 44.3935 },
  { nameAr: 'عرصات الهندية', side: 'الرصافة', lat: 33.2974, lng: 44.4426 },
  { nameAr: 'زيونة', side: 'الرصافة', lat: 33.3266, lng: 44.4557 },
  { nameAr: 'شارع فلسطين', side: 'الرصافة', lat: 33.3474, lng: 44.4163 },
  { nameAr: 'الأعظمية', side: 'الرصافة', lat: 33.3712, lng: 44.3646 },
  { nameAr: 'الوزيرية', side: 'الرصافة', lat: 33.3578, lng: 44.3827 },
  { nameAr: 'القاهرة', side: 'الرصافة', lat: 33.3752, lng: 44.4052 },
  { nameAr: 'البنوك', side: 'الرصافة', lat: 33.3853, lng: 44.4176 },
  { nameAr: 'الشعب', side: 'الرصافة', lat: 33.4018, lng: 44.4158 },
  { nameAr: 'الغدير', side: 'الرصافة', lat: 33.3145, lng: 44.4573 },
  { nameAr: 'بغداد الجديدة', side: 'الرصافة', lat: 33.3075, lng: 44.4774 },
  { nameAr: 'البلديات', side: 'الرصافة', lat: 33.3375, lng: 44.4796 },
  { nameAr: 'الزعفرانية', side: 'الرصافة', lat: 33.2498, lng: 44.4771 },
  { nameAr: 'الحرية', side: 'الكرخ', lat: 33.3476, lng: 44.3249 },
  { nameAr: 'الشعلة', side: 'الكرخ', lat: 33.3682, lng: 44.2874 },
  { nameAr: 'حي العامل', side: 'الكرخ', lat: 33.2856, lng: 44.3238 },
  { nameAr: 'المشتل', side: 'الرصافة', lat: 33.3147, lng: 44.4961 },
  { nameAr: 'حي أور', side: 'الرصافة', lat: 33.3858, lng: 44.4426 },
];

export function hashSecret(plain) {
  return crypto
    .createHash('sha256')
    .update(`maazab-salt-v1:${String(plain || '')}`)
    .digest('hex');
}

export function sha256Hex(val) {
  return crypto.createHash('sha256').update(String(val || '')).digest('hex');
}

export function signSessionToken(payload) {
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SECRET_KEY).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function verifySessionToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expected = crypto.createHmac('sha256', SECRET_KEY).update(body).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (data.exp && Date.now() > data.exp) return null;
    return data;
  } catch {
    return null;
  }
}

export function parseCookies(req) {
  const header = req.headers?.cookie || '';
  const map = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) {
      try {
        map[k] = decodeURIComponent(v);
      } catch {
        map[k] = v;
      }
    }
  }
  return map;
}

export function isSecureRequest(req) {
  return (
    process.env.NODE_ENV === 'production' ||
    req.headers?.['x-forwarded-proto'] === 'https'
  );
}

export function buildSessionCookie(name, value, maxAgeSec, secure) {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSec}`,
  ];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

export function getSuperSession(req) {
  const cookies = parseCookies(req);
  const payload = verifySessionToken(cookies.maazab_super);
  if (!payload || payload.role !== 'super') {
    return { authenticated: false, staffRole: null, staffName: null, username: null };
  }
  const staffRole = ['owner', 'sales', 'support'].includes(payload.staffRole) ? payload.staffRole : 'owner';
  return {
    authenticated: true,
    staffRole,
    staffName: String(payload.staffName || 'المالك (MS Group)'),
    username: String(payload.username || 'owner'),
  };
}

export function isSuperAuthenticated(req) {
  return getSuperSession(req).authenticated;
}

export function isTenantAdminAuthenticated(req, slug) {
  if (isSuperAuthenticated(req)) return true;
  const cookies = parseCookies(req);
  const token = cookies[`maazab_admin_${slug}`] || cookies.maazab_admin;
  const payload = verifySessionToken(token);
  return Boolean(payload && payload.role === 'tenant' && payload.slug === slug);
}

export function isSafeImageRef(val, maxLen) {
  if (typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (!trimmed || trimmed.length > maxLen) return false;
  return (
    trimmed.startsWith('/images/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('data:image/')
  );
}

export function toAsciiDigits(str) {
  return String(str || '')
    .replace(/[٠-٩]/g, (ch) => String(ch.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (ch) => String(ch.charCodeAt(0) - 0x06f0));
}

export function normalizeIraqiPhone(raw) {
  let d = toAsciiDigits(raw).replace(/\D/g, '');
  if (d.startsWith('00964')) d = `0${d.slice(5)}`;
  else if (d.startsWith('964')) d = `0${d.slice(3)}`;
  else if (d.length === 10 && d.startsWith('7')) d = `0${d}`;
  return d;
}

export function isValidIraqiMobile(raw) {
  return /^07[3-9]\d{8}$/.test(normalizeIraqiPhone(raw));
}

export function toIntlIraqiPhone(raw) {
  const local = normalizeIraqiPhone(raw);
  if (local.startsWith('0')) return `964${local.slice(1)}`;
  return local;
}

export const OVERRIDABLE_BOOLEAN_FEATURES = [
  'mapPicker',
  'distancePricing',
  'pixels',
  'capi',
  'advancedModifiers',
  'burgerBuilder',
  'pizzaBuilder',
  'trayBuilder',
  'promoCodes',
  'loyalty',
  'qrPager',
  'proximityMarketing',
  'whatsappAutomation',
  'thermalPrint',
  'customDomain',
  'customerCsvExport',
  'hidePlatformBadge',
];

export function getActivePlansCatalog(platform) {
  if (Array.isArray(platform?.plansCatalog) && platform.plansCatalog.length === PLAN_CATALOG.length) {
    return PLAN_CATALOG.map((def) => {
      const ov = platform.plansCatalog.find((p) => p && p.id === def.id);
      if (!ov) return def;
      return {
        ...def,
        nameAr: String(ov.nameAr || def.nameAr).trim() || def.nameAr,
        taglineAr: String(ov.taglineAr || def.taglineAr).trim() || def.taglineAr,
        badgeAr: String(ov.badgeAr ?? def.badgeAr).trim(),
        popular: ov.popular !== undefined ? Boolean(ov.popular) : def.popular,
        monthlyPrice: def.oneTime ? null : Math.max(0, Math.round(Number(ov.monthlyPrice ?? def.monthlyPrice) || 0)),
        annualPrice: def.oneTime ? null : Math.max(0, Math.round(Number(ov.annualPrice ?? def.annualPrice) || 0)),
        annualSavings: def.oneTime
          ? null
          : Math.max(0, Math.round(Number(ov.annualSavings ?? def.annualSavings) || 0)),
        highlightsAr:
          Array.isArray(ov.highlightsAr) && ov.highlightsAr.length
            ? ov.highlightsAr.map((h) => String(h || '').trim()).filter(Boolean).slice(0, 8)
            : def.highlightsAr,
        features: {
          ...def.features,
          ...(ov.features && typeof ov.features === 'object' ? ov.features : {}),
        },
      };
    });
  }
  return PLAN_CATALOG;
}

export function getTenantFeatures(planId) {
  return PLAN_FEATURES[planId] || PLAN_FEATURES.dhiyafa;
}

export function resolveEffectiveFeatures(tenantMeta, platform = null) {
  const planId = tenantMeta?.plan || 'dhiyafa';
  const catalog = getActivePlansCatalog(platform);
  const planObj = catalog.find((p) => p.id === planId);
  const base = { ...(planObj?.features || PLAN_FEATURES[planId] || PLAN_FEATURES.dhiyafa) };
  const overrides = tenantMeta?.featureOverrides;
  if (overrides && typeof overrides === 'object') {
    for (const key of OVERRIDABLE_BOOLEAN_FEATURES) {
      if (typeof overrides[key] === 'boolean') base[key] = overrides[key];
    }
    if (overrides.maxBranches !== undefined && Number.isFinite(Number(overrides.maxBranches))) {
      base.maxBranches = Math.max(1, Math.min(25, Math.round(Number(overrides.maxBranches))));
    }
  }
  return base;
}

export function evaluateTenantLifecycle(tenantMeta, platform = null) {
  if (!tenantMeta) {
    return {
      lifecycleState: 'suspended',
      labelAr: 'موقوف',
      daysRemaining: 0,
      graceDaysRemaining: 0,
      gracePeriodDays: 0,
      ordersBlocked: true,
    };
  }
  if (tenantMeta.status === 'suspended') {
    return {
      lifecycleState: 'suspended',
      labelAr: 'موقوف يدوياً',
      daysRemaining: 0,
      graceDaysRemaining: 0,
      gracePeriodDays: 0,
      ordersBlocked: true,
    };
  }
  const isTrial = Boolean(tenantMeta.isTrial);
  if (!isTrial && (tenantMeta.billingCycle === 'lifetime' || tenantMeta.plan === 'signature')) {
    return {
      lifecycleState: 'lifetime',
      labelAr: 'تملّك دائم',
      daysRemaining: null,
      graceDaysRemaining: 0,
      gracePeriodDays: 0,
      ordersBlocked: false,
    };
  }
  if (!tenantMeta.expiresAt) {
    return {
      lifecycleState: isTrial ? 'trial_active' : 'active',
      labelAr: isTrial ? 'تجريبي فعّال' : 'فعّال',
      daysRemaining: null,
      graceDaysRemaining: 0,
      gracePeriodDays: 0,
      ordersBlocked: false,
    };
  }

  const now = Date.now();
  const expiresMs = new Date(tenantMeta.expiresAt).getTime();
  const gracePeriodDays = isTrial
    ? 0
    : Math.max(
        0,
        Math.min(30, Math.round(Number(platform?.gracePeriodDays ?? INITIAL_PLATFORM_CONFIG.gracePeriodDays ?? 3)))
      );
  const graceEndMs = expiresMs + gracePeriodDays * 86400 * 1000;

  if (now <= expiresMs) {
    const daysRemaining = Math.max(1, Math.ceil((expiresMs - now) / (86400 * 1000)));
    if (isTrial) {
      return {
        lifecycleState: 'trial_active',
        labelAr: `تجريبي · باقي ${daysRemaining} يوم`,
        daysRemaining,
        graceDaysRemaining: 0,
        gracePeriodDays: 0,
        ordersBlocked: false,
      };
    }
    if (daysRemaining <= 5) {
      return {
        lifecycleState: 'expiring_soon',
        labelAr: `ينتهي خلال ${daysRemaining} يوم`,
        daysRemaining,
        graceDaysRemaining: 0,
        gracePeriodDays,
        ordersBlocked: false,
      };
    }
    return {
      lifecycleState: 'active',
      labelAr: 'فعّال',
      daysRemaining,
      graceDaysRemaining: 0,
      gracePeriodDays,
      ordersBlocked: false,
    };
  }

  const daysPast = Math.floor((now - expiresMs) / (86400 * 1000));
  if (isTrial) {
    return {
      lifecycleState: 'trial_expired',
      labelAr: 'انتهت التجربة',
      daysRemaining: -Math.max(1, daysPast),
      graceDaysRemaining: 0,
      gracePeriodDays: 0,
      ordersBlocked: true,
    };
  }
  if (gracePeriodDays > 0 && now <= graceEndMs) {
    const graceDaysRemaining = Math.max(1, Math.ceil((graceEndMs - now) / (86400 * 1000)));
    return {
      lifecycleState: 'grace_period',
      labelAr: `فترة سماح · باقي ${graceDaysRemaining} يوم`,
      daysRemaining: -Math.max(1, daysPast),
      graceDaysRemaining,
      gracePeriodDays,
      ordersBlocked: false,
    };
  }
  return {
    lifecycleState: 'expired',
    labelAr: 'منتهي الاشتراك',
    daysRemaining: -Math.max(1, daysPast),
    graceDaysRemaining: 0,
    gracePeriodDays,
    ordersBlocked: true,
  };
}

export function isTenantExpired(tenantMeta, platform = null) {
  return evaluateTenantLifecycle(tenantMeta, platform).ordersBlocked;
}

export function computeActiveBroadcastForTenant(tenantMeta, platform) {
  const b = platform?.broadcastBanner;
  if (!b || !b.enabled || !String(b.titleAr || '').trim()) return null;
  const target = b.targetPlan || 'all';
  if (target !== 'all' && target !== tenantMeta?.plan) return null;
  return {
    id: b.updatedAt || 'broadcast-1',
    titleAr: String(b.titleAr || '').trim(),
    bodyAr: String(b.bodyAr || '').trim(),
    ctaLabelAr: String(b.ctaLabelAr || '').trim(),
    ctaWhatsappText: String(b.ctaWhatsappText || '').trim(),
    targetPlan: target,
    updatedAt: b.updatedAt || null,
  };
}

export function sanitizePublicPlatform(platform) {
  const p = normalizePlatformConfig(platform);
  return {
    nameAr: p.nameAr,
    nameEn: p.nameEn,
    parentBrand: p.parentBrand,
    tagline: p.tagline,
    salesPhone: p.salesPhone,
    salesWhatsapp: p.salesWhatsapp,
    posHardwarePrice: Number(p.posHardwarePrice || 250000),
    gracePeriodDays: Number(p.gracePeriodDays ?? 3),
  };
}

export function normalizeBurgerBuilderConfig(raw) {
  const def = structuredClone(DEFAULT_BURGER_BUILDER_CONFIG);
  if (!raw || typeof raw !== 'object') return def;

  const mergeList = (defaults, incoming) => {
    if (!Array.isArray(incoming) || !incoming.length) return defaults;
    return defaults.map((d) => {
      const match = incoming.find((x) => x && x.id === d.id);
      if (!match) return d;
      return {
        ...d,
        nameAr: String(match.nameAr || d.nameAr).trim() || d.nameAr,
        price: Math.max(0, Math.min(50000, Math.round(Number(match.price ?? d.price) || 0))),
        calories: Math.max(0, Math.min(2000, Math.round(Number(match.calories ?? d.calories) || 0))),
        available: match.available !== false,
      };
    });
  };

  return {
    enabled: raw.enabled !== false,
    titleAr: String(raw.titleAr || def.titleAr).trim().slice(0, 60) || def.titleAr,
    subtitleAr: String(raw.subtitleAr || def.subtitleAr).trim().slice(0, 120) || def.subtitleAr,
    basePrice: Math.max(0, Math.min(25000, Math.round(Number(raw.basePrice ?? def.basePrice) || 0))),
    baseCalories: Math.max(0, Math.min(1000, Math.round(Number(raw.baseCalories ?? def.baseCalories) || 210))),
    minProteins: Math.max(1, Math.min(3, Math.round(Number(raw.minProteins ?? def.minProteins) || 1))),
    maxProteins: Math.max(1, Math.min(8, Math.round(Number(raw.maxProteins ?? def.maxProteins) || 5))),
    maxCheeses: Math.max(0, Math.min(6, Math.round(Number(raw.maxCheeses ?? def.maxCheeses) || 4))),
    maxSauces: Math.max(0, Math.min(8, Math.round(Number(raw.maxSauces ?? def.maxSauces) || 4))),
    comboPrice: Math.max(0, Math.min(25000, Math.round(Number(raw.comboPrice ?? def.comboPrice) || 0))),
    comboCalories: Math.max(0, Math.min(1500, Math.round(Number(raw.comboCalories ?? def.comboCalories) || 420))),
    buns: mergeList(def.buns, raw.buns),
    proteins: mergeList(def.proteins, raw.proteins),
    cheeses: mergeList(def.cheeses, raw.cheeses),
    toppings: mergeList(def.toppings, raw.toppings),
    sauces: mergeList(def.sauces, raw.sauces),
    presets: Array.isArray(raw.presets) && raw.presets.length ? raw.presets : def.presets,
  };
}

export function evaluateCustomBurger(spec, builderConfig) {
  const cfg = normalizeBurgerBuilderConfig(builderConfig);
  if (!cfg.enabled) {
    return { valid: false, error: 'ميزة «اصنع برجرك بنفسك» غير مفعّلة حالياً' };
  }
  if (!spec || typeof spec !== 'object') {
    return { valid: false, error: 'بيانات البرجر المخصّص غير مكتملة' };
  }

  const bun = cfg.buns.find((b) => b.id === spec.bunId && b.available !== false) || cfg.buns.find((b) => b.available !== false);
  if (!bun) return { valid: false, error: 'لا يوجد نوع خبز متوفر حالياً' };

  const proteinCounts = spec.proteins && typeof spec.proteins === 'object' ? spec.proteins : {};
  const cheeseCounts = spec.cheeses && typeof spec.cheeses === 'object' ? spec.cheeses : {};
  const toppingIds = Array.isArray(spec.toppings) ? [...new Set(spec.toppings)] : [];
  const sauceIds = Array.isArray(spec.sauces) ? [...new Set(spec.sauces)] : [];
  const isComboMeal = Boolean(spec.isComboMeal);
  const customName = String(spec.customName || '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, 28);

  let totalProteins = 0;
  let unitPrice = cfg.basePrice + Number(bun.price || 0);
  let totalCalories = Number(bun.calories ?? cfg.baseCalories);
  let layerCount = 0;
  const modifiers = [];
  const addons = [];

  modifiers.push({
    groupId: 'builder-bun',
    optionId: bun.id,
    nameAr: bun.nameAr,
    price: Number(bun.price || 0),
  });

  for (const [pid, rawCount] of Object.entries(proteinCounts)) {
    const count = Math.max(0, Math.round(Number(rawCount) || 0));
    if (count <= 0) continue;
    const opt = cfg.proteins.find((p) => p.id === pid);
    if (!opt || opt.available === false) {
      return { valid: false, error: `المكوّن "${opt?.nameAr || pid}" غير متوفر حالياً` };
    }
    totalProteins += count;
    unitPrice += Number(opt.price || 0) * count;
    totalCalories += Number(opt.calories || 0) * count;
    layerCount += count;
    modifiers.push({
      groupId: 'builder-protein',
      optionId: opt.id,
      nameAr: count > 1 ? `${count}× ${opt.nameAr}` : opt.nameAr,
      price: Number(opt.price || 0) * count,
    });
  }

  if (totalProteins < cfg.minProteins) {
    return { valid: false, error: 'يرجى اختيار شريحة لحم أو دجاج واحدة على الأقل' };
  }
  if (totalProteins > cfg.maxProteins) {
    return { valid: false, error: `الحد الأقصى للبروتين هو ${cfg.maxProteins} قطع` };
  }

  let totalCheeses = 0;
  for (const [cid, rawCount] of Object.entries(cheeseCounts)) {
    const count = Math.max(0, Math.round(Number(rawCount) || 0));
    if (count <= 0) continue;
    const opt = cfg.cheeses.find((c) => c.id === cid);
    if (!opt || opt.available === false) {
      return { valid: false, error: `الجبن "${opt?.nameAr || cid}" غير متوفر حالياً` };
    }
    totalCheeses += count;
    unitPrice += Number(opt.price || 0) * count;
    totalCalories += Number(opt.calories || 0) * count;
    layerCount += count;
    modifiers.push({
      groupId: 'builder-cheese',
      optionId: opt.id,
      nameAr: count > 1 ? `${count}× ${opt.nameAr}` : opt.nameAr,
      price: Number(opt.price || 0) * count,
    });
  }
  if (totalCheeses > cfg.maxCheeses) {
    return { valid: false, error: `الحد الأقصى للجبن هو ${cfg.maxCheeses} شرائح` };
  }

  for (const tid of toppingIds) {
    const opt = cfg.toppings.find((t) => t.id === tid);
    if (!opt || opt.available === false) {
      return { valid: false, error: `الإضافة "${opt?.nameAr || tid}" غير متوفرة حالياً` };
    }
    unitPrice += Number(opt.price || 0);
    totalCalories += Number(opt.calories || 0);
    layerCount += 1;
    addons.push({ id: opt.id, nameAr: opt.nameAr, price: Number(opt.price || 0) });
  }

  if (sauceIds.length > cfg.maxSauces) {
    return { valid: false, error: `الحد الأقصى للصوصات هو ${cfg.maxSauces} صوصات` };
  }
  for (const sid of sauceIds) {
    const opt = cfg.sauces.find((s) => s.id === sid);
    if (!opt || opt.available === false) {
      return { valid: false, error: `الصوص "${opt?.nameAr || sid}" غير متوفر حالياً` };
    }
    unitPrice += Number(opt.price || 0);
    totalCalories += Number(opt.calories || 0);
    layerCount += 1;
    addons.push({ id: opt.id, nameAr: opt.nameAr, price: Number(opt.price || 0) });
  }

  if (isComboMeal) {
    unitPrice += cfg.comboPrice;
    totalCalories += cfg.comboCalories;
    modifiers.push({
      groupId: 'builder-combo',
      optionId: 'combo-meal',
      nameAr: 'وجبة كاملة (فنكر + مشروب بارد)',
      price: cfg.comboPrice,
    });
  }

  const titleAr = customName ? `برجر مخصّص («${customName}»)` : 'برجر مخصّص (اصنع برجرك)';

  return {
    valid: true,
    unitPrice,
    totalCalories,
    layerCount,
    customName,
    titleAr,
    modifiers,
    addons,
  };
}

const VALID_PIZZA_PLACEMENTS = ['full', 'right', 'left', 'double'];
const PIZZA_PLACEMENT_LABELS = {
  full: 'كاملة',
  right: 'نص يمين',
  left: 'نص يسار',
  double: 'دبل 2×',
};

function roundTo250(val) {
  return Math.max(0, Math.round((Number(val) || 0) / 250) * 250);
}

export function normalizePizzaBuilderConfig(raw) {
  const def = structuredClone(DEFAULT_PIZZA_BUILDER_CONFIG);
  if (!raw || typeof raw !== 'object') return def;

  const mergeList = (defaults, incoming, priceKey = 'price') => {
    if (!Array.isArray(incoming) || !incoming.length) return defaults;
    const byId = new Map(incoming.map((x) => [x?.id, x]));
    return defaults.map((d) => {
      const m = byId.get(d.id);
      if (!m) return d;
      return {
        ...d,
        nameAr: typeof m.nameAr === 'string' && m.nameAr.trim() ? m.nameAr.trim() : d.nameAr,
        [priceKey]:
          m[priceKey] !== undefined && Number.isFinite(Number(m[priceKey]))
            ? Math.max(0, Math.round(Number(m[priceKey])))
            : d[priceKey],
        calories:
          m.calories !== undefined && Number.isFinite(Number(m.calories))
            ? Math.round(Number(m.calories))
            : d.calories,
        available: m.available !== false,
      };
    });
  };

  return {
    enabled: raw.enabled === true,
    titleAr: typeof raw.titleAr === 'string' && raw.titleAr.trim() ? raw.titleAr.trim() : def.titleAr,
    subtitleAr:
      typeof raw.subtitleAr === 'string' && raw.subtitleAr.trim() ? raw.subtitleAr.trim() : def.subtitleAr,
    maxToppings: Math.max(2, Math.min(12, Math.round(Number(raw.maxToppings ?? def.maxToppings)))),
    extraCheesePrice: Math.max(0, Math.round(Number(raw.extraCheesePrice ?? def.extraCheesePrice))),
    extraCheeseCalories: Math.max(0, Math.round(Number(raw.extraCheeseCalories ?? def.extraCheeseCalories))),
    comboPrice: Math.max(0, Math.round(Number(raw.comboPrice ?? def.comboPrice))),
    comboCalories: Math.max(0, Math.round(Number(raw.comboCalories ?? def.comboCalories))),
    sizes: mergeList(def.sizes, raw.sizes, 'basePrice'),
    crusts: mergeList(def.crusts, raw.crusts),
    baseSauces: mergeList(def.baseSauces, raw.baseSauces),
    toppings: mergeList(def.toppings, raw.toppings),
    drizzles: mergeList(def.drizzles, raw.drizzles),
    presets: Array.isArray(raw.presets) && raw.presets.length ? raw.presets : def.presets,
  };
}

export function evaluateCustomPizza(spec, pizzaConfig) {
  const cfg = normalizePizzaBuilderConfig(pizzaConfig);
  if (!cfg.enabled) {
    return { valid: false, error: 'ميزة «اصنع بيتزتك عالحطب» غير مفعّلة حالياً' };
  }
  if (!spec || typeof spec !== 'object') {
    return { valid: false, error: 'بيانات البيتزا المخصّصة غير مكتملة' };
  }

  const size =
    cfg.sizes.find((s) => s.id === spec.sizeId && s.available !== false) ||
    cfg.sizes.find((s) => s.available !== false);
  if (!size) return { valid: false, error: 'لا يوجد حجم بيتزا متوفر حالياً' };

  const crust =
    cfg.crusts.find((c) => c.id === spec.crustId && c.available !== false) ||
    cfg.crusts.find((c) => c.available !== false);
  if (!crust) return { valid: false, error: 'لا توجد عجينة متوفرة حالياً' };

  const baseSauce =
    cfg.baseSauces.find((s) => s.id === spec.baseSauceId && s.available !== false) ||
    cfg.baseSauces.find((s) => s.available !== false);
  if (!baseSauce) return { valid: false, error: 'لا يوجد صوص أساس متوفر حالياً' };

  const sizeMult = Number(size.toppingMultiplier || 1);
  let unitPrice = Number(size.basePrice || 11000) + Number(crust.price || 0) + Number(baseSauce.price || 0);
  let totalCalories = Number(size.calories || 760) + Number(crust.calories || 0) + Number(baseSauce.calories || 0);

  const modifiers = [
    { groupId: 'pizza-size', optionId: size.id, nameAr: size.nameAr, price: 0 },
  ];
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
  }

  const addons = [];
  const rawToppings = spec.toppings && typeof spec.toppings === 'object' ? spec.toppings : {};
  let toppingCount = 0;

  for (const [tid, rawPlacement] of Object.entries(rawToppings)) {
    if (!rawPlacement || rawPlacement === 'none') continue;
    const placement = VALID_PIZZA_PLACEMENTS.includes(rawPlacement) ? rawPlacement : 'full';
    const opt = cfg.toppings.find((t) => t.id === tid);
    if (!opt || opt.available === false) {
      return { valid: false, error: `الإضافة "${opt?.nameAr || tid}" غير متوفرة حالياً` };
    }
    toppingCount += 1;
    const pMult = placement === 'right' || placement === 'left' ? 0.5 : placement === 'double' ? 1.75 : 1;
    const price = roundTo250(Number(opt.price || 0) * sizeMult * pMult);
    const cals = Math.round(Number(opt.calories || 0) * sizeMult * pMult);
    unitPrice += price;
    totalCalories += cals;
    const label =
      placement === 'full' ? opt.nameAr : `${opt.nameAr} (${PIZZA_PLACEMENT_LABELS[placement]})`;
    addons.push({ id: `${opt.id}:${placement}`, nameAr: label, price });
  }

  if (toppingCount > cfg.maxToppings) {
    return { valid: false, error: `الحد الأقصى لإضافات البيتزا هو ${cfg.maxToppings}` };
  }

  const drizzleIds = Array.isArray(spec.drizzles) ? [...new Set(spec.drizzles)] : [];
  for (const did of drizzleIds) {
    const opt = cfg.drizzles.find((d) => d.id === did);
    if (!opt || opt.available === false) {
      return { valid: false, error: `الرشّة "${opt?.nameAr || did}" غير متوفرة حالياً` };
    }
    unitPrice += Number(opt.price || 0);
    totalCalories += Number(opt.calories || 0);
    addons.push({ id: opt.id, nameAr: opt.nameAr, price: Number(opt.price || 0) });
  }

  if (spec.isComboMeal) {
    unitPrice += Number(cfg.comboPrice || 2500);
    totalCalories += Number(cfg.comboCalories || 380);
    modifiers.push({
      groupId: 'pizza-combo',
      optionId: 'combo-meal',
      nameAr: 'وجبة كاملة (بطاطا مقرمشة + مشروب بارد)',
      price: Number(cfg.comboPrice || 2500),
    });
  }

  const customName = String(spec.customName || '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, 28);
  const titleAr = customName
    ? `بيتزا مخصّصة («${customName}»)`
    : `بيتزا مخصّصة (${size.shortAr || size.nameAr})`;

  return {
    valid: true,
    unitPrice,
    totalCalories,
    toppingCount,
    customName,
    titleAr,
    modifiers,
    addons,
  };
}

export function normalizeTrayBuilderConfig(raw) {
  const def = structuredClone(DEFAULT_TRAY_BUILDER_CONFIG);
  if (!raw || typeof raw !== 'object') return def;

  const mergeList = (defaults, incoming) => {
    if (!Array.isArray(incoming) || !incoming.length) return defaults;
    const byId = new Map(incoming.map((x) => [x?.id, x]));
    return defaults.map((d) => {
      const m = byId.get(d.id);
      if (!m) return d;
      return {
        ...d,
        nameAr: typeof m.nameAr === 'string' && m.nameAr.trim() ? m.nameAr.trim() : d.nameAr,
        price:
          m.price !== undefined && Number.isFinite(Number(m.price))
            ? Math.max(0, Math.min(50000, Math.round(Number(m.price))))
            : d.price,
        calories:
          m.calories !== undefined && Number.isFinite(Number(m.calories))
            ? Math.max(0, Math.round(Number(m.calories)))
            : d.calories,
        available: m.available !== false,
      };
    });
  };

  return {
    enabled: raw.enabled === true,
    titleAr: typeof raw.titleAr === 'string' && raw.titleAr.trim() ? raw.titleAr.trim() : def.titleAr,
    subtitleAr:
      typeof raw.subtitleAr === 'string' && raw.subtitleAr.trim() ? raw.subtitleAr.trim() : def.subtitleAr,
    maxMains: Math.max(1, Math.min(12, Math.round(Number(raw.maxMains ?? def.maxMains)))),
    maxRizos: Math.max(1, Math.min(8, Math.round(Number(raw.maxRizos ?? def.maxRizos)))),
    maxFries: Math.max(1, Math.min(8, Math.round(Number(raw.maxFries ?? def.maxFries)))),
    maxSides: Math.max(1, Math.min(10, Math.round(Number(raw.maxSides ?? def.maxSides)))),
    maxDips: Math.max(1, Math.min(12, Math.round(Number(raw.maxDips ?? def.maxDips)))),
    maxDrinks: Math.max(1, Math.min(10, Math.round(Number(raw.maxDrinks ?? def.maxDrinks)))),
    comboDiscount: Math.max(0, Math.min(10000, Math.round(Number(raw.comboDiscount ?? def.comboDiscount)))),
    chickenItems: mergeList(def.chickenItems, raw.chickenItems),
    flavors: mergeList(def.flavors, raw.flavors),
    heatLevels: mergeList(def.heatLevels, raw.heatLevels),
    rizoItems: mergeList(def.rizoItems, raw.rizoItems),
    friesItems: mergeList(def.friesItems, raw.friesItems),
    loadedToppings: mergeList(def.loadedToppings, raw.loadedToppings),
    sides: mergeList(def.sides, raw.sides),
    dips: mergeList(def.dips, raw.dips),
    drinks: mergeList(def.drinks, raw.drinks),
    presets: Array.isArray(raw.presets) && raw.presets.length ? raw.presets : def.presets,
  };
}

export function evaluateCustomTray(spec, trayConfig) {
  const cfg = normalizeTrayBuilderConfig(trayConfig);
  if (!cfg.enabled) {
    return { valid: false, error: 'ميزة «صمّم صينية الكرسبي والريزو» غير مفعّلة حالياً' };
  }
  if (!spec || typeof spec !== 'object') {
    return { valid: false, error: 'بيانات الصينية المخصّصة غير مكتملة' };
  }

  let subtotal = 0;
  let totalCalories = 0;
  let itemCount = 0;
  const modifiers = [];
  const addons = [];

  // 1. Chicken & Sandwiches batches
  const rawChicken = Array.isArray(spec.chickenBatches) ? spec.chickenBatches : [];
  if (rawChicken.length > cfg.maxMains) {
    return { valid: false, error: `الحد الأقصى لوجبات الدجاج بالصينية هو ${cfg.maxMains}` };
  }
  let chickenCount = 0;
  for (const batch of rawChicken) {
    const opt = cfg.chickenItems.find((x) => x.id === batch?.itemId);
    if (!opt || opt.available === false) {
      return { valid: false, error: `الصنف "${opt?.nameAr || batch?.itemId}" غير متوفر حالياً` };
    }
    chickenCount += 1;
    itemCount += 1;
    let price = Number(opt.price || 0);
    let cals = Number(opt.calories || 0);
    const notes = [];
    if (opt.hasFlavor !== false) {
      const flv = cfg.flavors.find((f) => f.id === batch?.flavorId && f.available !== false);
      if (flv && flv.id !== 'classic') {
        price += Number(flv.price || 0);
        cals += Number(flv.calories || 0);
        notes.push(flv.shortAr || flv.nameAr);
      }
      const heat = cfg.heatLevels.find((h) => h.id === batch?.heatId && h.available !== false);
      if (heat && heat.id !== 'mild') {
        price += Number(heat.price || 0);
        notes.push(heat.shortAr || heat.nameAr);
      }
    }
    subtotal += price;
    totalCalories += cals;
    modifiers.push({
      groupId: 'tray-chicken',
      optionId: `${opt.id}:${batch?.flavorId || 'classic'}:${batch?.heatId || 'mild'}`,
      nameAr: notes.length ? `${opt.nameAr} (${notes.join(' · ')})` : opt.nameAr,
      price,
    });
  }

  // 2. Iraqi Rizo bowls
  const rawRizos = Array.isArray(spec.rizoBatches) ? spec.rizoBatches : [];
  if (rawRizos.length > cfg.maxRizos) {
    return { valid: false, error: `الحد الأقصى لأطباق الريزو هو ${cfg.maxRizos}` };
  }
  let rizoCount = 0;
  for (const batch of rawRizos) {
    const opt = cfg.rizoItems.find((x) => x.id === batch?.itemId);
    if (!opt || opt.available === false) {
      return { valid: false, error: `طبق الريزو "${opt?.nameAr || batch?.itemId}" غير متوفر حالياً` };
    }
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
  }

  if (chickenCount + rizoCount < 1) {
    return { valid: false, error: 'يرجى اختيار قطعة دجاج أو طبق ريزو واحد على الأقل لبناء صينيتك' };
  }

  // 3. Fries & Loaded toppings
  const rawFries = Array.isArray(spec.friesBatches) ? spec.friesBatches : [];
  if (rawFries.length > cfg.maxFries) {
    return { valid: false, error: `الحد الأقصى للفنجر بالصينية هو ${cfg.maxFries}` };
  }
  let friesCount = 0;
  for (const batch of rawFries) {
    const opt = cfg.friesItems.find((x) => x.id === batch?.itemId);
    if (!opt || opt.available === false) {
      return { valid: false, error: `الفنجر "${opt?.nameAr || batch?.itemId}" غير متوفر حالياً` };
    }
    friesCount += 1;
    itemCount += 1;
    let price = Number(opt.price || 0);
    let cals = Number(opt.calories || 0);
    const loadedNames = [];
    const tops = Array.isArray(batch?.toppings) ? [...new Set(batch.toppings)] : [];
    for (const tid of tops) {
      const topOpt = cfg.loadedToppings.find((t) => t.id === tid);
      if (!topOpt || topOpt.available === false) {
        return { valid: false, error: `إضافة الفنجر "${topOpt?.nameAr || tid}" غير متوفرة حالياً` };
      }
      price += Number(topOpt.price || 0);
      cals += Number(topOpt.calories || 0);
      loadedNames.push(topOpt.shortAr || topOpt.nameAr);
    }
    subtotal += price;
    totalCalories += cals;
    addons.push({
      id: `fries:${opt.id}`,
      nameAr: loadedNames.length ? `${opt.nameAr} + ${loadedNames.join(' و')}` : opt.nameAr,
      price,
    });
  }

  // 4. Sides
  let sidesCount = 0;
  for (const [sid, raw] of Object.entries(spec.sides && typeof spec.sides === 'object' ? spec.sides : {})) {
    const count = Math.max(0, Math.round(Number(raw) || 0));
    if (!count) continue;
    const opt = cfg.sides.find((s) => s.id === sid);
    if (!opt || opt.available === false) {
      return { valid: false, error: `المقبل "${opt?.nameAr || sid}" غير متوفر حالياً` };
    }
    sidesCount += count;
    itemCount += count;
    const price = Number(opt.price || 0) * count;
    subtotal += price;
    totalCalories += Number(opt.calories || 0) * count;
    addons.push({ id: `side:${opt.id}`, nameAr: count > 1 ? `${count}× ${opt.nameAr}` : opt.nameAr, price });
  }
  if (sidesCount > cfg.maxSides) {
    return { valid: false, error: `الحد الأقصى للمقبلات هو ${cfg.maxSides}` };
  }

  // 5. Dips
  let dipsCount = 0;
  for (const [did, raw] of Object.entries(spec.dips && typeof spec.dips === 'object' ? spec.dips : {})) {
    const count = Math.max(0, Math.round(Number(raw) || 0));
    if (!count) continue;
    const opt = cfg.dips.find((d) => d.id === did);
    if (!opt || opt.available === false) {
      return { valid: false, error: `الصوص "${opt?.nameAr || did}" غير متوفر حالياً` };
    }
    dipsCount += count;
    itemCount += count;
    const price = Number(opt.price || 0) * count;
    subtotal += price;
    totalCalories += Number(opt.calories || 0) * count;
    addons.push({ id: `dip:${opt.id}`, nameAr: count > 1 ? `${count}× صوص ${opt.nameAr}` : `صوص ${opt.nameAr}`, price });
  }
  if (dipsCount > cfg.maxDips) {
    return { valid: false, error: `الحد الأقصى للصوصات هو ${cfg.maxDips}` };
  }

  // 6. Drinks
  let drinksCount = 0;
  for (const [kid, raw] of Object.entries(spec.drinks && typeof spec.drinks === 'object' ? spec.drinks : {})) {
    const count = Math.max(0, Math.round(Number(raw) || 0));
    if (!count) continue;
    const opt = cfg.drinks.find((d) => d.id === kid);
    if (!opt || opt.available === false) {
      return { valid: false, error: `المشروب "${opt?.nameAr || kid}" غير متوفر حالياً` };
    }
    drinksCount += count;
    itemCount += count;
    const price = Number(opt.price || 0) * count;
    subtotal += price;
    totalCalories += Number(opt.calories || 0) * count;
    addons.push({ id: `drink:${opt.id}`, nameAr: count > 1 ? `${count}× ${opt.nameAr}` : opt.nameAr, price });
  }
  if (drinksCount > cfg.maxDrinks) {
    return { valid: false, error: `الحد الأقصى للمشروبات هو ${cfg.maxDrinks}` };
  }

  const comboDiscountApplied =
    cfg.comboDiscount > 0 && chickenCount + rizoCount >= 1 && friesCount >= 1 && drinksCount >= 1
      ? Math.min(subtotal, cfg.comboDiscount)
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

  return {
    valid: true,
    unitPrice,
    comboDiscountApplied,
    totalCalories,
    itemCount,
    customName,
    titleAr,
    modifiers,
    addons,
  };
}

export function normalizePlatformConfig(cfg) {
  return {
    ...INITIAL_PLATFORM_CONFIG,
    ...(cfg && typeof cfg === 'object' ? cfg : {}),
  };
}

export function normalizeTenantData(data) {
  const base = data && typeof data === 'object' ? data : structuredClone(INITIAL_STORE);
  const storeInfo = { ...INITIAL_STORE.storeInfo, ...(base.storeInfo || {}) };
  if (!HEX_COLOR_RE.test(storeInfo.accentColor || '')) {
    storeInfo.accentColor = INITIAL_STORE.storeInfo.accentColor;
  }
  const settings = { ...INITIAL_STORE.settings, ...(base.settings || {}) };
  if (!VALID_THEMES.includes(settings.theme)) settings.theme = 'clean';
  if (!VALID_STAGE_PALETTES.includes(settings.stagePalette)) settings.stagePalette = 'red';
  if (!['flat', 'distance'].includes(settings.deliveryPricingMode)) {
    settings.deliveryPricingMode = 'distance';
  }
  if (!Array.isArray(settings.distanceTiers) || !settings.distanceTiers.length) {
    settings.distanceTiers = structuredClone(DEFAULT_DISTANCE_TIERS);
  }
  if (!['58mm', '80mm'].includes(settings.thermalPaperWidth)) {
    settings.thermalPaperWidth = '58mm';
  }
  if (!VALID_LOYALTY_REWARDS.includes(settings.loyaltyRewardType)) {
    settings.loyaltyRewardType = 'free_delivery';
  }
  settings.loyaltyDiscountAmount = Math.max(
    500,
    Math.min(50000, Math.round(Number(settings.loyaltyDiscountAmount) || 3000))
  );
  settings.loyaltyFreeItemId = String(settings.loyaltyFreeItemId || 'pomegranate-mojito').trim();
  if (!VALID_WHATSAPP_MODES.includes(settings.whatsappGatewayMode)) {
    settings.whatsappGatewayMode = 'manual';
  }
  settings.whatsappWebhookUrl = String(settings.whatsappWebhookUrl || '').trim();
  settings.whatsappInstanceId = String(settings.whatsappInstanceId || '').trim();
  settings.whatsappApiToken = String(settings.whatsappApiToken || '').trim();
  settings.whatsappAutoNotifyReady = settings.whatsappAutoNotifyReady !== false;
  settings.whatsappAutoNotifyStamp = settings.whatsappAutoNotifyStamp !== false;

  const categories =
    Array.isArray(base.categories) && base.categories.length
      ? base.categories
      : structuredClone(INITIAL_STORE.categories);

  const modifierGroups =
    Array.isArray(base.modifierGroups) && base.modifierGroups.length
      ? base.modifierGroups
      : structuredClone(DEFAULT_MODIFIER_GROUPS);

  const addons = Array.isArray(base.addons) ? base.addons : structuredClone(INITIAL_STORE.addons);
  const menu = Array.isArray(base.menu) ? base.menu : structuredClone(INITIAL_STORE.menu);
  const branches =
    Array.isArray(base.branches) && base.branches.length
      ? base.branches
      : [
          {
            id: 'main',
            nameAr: `فرع ${storeInfo.nameAr || 'الرئيسي'}`,
            addressAr: storeInfo.addressAr,
            coordinates: storeInfo.coordinates || { lat: 33.3152, lng: 44.3468 },
            phone: storeInfo.phonePrimary,
            whatsappIntl: storeInfo.whatsappIntl,
            active: true,
          },
        ];
  const promoCodes = Array.isArray(base.promoCodes)
    ? base.promoCodes
    : structuredClone(INITIAL_STORE.promoCodes);
  const burgerBuilder = normalizeBurgerBuilderConfig(base.burgerBuilder);
  const pizzaBuilder = normalizePizzaBuilderConfig(base.pizzaBuilder);
  const trayBuilder = normalizeTrayBuilderConfig(base.trayBuilder);

  return {
    storeInfo,
    settings,
    branches,
    promoCodes,
    categories,
    modifierGroups,
    burgerBuilder,
    pizzaBuilder,
    trayBuilder,
    addons,
    menu,
    nextOrderSeq: Number(base.nextOrderSeq) || 101,
  };
}

export function haversineKm(a, b) {
  if (!a || !b || !Number.isFinite(a.lat) || !Number.isFinite(b.lat)) return null;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return Number((2 * R * Math.asin(Math.sqrt(h))).toFixed(2));
}

export function findNearestBranch(coords, branches, storeInfo) {
  const activeBranches = (Array.isArray(branches) ? branches : []).filter((b) => b.active !== false);
  if (!activeBranches.length) {
    return {
      branch: {
        id: 'main',
        nameAr: storeInfo?.addressShort || storeInfo?.nameAr || 'الفرع الرئيسي',
        addressAr: storeInfo?.addressAr || '',
        coordinates: storeInfo?.coordinates || { lat: 33.3152, lng: 44.3468 },
        phone: storeInfo?.phonePrimary || '',
        whatsappIntl: storeInfo?.whatsappIntl || '',
      },
      distanceKm: coords
        ? haversineKm(coords, storeInfo?.coordinates || { lat: 33.3152, lng: 44.3468 })
        : null,
    };
  }
  if (!coords || !Number.isFinite(coords.lat) || !Number.isFinite(coords.lng)) {
    return { branch: activeBranches[0], distanceKm: null };
  }
  let best = activeBranches[0];
  let bestDist = Infinity;
  for (const br of activeBranches) {
    const d = haversineKm(coords, br.coordinates || storeInfo?.coordinates);
    if (d !== null && d < bestDist) {
      bestDist = d;
      best = br;
    }
  }
  return {
    branch: best,
    distanceKm: Number.isFinite(bestDist) ? bestDist : null,
  };
}

export function findNearestNeighborhood(coords) {
  if (!coords || !Number.isFinite(coords.lat) || !Number.isFinite(coords.lng)) return null;
  let best = BAGHDAD_NEIGHBORHOODS[0];
  let minD = Infinity;
  for (const n of BAGHDAD_NEIGHBORHOODS) {
    const d = haversineKm(coords, n);
    if (d !== null && d < minD) {
      minD = d;
      best = n;
    }
  }
  return minD <= 25 ? best : null;
}

export function calculateDeliveryFee({
  fulfillmentType,
  subtotal,
  rawSubtotal,
  settings,
  storeInfo,
  branches,
  gpsLocation,
  deliveryArea,
  distancePricingEnabled = true,
  freeDeliveryOverride = false,
}) {
  const qualifyingSubtotal = Number(rawSubtotal ?? subtotal) || 0;
  if (fulfillmentType !== 'delivery' || qualifyingSubtotal <= 0) {
    return { deliveryFee: 0, distanceKm: null, branch: findNearestBranch(null, branches, storeInfo).branch };
  }

  let effectiveCoords =
    gpsLocation && Number.isFinite(Number(gpsLocation.lat)) && Number.isFinite(Number(gpsLocation.lng))
      ? { lat: Number(gpsLocation.lat), lng: Number(gpsLocation.lng) }
      : null;

  if (!effectiveCoords && deliveryArea) {
    const areaTrim = String(deliveryArea).trim();
    const matched = BAGHDAD_NEIGHBORHOODS.find(
      (n) =>
        n.nameAr === areaTrim ||
        (areaTrim.length >= 4 && (areaTrim.includes(n.nameAr) || n.nameAr.includes(areaTrim)))
    );
    if (matched) effectiveCoords = { lat: matched.lat, lng: matched.lng };
  }

  const { branch, distanceKm } = findNearestBranch(effectiveCoords, branches, storeInfo);

  if (freeDeliveryOverride) {
    return { deliveryFee: 0, distanceKm, branch };
  }

  if (settings.freeDeliveryThreshold > 0 && qualifyingSubtotal >= settings.freeDeliveryThreshold) {
    return { deliveryFee: 0, distanceKm, branch };
  }

  if (
    distancePricingEnabled &&
    settings.deliveryPricingMode === 'distance' &&
    distanceKm !== null
  ) {
    const tiers =
      Array.isArray(settings.distanceTiers) && settings.distanceTiers.length
        ? settings.distanceTiers
        : DEFAULT_DISTANCE_TIERS;
    const sorted = [...tiers].sort((a, b) => Number(a.maxKm) - Number(b.maxKm));
    const matchedTier = sorted.find((t) => distanceKm <= Number(t.maxKm)) || sorted[sorted.length - 1];
    return { deliveryFee: Math.max(0, Number(matchedTier?.fee) || 0), distanceKm, branch };
  }

  return { deliveryFee: Math.max(0, Number(settings.deliveryFee) || 0), distanceKm, branch };
}

export function extractCoordsFromMapUrl(rawText) {
  const str = String(rawText || '').trim();
  if (!str) return null;

  // Raw "lat, lng"
  const rawPair = str.match(/^\s*(-?\d{1,2}\.\d{3,})\s*,\s*(-?\d{1,3}\.\d{3,})\s*$/);
  if (rawPair) return validateIraqishCoords(Number(rawPair[1]), Number(rawPair[2]));

  // Patterns: @lat,lng | ?q=lat,lng | ll=lat,lng | !3dlat!4dlng | /search/lat,lng | center=lat,lng
  const patterns = [
    /@(-?\d{1,2}\.\d{3,}),(-?\d{1,3}\.\d{3,})/,
    /!3d(-?\d{1,2}\.\d{3,})!4d(-?\d{1,3}\.\d{3,})/,
    /[?&](?:q|ll|destination|center|query)=(-?\d{1,2}\.\d{3,})(?:,|%2C)(-?\d{1,3}\.\d{3,})/i,
    /\/(?:place|search|dir)\/[^/?#]*?(-?\d{1,2}\.\d{3,}),(-?\d{1,3}\.\d{3,})/,
  ];

  for (const re of patterns) {
    const m = str.match(re);
    if (m) {
      const ok = validateIraqishCoords(Number(m[1]), Number(m[2]));
      if (ok) return ok;
    }
  }
  return null;
}

function validateIraqishCoords(lat, lng) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
}

const ALLOWED_MAP_HOSTS = new Set([
  'maps.app.goo.gl',
  'goo.gl',
  'www.google.com',
  'google.com',
  'maps.google.com',
  'waze.com',
  'www.waze.com',
  'ul.waze.com',
]);

export async function resolveShortMapLink(rawInput) {
  const direct = extractCoordsFromMapUrl(rawInput);
  if (direct) return direct;

  let currentUrl;
  try {
    currentUrl = new URL(String(rawInput || '').trim());
  } catch {
    return null;
  }

  if (!['http:', 'https:'].includes(currentUrl.protocol)) return null;
  if (!ALLOWED_MAP_HOSTS.has(currentUrl.hostname.toLowerCase())) return null;

  for (let hop = 0; hop < 4; hop += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    try {
      const resp = await fetch(currentUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: { 'User-Agent': 'Mozilla/5.0 MaazabGeoResolver/1.0' },
      });
      const loc = resp.headers.get('location');
      if (!loc) {
        const html = await resp.text().catch(() => '');
        return extractCoordsFromMapUrl(html.slice(0, 16000));
      }
      const nextUrl = new URL(loc, currentUrl);
      const fromLoc = extractCoordsFromMapUrl(nextUrl.toString());
      if (fromLoc) return fromLoc;
      if (!ALLOWED_MAP_HOSTS.has(nextUrl.hostname.toLowerCase())) return null;
      currentUrl = nextUrl;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

export function computeLoyaltyStatus(rawPhone, orders, settingsOrNth = 5, menu = []) {
  const normalized = normalizeIraqiPhone(rawPhone);
  const isObj = settingsOrNth && typeof settingsOrNth === 'object';
  const nth = Math.max(
    2,
    Math.min(20, Number(isObj ? settingsOrNth.loyaltyEveryNthOrder : settingsOrNth) || 5)
  );
  const rewardType =
    isObj && VALID_LOYALTY_REWARDS.includes(settingsOrNth.loyaltyRewardType)
      ? settingsOrNth.loyaltyRewardType
      : 'free_delivery';
  const rewardDiscountAmount = Math.max(
    500,
    Math.min(50000, Math.round(Number(isObj ? settingsOrNth.loyaltyDiscountAmount : 3000) || 3000))
  );
  const freeItemId = isObj ? String(settingsOrNth.loyaltyFreeItemId || '').trim() : '';
  const availableMenu = Array.isArray(menu) ? menu.filter((m) => m.available !== false) : [];
  const matchedFreeItem =
    rewardType === 'free_item'
      ? availableMenu.find((m) => m.id === freeItemId) ||
        availableMenu.find((m) => m.categoryId === 'drinks') ||
        availableMenu[0] ||
        null
      : null;

  const rewardFreeItem = matchedFreeItem
    ? { id: matchedFreeItem.id, nameAr: matchedFreeItem.nameAr, price: Number(matchedFreeItem.price || 0) }
    : null;

  const rewardLabelAr =
    rewardType === 'fixed_discount'
      ? `خصم فوري ${rewardDiscountAmount.toLocaleString('en-US')} د.ع`
      : rewardType === 'free_item'
      ? rewardFreeItem
        ? `هدية مجانية: ${rewardFreeItem.nameAr}`
        : 'صنف هدية مجاني'
      : 'توصيل مجاني';

  const stampsTarget = nth - 1;

  if (!isValidIraqiMobile(normalized)) {
    return {
      validPhone: false,
      completedCount: 0,
      stampsEarned: 0,
      stampsTarget,
      positionInCycle: 1,
      currentOrderNumber: 1,
      isRewardOrder: false,
      hasPendingRewardClaim: false,
      ordersUntilReward: stampsTarget,
      everyNth: nth,
      rewardType,
      rewardDiscountAmount,
      rewardFreeItem,
      rewardLabelAr,
    };
  }

  // Anti-abuse: ONLY cashier-completed orders earn a loyalty stamp!
  // Walk completed orders chronologically so an unredeemed reward NEVER evaporates on a pickup or free-delivery order.
  const completedOrders = (orders || [])
    .filter((o) => o.status === 'completed' && normalizeIraqiPhone(o.customerPhone) === normalized)
    .sort((a, b) => new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime());

  const completedCount = completedOrders.length;

  let stamps = 0;
  for (const o of completedOrders) {
    if (o.loyaltyRewardApplied || o.loyaltyFreeDelivery) {
      stamps = 0;
    } else {
      stamps = Math.min(stampsTarget, stamps + 1);
    }
  }

  // Prevent double-claiming the same reward across multiple concurrent active orders
  const hasPendingRewardClaim = (orders || []).some(
    (o) =>
      !['completed', 'cancelled'].includes(o.status) &&
      normalizeIraqiPhone(o.customerPhone) === normalized &&
      Boolean(o.loyaltyRewardApplied || o.loyaltyFreeDelivery)
  );

  const stampsEarned = Math.min(stamps, stampsTarget);
  const isRewardOrder = stampsEarned >= stampsTarget && !hasPendingRewardClaim;
  const positionInCycle = isRewardOrder ? nth : stampsEarned + 1;
  const currentOrderNumber = completedCount + 1;
  const ordersUntilReward = isRewardOrder ? 0 : Math.max(0, stampsTarget - stampsEarned);

  return {
    validPhone: true,
    completedCount,
    stampsEarned,
    stampsTarget,
    positionInCycle,
    currentOrderNumber,
    isRewardOrder,
    hasPendingRewardClaim,
    ordersUntilReward,
    everyNth: nth,
    rewardType,
    rewardDiscountAmount,
    rewardFreeItem,
    rewardLabelAr,
  };
}

export function evaluatePromoCode(codeRaw, subtotal, promoCodes) {
  const code = String(codeRaw || '').trim().toUpperCase();
  if (!code) return { valid: false, messageAr: 'أدخل كود الخصم' };
  const list = Array.isArray(promoCodes) ? promoCodes : [];
  const promo = list.find((p) => String(p.code || '').toUpperCase() === code && p.active !== false);
  if (!promo) return { valid: false, messageAr: 'كود الخصم غير صالح أو منتهي' };

  const minSub = Number(promo.minSubtotal) || 0;
  if (subtotal < minSub) {
    return {
      valid: false,
      messageAr: `الحد الأدنى لاستخدام الكود ${minSub.toLocaleString('en-US')} د.ع`,
    };
  }

  let discountAmount = 0;
  let freeDelivery = false;

  if (promo.type === 'free_delivery') {
    freeDelivery = true;
  } else if (promo.type === 'fixed') {
    discountAmount = Math.min(subtotal, Math.max(0, Math.round(Number(promo.value) || 0)));
  } else {
    // percent
    const rawDisc = Math.round((subtotal * (Number(promo.value) || 0)) / 100);
    const cap = Number(promo.maxDiscount) || 0;
    discountAmount = cap > 0 ? Math.min(rawDisc, cap) : rawDisc;
    discountAmount = Math.min(subtotal, Math.max(0, discountAmount));
  }

  return {
    valid: true,
    promo: {
      code: promo.code.toUpperCase(),
      type: promo.type,
      value: promo.value,
      maxDiscount: promo.maxDiscount || 0,
      minSubtotal: minSub,
      labelAr: promo.labelAr || promo.code.toUpperCase(),
    },
    discountAmount,
    freeDelivery,
    messageAr: freeDelivery
      ? `تم تفعيل التوصيل المجاني (${promo.code.toUpperCase()})`
      : `تم تطبيق خصم ${discountAmount.toLocaleString('en-US')} د.ع`,
  };
}

export function computeStats(orders) {
  const list = Array.isArray(orders) ? orders : [];
  const validOrders = list.filter((o) => o.status !== 'cancelled');
  const totalRevenue = validOrders.reduce((sum, o) => sum + Number(o.total || 0), 0);
  const newCount = list.filter((o) => o.status === 'new').length;
  const preparingCount = list.filter((o) => o.status === 'preparing').length;
  const readyCount = list.filter((o) => o.status === 'ready').length;
  const completedCount = list.filter((o) => o.status === 'completed').length;
  const deliveryCount = validOrders.filter((o) => o.fulfillmentType === 'delivery').length;
  const pickupCount = validOrders.filter((o) => o.fulfillmentType === 'pickup').length;

  return {
    totalOrders: list.length,
    activeOrders: newCount + preparingCount + readyCount,
    newCount,
    preparingCount,
    readyCount,
    completedCount,
    deliveryCount,
    pickupCount,
    totalRevenue,
    avgOrderValue: validOrders.length ? Math.round(totalRevenue / validOrders.length) : 0,
  };
}

export function sanitizeBootstrapPayload({ tenantMeta, tenantData, platform }) {
  const safeSettings = { ...tenantData.settings };
  const hasCapiToken = Boolean(safeSettings.capiToken || process.env.META_CAPI_TOKEN);
  const hasWhatsappToken = Boolean(safeSettings.whatsappApiToken);
  delete safeSettings.capiToken;
  delete safeSettings.whatsappApiToken;

  const features = resolveEffectiveFeatures(tenantMeta, platform);
  const lifecycle = evaluateTenantLifecycle(tenantMeta, platform);
  const activeBroadcast = computeActiveBroadcastForTenant(tenantMeta, platform);

  return {
    tenant: {
      slug: tenantMeta.slug,
      plan: tenantMeta.plan,
      billingCycle: tenantMeta.billingCycle || 'monthly',
      status: tenantMeta.status || 'active',
      isTrial: Boolean(tenantMeta.isTrial),
      expiresAt: tenantMeta.expiresAt || null,
      customDomain: tenantMeta.customDomain || '',
      isExpired: lifecycle.ordersBlocked,
      lifecycle,
      activeBroadcast,
      features,
    },
    platform: sanitizePublicPlatform(platform),
    storeInfo: tenantData.storeInfo,
    settings: { ...safeSettings, hasCapiToken, hasWhatsappToken },
    branches: features.maxBranches > 1 ? tenantData.branches : tenantData.branches.slice(0, 1),
    categories: tenantData.categories,
    modifierGroups: tenantData.modifierGroups,
    burgerBuilder: features.burgerBuilder
      ? tenantData.burgerBuilder
      : { ...(tenantData.burgerBuilder || DEFAULT_BURGER_BUILDER_CONFIG), enabled: false },
    pizzaBuilder: features.pizzaBuilder
      ? tenantData.pizzaBuilder
      : { ...(tenantData.pizzaBuilder || DEFAULT_PIZZA_BUILDER_CONFIG), enabled: false },
    trayBuilder: features.trayBuilder
      ? tenantData.trayBuilder
      : { ...(tenantData.trayBuilder || DEFAULT_TRAY_BUILDER_CONFIG), enabled: false },
    addons: tenantData.addons,
    menu: tenantData.menu,
    baghdadAreas: BAGHDAD_NEIGHBORHOODS,
  };
}

export function sanitizePublicOrder(order, branches = [], storeInfo = null) {
  if (!order) return null;
  const phone = normalizeIraqiPhone(order.customerPhone);
  const hasPhone = isValidIraqiMobile(phone);
  const maskedPhone = hasPhone ? `${phone.slice(0, 4)}***${phone.slice(-3)}` : '';
  const matchedBranch = (Array.isArray(branches) ? branches : []).find(
    (b) => b.id === order.branchId
  );
  const branchCoordinates =
    matchedBranch?.coordinates ||
    branches?.[0]?.coordinates ||
    storeInfo?.coordinates || { lat: 33.3152, lng: 44.3468 };
  const branchWhatsappIntl =
    order.branchWhatsappIntl ||
    matchedBranch?.whatsappIntl ||
    storeInfo?.whatsappIntl ||
    '';
  const branchPhone =
    order.branchPhone ||
    matchedBranch?.phone ||
    storeInfo?.phonePrimary ||
    '';

  return {
    code: order.code,
    isPager: Boolean(order.isPager),
    status: order.status,
    fulfillmentType: order.fulfillmentType,
    paymentMethod: order.paymentMethod,
    customerName: order.customerName,
    hasPhone,
    customerPhoneMasked: maskedPhone,
    deliveryArea: order.deliveryArea,
    branchId: order.branchId || 'main',
    branchNameAr: order.branchNameAr || '',
    branchCoordinates,
    branchWhatsappIntl,
    branchPhone,
    distanceKm: order.distanceKm ?? null,
    pickupSlot: order.pickupSlot,
    pickupStyle: order.pickupStyle,
    ringCount: Number(order.ringCount || 0),
    lastRungAt: order.lastRungAt || null,
    customerApproaching: Boolean(order.customerApproaching),
    approachingAt: order.approachingAt || null,
    approachingDistanceMeters: order.approachingDistanceMeters ?? null,
    items: order.items,
    subtotal: order.subtotal,
    discountAmount: order.discountAmount || 0,
    loyaltyDiscountAmount: Number(order.loyaltyDiscountAmount || 0),
    loyaltyRewardType: order.loyaltyRewardType || (order.loyaltyFreeDelivery ? 'free_delivery' : null),
    promoCode: order.promoCode || null,
    loyaltyFreeDelivery: Boolean(order.loyaltyFreeDelivery),
    deliveryFee: order.deliveryFee,
    total: order.total,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}

export function fireMetaCapiPurchase({ pixelId, capiToken, order, req }) {
  const token = capiToken || process.env.META_CAPI_TOKEN;
  const pid = pixelId || process.env.META_PIXEL_ID;
  if (!pid || !token || !order) return;

  const intlPhone = toIntlIraqiPhone(order.customerPhone);
  const ip =
    String(req.headers?.['x-forwarded-for'] || '').split(',')[0].trim() ||
    req.socket?.remoteAddress ||
    undefined;
  const ua = req.headers?.['user-agent'] || undefined;

  const payload = {
    data: [
      {
        event_name: 'Purchase',
        event_time: Math.floor(Date.now() / 1000),
        event_id: order.eventId || order.code,
        action_source: 'website',
        event_source_url: order.attribution?.landingUrl || undefined,
        user_data: {
          ph: intlPhone ? [sha256Hex(intlPhone)] : undefined,
          client_ip_address: ip,
          client_user_agent: ua,
          fbc: order.attribution?.fbc || undefined,
          fbp: order.attribution?.fbp || undefined,
        },
        custom_data: {
          currency: 'IQD',
          value: Number(order.total || 0),
          order_id: order.code,
          content_type: 'product',
          contents: (order.items || []).map((it) => ({
            id: it.itemId,
            quantity: it.quantity,
            item_price: it.unitPrice,
          })),
        },
      },
    ],
  };

  fetch(`https://graph.facebook.com/v20.0/${encodeURIComponent(pid)}/events?access_token=${encodeURIComponent(token)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  }).catch(() => {
    // Non-blocking telemetry
  });
}

export function buildCustomersCsv(orders) {
  const byPhone = new Map();
  for (const o of orders || []) {
    if (o.status === 'cancelled') continue;
    const phone = normalizeIraqiPhone(o.customerPhone) || o.customerPhone || 'unknown';
    const existing = byPhone.get(phone);
    if (!existing) {
      byPhone.set(phone, {
        name: o.customerName || '',
        phone,
        count: 1,
        spent: Number(o.total || 0),
        area: o.deliveryArea || 'استلام',
        lastOrder: o.createdAt || '',
      });
    } else {
      existing.count += 1;
      existing.spent += Number(o.total || 0);
      if (o.deliveryArea && existing.area === 'استلام') existing.area = o.deliveryArea;
      if (o.createdAt > existing.lastOrder) existing.lastOrder = o.createdAt;
    }
  }
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = [
    ['الاسم', 'رقم الهاتف', 'عدد الطلبات', 'إجمالي المشتريات (د.ع)', 'آخر منطقة', 'آخر طلب'].map(esc).join(','),
    ...[...byPhone.values()]
      .sort((a, b) => b.spent - a.spent)
      .map((c) => [c.name, c.phone, c.count, c.spent, c.area, c.lastOrder].map(esc).join(',')),
  ];
  return `\uFEFF${rows.join('\n')}`;
}

export function isSafeExternalWebhookUrl(rawUrl) {
  const str = String(rawUrl || '').trim();
  if (!str) return false;
  let parsed;
  try {
    parsed = new URL(str);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;
  const host = parsed.hostname.toLowerCase();
  if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    return false;
  }
  // Reject IPv4 private / loopback / link-local ranges and IPv6 literals
  if (host.includes(':') || host.startsWith('[')) return false;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    const parts = host.split('.').map(Number);
    if (
      parts[0] === 0 ||
      parts[0] === 10 ||
      parts[0] === 127 ||
      (parts[0] === 169 && parts[1] === 254) ||
      (parts[0] === 192 && parts[1] === 168) ||
      (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31)
    ) {
      return false;
    }
  }
  return true;
}

export async function sendWhatsappNotification({
  settings,
  storeInfo,
  toPhone,
  message,
  event = 'notification',
  slug = '',
  orderCode = '',
  customerName = '',
}) {
  const mode = settings?.whatsappGatewayMode || 'manual';
  const intlPhone = toIntlIraqiPhone(toPhone);
  if (mode === 'manual' || !intlPhone || intlPhone.length < 11 || !message) {
    return { attempted: false, sent: false, mode };
  }

  const token = String(settings?.whatsappApiToken || '').trim();
  const instanceId = String(settings?.whatsappInstanceId || '').trim();
  const webhookUrl = String(settings?.whatsappWebhookUrl || '').trim();

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);

  try {
    if (mode === 'ultramsg') {
      if (!instanceId || !token) return { attempted: false, sent: false, mode, error: 'missing_config' };
      const resp = await fetch(
        `https://api.ultramsg.com/${encodeURIComponent(instanceId)}/messages/chat`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({ token, to: `+${intlPhone}`, body: message }),
        }
      );
      return { attempted: true, sent: resp.ok, status: resp.status, mode };
    }

    if (mode === 'cloud_api') {
      if (!instanceId || !token) return { attempted: false, sent: false, mode, error: 'missing_config' };
      const resp = await fetch(
        `https://graph.facebook.com/v20.0/${encodeURIComponent(instanceId)}/messages`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          signal: controller.signal,
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: intlPhone,
            type: 'text',
            text: { body: message },
          }),
        }
      );
      return { attempted: true, sent: resp.ok, status: resp.status, mode };
    }

    if (mode === 'webhook') {
      if (!isSafeExternalWebhookUrl(webhookUrl)) {
        return { attempted: false, sent: false, mode, error: 'invalid_webhook_url' };
      }
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;
      const resp = await fetch(webhookUrl, {
        method: 'POST',
        headers,
        signal: controller.signal,
        body: JSON.stringify({
          event,
          slug,
          storeName: storeInfo?.nameAr || '',
          to: intlPhone,
          customerName,
          orderCode,
          message,
          timestamp: new Date().toISOString(),
        }),
      });
      return { attempted: true, sent: resp.ok, status: resp.status, mode };
    }

    return { attempted: false, sent: false, mode };
  } catch {
    return { attempted: true, sent: false, mode, error: 'network_error' };
  } finally {
    clearTimeout(timer);
  }
}

export function findNearbyCustomers({
  orders,
  branches,
  storeInfo,
  maxKm = 2,
  inactiveDays = 7,
  branchId = 'all',
  promoCode = '',
  publicMenuUrl = '',
}) {
  const activeBranches = (Array.isArray(branches) ? branches : []).filter((b) => b.active !== false);
  const targetBranches =
    branchId && branchId !== 'all'
      ? activeBranches.filter((b) => b.id === branchId)
      : activeBranches;
  const refBranches = targetBranches.length
    ? targetBranches
    : [
        {
          id: 'main',
          nameAr: storeInfo?.addressShort || storeInfo?.nameAr || 'الفرع الرئيسي',
          coordinates: storeInfo?.coordinates || { lat: 33.3152, lng: 44.3468 },
        },
      ];

  const byPhone = new Map();
  for (const o of orders || []) {
    if (o.status === 'cancelled') continue;
    const phone = normalizeIraqiPhone(o.customerPhone);
    if (!phone || phone.length < 10) continue;

    let coords =
      o.gpsLocation && Number.isFinite(Number(o.gpsLocation.lat)) && Number.isFinite(Number(o.gpsLocation.lng))
        ? { lat: Number(o.gpsLocation.lat), lng: Number(o.gpsLocation.lng) }
        : null;
    if (!coords && o.deliveryArea) {
      const areaTrim = String(o.deliveryArea).trim();
      const matched = BAGHDAD_NEIGHBORHOODS.find(
        (n) => n.nameAr === areaTrim || areaTrim.includes(n.nameAr) || n.nameAr.includes(areaTrim)
      );
      if (matched) coords = { lat: matched.lat, lng: matched.lng };
    }

    const existing = byPhone.get(phone);
    const createdMs = new Date(o.createdAt || 0).getTime() || 0;
    if (!existing) {
      byPhone.set(phone, {
        phone,
        intlPhone: toIntlIraqiPhone(phone),
        customerName: o.customerName || 'زبوننا العزيز',
        orderCount: 1,
        completedStamps: o.status === 'completed' ? 1 : 0,
        totalSpent: Number(o.total || 0),
        lastOrderAt: o.createdAt || '',
        lastOrderMs: createdMs,
        lastArea: o.deliveryArea || '',
        coords,
      });
    } else {
      existing.orderCount += 1;
      if (o.status === 'completed') existing.completedStamps += 1;
      existing.totalSpent += Number(o.total || 0);
      if (createdMs >= existing.lastOrderMs) {
        existing.lastOrderMs = createdMs;
        existing.lastOrderAt = o.createdAt || existing.lastOrderAt;
        if (o.customerName) existing.customerName = o.customerName;
        if (o.deliveryArea) existing.lastArea = o.deliveryArea;
        if (coords) existing.coords = coords;
      } else if (!existing.coords && coords) {
        existing.coords = coords;
      }
    }
  }

  const maxDist = Math.max(0.2, Math.min(25, Number(maxKm) || 2));
  const minInactive = Math.max(0, Math.min(365, Number(inactiveDays) || 0));
  const cleanPromo = String(promoCode || '').trim().toUpperCase();
  const menuLink = publicMenuUrl
    ? `${publicMenuUrl}${cleanPromo ? `?promo=${encodeURIComponent(cleanPromo)}` : ''}`
    : '';
  const nowMs = Date.now();

  const matched = [];
  for (const c of byPhone.values()) {
    if (!c.coords) continue;
    let nearestBranch = refBranches[0];
    let bestDist = Infinity;
    for (const br of refBranches) {
      const d = haversineKm(c.coords, br.coordinates || storeInfo?.coordinates);
      if (d !== null && d < bestDist) {
        bestDist = d;
        nearestBranch = br;
      }
    }
    if (!Number.isFinite(bestDist) || bestDist > maxDist) continue;
    const daysSinceLastOrder = Math.max(0, Math.floor((nowMs - c.lastOrderMs) / (1000 * 60 * 60 * 24)));
    if (daysSinceLastOrder < minInactive) continue;

    const firstName = String(c.customerName || '').trim().split(/\s+/)[0] || 'صديقنا';
    const promoPart = cleanPromo ? ` استخدم كود الخصم (${cleanPromo}) و` : ' ';
    const whatsappMessage = [
      `هلا ${firstName} 👋 اشتقنالك في ${storeInfo?.nameAr || 'مطعمنا'}!`,
      `إحنا جيرانك قريبين عليك (${bestDist} كم من ${nearestBranch.nameAr}) وتوصيلنا يوصلك حار بدقائق 🔥`,
      `اطلب مباشرة بدون عمولة:${promoPart}اضغط على المنيو الآن${menuLink ? `:\n${menuLink}` : ''}`,
    ].join('\n');

    matched.push({
      phone: c.phone,
      intlPhone: c.intlPhone,
      customerName: c.customerName,
      orderCount: c.orderCount,
      completedStamps: c.completedStamps,
      totalSpent: c.totalSpent,
      lastOrderAt: c.lastOrderAt,
      daysSinceLastOrder,
      lastArea: c.lastArea || nearestBranch.nameAr,
      distanceKm: bestDist,
      nearestBranchId: nearestBranch.id,
      nearestBranchNameAr: nearestBranch.nameAr,
      whatsappMessage,
    });
  }

  matched.sort((a, b) => a.distanceKm - b.distanceKm || b.totalSpent - a.totalSpent);

  const avgDistanceKm = matched.length
    ? Number((matched.reduce((s, x) => s + x.distanceKm, 0) / matched.length).toFixed(2))
    : 0;

  return {
    customers: matched,
    summary: {
      totalMatched: matched.length,
      avgDistanceKm,
      maxKm: maxDist,
      inactiveDays: minInactive,
    },
  };
}
