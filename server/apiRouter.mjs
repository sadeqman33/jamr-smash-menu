import crypto from 'node:crypto';
import { PLAN_CATALOG, createStarterTenantSeed } from './seed.mjs';
import {
  HEX_COLOR_RE,
  SLUG_RE,
  VALID_BILLING_CYCLES,
  VALID_LOYALTY_REWARDS,
  VALID_PLANS,
  VALID_STAGE_PALETTES,
  VALID_STATUSES,
  VALID_THEMES,
  VALID_WHATSAPP_MODES,
  buildCustomersCsv,
  buildSessionCookie,
  calculateDeliveryFee,
  computeLoyaltyStatus,
  computeStats,
  evaluateCustomBurger,
  evaluatePromoCode,
  findNearbyCustomers,
  findNearestNeighborhood,
  fireMetaCapiPurchase,
  getTenantFeatures,
  hashSecret,
  haversineKm,
  isSafeExternalWebhookUrl,
  isSafeImageRef,
  isSecureRequest,
  isSuperAuthenticated,
  isTenantAdminAuthenticated,
  isTenantExpired,
  isValidIraqiMobile,
  normalizeBurgerBuilderConfig,
  normalizeIraqiPhone,
  resolveShortMapLink,
  sanitizeBootstrapPayload,
  sanitizePublicOrder,
  sendWhatsappNotification,
  signSessionToken,
} from './core.mjs';

const DEFAULT_TENANT_PIN = process.env.ADMIN_PASSWORD || '2026';
const DEFAULT_SUPER_PASSWORD = process.env.SUPER_ADMIN_PASSWORD || 'ms2026';

