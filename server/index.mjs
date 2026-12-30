import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CRISPY_INITIAL_STORE,
  FORNO_INITIAL_STORE,
  INITIAL_PLATFORM_CONFIG,
  INITIAL_STORE,
  SHOWROOM_SEED_VERSION,
} from './seed.mjs';
import {
  hashSecret,
  isTenantAdminAuthenticated,
  isTenantExpired,
  normalizePlatformConfig,
  normalizeTenantData,
  sanitizePublicOrder,
} from './core.mjs';
import { normalizeSuperState } from './superAnalytics.mjs';
import { handleApiRequest } from './apiRouter.mjs';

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

function createFreshFileDb() {
  const jamrData = normalizeTenantData(structuredClone(INITIAL_STORE));
  const fornoData = normalizeTenantData(structuredClone(FORNO_INITIAL_STORE));
  const crispyData = normalizeTenantData(structuredClone(CRISPY_INITIAL_STORE));
  const pinHash = hashSecret(process.env.ADMIN_PASSWORD || '2026');
  return {
    platform: structuredClone(INITIAL_PLATFORM_CONFIG),
    superPassHash: hashSecret(process.env.SUPER_ADMIN_PASSWORD || 'ms2026'),
    superState: normalizeSuperState({}),
    tenants: {
      jamr: {
        meta: {
          slug: 'jamr',
          customDomain: '',
          plan: 'diwan',
          billingCycle: 'lifetime',
          status: 'active',
          expiresAt: null,
          adminPinHash: pinHash,
        },
        data: jamrData,
      },
      forno: {
        meta: {
          slug: 'forno',
          customDomain: '',
          plan: 'diwan',
          billingCycle: 'lifetime',
          status: 'active',
          expiresAt: null,
          adminPinHash: pinHash,
        },
        data: fornoData,
      },
      crispy: {
        meta: {
          slug: 'crispy',
          customDomain: '',
          plan: 'diwan',
          billingCycle: 'lifetime',
          status: 'active',
          expiresAt: null,
          adminPinHash: pinHash,
        },
        data: crispyData,
      },
    },
    ordersByTenant: {
      jamr: structuredClone(INITIAL_STORE.orders || []),
      forno: structuredClone(FORNO_INITIAL_STORE.orders || []),
      crispy: structuredClone(CRISPY_INITIAL_STORE.orders || []),
    },
  };
}

