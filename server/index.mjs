import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { INITIAL_STORE } from './seed.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'store.json');
const PORT = Number(process.env.PORT || 3456);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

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

function normalizeStore(state) {
  if (!state || typeof state !== 'object') return structuredClone(INITIAL_STORE);
  state.storeInfo = { ...INITIAL_STORE.storeInfo, ...(state.storeInfo || {}) };
  state.settings = { ...INITIAL_STORE.settings, ...(state.settings || {}) };
  if (!VALID_THEMES.includes(state.settings.theme)) state.settings.theme = 'clean';
  if (!HEX_COLOR_RE.test(state.storeInfo.accentColor || '')) {
    state.storeInfo.accentColor = INITIAL_STORE.storeInfo.accentColor;
  }
  return state;
}

function ensureStore() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(INITIAL_STORE, null, 2), 'utf8');
    return normalizeStore(structuredClone(INITIAL_STORE));
  }
  try {
    return normalizeStore(JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')));
  } catch {
    fs.writeFileSync(DATA_FILE, JSON.stringify(INITIAL_STORE, null, 2), 'utf8');
    return normalizeStore(structuredClone(INITIAL_STORE));
  }
}

let db = ensureStore();

function saveStore() {
  const tmpFile = `${DATA_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpFile, DATA_FILE);
}

const sseClients = new Set();

function broadcast(event, payload) {
  const data = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(data);
    } catch {
      sseClients.delete(res);
    }
  }
}

setInterval(() => {
  for (const res of sseClients) {
    try {
      res.write(': ping\n\n');
    } catch {
      sseClients.delete(res);
    }
  }
}, 20000);

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 2_500_000) {
        reject(new Error('Payload too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function computeStats() {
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

function serveStaticFile(filePath, res) {
  const ext = path.extname(filePath).toLowerCase();
  const mime = MIME_TYPES[ext] || 'application/octet-stream';
  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(404);
      res.end('Not Found');
      return;
    }
    res.writeHead(200, {
      'Content-Type': mime,
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600',
    });
    res.end(content);
  });
}

const VALID_STATUSES = ['new', 'preparing', 'ready', 'completed', 'cancelled'];

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = decodeURIComponent(url.pathname);

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    res.end();
    return;
  }

  if (req.method === 'GET' && pathname === '/api/events') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'Access-Control-Allow-Origin': '*',
    });
    res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);
    sseClients.add(res);
    req.on('close', () => sseClients.delete(res));
    return;
  }

  if (req.method === 'GET' && pathname === '/api/bootstrap') {
    return sendJson(res, 200, {
      storeInfo: db.storeInfo,
      settings: db.settings,
      categories: db.categories,
      addons: db.addons,
      menu: db.menu,
      stats: computeStats(),
    });
  }

  if (req.method === 'GET' && pathname === '/api/orders') {
    return sendJson(res, 200, { orders: db.orders, stats: computeStats() });
  }

  const orderMatch = pathname.match(/^\/api\/orders\/([A-Za-z0-9-]+)$/);
  if (req.method === 'GET' && orderMatch) {
    const code = orderMatch[1].toUpperCase();
    const order = db.orders.find((o) => o.code.toUpperCase() === code);
    if (!order) return sendJson(res, 404, { error: 'الطلب غير موجود' });
    return sendJson(res, 200, { order });
  }

  if (req.method === 'POST' && pathname === '/api/orders') {
    try {
      const body = await readBody(req);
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
      saveStore();
      broadcast('order:created', { order, stats: computeStats() });
      return sendJson(res, 201, { order });
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  const statusMatch = pathname.match(/^\/api\/orders\/([A-Za-z0-9-]+)\/status$/);
  if (req.method === 'PATCH' && statusMatch) {
    try {
      const code = statusMatch[1].toUpperCase();
      const body = await readBody(req);
      const order = db.orders.find((o) => o.code.toUpperCase() === code);
      if (!order) return sendJson(res, 404, { error: 'الطلب غير موجود' });
      if (!VALID_STATUSES.includes(body.status)) return sendJson(res, 400, { error: 'حالة غير صالحة' });
      order.status = body.status;
      order.updatedAt = new Date().toISOString();
      saveStore();
      broadcast('order:updated', { order, stats: computeStats() });
      return sendJson(res, 200, { order, stats: computeStats() });
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  if (req.method === 'POST' && pathname === '/api/menu') {
    try {
      const body = await readBody(req);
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
      saveStore();
      broadcast('menu:updated', { menu: db.menu });
      return sendJson(res, 201, { item, menu: db.menu });
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  const menuMatch = pathname.match(/^\/api\/menu\/([A-Za-z0-9-_]+)$/);
  if (req.method === 'PATCH' && menuMatch) {
    try {
      const item = db.menu.find((m) => m.id === menuMatch[1]);
      if (!item) return sendJson(res, 404, { error: 'الصنف غير موجود' });
      const body = await readBody(req);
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
      saveStore();
      broadcast('menu:updated', { menu: db.menu });
      return sendJson(res, 200, { item, menu: db.menu });
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  if (req.method === 'DELETE' && menuMatch) {
    const idx = db.menu.findIndex((m) => m.id === menuMatch[1]);
    if (idx === -1) return sendJson(res, 404, { error: 'الصنف غير موجود' });
    db.menu.splice(idx, 1);
    saveStore();
    broadcast('menu:updated', { menu: db.menu });
    return sendJson(res, 200, { ok: true, menu: db.menu });
  }

  if (req.method === 'PATCH' && pathname === '/api/store-info') {
    try {
      const body = await readBody(req);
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
      saveStore();
      broadcast('storeInfo:updated', { storeInfo: db.storeInfo });
      return sendJson(res, 200, { storeInfo: db.storeInfo });
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  if (req.method === 'PATCH' && pathname === '/api/settings') {
    try {
      const body = await readBody(req);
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
      saveStore();
      broadcast('settings:updated', { settings: db.settings });
      return sendJson(res, 200, { settings: db.settings });
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  if (pathname.startsWith('/images/')) {
    const imgPath = path.join(PUBLIC_DIR, pathname);
    if (imgPath.startsWith(PUBLIC_DIR) && fs.existsSync(imgPath) && fs.statSync(imgPath).isFile()) {
      return serveStaticFile(imgPath, res);
    }
  }

  const distFile = path.join(DIST_DIR, pathname === '/' ? 'index.html' : pathname);
  if (distFile.startsWith(DIST_DIR) && fs.existsSync(distFile) && fs.statSync(distFile).isFile()) {
    return serveStaticFile(distFile, res);
  }

  const indexPath = path.join(DIST_DIR, 'index.html');
  if (fs.existsSync(indexPath)) return serveStaticFile(indexPath, res);

  res.writeHead(404);
  res.end('Build not found');
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`JAMR Smash Baghdad server running at http://localhost:${PORT}`);
  console.log(`  Customer Menu:   http://localhost:${PORT}/`);
  console.log(`  Admin Dashboard: http://localhost:${PORT}/admin`);
});
