import { neon } from '@neondatabase/serverless';
import { INITIAL_STORE } from '../server/seed.mjs';

let sqlClient = null;
let tableReady = false;
let memoryFallback = null;

function getSql() {
  const connStr = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!connStr) return null;
  if (!sqlClient) sqlClient = neon(connStr);
  return sqlClient;
}

const VALID_THEMES = ['clean', 'joeburger', 'twoguys'];
const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

function isSafeImageRef(val, maxLen) {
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

function normalizeState(state) {
  if (!state || typeof state !== 'object') return structuredClone(INITIAL_STORE);
  state.storeInfo = { ...INITIAL_STORE.storeInfo, ...(state.storeInfo || {}) };
  state.settings = { ...INITIAL_STORE.settings, ...(state.settings || {}) };
  if (!VALID_THEMES.includes(state.settings.theme)) state.settings.theme = 'clean';
  if (!HEX_COLOR_RE.test(state.storeInfo.accentColor || '')) {
    state.storeInfo.accentColor = INITIAL_STORE.storeInfo.accentColor;
  }
  return state;
}

async function loadState() {
  const sql = getSql();
  if (!sql) {
    if (!memoryFallback) memoryFallback = structuredClone(INITIAL_STORE);
    return normalizeState(memoryFallback);
  }

  if (!tableReady) {
    await sql`
      CREATE TABLE IF NOT EXISTS jamr_state (
        id TEXT PRIMARY KEY,
        data JSONB NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    tableReady = true;
  }

  const rows = await sql`SELECT data FROM jamr_state WHERE id = 'main' LIMIT 1`;
  if (rows.length > 0 && rows[0].data) {
    return normalizeState(rows[0].data);
  }

  const seed = structuredClone(INITIAL_STORE);
  await sql`
    INSERT INTO jamr_state (id, data, updated_at)
    VALUES ('main', ${JSON.stringify(seed)}::jsonb, NOW())
    ON CONFLICT (id) DO NOTHING
  `;
  return normalizeState(seed);
}

async function saveState(state) {
  const sql = getSql();
  if (!sql) {
    memoryFallback = state;
    return;
  }
  await sql`
    INSERT INTO jamr_state (id, data, updated_at)
    VALUES ('main', ${JSON.stringify(state)}::jsonb, NOW())
    ON CONFLICT (id) DO UPDATE
      SET data = EXCLUDED.data,
          updated_at = NOW()
  `;
}

function computeStats(db) {
  const validOrders = db.orders.filter((o) => o.status !== 'cancelled');
  const totalRevenue = validOrders.reduce((sum, o) => sum + Number(o.total || 0), 0);
  const newCount = db.orders.filter((o) => o.status === 'new').length;
  const preparingCount = db.orders.filter((o) => o.status === 'preparing').length;
  const readyCount = db.orders.filter((o) => o.status === 'ready').length;
  const completedCount = db.orders.filter((o) => o.status === 'completed').length;
  const deliveryCount = validOrders.filter((o) => o.fulfillmentType === 'delivery').length;
  const pickupCount = validOrders.filter((o) => o.fulfillmentType === 'pickup').length;

  return {
    totalOrders: db.orders.length,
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

function sendJson(res, status, data) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.end(JSON.stringify(data));
}

async function parseBody(req) {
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

const VALID_STATUSES = ['new', 'preparing', 'ready', 'completed', 'cancelled'];

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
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

    // Health check
    if (req.method === 'GET' && pathname === '/api/health') {
      return sendJson(res, 200, { ok: true, db: Boolean(getSql()) });
    }

    // Bootstrap
    if (req.method === 'GET' && pathname === '/api/bootstrap') {
      const db = await loadState();
      return sendJson(res, 200, {
        storeInfo: db.storeInfo,
        settings: db.settings,
        categories: db.categories,
        addons: db.addons,
        menu: db.menu,
        stats: computeStats(db),
      });
    }

    // Orders list
    if (req.method === 'GET' && pathname === '/api/orders') {
      const db = await loadState();
      return sendJson(res, 200, { orders: db.orders, stats: computeStats(db) });
    }

    // Single order lookup
    const orderMatch = pathname.match(/^\/api\/orders\/([A-Za-z0-9-]+)$/);
    if (req.method === 'GET' && orderMatch) {
      const db = await loadState();
      const code = orderMatch[1].toUpperCase();
      const order = db.orders.find((o) => o.code.toUpperCase() === code);
      if (!order) return sendJson(res, 404, { error: 'الطلب غير موجود' });
      return sendJson(res, 200, { order });
    }

    // Create order
    if (req.method === 'POST' && pathname === '/api/orders') {
      const db = await loadState();
      const body = await parseBody(req);
      if (!db.settings.isOpen) {
        return sendJson(res, 400, { error: 'المطعم مغلق حالياً' });
      }
      const fulfillmentType = body.fulfillmentType === 'pickup' ? 'pickup' : 'delivery';
      const customerName = String(body.customerName || '').trim();
      const customerPhone = String(body.customerPhone || '').replace(/\s+/g, '').trim();
      if (!customerName) return sendJson(res, 400, { error: 'يرجى كتابة الاسم' });
      if (customerPhone.length < 9) return sendJson(res, 400, { error: 'يرجى إدخال رقم موبايل صحيح' });
      if (fulfillmentType === 'delivery' && !String(body.deliveryArea || '').trim()) {
        return sendJson(res, 400, { error: 'يرجى تحديد المنطقة' });
      }

      const rawItems = Array.isArray(body.items) ? body.items : [];
      if (!rawItems.length) return sendJson(res, 400, { error: 'السلة فارغة' });

      const verifiedItems = [];
      let subtotal = 0;

      for (const reqItem of rawItems) {
        const menuItem = db.menu.find((m) => m.id === reqItem.itemId);
        if (!menuItem || !menuItem.available) {
          return sendJson(res, 400, { error: 'أحد الأصناف غير متوفر حالياً' });
        }
        const qty = Math.max(1, Math.min(25, Number(reqItem.quantity) || 1));
        const addonIds = Array.isArray(reqItem.addonIds) ? reqItem.addonIds : [];
        const verifiedAddons = addonIds
          .map((aid) => db.addons.find((a) => a.id === aid))
          .filter(Boolean)
          .map((a) => ({ id: a.id, nameAr: a.nameAr, price: a.price }));

        const lineTotal = (menuItem.price + verifiedAddons.reduce((s, a) => s + a.price, 0)) * qty;
        subtotal += lineTotal;
        verifiedItems.push({
          itemId: menuItem.id,
          nameAr: menuItem.nameAr,
          unitPrice: menuItem.price,
          quantity: qty,
          addons: verifiedAddons,
          lineTotal,
        });
      }

      const deliveryFee =
        fulfillmentType === 'delivery'
          ? subtotal >= db.settings.freeDeliveryThreshold
            ? 0
            : db.settings.deliveryFee
          : 0;

      const code = `JM-${db.nextOrderSeq++}`;
      const now = new Date().toISOString();
      const order = {
        code,
        status: 'new',
        fulfillmentType,
        paymentMethod: ['cash', 'zaincash', 'card'].includes(body.paymentMethod) ? body.paymentMethod : 'cash',
        customerName,
        customerPhone,
        deliveryArea: fulfillmentType === 'delivery' ? String(body.deliveryArea || '').trim() : '',
        deliveryLandmark: fulfillmentType === 'delivery' ? String(body.deliveryLandmark || '').trim() : '',
        gpsLocation:
          fulfillmentType === 'delivery' && body.gpsLocation && Number.isFinite(body.gpsLocation.lat)
            ? { lat: Number(body.gpsLocation.lat), lng: Number(body.gpsLocation.lng) }
            : null,
        pickupSlot: fulfillmentType === 'pickup' ? String(body.pickupSlot || 'asap') : null,
        pickupStyle: fulfillmentType === 'pickup' ? String(body.pickupStyle || 'counter') : null,
        carDetails: fulfillmentType === 'pickup' ? String(body.carDetails || '').trim() : '',
        notes: String(body.notes || '').trim(),
        items: verifiedItems,
        subtotal,
        deliveryFee,
        total: subtotal + deliveryFee,
        createdAt: now,
        updatedAt: now,
      };

      db.orders.unshift(order);
      await saveState(db);
      return sendJson(res, 201, { order, stats: computeStats(db) });
    }

    // Update order status
    const statusMatch = pathname.match(/^\/api\/orders\/([A-Za-z0-9-]+)\/status$/);
    if (req.method === 'PATCH' && statusMatch) {
      const db = await loadState();
      const code = statusMatch[1].toUpperCase();
      const body = await parseBody(req);
      const order = db.orders.find((o) => o.code.toUpperCase() === code);
      if (!order) return sendJson(res, 404, { error: 'الطلب غير موجود' });
      if (!VALID_STATUSES.includes(body.status)) return sendJson(res, 400, { error: 'حالة غير صالحة' });
      order.status = body.status;
      order.updatedAt = new Date().toISOString();
      await saveState(db);
      return sendJson(res, 200, { order, stats: computeStats(db) });
    }

    // Add menu item
    if (req.method === 'POST' && pathname === '/api/menu') {
      const db = await loadState();
      const body = await parseBody(req);
      const nameAr = String(body.nameAr || '').trim();
      const price = Number(body.price);
      if (!nameAr || !Number.isFinite(price) || price < 250) {
        return sendJson(res, 400, { error: 'أدخل الاسم والسعر' });
      }
      const categoryId = db.categories.some((c) => c.id === body.categoryId) ? body.categoryId : 'burgers';
      const customImage = isSafeImageRef(body.image, 600_000) ? body.image.trim() : null;
      const item = {
        id: `item-${Date.now().toString(36)}`,
        categoryId,
        nameAr,
        nameEn: String(body.nameEn || '').trim() || 'JAMR Special',
        description: String(body.description || '').trim() || 'محضّر طازجاً على الجمر',
        price: Math.round(price),
        image: customImage || (categoryId === 'burgers' ? '/images/jamr-classic.jpg' : '/images/jamr-fries.jpg'),
        badge: String(body.badge || '').trim() || 'جديد',
        featured: false,
        available: true,
      };
      db.menu.push(item);
      await saveState(db);
      return sendJson(res, 201, { item, menu: db.menu });
    }

    // Edit or delete menu item
    const menuMatch = pathname.match(/^\/api\/menu\/([A-Za-z0-9-_]+)$/);
    if (req.method === 'PATCH' && menuMatch) {
      const db = await loadState();
      const item = db.menu.find((m) => m.id === menuMatch[1]);
      if (!item) return sendJson(res, 404, { error: 'الصنف غير موجود' });
      const body = await parseBody(req);
      if (typeof body.nameAr === 'string' && body.nameAr.trim()) item.nameAr = body.nameAr.trim();
      if (typeof body.nameEn === 'string' && body.nameEn.trim()) item.nameEn = body.nameEn.trim();
      if (typeof body.description === 'string') item.description = body.description.trim();
      if (typeof body.badge === 'string') item.badge = body.badge.trim();
      if (Number.isFinite(Number(body.price)) && Number(body.price) >= 250) {
        item.price = Math.round(Number(body.price));
      }
      if (typeof body.available === 'boolean') item.available = body.available;
      if (body.image !== undefined) {
        if (!isSafeImageRef(body.image, 600_000)) {
          return sendJson(res, 400, { error: 'صورة الصنف غير صالحة أو حجمها كبير جداً' });
        }
        item.image = body.image.trim();
      }
      await saveState(db);
      return sendJson(res, 200, { item, menu: db.menu });
    }

    if (req.method === 'DELETE' && menuMatch) {
      const db = await loadState();
      const idx = db.menu.findIndex((m) => m.id === menuMatch[1]);
      if (idx === -1) return sendJson(res, 404, { error: 'الصنف غير موجود' });
      db.menu.splice(idx, 1);
      await saveState(db);
      return sendJson(res, 200, { ok: true, menu: db.menu });
    }

    // Update store info (White-Label Branding Studio)
    if (req.method === 'PATCH' && pathname === '/api/store-info') {
      const db = await loadState();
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
          db.storeInfo[key] = body[key].trim();
        }
      }
      if (body.logoImage !== undefined) {
        if (!isSafeImageRef(body.logoImage, 400_000)) {
          return sendJson(res, 400, { error: 'صورة اللوغو غير صالحة أو أكبر من 400KB' });
        }
        db.storeInfo.logoImage = body.logoImage.trim();
      }
      if (body.coverImage !== undefined) {
        if (!isSafeImageRef(body.coverImage, 600_000)) {
          return sendJson(res, 400, { error: 'صورة الغلاف غير صالحة أو أكبر من 600KB' });
        }
        db.storeInfo.coverImage = body.coverImage.trim();
      }
      if (body.accentColor !== undefined) {
        const hex = String(body.accentColor || '').trim();
        if (!HEX_COLOR_RE.test(hex)) {
          return sendJson(res, 400, { error: 'كود اللون غير صالح (مثل #C8281D)' });
        }
        db.storeInfo.accentColor = hex.toUpperCase();
      }
      await saveState(db);
      return sendJson(res, 200, { storeInfo: db.storeInfo });
    }

    // Update settings
    if (req.method === 'PATCH' && pathname === '/api/settings') {
      const db = await loadState();
      const body = await parseBody(req);
      if (body.theme !== undefined) {
        if (!VALID_THEMES.includes(body.theme)) {
          return sendJson(res, 400, { error: 'ستايل التصميم غير صالح' });
        }
        db.settings.theme = body.theme;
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
        if (body[key] !== undefined) db.settings[key] = body[key];
      }
      await saveState(db);
      return sendJson(res, 200, { settings: db.settings });
    }

    return sendJson(res, 404, { error: 'Endpoint not found' });
  } catch (err) {
    console.error('[api/index]', err);
    return sendJson(res, 500, { error: err.message || 'Server error' });
  }
}