function ensureStore() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DATA_FILE)) {
    const fresh = createFreshFileDb();
    fs.writeFileSync(DATA_FILE, JSON.stringify(fresh, null, 2), 'utf8');
    return fresh;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    if (parsed && parsed.tenants && parsed.tenants.jamr) {
      parsed.platform = normalizePlatformConfig(parsed.platform);
      for (const slug of Object.keys(parsed.tenants)) {
        parsed.tenants[slug].data = normalizeTenantData(parsed.tenants[slug].data);
      }
      if (!parsed.ordersByTenant) parsed.ordersByTenant = { jamr: [] };
      if (Number(parsed.tenants.jamr.data?.settings?.seedVersion || 0) < SHOWROOM_SEED_VERSION) {
        const existing = parsed.tenants.jamr.data;
        const upgraded = normalizeTenantData(structuredClone(INITIAL_STORE));
        if (existing.storeInfo?.logoImage) upgraded.storeInfo.logoImage = existing.storeInfo.logoImage;
        if (existing.storeInfo?.coverImage) upgraded.storeInfo.coverImage = existing.storeInfo.coverImage;
        if (existing.storeInfo?.accentColor) upgraded.storeInfo.accentColor = existing.storeInfo.accentColor;
        upgraded.settings.theme = existing.settings?.theme || 'stage';
        upgraded.settings.stagePalette = existing.settings?.stagePalette || 'red';
        upgraded.nextOrderSeq = Math.max(111, Number(existing.nextOrderSeq || 111));
        upgraded.settings.seedVersion = SHOWROOM_SEED_VERSION;
        parsed.tenants.jamr.data = upgraded;
        parsed.ordersByTenant.jamr = structuredClone(INITIAL_STORE.orders || []);
        fs.writeFileSync(DATA_FILE, JSON.stringify(parsed, null, 2), 'utf8');
      }
      if (
        !parsed.tenants.forno ||
        Number(parsed.tenants.forno.data?.settings?.seedVersion || 0) < SHOWROOM_SEED_VERSION
      ) {
        const fornoUpgraded = normalizeTenantData(structuredClone(FORNO_INITIAL_STORE));
        fornoUpgraded.settings.seedVersion = SHOWROOM_SEED_VERSION;
        parsed.tenants.forno = {
          meta: parsed.tenants.forno?.meta || {
            slug: 'forno',
            customDomain: '',
            plan: 'diwan',
            billingCycle: 'lifetime',
            status: 'active',
            expiresAt: null,
            adminPinHash: hashSecret(process.env.ADMIN_PASSWORD || '2026'),
          },
          data: fornoUpgraded,
        };
        parsed.ordersByTenant.forno = structuredClone(FORNO_INITIAL_STORE.orders || []);
        fs.writeFileSync(DATA_FILE, JSON.stringify(parsed, null, 2), 'utf8');
      }
      if (
        !parsed.tenants.crispy ||
        Number(parsed.tenants.crispy.data?.settings?.seedVersion || 0) < SHOWROOM_SEED_VERSION
      ) {
        const crispyUpgraded = normalizeTenantData(structuredClone(CRISPY_INITIAL_STORE));
        crispyUpgraded.settings.seedVersion = SHOWROOM_SEED_VERSION;
        parsed.tenants.crispy = {
          meta: parsed.tenants.crispy?.meta || {
            slug: 'crispy',
            customDomain: '',
            plan: 'diwan',
            billingCycle: 'lifetime',
            status: 'active',
            expiresAt: null,
            adminPinHash: hashSecret(process.env.ADMIN_PASSWORD || '2026'),
          },
          data: crispyUpgraded,
        };
        parsed.ordersByTenant.crispy = structuredClone(CRISPY_INITIAL_STORE.orders || []);
        fs.writeFileSync(DATA_FILE, JSON.stringify(parsed, null, 2), 'utf8');
      }
      return parsed;
    }
    // Migrate legacy single-store JSON seamlessly
    const migrated = createFreshFileDb();
    if (parsed && parsed.storeInfo) {
      migrated.tenants.jamr.data = normalizeTenantData(parsed);
      if (Array.isArray(parsed.orders)) migrated.ordersByTenant.jamr = parsed.orders;
    }
    fs.writeFileSync(DATA_FILE, JSON.stringify(migrated, null, 2), 'utf8');
    return migrated;
  } catch {
    const fresh = createFreshFileDb();
    fs.writeFileSync(DATA_FILE, JSON.stringify(fresh, null, 2), 'utf8');
    return fresh;
  }
}

let db = ensureStore();