function setCorsHeaders(req, res) {
  const origin = req.headers?.origin;
  if (origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
  } else {
    res.setHeader('Access-Control-Allow-Origin', '*');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

export function sendJson(req, res, status, data, extraHeaders = {}) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  setCorsHeaders(req, res);
  for (const [k, v] of Object.entries(extraHeaders)) {
    res.setHeader(k, v);
  }
  res.end(JSON.stringify(data));
}

export async function parseBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string' && req.body.trim()) {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 2_500_000) {
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function parseTenantRoute(pathname) {
  const m = pathname.match(/^\/api\/s\/([a-z0-9-]+)(\/.*)?$/i);
  if (m) {
    return { slug: m[1].toLowerCase(), subPath: m[2] || '/' };
  }
  // Legacy /api/<subPath> maps to flagship 'jamr' tenant
  const legacy = pathname.replace(/^\/api/, '') || '/';
  return { slug: 'jamr', subPath: legacy };
}

export async function handleApiRequest(req, res, adapter, onBroadcast = () => {}) {
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    setCorsHeaders(req, res);
    res.end();
    return;
  }

  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const routeParam = url.searchParams.get('__route');
    const pathname =
      routeParam !== null
        ? `/api/${decodeURIComponent(routeParam).replace(/^\/+/, '')}`
        : decodeURIComponent(url.pathname);

    // 1. Health
    if (req.method === 'GET' && pathname === '/api/health') {
      return sendJson(req, res, 200, { ok: true, db: Boolean(adapter.hasDb) });
    }

    // 2. Public Platform Info + Custom Domain Lookup
    if (req.method === 'GET' && pathname === '/api/platform') {
      const { platform } = await adapter.getPlatform();
      const host = String(req.headers.host || '').split(':')[0].toLowerCase();
      const hostTenantSlug = await adapter.findTenantSlugByDomain(host);
      return sendJson(req, res, 200, {
        platform,
        plans: PLAN_CATALOG,
        demoSlug: 'jamr',
        hostTenantSlug: hostTenantSlug || null,
      });
    }

    // 3. Super Admin Routes
    if (pathname.startsWith('/api/super/')) {
      const sub = pathname.slice('/api/super'.length);

      if (req.method === 'GET' && sub === '/session') {
        return sendJson(req, res, 200, { authenticated: isSuperAuthenticated(req) });
      }

      if (req.method === 'POST' && sub === '/login') {
        const body = await parseBody(req);
        const password = String(body.password || '').trim();
        const { superPassHash } = await adapter.getPlatform();
        const valid =
          (superPassHash && hashSecret(password) === superPassHash) ||
          (process.env.SUPER_ADMIN_PASSWORD && password === process.env.SUPER_ADMIN_PASSWORD) ||
          (!superPassHash && password === DEFAULT_SUPER_PASSWORD);
        if (!valid) {
          return sendJson(req, res, 401, { error: 'كلمة المرور غير صحيحة' });
        }
        const token = signSessionToken({
          role: 'super',
          exp: Date.now() + 1000 * 60 * 60 * 24 * 30,
        });
        const cookie = buildSessionCookie('maazab_super', token, 60 * 60 * 24 * 30, isSecureRequest(req));
        return sendJson(req, res, 200, { ok: true }, { 'Set-Cookie': cookie });
      }

      if (req.method === 'POST' && sub === '/logout') {
        const cookie = buildSessionCookie('maazab_super', '', 0, isSecureRequest(req));
        return sendJson(req, res, 200, { ok: true }, { 'Set-Cookie': cookie });
      }

      if (!isSuperAuthenticated(req)) {
        return sendJson(req, res, 401, { error: 'يرجى تسجيل الدخول للوحة Super Admin' });
      }

      if (req.method === 'GET' && sub === '/overview') {
        const { platform } = await adapter.getPlatform();
        const tenants = await adapter.listTenantsWithMetrics();
        const totals = tenants.reduce(
          (acc, t) => {
            acc.totalTenants += 1;
            if (t.status === 'active' && !t.isExpired) acc.activeTenants += 1;
            acc.totalOrders += t.orderCount || 0;
            acc.totalRevenue += t.revenue || 0;
            return acc;
          },
          { totalTenants: 0, activeTenants: 0, totalOrders: 0, totalRevenue: 0 }
        );
        return sendJson(req, res, 200, { platform, plans: PLAN_CATALOG, tenants, totals });
      }

      if (req.method === 'PATCH' && sub === '/platform') {
        const body = await parseBody(req);
        const current = await adapter.getPlatform();
        const nextPlatform = { ...current.platform };
        for (const key of ['nameAr', 'nameEn', 'parentBrand', 'tagline', 'salesPhone', 'salesWhatsapp']) {
          if (typeof body[key] === 'string' && body[key].trim()) {
            nextPlatform[key] = body[key].trim();
          }
        }
        if (body.posHardwarePrice !== undefined && Number.isFinite(Number(body.posHardwarePrice))) {
          nextPlatform.posHardwarePrice = Math.max(0, Math.round(Number(body.posHardwarePrice)));
        }
        let nextHash = current.superPassHash;
        if (typeof body.newSuperPassword === 'string' && body.newSuperPassword.trim().length >= 4) {
          nextHash = hashSecret(body.newSuperPassword.trim());
        }
        await adapter.savePlatform({ platform: nextPlatform, superPassHash: nextHash });
        return sendJson(req, res, 200, { platform: nextPlatform });
      }

      if (req.method === 'POST' && sub === '/tenants') {
        const body = await parseBody(req);
        const slug = String(body.slug || '').trim().toLowerCase();
        if (!SLUG_RE.test(slug)) {
          return sendJson(req, res, 400, {
            error: 'الرابط المختصر (slug) يجب أن يكون أحرف إنجليزية صغيرة وأرقام وشرطة فقط (2-32 حرف)',
          });
        }
        const existing = await adapter.getTenant(slug);
        if (existing) {
          return sendJson(req, res, 409, { error: 'هذا الرابط المختصر مستخدم لمطعم آخر' });
        }
        const nameAr = String(body.nameAr || '').trim();
        if (!nameAr) return sendJson(req, res, 400, { error: 'يرجى إدخال اسم المطعم' });

        const plan = VALID_PLANS.includes(body.plan) ? body.plan : 'dhiyafa';
        const billingCycle =
          plan === 'signature'
            ? 'lifetime'
            : VALID_BILLING_CYCLES.includes(body.billingCycle)
            ? body.billingCycle
            : 'monthly';

        let expiresAt = null;
        if (billingCycle === 'monthly') {
          expiresAt = body.expiresAt || new Date(Date.now() + 1000 * 60 * 60 * 24 * 30).toISOString();
        } else if (billingCycle === 'annual') {
          expiresAt = body.expiresAt || new Date(Date.now() + 1000 * 60 * 60 * 24 * 365).toISOString();
        }

        const adminPin = String(body.adminPin || '2026').trim();
        if (adminPin.length < 4) {
          return sendJson(req, res, 400, { error: 'الرمز السري للمطعم يجب أن لا يقل عن 4 خانات' });
        }

        const data = createStarterTenantSeed({
          slug,
          nameAr,
          nameEn: body.nameEn || slug,
          theme: body.theme || 'clean',
          phonePrimary: body.phonePrimary || '07700000000',
          addressShort: body.addressShort || 'بغداد',
        });

        const meta = {
          slug,
          customDomain: String(body.customDomain || '').trim().toLowerCase(),
          plan,
          billingCycle,
          status: 'active',
          expiresAt,
          adminPinHash: hashSecret(adminPin),
        };
        await adapter.createTenant(meta, data);
        return sendJson(req, res, 201, {
          tenant: {
            ...meta,
            adminPinHash: undefined,
            nameAr: data.storeInfo.nameAr,
            nameEn: data.storeInfo.nameEn,
            theme: data.settings.theme,
            isExpired: isTenantExpired(meta),
          },
        });
      }

      const tenantMatch = sub.match(/^\/tenants\/([a-z0-9-]+)$/i);
      if (req.method === 'PATCH' && tenantMatch) {
        const slug = tenantMatch[1].toLowerCase();
        const found = await adapter.getTenant(slug);
        if (!found) return sendJson(req, res, 404, { error: 'المطعم غير موجود' });
        const body = await parseBody(req);
        const nextMeta = { ...found.meta };

        if (VALID_PLANS.includes(body.plan)) nextMeta.plan = body.plan;
        if (VALID_BILLING_CYCLES.includes(body.billingCycle)) nextMeta.billingCycle = body.billingCycle;
        if (nextMeta.plan === 'signature') {
          nextMeta.billingCycle = 'lifetime';
          nextMeta.expiresAt = null;
        }
        if (['active', 'suspended'].includes(body.status)) nextMeta.status = body.status;
        if (body.customDomain !== undefined) {
          nextMeta.customDomain = String(body.customDomain || '').trim().toLowerCase();
        }
        if (body.expiresAt !== undefined) {
          nextMeta.expiresAt = body.expiresAt || null;
        }
        if (body.extendDays && Number.isFinite(Number(body.extendDays))) {
          const baseTs = Math.max(
            Date.now(),
            nextMeta.expiresAt ? new Date(nextMeta.expiresAt).getTime() : Date.now()
          );
          nextMeta.expiresAt = new Date(baseTs + Number(body.extendDays) * 86400 * 1000).toISOString();
          if (nextMeta.billingCycle === 'lifetime') nextMeta.billingCycle = 'monthly';
        }
        if (typeof body.resetAdminPin === 'string' && body.resetAdminPin.trim().length >= 4) {
          nextMeta.adminPinHash = hashSecret(body.resetAdminPin.trim());
        }

        await adapter.saveTenantMeta(slug, nextMeta);
        return sendJson(req, res, 200, {
          tenant: { ...nextMeta, adminPinHash: undefined, isExpired: isTenantExpired(nextMeta) },
        });
      }

      if (req.method === 'DELETE' && tenantMatch) {
        const slug = tenantMatch[1].toLowerCase();
        if (slug === 'jamr') {
          return sendJson(req, res, 400, { error: 'لا يمكن حذف المطعم النموذجي الافتراضي (jamr)' });
        }
        const ok = await adapter.deleteTenant(slug);
        if (!ok) return sendJson(req, res, 404, { error: 'المطعم غير موجود' });
        return sendJson(req, res, 200, { ok: true });
      }

      return sendJson(req, res, 404, { error: 'Super endpoint not found' });
    }

    // 4. Tenant-scoped Endpoints (/api/s/:slug/... or legacy /api/...)
    const { slug, subPath } = parseTenantRoute(pathname);
    const tenantRec = await adapter.getTenant(slug);
    if (!tenantRec) {
      return sendJson(req, res, 404, { error: 'المطعم غير موجود' });
    }
    const { meta: tenantMeta, data: tenantData } = tenantRec;
    const features = getTenantFeatures(tenantMeta.plan);
    const { platform } = await adapter.getPlatform();

    // Admin session check / login / logout
    if (req.method === 'GET' && subPath === '/admin/session') {
      return sendJson(req, res, 200, {
        authenticated: isTenantAdminAuthenticated(req, slug),
        slug,
        plan: tenantMeta.plan,
      });
    }

    if (req.method === 'POST' && subPath === '/admin/login') {
      const body = await parseBody(req);
      const pin = String(body.pin || '').trim();
      const valid =
        isSuperAuthenticated(req) ||
        (tenantMeta.adminPinHash && hashSecret(pin) === tenantMeta.adminPinHash) ||
        (process.env.ADMIN_PASSWORD && pin === process.env.ADMIN_PASSWORD) ||
        (!tenantMeta.adminPinHash && pin === DEFAULT_TENANT_PIN);
      if (!valid) {
        return sendJson(req, res, 401, { error: 'الرمز السري غير صحيح' });
      }
      const token = signSessionToken({
        role: 'tenant',
        slug,
        exp: Date.now() + 1000 * 60 * 60 * 24 * 30,
      });
      const cookie = buildSessionCookie(
        `maazab_admin_${slug}`,
        token,
        60 * 60 * 24 * 30,
        isSecureRequest(req)
      );
      return sendJson(req, res, 200, { ok: true, slug }, { 'Set-Cookie': cookie });
    }

    if (req.method === 'POST' && subPath === '/admin/logout') {
      const cookie = buildSessionCookie(`maazab_admin_${slug}`, '', 0, isSecureRequest(req));
      return sendJson(req, res, 200, { ok: true }, { 'Set-Cookie': cookie });
    }

    // Public Bootstrap (Sanitized: zero orders, zero secrets!)
    if (req.method === 'GET' && subPath === '/bootstrap') {
      const payload = sanitizeBootstrapPayload({ tenantMeta, tenantData, platform });
      return sendJson(req, res, 200, payload);
    }

    // Resolve Google Maps / Waze link
    if (req.method === 'POST' && subPath === '/resolve-map-link') {
      const body = await parseBody(req);
      const coords = await resolveShortMapLink(body.url || body.text || '');
      if (!coords) {
        return sendJson(req, res, 400, {
          error: 'تعذّر استخراج الإحداثيات من الرابط — تأكد أنه رابط Google Maps أو Waze صالح',
        });
      }
      const nearestArea = findNearestNeighborhood(coords);
      const deliveryCalc = calculateDeliveryFee({
        fulfillmentType: 'delivery',
        subtotal: 1000,
        settings: tenantData.settings,
        storeInfo: tenantData.storeInfo,
        branches: features.maxBranches > 1 ? tenantData.branches : tenantData.branches.slice(0, 1),
        gpsLocation: coords,
        deliveryArea: nearestArea?.nameAr || '',
        distancePricingEnabled: features.distancePricing,
      });
      return sendJson(req, res, 200, {
        coords,
        nearestArea: nearestArea?.nameAr || '',
        branch: deliveryCalc.branch,
        distanceKm: deliveryCalc.distanceKm,
        estimatedFee: deliveryCalc.deliveryFee,
      });
    }

    // Validate Promo Code
    if (req.method === 'POST' && subPath === '/promo/validate') {
      if (!features.promoCodes) {
        return sendJson(req, res, 403, { error: 'أكواد الخصم غير مفعّلة في هذه الباقة' });
      }
      const body = await parseBody(req);
      const subtotal = Math.max(0, Number(body.subtotal) || 0);
      const result = evaluatePromoCode(body.code, subtotal, tenantData.promoCodes);
      return sendJson(req, res, result.valid ? 200 : 400, result);
    }

    // Loyalty Check (Zero PII returned)
    if (req.method === 'GET' && subPath === '/loyalty') {
      if (!features.loyalty) {
        return sendJson(req, res, 200, { enabled: false });
      }
      const phone = url.searchParams.get('phone') || '';
      const orders = await adapter.listOrders(slug);
      const status = computeLoyaltyStatus(phone, orders, tenantData.settings, tenantData.menu);
      return sendJson(req, res, 200, { enabled: true, ...status });
    }

    // Single Order Public Tracker Lookup
    const orderMatch = subPath.match(/^\/orders\/([A-Za-z0-9-]+)$/);
    if (req.method === 'GET' && orderMatch) {
      const code = orderMatch[1].toUpperCase();
      const order = await adapter.getOrderByCode(slug, code);
      if (!order) return sendJson(req, res, 404, { error: 'الطلب غير موجود' });
      const isAuthed = isTenantAdminAuthenticated(req, slug);
      return sendJson(req, res, 200, {
        order: isAuthed
          ? order
          : sanitizePublicOrder(order, tenantData.branches, tenantData.storeInfo),
      });
    }

    // Public Pager Phone Capture (link phone to walk-in QR pager for WhatsApp alert & Loyalty stamp)
    const pagerPhoneMatch = subPath.match(/^\/orders\/([A-Za-z0-9-]+)\/pager-phone$/);
    if (req.method === 'POST' && pagerPhoneMatch) {
      const code = pagerPhoneMatch[1].toUpperCase();
      const order = await adapter.getOrderByCode(slug, code);
      if (!order) return sendJson(req, res, 404, { error: 'تذكرة البيجر غير موجودة' });
      if (['completed', 'cancelled'].includes(order.status)) {
        return sendJson(req, res, 400, { error: 'تم إغلاق هذا الطلب مسبقاً' });
      }
      const body = await parseBody(req);
      const normalized = normalizeIraqiPhone(body.phone);
      if (!isValidIraqiMobile(normalized)) {
        return sendJson(req, res, 400, { error: 'يرجى إدخال رقم موبايل عراقي صحيح من 11 مرتبة (07...)' });
      }
      const existingPhone = normalizeIraqiPhone(order.customerPhone);
      const isAuthed = isTenantAdminAuthenticated(req, slug);
      if (existingPhone && existingPhone !== normalized && !isAuthed) {
        return sendJson(req, res, 403, { error: 'هذا الطلب مرتبط برقم موبايل آخر مسبقاً' });
      }
      const cleanName = String(body.customerName || '').trim().slice(0, 60);
      const patch = { customerPhone: normalized };
      if (cleanName && (!order.customerName || order.customerName.startsWith('زبون الصالة'))) {
        patch.customerName = cleanName;
      }
      const updated = await adapter.updateOrder(slug, code, patch);
      const allOrders = await adapter.listOrders(slug);
      onBroadcast(slug, 'order:updated', { order: updated, stats: computeStats(allOrders) });
      const loyalty = features.loyalty
        ? { enabled: true, ...computeLoyaltyStatus(normalized, allOrders, tenantData.settings, tenantData.menu) }
        : { enabled: false };
      return sendJson(req, res, 200, {
        ok: true,
        order: sanitizePublicOrder(updated, tenantData.branches, tenantData.storeInfo),
        loyalty,
      });
    }

    // Public Curbside / Car Arrival Radar (<= 300m or manual arrival tap)
    const approachingMatch = subPath.match(/^\/orders\/([A-Za-z0-9-]+)\/approaching$/);
    if (req.method === 'POST' && approachingMatch) {
      const code = approachingMatch[1].toUpperCase();
      const order = await adapter.getOrderByCode(slug, code);
      if (!order) return sendJson(req, res, 404, { error: 'الطلب غير موجود' });
      if (order.fulfillmentType !== 'pickup') {
        return sendJson(req, res, 400, { error: 'رادار الوصول متاح لطلبات الاستلام والبيجر فقط' });
      }
      if (['completed', 'cancelled'].includes(order.status)) {
        return sendJson(req, res, 400, { error: 'الطلب مكتمل أو ملغي' });
      }
      const body = await parseBody(req);
      const matchedBranch = (tenantData.branches || []).find((b) => b.id === order.branchId);
      const branchCoords =
        matchedBranch?.coordinates ||
        tenantData.branches?.[0]?.coordinates ||
        tenantData.storeInfo.coordinates || { lat: 33.3152, lng: 44.3468 };

      let distanceMeters = Number.isFinite(Number(body.distanceMeters))
        ? Math.max(0, Math.round(Number(body.distanceMeters)))
        : null;
      if (Number.isFinite(Number(body.lat)) && Number.isFinite(Number(body.lng))) {
        const km = haversineKm({ lat: Number(body.lat), lng: Number(body.lng) }, branchCoords);
        if (km !== null) distanceMeters = Math.round(km * 1000);
      }

      if (!body.manualArrival && distanceMeters !== null && distanceMeters > 500) {
        return sendJson(req, res, 200, {
          ok: true,
          approaching: false,
          distanceMeters,
        });
      }

      const patch = {
        customerApproaching: true,
        approachingAt: new Date().toISOString(),
        approachingDistanceMeters: distanceMeters ?? 0,
      };
      if (typeof body.carDetails === 'string' && body.carDetails.trim()) {
        patch.carDetails = body.carDetails.trim().slice(0, 80);
      }
      const updated = await adapter.updateOrder(slug, code, patch);
      const allOrders = await adapter.listOrders(slug);
      onBroadcast(slug, 'order:updated', { order: updated, stats: computeStats(allOrders) });
      return sendJson(req, res, 200, {
        ok: true,
        approaching: true,
        order: sanitizePublicOrder(updated, tenantData.branches, tenantData.storeInfo),
      });
    }

    // Create Order (Public Customer Checkout — Idempotent + Server-Verified)
    if (req.method === 'POST' && subPath === '/orders') {
      if (isTenantExpired(tenantMeta)) {
        return sendJson(req, res, 403, { error: 'عذراً، هذا المنيو متوقف مؤقتاً' });
      }
      if (!tenantData.settings.isOpen) {
        return sendJson(req, res, 400, { error: 'المطعم مغلق حالياً' });
      }

      const body = await parseBody(req);
      const requestId = typeof body.requestId === 'string' && body.requestId.trim()
        ? body.requestId.trim().slice(0, 80)
        : null;

      if (requestId) {
        const dup = await adapter.getOrderByRequestId(slug, requestId);
        if (dup) {
          return sendJson(req, res, 200, {
            order: sanitizePublicOrder(dup, tenantData.branches, tenantData.storeInfo),
            deduplicated: true,
          });
        }
      }

      const fulfillmentType = body.fulfillmentType === 'pickup' ? 'pickup' : 'delivery';
      const customerName = String(body.customerName || '').trim();
      const customerPhone = normalizeIraqiPhone(body.customerPhone);
      if (!customerName) return sendJson(req, res, 400, { error: 'يرجى كتابة الاسم' });
      if (!isValidIraqiMobile(customerPhone)) {
        return sendJson(req, res, 400, { error: 'يرجى إدخال رقم موبايل عراقي صحيح من 11 مرتبة (07...)' });
      }
      if (fulfillmentType === 'delivery' && !String(body.deliveryArea || '').trim()) {
        return sendJson(req, res, 400, { error: 'يرجى تحديد المنطقة' });
      }

      const rawItems = Array.isArray(body.items) ? body.items : [];
      if (!rawItems.length) return sendJson(req, res, 400, { error: 'السلة فارغة' });

      const verifiedItems = [];
      let subtotal = 0;

      for (const reqItem of rawItems) {
        const qty = Math.max(1, Math.min(25, Number(reqItem.quantity) || 1));

        // 3D Custom Burger Builder virtual item (100% server-verified price & caps!)
        if (reqItem.itemId === '__custom_burger__' || reqItem.customBurger) {
          if (!features.burgerBuilder || !tenantData.burgerBuilder?.enabled) {
            return sendJson(req, res, 400, { error: 'مختبر تصميم البرجر 3D غير متاح حالياً' });
          }
          const evalRes = evaluateCustomBurger(reqItem.customBurger, tenantData.burgerBuilder);
          if (!evalRes.valid) {
            return sendJson(req, res, 400, { error: evalRes.error });
          }
          const lineTotal = evalRes.unitPrice * qty;
          subtotal += lineTotal;
          verifiedItems.push({
            itemId: '__custom_burger__',
            nameAr: evalRes.titleAr,
            unitPrice: evalRes.unitPrice,
            quantity: qty,
            modifiers: evalRes.modifiers,
            addons: evalRes.addons,
            removals: [],
            customBurger: reqItem.customBurger,
            lineTotal,
          });
          continue;
        }

        const menuItem = tenantData.menu.find((m) => m.id === reqItem.itemId);
        if (!menuItem || !menuItem.available) {
          return sendJson(req, res, 400, { error: 'أحد الأصناف غير متوفر حالياً' });
        }

        // Structured modifiers (size, meal upgrade)
        const verifiedModifiers = [];
        const modSelections =
          reqItem.modifierSelections && typeof reqItem.modifierSelections === 'object'
            ? reqItem.modifierSelections
            : {};
        if (features.advancedModifiers) {
          for (const grp of tenantData.modifierGroups || []) {
            if (!grp.categories?.includes(menuItem.categoryId)) continue;
            if (Array.isArray(grp.includeItemIds) && !grp.includeItemIds.includes(menuItem.id)) continue;
            if (Array.isArray(grp.excludeItemIds) && grp.excludeItemIds.includes(menuItem.id)) continue;
            const chosenOptId = modSelections[grp.id];
            if (!chosenOptId) continue;
            const opt = (grp.options || []).find((o) => o.id === chosenOptId);
            if (opt && (opt.price > 0 || opt.id !== grp.defaultOptionId)) {
              verifiedModifiers.push({
                groupId: grp.id,
                optionId: opt.id,
                nameAr: opt.nameAr,
                price: Number(opt.price || 0),
              });
            }
          }
        }

        // Addons
        const addonIds = Array.isArray(reqItem.addonIds) ? reqItem.addonIds : [];
        const verifiedAddons = addonIds
          .map((aid) => tenantData.addons.find((a) => a.id === aid))
          .filter(
            (a) =>
              a &&
              (!Array.isArray(a.includeItemIds) || a.includeItemIds.includes(menuItem.id)) &&
              (!Array.isArray(a.excludeItemIds) || !a.excludeItemIds.includes(menuItem.id))
          )
          .map((a) => ({ id: a.id, nameAr: a.nameAr, price: Number(a.price || 0) }));

        // Free ingredient removals
        const allowedRemovals = Array.isArray(menuItem.removableIngredients)
          ? menuItem.removableIngredients
          : [];
        const verifiedRemovals =
          features.advancedModifiers && Array.isArray(reqItem.removals)
            ? reqItem.removals
                .map((r) => String(r || '').trim())
                .filter((r) => r && (allowedRemovals.includes(r) || r.startsWith('بدون ')))
                .slice(0, 6)
            : [];

        const extrasSum =
          verifiedModifiers.reduce((s, m) => s + m.price, 0) +
          verifiedAddons.reduce((s, a) => s + a.price, 0);
        const lineTotal = (menuItem.price + extrasSum) * qty;
        subtotal += lineTotal;

        verifiedItems.push({
          itemId: menuItem.id,
          nameAr: menuItem.nameAr,
          unitPrice: menuItem.price,
          quantity: qty,
          modifiers: verifiedModifiers,
          addons: verifiedAddons,
          removals: verifiedRemovals,
          lineTotal,
        });
      }

      // Promo Code
      let discountAmount = 0;
      let appliedPromoCode = null;
      let promoFreeDelivery = false;
      if (features.promoCodes && body.promoCode) {
        const promoRes = evaluatePromoCode(body.promoCode, subtotal, tenantData.promoCodes);
        if (promoRes.valid) {
          discountAmount = promoRes.discountAmount;
          appliedPromoCode = promoRes.promo.code;
          promoFreeDelivery = promoRes.freeDelivery;
        }
      }

      // Phone Loyalty Check (3 Reward Types — Verified Server-Side on Completed Orders Only)
      let loyaltyFreeDelivery = false;
      let loyaltyDiscountAmount = 0;
      let loyaltyRewardApplied = false;
      let loyaltyRewardType = null;
      if (features.loyalty) {
        const existingOrders = await adapter.listOrders(slug);
        const loy = computeLoyaltyStatus(
          customerPhone,
          existingOrders,
          tenantData.settings,
          tenantData.menu
        );
        if (loy.isRewardOrder) {
          if (loy.rewardType === 'free_delivery' && fulfillmentType === 'delivery') {
            loyaltyFreeDelivery = true;
            loyaltyRewardApplied = true;
            loyaltyRewardType = 'free_delivery';
          } else if (loy.rewardType === 'fixed_discount') {
            const afterPromo = Math.max(0, subtotal - discountAmount);
            loyaltyDiscountAmount = Math.min(afterPromo, loy.rewardDiscountAmount);
            if (loyaltyDiscountAmount > 0) {
              loyaltyRewardApplied = true;
              loyaltyRewardType = 'fixed_discount';
            }
          } else if (loy.rewardType === 'free_item' && loy.rewardFreeItem) {
            verifiedItems.push({
              itemId: loy.rewardFreeItem.id,
              nameAr: `${loy.rewardFreeItem.nameAr} (هدية ولاء 🎁)`,
              unitPrice: 0,
              quantity: 1,
              modifiers: [],
              addons: [],
              removals: [],
              lineTotal: 0,
              isLoyaltyGift: true,
            });
            loyaltyRewardApplied = true;
            loyaltyRewardType = 'free_item';
          }
        }
      }

      const gpsLocation =
        fulfillmentType === 'delivery' &&
        body.gpsLocation &&
        Number.isFinite(Number(body.gpsLocation.lat)) &&
        Number.isFinite(Number(body.gpsLocation.lng))
          ? { lat: Number(body.gpsLocation.lat), lng: Number(body.gpsLocation.lng) }
          : null;

      const availableBranches =
        features.maxBranches > 1 ? tenantData.branches : tenantData.branches.slice(0, 1);

      const subtotalAfterDiscounts = Math.max(0, subtotal - discountAmount - loyaltyDiscountAmount);

      const deliveryCalc = calculateDeliveryFee({
        fulfillmentType,
        subtotal: subtotalAfterDiscounts,
        rawSubtotal: subtotal,
        settings: tenantData.settings,
        storeInfo: tenantData.storeInfo,
        branches: availableBranches,
        gpsLocation,
        deliveryArea: body.deliveryArea,
        distancePricingEnabled: features.distancePricing,
        freeDeliveryOverride: promoFreeDelivery || loyaltyFreeDelivery,
      });

      const activeBranchesList = (availableBranches || []).filter((b) => b.active !== false);
      const requestedPickupBranch =
        fulfillmentType === 'pickup' && body.branchId
          ? activeBranchesList.find((b) => b.id === String(body.branchId))
          : null;
      const chosenBranch = requestedPickupBranch || deliveryCalc.branch || activeBranchesList[0] || null;

      const prefix = slug === 'jamr' ? 'JM' : slug.slice(0, 2).toUpperCase();
      const seq = await adapter.incrementOrderSeq(slug);
      const code = `${prefix}-${seq}`;
      const now = new Date().toISOString();
      const eventId =
        typeof body.eventId === 'string' && body.eventId.trim()
          ? body.eventId.trim().slice(0, 80)
          : crypto.randomUUID();

      const rawAttr = body.attribution && typeof body.attribution === 'object' ? body.attribution : null;
      const attribution = rawAttr
        ? {
            utm_source: String(rawAttr.utm_source || '').slice(0, 64),
            utm_medium: String(rawAttr.utm_medium || '').slice(0, 64),
            utm_campaign: String(rawAttr.utm_campaign || '').slice(0, 96),
            utm_content: String(rawAttr.utm_content || '').slice(0, 96),
            fbclid: String(rawAttr.fbclid || '').slice(0, 128),
            ttclid: String(rawAttr.ttclid || '').slice(0, 128),
            gclid: String(rawAttr.gclid || '').slice(0, 128),
            fbc: String(rawAttr.fbc || '').slice(0, 160),
            fbp: String(rawAttr.fbp || '').slice(0, 160),
            landingUrl: String(rawAttr.landingUrl || '').slice(0, 240),
          }
        : null;

      const order = {
        code,
        requestId,
        eventId,
        status: 'new',
        fulfillmentType,
        paymentMethod: ['cash', 'zaincash', 'card'].includes(body.paymentMethod) ? body.paymentMethod : 'cash',
        customerName,
        customerPhone,
        deliveryArea: fulfillmentType === 'delivery' ? String(body.deliveryArea || '').trim() : '',
        deliveryLandmark: fulfillmentType === 'delivery' ? String(body.deliveryLandmark || '').trim() : '',
        gpsLocation,
        branchId: chosenBranch?.id || 'main',
        branchNameAr: chosenBranch?.nameAr || tenantData.storeInfo.addressShort || '',
        branchWhatsappIntl: chosenBranch?.whatsappIntl || tenantData.storeInfo.whatsappIntl || '',
        branchPhone: chosenBranch?.phone || tenantData.storeInfo.phonePrimary || '',
        distanceKm: deliveryCalc.distanceKm,
        pickupSlot: fulfillmentType === 'pickup' ? String(body.pickupSlot || 'asap') : null,
        pickupStyle: fulfillmentType === 'pickup' ? String(body.pickupStyle || 'counter') : null,
        carDetails: fulfillmentType === 'pickup' ? String(body.carDetails || '').trim() : '',
        notes: String(body.notes || '').trim(),
        items: verifiedItems,
        subtotal,
        discountAmount,
        loyaltyDiscountAmount,
        loyaltyRewardApplied,
        loyaltyRewardType,
        promoCode: appliedPromoCode,
        loyaltyFreeDelivery,
        deliveryFee: deliveryCalc.deliveryFee,
        total: subtotalAfterDiscounts + deliveryCalc.deliveryFee,
        ringCount: 0,
        lastRungAt: null,
        customerApproaching: false,
        attribution,
        createdAt: now,
        updatedAt: now,
      };

      await adapter.insertOrder(slug, order);
      const updatedOrders = await adapter.listOrders(slug);
      onBroadcast(slug, 'order:created', { order, stats: computeStats(updatedOrders) });

      if (features.capi) {
        fireMetaCapiPurchase({
          pixelId: tenantData.settings.metaPixelId,
          capiToken: tenantData.settings.capiToken,
          order,
          req,
        });
      }

      return sendJson(req, res, 201, { order });
    }

    // ==================== PROTECTED TENANT ADMIN ROUTES ====================
    if (!isTenantAdminAuthenticated(req, slug)) {
      return sendJson(req, res, 401, { error: 'يرجى تسجيل الدخول للوحة الإدارة' });
    }

    // List All Tenant Orders + Admin Extra Settings (promoCodes, hasCapiToken)
    if (req.method === 'GET' && subPath === '/orders') {
      const orders = await adapter.listOrders(slug);
      return sendJson(req, res, 200, {
        orders,
        stats: computeStats(orders),
        promoCodes: tenantData.promoCodes,
        branches: tenantData.branches,
      });
    }

    // Export Customers CSV (Diwan / Signature only)
    if (req.method === 'GET' && subPath === '/customers.csv') {
      if (!features.customerCsvExport) {
        return sendJson(req, res, 403, { error: 'تصدير قاعدة الزبائن متاح في باقة دِيوان المَعزَب' });
      }
      const orders = await adapter.listOrders(slug);
      const csv = buildCustomersCsv(orders);
      res.statusCode = 200;
      setCorsHeaders(req, res);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${slug}-customers.csv"`);
      res.end(csv);
      return;
    }

    // 1-Tap Cashier QR Pager Ticket Creation
    if (req.method === 'POST' && subPath === '/pagers') {
      if (!features.qrPager) {
        return sendJson(req, res, 403, { error: 'البيجر الرقمي بالـ QR متاح ابتداءً من باقة مَعزَب عَزيمة' });
      }
      const body = await parseBody(req);
      const seq = await adapter.incrementOrderSeq(slug);
      const code = `P-${seq}`;
      const now = new Date().toISOString();
      const activeBranches = (tenantData.branches || []).filter((b) => b.active !== false);
      const chosenBranch =
        activeBranches.find((b) => b.id === body.branchId) ||
        activeBranches[0] || {
          id: 'main',
          nameAr: tenantData.storeInfo.addressShort || tenantData.storeInfo.nameAr || 'الفرع الرئيسي',
          whatsappIntl: tenantData.storeInfo.whatsappIntl || '',
        };
      const cleanPhone = normalizeIraqiPhone(body.customerPhone);
      const labelAr = String(body.labelAr || '').trim().slice(0, 80) || 'تذكرة استلام صالة (بيجر QR)';
      const order = {
        code,
        isPager: true,
        status: 'preparing',
        fulfillmentType: 'pickup',
        paymentMethod: 'cash',
        customerName: String(body.customerName || '').trim().slice(0, 60) || `زبون الصالة #${code}`,
        customerPhone: cleanPhone.length >= 10 ? cleanPhone : '',
        deliveryArea: '',
        deliveryLandmark: '',
        gpsLocation: null,
        branchId: chosenBranch.id,
        branchNameAr: chosenBranch.nameAr,
        branchWhatsappIntl: chosenBranch.whatsappIntl || tenantData.storeInfo.whatsappIntl || '',
        distanceKm: null,
        pickupSlot: 'asap',
        pickupStyle: body.pickupStyle === 'curbside' ? 'curbside' : 'counter',
        carDetails: String(body.carDetails || '').trim().slice(0, 80),
        notes: String(body.notes || '').trim().slice(0, 200),
        items: [
          {
            itemId: 'pager-ticket',
            nameAr: labelAr,
            unitPrice: 0,
            quantity: 1,
            modifiers: [],
            addons: [],
            removals: [],
            lineTotal: 0,
          },
        ],
        subtotal: 0,
        discountAmount: 0,
        loyaltyDiscountAmount: 0,
        loyaltyRewardApplied: false,
        loyaltyRewardType: null,
        promoCode: null,
        loyaltyFreeDelivery: false,
        deliveryFee: 0,
        total: 0,
        ringCount: 0,
        lastRungAt: null,
        customerApproaching: false,
        attribution: null,
        createdAt: now,
        updatedAt: now,
      };
      await adapter.insertOrder(slug, order);
      const orders = await adapter.listOrders(slug);
      const stats = computeStats(orders);
      onBroadcast(slug, 'order:created', { order, stats });
      return sendJson(req, res, 201, { order, stats });
    }

    // Re-ring QR Pager (buzz customer's phone + optional WhatsApp alert)
    const ringMatch = subPath.match(/^\/orders\/([A-Za-z0-9-]+)\/ring$/);
    if (req.method === 'POST' && ringMatch) {
      if (!features.qrPager) {
        return sendJson(req, res, 403, { error: 'البيجر الرقمي بالـ QR متاح في باقة مَعزَب عَزيمة فما فوق' });
      }
      const code = ringMatch[1].toUpperCase();
      const existing = await adapter.getOrderByCode(slug, code);
      if (!existing) return sendJson(req, res, 404, { error: 'الطلب غير موجود' });
      const body = await parseBody(req);
      const patch = {
        ringCount: Number(existing.ringCount || 0) + 1,
        lastRungAt: new Date().toISOString(),
      };
      if (body.markReady && ['new', 'preparing'].includes(existing.status)) {
        patch.status = 'ready';
      }
      const updated = await adapter.updateOrder(slug, code, patch);
      const orders = await adapter.listOrders(slug);
      const stats = computeStats(orders);
      onBroadcast(slug, 'order:updated', { order: updated, stats });

      let whatsapp = { attempted: false, sent: false, mode: tenantData.settings.whatsappGatewayMode || 'manual' };
      if (features.whatsappAutomation && updated.customerPhone) {
        const msg = `🔔 نداء من ${tenantData.storeInfo.nameAr}: طلبك #${updated.code} جاهز للاستلام الآن على الكاونتر!`;
        whatsapp = await sendWhatsappNotification({
          settings: tenantData.settings,
          storeInfo: tenantData.storeInfo,
          toPhone: updated.customerPhone,
          message: msg,
          event: 'pager_ring',
          slug,
          orderCode: updated.code,
          customerName: updated.customerName,
        });
      }
      return sendJson(req, res, 200, { ok: true, order: updated, stats, whatsapp });
    }

    // Nearby Neighbors Radar (<= X km, inactive >= Y days)
    if (req.method === 'GET' && subPath === '/customers/nearby') {
      if (!features.proximityMarketing) {
        return sendJson(req, res, 403, { error: 'رادار الزبائن القريبين متاح في باقة دِيوان المَعزَب' });
      }
      const maxKm = Number(url.searchParams.get('maxKm') || 2);
      const inactiveDays = Number(url.searchParams.get('inactiveDays') ?? 7);
      const branchId = String(url.searchParams.get('branchId') || 'all');
      const promoCode = String(url.searchParams.get('promoCode') || '');
      const proto = req.headers?.['x-forwarded-proto'] || 'https';
      const host = req.headers?.host || 'jamr-smash.vercel.app';
      const publicMenuUrl = `${proto}://${host}/s/${slug}`;
      const orders = await adapter.listOrders(slug);
      const result = findNearbyCustomers({
        orders,
        branches: tenantData.branches,
        storeInfo: tenantData.storeInfo,
        maxKm,
        inactiveDays,
        branchId,
        promoCode,
        publicMenuUrl,
      });
      return sendJson(req, res, 200, result);
    }

    // Automated WhatsApp Campaign / Test Sender (Diwan / Signature)
    if (req.method === 'POST' && subPath === '/whatsapp/send') {
      if (!features.whatsappAutomation) {
        return sendJson(req, res, 403, { error: 'الربط الآلي للواتساب متاح في باقة دِيوان المَعزَب' });
      }
      const body = await parseBody(req);
      const recipients = Array.isArray(body.recipients) ? body.recipients.slice(0, 25) : [];
      if (!recipients.length) {
        return sendJson(req, res, 400, { error: 'لا يوجد مستلمون لإرسال الرسالة' });
      }
      if ((tenantData.settings.whatsappGatewayMode || 'manual') === 'manual') {
        return sendJson(req, res, 400, { error: 'فعّل بوابة الواتساب الآلية أولاً أو استخدم الإرسال السريع اليدوي' });
      }
      let sentCount = 0;
      let attemptedCount = 0;
      for (const rec of recipients) {
        const r = await sendWhatsappNotification({
          settings: tenantData.settings,
          storeInfo: tenantData.storeInfo,
          toPhone: rec.phone,
          message: String(rec.message || '').trim(),
          event: 'proximity_campaign',
          slug,
          customerName: String(rec.customerName || ''),
        });
        if (r.attempted) attemptedCount += 1;
        if (r.sent) sentCount += 1;
      }
      return sendJson(req, res, 200, {
        ok: true,
        sentCount,
        attemptedCount,
        mode: tenantData.settings.whatsappGatewayMode,
      });
    }

    // Update Order Status
    const statusMatch = subPath.match(/^\/orders\/([A-Za-z0-9-]+)\/status$/);
    if (req.method === 'PATCH' && statusMatch) {
      const code = statusMatch[1].toUpperCase();
      const body = await parseBody(req);
      if (!VALID_STATUSES.includes(body.status)) {
        return sendJson(req, res, 400, { error: 'حالة غير صالحة' });
      }
      const existing = await adapter.getOrderByCode(slug, code);
      if (!existing) return sendJson(req, res, 404, { error: 'الطلب غير موجود' });

      const patch = { status: body.status };
      if (body.status === 'ready') {
        patch.ringCount = Number(existing.ringCount || 0) + 1;
        patch.lastRungAt = new Date().toISOString();
      }
      const updated = await adapter.updateOrder(slug, code, patch);
      const orders = await adapter.listOrders(slug);
      const stats = computeStats(orders);
      onBroadcast(slug, 'order:updated', { order: updated, stats });

      // Non-blocking Automated WhatsApp Triggers (Ready Pager / Completed Stamp)
      if (features.whatsappAutomation && updated.customerPhone) {
        if (body.status === 'ready' && tenantData.settings.whatsappAutoNotifyReady !== false) {
          const readyMsg =
            updated.fulfillmentType === 'pickup'
              ? `🔔 مرحباً ${updated.customerName}، طلبك #${updated.code} من ${tenantData.storeInfo.nameAr} جاهز للاستلام الآن على الكاونتر!`
              : `🛵 مرحباً ${updated.customerName}، طلبك #${updated.code} من ${tenantData.storeInfo.nameAr} طلع للتوصيل وبالطريق إليك!`;
          sendWhatsappNotification({
            settings: tenantData.settings,
            storeInfo: tenantData.storeInfo,
            toPhone: updated.customerPhone,
            message: readyMsg,
            event: 'order_ready',
            slug,
            orderCode: updated.code,
            customerName: updated.customerName,
          }).catch(() => {});
        } else if (
          body.status === 'completed' &&
          features.loyalty &&
          tenantData.settings.whatsappAutoNotifyStamp !== false
        ) {
          const loy = computeLoyaltyStatus(
            updated.customerPhone,
            orders,
            tenantData.settings,
            tenantData.menu
          );
          const stampMsg = loy.isRewardOrder
            ? `🎉 شكراً لطلبك من ${tenantData.storeInfo.nameAr}! اكتملت أختامك (${loy.stampsEarned}/${loy.stampsTarget}) وطلبك القادم هديتك (${loy.rewardLabelAr}) مفعّلة تلقائياً برقمك!`
            : `🎁 شكراً لطلبك من ${tenantData.storeInfo.nameAr}! حصلت على ختم ولاء جديد (${loy.stampsEarned} من ${loy.stampsTarget}) — باقي ${loy.ordersUntilReward} طلب لهديتك (${loy.rewardLabelAr}).`;
          sendWhatsappNotification({
            settings: tenantData.settings,
            storeInfo: tenantData.storeInfo,
            toPhone: updated.customerPhone,
            message: stampMsg,
            event: 'loyalty_stamp_earned',
            slug,
            orderCode: updated.code,
            customerName: updated.customerName,
          }).catch(() => {});
        }
      }

      return sendJson(req, res, 200, { order: updated, stats });
    }

    // Add Menu Item
    if (req.method === 'POST' && subPath === '/menu') {
      const body = await parseBody(req);
      const nameAr = String(body.nameAr || '').trim();
      const price = Number(body.price);
      if (!nameAr || !Number.isFinite(price) || price < 250) {
        return sendJson(req, res, 400, { error: 'أدخل الاسم والسعر' });
      }
      const categoryId = tenantData.categories.some((c) => c.id === body.categoryId)
        ? body.categoryId
        : tenantData.categories[0]?.id || 'burgers';
      const customImage = isSafeImageRef(body.image, 600_000) ? body.image.trim() : null;
      const customCutout = isSafeImageRef(body.cutoutImage, 600_000) ? body.cutoutImage.trim() : null;
      const defaultStem =
        categoryId === 'burgers'
          ? 'jamr-classic'
          : categoryId === 'chicken'
          ? 'jamr-chicken'
          : categoryId === 'boxes'
          ? 'jamr-box'
          : categoryId === 'sauces'
          ? 'jamr-signature-dip'
          : categoryId === 'drinks'
          ? 'jamr-mojito'
          : 'jamr-fries';
      const isAlphaImage = (src) =>
        /^data:image\/(webp|png)/i.test(src || '') || /\.(webp|png)(\?|$)/i.test(src || '');
      const removals = Array.isArray(body.removableIngredients)
        ? body.removableIngredients.map((s) => String(s || '').trim()).filter(Boolean).slice(0, 8)
        : [];
      const item = {
        id: `item-${Date.now().toString(36)}`,
        categoryId,
        nameAr,
        nameEn: String(body.nameEn || '').trim() || 'Special',
        description: String(body.description || '').trim() || 'محضّر طازجاً يومياً',
        price: Math.round(price),
        image: customImage || `/images/${defaultStem}.jpg`,
        cutoutImage:
          customCutout ||
          (customImage ? (isAlphaImage(customImage) ? customImage : '') : `/images/cutouts/${defaultStem}.webp`),
        badge: String(body.badge || '').trim() || 'جديد',
        featured: Boolean(body.featured),
        available: true,
        crossSell: categoryId === 'drinks',
        removableIngredients: removals,
      };
      tenantData.menu.push(item);
      await adapter.saveTenantData(slug, tenantData);
      onBroadcast(slug, 'menu:updated', { menu: tenantData.menu });
      return sendJson(req, res, 201, { item, menu: tenantData.menu });
    }

    // Edit or Delete Menu Item
    const menuMatch = subPath.match(/^\/menu\/([A-Za-z0-9-_]+)$/);
    if (req.method === 'PATCH' && menuMatch) {
      const item = tenantData.menu.find((m) => m.id === menuMatch[1]);
      if (!item) return sendJson(req, res, 404, { error: 'الصنف غير موجود' });
      const body = await parseBody(req);
      if (typeof body.nameAr === 'string' && body.nameAr.trim()) item.nameAr = body.nameAr.trim();
      if (typeof body.nameEn === 'string' && body.nameEn.trim()) item.nameEn = body.nameEn.trim();
      if (typeof body.description === 'string') item.description = body.description.trim();
      if (typeof body.badge === 'string') item.badge = body.badge.trim();
      if (Number.isFinite(Number(body.price)) && Number(body.price) >= 250) {
        item.price = Math.round(Number(body.price));
      }
      if (typeof body.available === 'boolean') item.available = body.available;
      if (typeof body.featured === 'boolean') item.featured = body.featured;
      if (body.image !== undefined) {
        if (!isSafeImageRef(body.image, 600_000)) {
          return sendJson(req, res, 400, { error: 'صورة الصنف غير صالحة أو حجمها كبير جداً' });
        }
        item.image = body.image.trim();
        if (body.cutoutImage === undefined) {
          item.cutoutImage =
            /^data:image\/(webp|png)/i.test(item.image) || /\.(webp|png)(\?|$)/i.test(item.image)
              ? item.image
              : '';
        }
      }
      if (body.cutoutImage !== undefined) {
        if (body.cutoutImage === '') {
          item.cutoutImage = '';
        } else if (!isSafeImageRef(body.cutoutImage, 600_000)) {
          return sendJson(req, res, 400, { error: 'صورة المجسّم غير صالحة أو حجمها كبير جداً' });
        } else {
          item.cutoutImage = body.cutoutImage.trim();
        }
      }
      await adapter.saveTenantData(slug, tenantData);
      onBroadcast(slug, 'menu:updated', { menu: tenantData.menu });
      return sendJson(req, res, 200, { item, menu: tenantData.menu });
    }

    if (req.method === 'DELETE' && menuMatch) {
      const idx = tenantData.menu.findIndex((m) => m.id === menuMatch[1]);
      if (idx === -1) return sendJson(req, res, 404, { error: 'الصنف غير موجود' });
      tenantData.menu.splice(idx, 1);
      await adapter.saveTenantData(slug, tenantData);
      onBroadcast(slug, 'menu:updated', { menu: tenantData.menu });
      return sendJson(req, res, 200, { ok: true, menu: tenantData.menu });
    }

    // Update Store Info (White-Label Branding Studio)
    if (req.method === 'PATCH' && subPath === '/store-info') {
      const body = await parseBody(req);
      for (const key of [
        'nameAr',
        'nameEn',
        'subtitleAr',
        'tagline',
        'addressAr',
        'addressShort',
        'hoursText',
        'phonePrimary',
        'whatsappIntl',
        'instagramUrl',
        'handle',
        'mapsUrl',
      ]) {
        if (typeof body[key] === 'string') {
          tenantData.storeInfo[key] = body[key].trim();
        }
      }
      if (body.logoImage !== undefined) {
        if (!isSafeImageRef(body.logoImage, 400_000)) {
          return sendJson(req, res, 400, { error: 'صورة اللوغو غير صالحة أو أكبر من 400KB' });
        }
        tenantData.storeInfo.logoImage = body.logoImage.trim();
      }
      if (body.coverImage !== undefined) {
        if (!isSafeImageRef(body.coverImage, 600_000)) {
          return sendJson(req, res, 400, { error: 'صورة الغلاف غير صالحة أو أكبر من 600KB' });
        }
        tenantData.storeInfo.coverImage = body.coverImage.trim();
      }
      if (body.accentColor !== undefined) {
        const hex = String(body.accentColor || '').trim();
        if (!HEX_COLOR_RE.test(hex)) {
          return sendJson(req, res, 400, { error: 'كود اللون غير صالح (مثل #C8281D)' });
        }
        tenantData.storeInfo.accentColor = hex.toUpperCase();
      }
      await adapter.saveTenantData(slug, tenantData);
      onBroadcast(slug, 'storeInfo:updated', { storeInfo: tenantData.storeInfo });
      return sendJson(req, res, 200, { storeInfo: tenantData.storeInfo });
    }

    // Update Settings (Operations, Marketing Pixels, Promos, Branches, POS, PIN)
    if (req.method === 'PATCH' && subPath === '/settings') {
      const body = await parseBody(req);
      if (body.theme !== undefined) {
        if (!VALID_THEMES.includes(body.theme)) {
          return sendJson(req, res, 400, { error: 'ستايل التصميم غير صالح' });
        }
        tenantData.settings.theme = body.theme;
      }
      if (body.stagePalette !== undefined) {
        if (!VALID_STAGE_PALETTES.includes(body.stagePalette)) {
          return sendJson(req, res, 400, { error: 'لون المسرح غير صالح' });
        }
        tenantData.settings.stagePalette = body.stagePalette;
      }
      for (const key of [
        'isOpen',
        'deliveryEnabled',
        'pickupEnabled',
        'deliveryFee',
        'freeDeliveryThreshold',
        'deliveryZoneNote',
        'estimatedDeliveryMins',
        'estimatedPickupMins',
      ]) {
        if (body[key] !== undefined) tenantData.settings[key] = body[key];
      }

      if (features.distancePricing && ['flat', 'distance'].includes(body.deliveryPricingMode)) {
        tenantData.settings.deliveryPricingMode = body.deliveryPricingMode;
      }
      if (features.thermalPrint) {
        if (['58mm', '80mm'].includes(body.thermalPaperWidth)) {
          tenantData.settings.thermalPaperWidth = body.thermalPaperWidth;
        }
        if (typeof body.autoPrintOnAccept === 'boolean') {
          tenantData.settings.autoPrintOnAccept = body.autoPrintOnAccept;
        }
      }
      if (features.pixels) {
        if (typeof body.metaPixelId === 'string') {
          tenantData.settings.metaPixelId = body.metaPixelId.replace(/[^0-9]/g, '').slice(0, 32);
        }
        if (typeof body.tiktokPixelId === 'string') {
          tenantData.settings.tiktokPixelId = body.tiktokPixelId.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 48);
        }
      }
      if (features.capi && typeof body.capiToken === 'string' && body.capiToken.trim()) {
        tenantData.settings.capiToken = body.capiToken.trim();
      }
      if (features.loyalty) {
        if (body.loyaltyEveryNthOrder !== undefined) {
          const n = Math.max(2, Math.min(20, Math.round(Number(body.loyaltyEveryNthOrder) || 5)));
          tenantData.settings.loyaltyEveryNthOrder = n;
        }
        if (VALID_LOYALTY_REWARDS.includes(body.loyaltyRewardType)) {
          tenantData.settings.loyaltyRewardType = body.loyaltyRewardType;
        }
        if (body.loyaltyDiscountAmount !== undefined) {
          tenantData.settings.loyaltyDiscountAmount = Math.max(
            500,
            Math.min(50000, Math.round(Number(body.loyaltyDiscountAmount) || 3000))
          );
        }
        if (typeof body.loyaltyFreeItemId === 'string' && body.loyaltyFreeItemId.trim()) {
          tenantData.settings.loyaltyFreeItemId = body.loyaltyFreeItemId.trim();
        }
      }
      if (features.whatsappAutomation) {
        if (VALID_WHATSAPP_MODES.includes(body.whatsappGatewayMode)) {
          tenantData.settings.whatsappGatewayMode = body.whatsappGatewayMode;
        }
        if (typeof body.whatsappWebhookUrl === 'string') {
          const trimmedUrl = body.whatsappWebhookUrl.trim();
          if (trimmedUrl && !isSafeExternalWebhookUrl(trimmedUrl)) {
            return sendJson(req, res, 400, {
              error: 'رابط Webhook غير صالح — يجب أن يبدأ بـ https:// ويكون نطاقاً خارجياً آمناً',
            });
          }
          tenantData.settings.whatsappWebhookUrl = trimmedUrl;
        }
        if (typeof body.whatsappInstanceId === 'string') {
          tenantData.settings.whatsappInstanceId = body.whatsappInstanceId.trim().slice(0, 120);
        }
        if (body.clearWhatsappToken === true) {
          tenantData.settings.whatsappApiToken = '';
        } else if (typeof body.whatsappApiToken === 'string' && body.whatsappApiToken.trim()) {
          tenantData.settings.whatsappApiToken = body.whatsappApiToken.trim().slice(0, 400);
        }
        if (typeof body.whatsappAutoNotifyReady === 'boolean') {
          tenantData.settings.whatsappAutoNotifyReady = body.whatsappAutoNotifyReady;
        }
        if (typeof body.whatsappAutoNotifyStamp === 'boolean') {
          tenantData.settings.whatsappAutoNotifyStamp = body.whatsappAutoNotifyStamp;
        }
      }
      if (features.promoCodes && Array.isArray(body.promoCodes)) {
        tenantData.promoCodes = body.promoCodes
          .map((p) => ({
            code: String(p.code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24),
            type: ['percent', 'fixed', 'free_delivery'].includes(p.type) ? p.type : 'percent',
            value: Math.max(0, Math.round(Number(p.value) || 0)),
            maxDiscount: Math.max(0, Math.round(Number(p.maxDiscount) || 0)),
            minSubtotal: Math.max(0, Math.round(Number(p.minSubtotal) || 0)),
            active: p.active !== false,
            labelAr: String(p.labelAr || '').trim(),
          }))
          .filter((p) => p.code.length >= 2)
          .slice(0, 30);
      }
      if (features.maxBranches > 1 && Array.isArray(body.branches) && body.branches.length > 0) {
        tenantData.branches = body.branches
          .slice(0, features.maxBranches)
          .map((b, i) => ({
            id: String(b.id || `branch-${i + 1}`).trim(),
            nameAr: String(b.nameAr || `فرع ${i + 1}`).trim(),
            addressAr: String(b.addressAr || '').trim(),
            coordinates: {
              lat: Number(b.coordinates?.lat) || 33.3152,
              lng: Number(b.coordinates?.lng) || 44.3468,
            },
            phone: String(b.phone || tenantData.storeInfo.phonePrimary).trim(),
            whatsappIntl: String(b.whatsappIntl || tenantData.storeInfo.whatsappIntl).trim(),
            active: b.active !== false,
          }));
      }

      if (typeof body.newAdminPin === 'string' && body.newAdminPin.trim().length >= 4) {
        const nextMeta = { ...tenantMeta, adminPinHash: hashSecret(body.newAdminPin.trim()) };
        await adapter.saveTenantMeta(slug, nextMeta);
      }

      await adapter.saveTenantData(slug, tenantData);
      const safeSettings = {
        ...tenantData.settings,
        hasCapiToken: Boolean(tenantData.settings.capiToken || process.env.META_CAPI_TOKEN),
        hasWhatsappToken: Boolean(tenantData.settings.whatsappApiToken),
      };
      delete safeSettings.capiToken;
      delete safeSettings.whatsappApiToken;
      onBroadcast(slug, 'settings:updated', { settings: safeSettings });
      return sendJson(req, res, 200, {
        settings: safeSettings,
        promoCodes: tenantData.promoCodes,
        branches: tenantData.branches,
      });
    }

    // Update 3D Burger Builder Config (Azeema / Diwan / Signature)
    if (req.method === 'PATCH' && subPath === '/burger-builder') {
      if (!features.burgerBuilder) {
        return sendJson(req, res, 403, { error: 'مختبر تصميم البرجر 3D متاح في باقة مَعزَب عَزيمة فأعلى' });
      }
      const body = await parseBody(req);
      tenantData.burgerBuilder = normalizeBurgerBuilderConfig({
        ...(tenantData.burgerBuilder || {}),
        ...(body && typeof body === 'object' ? body : {}),
      });
      await adapter.saveTenantData(slug, tenantData);
      onBroadcast(slug, 'settings:updated', { settings: tenantData.settings });
      return sendJson(req, res, 200, { ok: true, burgerBuilder: tenantData.burgerBuilder });
    }

    return sendJson(req, res, 404, { error: 'Endpoint not found' });
  } catch (err) {
    console.error('[apiRouter]', err);
    return sendJson(req, res, 500, { error: err.message || 'Server error' });
  }
}