function saveStore() {
  const tmpFile = `${DATA_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpFile, DATA_FILE);
}

const sseClients = new Map(); // res -> { slug, isAdmin }

function broadcast(slug, event, payload) {
  const adminData = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
  let publicData = null;
  if (event === 'order:updated' && payload?.order) {
    const tData = db.tenants?.[slug]?.data;
    const safeOrder = sanitizePublicOrder(payload.order, tData?.branches || [], tData?.storeInfo || null);
    publicData = `event: ${event}\ndata: ${JSON.stringify({ order: safeOrder })}\n\n`;
  } else if (event !== 'order:created') {
    publicData = adminData;
  }

  for (const [res, client] of sseClients.entries()) {
    if (client.slug !== slug) continue;
    const out = client.isAdmin ? adminData : publicData;
    if (!out) continue;
    try {
      res.write(out);
    } catch {
      sseClients.delete(res);
    }
  }
}

setInterval(() => {
  for (const res of sseClients.keys()) {
    try {
      res.write(': ping\n\n');
    } catch {
      sseClients.delete(res);
    }
  }
}, 20000);

const fileAdapter = {
  hasDb: true,
  async getPlatform() {
    return {
      platform: normalizePlatformConfig(db.platform),
      superPassHash: db.superPassHash || hashSecret(process.env.SUPER_ADMIN_PASSWORD || 'ms2026'),
      superState: normalizeSuperState(db.superState),
    };
  },
  async savePlatform({ platform, superPassHash, superState }) {
    if (platform !== undefined) db.platform = platform;
    if (superPassHash !== undefined) db.superPassHash = superPassHash;
    if (superState !== undefined) db.superState = normalizeSuperState(superState);
    saveStore();
  },
  async findTenantSlugByDomain(host) {
    if (!host) return null;
    const found = Object.values(db.tenants).find(
      (t) => t.meta.customDomain && t.meta.customDomain.toLowerCase() === host.toLowerCase()
    );
    return found?.meta.slug || null;
  },
  async getTenant(slug) {
    return db.tenants[slug] || null;
  },
  async createTenant(meta, data) {
    db.tenants[meta.slug] = { meta, data: normalizeTenantData(data) };
    db.ordersByTenant[meta.slug] = [];
    saveStore();
  },
  async saveTenantMeta(slug, meta) {
    if (db.tenants[slug]) {
      db.tenants[slug].meta = meta;
      saveStore();
    }
  },
  async saveTenantData(slug, data) {
    if (db.tenants[slug]) {
      db.tenants[slug].data = data;
      saveStore();
    }
  },
  async deleteTenant(slug) {
    if (!db.tenants[slug]) return false;
    delete db.tenants[slug];
    delete db.ordersByTenant[slug];
    saveStore();
    return true;
  },
  async listTenantsWithMetrics() {
    const plat = normalizePlatformConfig(db.platform);
    return Object.values(db.tenants).map(({ meta, data }) => {
      const orders = db.ordersByTenant[meta.slug] || [];
      const valid = orders.filter((o) => o.status !== 'cancelled');
      return {
        ...meta,
        adminPinHash: undefined,
        isExpired: isTenantExpired(meta, plat),
        nameAr: data.storeInfo.nameAr,
        nameEn: data.storeInfo.nameEn,
        phonePrimary: data.storeInfo.phonePrimary,
        logoImage: data.storeInfo.logoImage,
        theme: data.settings.theme,
        orderCount: orders.length,
        revenue: valid.reduce((s, o) => s + Number(o.total || 0), 0),
        _tenantData: data,
      };
    });
  },
  async listAllOrdersByTenant() {
    return db.ordersByTenant || {};
  },
  async incrementOrderSeq(slug) {
    const seq = db.tenants[slug].data.nextOrderSeq++;
    saveStore();
    return seq;
  },
  async listOrders(slug) {
    return db.ordersByTenant[slug] || [];
  },
  async getOrderByCode(slug, code) {
    return (
      (db.ordersByTenant[slug] || []).find((o) => o.code.toUpperCase() === code.toUpperCase()) || null
    );
  },
  async getOrderByRequestId(slug, requestId) {
    return (db.ordersByTenant[slug] || []).find((o) => o.requestId === requestId) || null;
  },
  async insertOrder(slug, order) {
    if (!db.ordersByTenant[slug]) db.ordersByTenant[slug] = [];
    db.ordersByTenant[slug].unshift(order);
    saveStore();
  },
  async updateOrder(slug, code, patch) {
    const order = (db.ordersByTenant[slug] || []).find(
      (o) => o.code.toUpperCase() === code.toUpperCase()
    );
    if (!order) return null;
    Object.assign(order, patch || {}, { code: order.code, updatedAt: new Date().toISOString() });
    saveStore();
    return order;
  },
  async updateOrderStatus(slug, code, status) {
    return this.updateOrder(slug, code, { status });
  },
};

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

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = decodeURIComponent(url.pathname);

  // SSE Real-time Event Stream
  const sseMatch = pathname.match(/^\/api(?:\/s\/([a-z0-9-]+))?\/events$/i);
  if (req.method === 'GET' && sseMatch) {
    const slug = (sseMatch[1] || url.searchParams.get('slug') || 'jamr').toLowerCase();
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'Access-Control-Allow-Origin': req.headers.origin || '*',
      'Access-Control-Allow-Credentials': 'true',
    });
    const isAdmin = isTenantAdminAuthenticated(req, slug);
    res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, slug })}\n\n`);
    sseClients.set(res, { slug, isAdmin });
    req.on('close', () => sseClients.delete(res));
    return;
  }

  // API Router
  if (pathname.startsWith('/api/')) {
    return handleApiRequest(req, res, fileAdapter, broadcast);
  }

  // Public images & manifest.json
  if (pathname.startsWith('/images/') || pathname === '/manifest.json') {
    const pubFile = path.join(PUBLIC_DIR, pathname);
    if (pubFile.startsWith(PUBLIC_DIR) && fs.existsSync(pubFile) && fs.statSync(pubFile).isFile()) {
      return serveStaticFile(pubFile, res);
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
  console.log(`Maazab (MS Group) platform server running at http://localhost:${PORT}`);
  console.log(`  Platform Landing: http://localhost:${PORT}/`);
  console.log(`  Demo Storefront:  http://localhost:${PORT}/s/jamr`);
  console.log(`  Demo Admin POS:   http://localhost:${PORT}/s/jamr/admin`);
  console.log(`  Super Admin:      http://localhost:${PORT}/super-admin`);
});
