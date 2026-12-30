import { neon } from '@neondatabase/serverless';
import {
  CRISPY_INITIAL_STORE,
  FORNO_INITIAL_STORE,
  INITIAL_PLATFORM_CONFIG,
  INITIAL_STORE,
  SHOWROOM_SEED_VERSION,
} from '../server/seed.mjs';
import {
  hashSecret,
  isTenantExpired,
  normalizePlatformConfig,
  normalizeTenantData,
} from '../server/core.mjs';
import { normalizeSuperState } from '../server/superAnalytics.mjs';
import { handleApiRequest } from '../server/apiRouter.mjs';

const CORE_META_COLS = new Set([
  'slug',
  'customDomain',
  'plan',
  'billingCycle',
  'status',
  'expiresAt',
  'adminPinHash',
]);

function extractMetaExtra(meta) {
  const extra = {};
  for (const [k, v] of Object.entries(meta || {})) {
    if (!CORE_META_COLS.has(k) && v !== undefined) extra[k] = v;
  }
  return extra;
}

let sqlClient = null;
let schemaReady = false;
let memoryDb = null;

function getSql() {
  const connStr = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!connStr) return null;
  if (!sqlClient) sqlClient = neon(connStr);
  return sqlClient;
}

function getMemoryDb() {
  if (!memoryDb) {
    const initialData = normalizeTenantData(structuredClone(INITIAL_STORE));
    const initialOrders = structuredClone(INITIAL_STORE.orders || []);
    const fornoData = normalizeTenantData(structuredClone(FORNO_INITIAL_STORE));
    const fornoOrders = structuredClone(FORNO_INITIAL_STORE.orders || []);
    const crispyData = normalizeTenantData(structuredClone(CRISPY_INITIAL_STORE));
    const crispyOrders = structuredClone(CRISPY_INITIAL_STORE.orders || []);
    const pinHash = hashSecret(process.env.ADMIN_PASSWORD || '2026');
    memoryDb = {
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
          data: initialData,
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
        jamr: initialOrders,
        forno: fornoOrders,
        crispy: crispyOrders,
      },
    };
  }
  return memoryDb;
}

function mergeLegacyJamrIntoFresh(legacyData) {
  const fresh = normalizeTenantData(structuredClone(INITIAL_STORE));
  if (!legacyData || typeof legacyData !== 'object') return fresh;

  const merged = normalizeTenantData(legacyData);
  // Keep any existing custom storeInfo, theme, menu, and settings while ensuring new P1 items/categories exist
  const existingCatIds = new Set(merged.categories.map((c) => c.id));
  for (const cat of fresh.categories) {
    if (!existingCatIds.has(cat.id)) merged.categories.push(cat);
  }
  const existingMenuIds = new Set(merged.menu.map((m) => m.id));
  for (const m of fresh.menu) {
    const found = merged.menu.find((x) => x.id === m.id);
    if (found) {
      if (!Array.isArray(found.removableIngredients)) {
        found.removableIngredients = m.removableIngredients || [];
      }
      if (m.crossSell && found.crossSell === undefined) found.crossSell = true;
    } else if (m.crossSell && !existingMenuIds.has(m.id)) {
      merged.menu.push(m);
    }
  }
  return merged;
}

async function ensureNeonSchema(sql) {
  if (schemaReady) return;
  await sql`
    CREATE TABLE IF NOT EXISTS maazab_platform (
      id TEXT PRIMARY KEY,
      data JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS maazab_tenants (
      slug TEXT PRIMARY KEY,
      custom_domain TEXT NOT NULL DEFAULT '',
      plan TEXT NOT NULL DEFAULT 'dhiyafa',
      billing_cycle TEXT NOT NULL DEFAULT 'monthly',
      status TEXT NOT NULL DEFAULT 'active',
      expires_at TIMESTAMPTZ,
      admin_pin_hash TEXT NOT NULL,
      data JSONB NOT NULL,
      meta_extra JSONB NOT NULL DEFAULT '{}'::jsonb,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    ALTER TABLE maazab_tenants
    ADD COLUMN IF NOT EXISTS meta_extra JSONB NOT NULL DEFAULT '{}'::jsonb
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS maazab_orders (
      id TEXT PRIMARY KEY,
      tenant_slug TEXT NOT NULL,
      code TEXT NOT NULL,
      request_id TEXT,
      customer_phone TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'new',
      total INTEGER NOT NULL DEFAULT 0,
      data JSONB NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`
    CREATE INDEX IF NOT EXISTS idx_maazab_orders_tenant_created
    ON maazab_orders (tenant_slug, created_at DESC)
  `;
  await sql`
    CREATE INDEX IF NOT EXISTS idx_maazab_orders_tenant_phone
    ON maazab_orders (tenant_slug, customer_phone)
  `;
  await sql`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_maazab_orders_req
    ON maazab_orders (tenant_slug, request_id)
    WHERE request_id IS NOT NULL
  `;

  // Seed platform row if missing
  const platRows = await sql`SELECT data FROM maazab_platform WHERE id = 'main' LIMIT 1`;
  if (!platRows.length) {
    const initPlat = {
      platform: INITIAL_PLATFORM_CONFIG,
      superPassHash: hashSecret(process.env.SUPER_ADMIN_PASSWORD || 'ms2026'),
    };
    await sql`
      INSERT INTO maazab_platform (id, data, updated_at)
      VALUES ('main', ${JSON.stringify(initPlat)}::jsonb, NOW())
      ON CONFLICT (id) DO NOTHING
    `;
  }

  // Seed or migrate 'jamr' flagship demo tenant seamlessly to the latest Showroom Edition (seedVersion: 2)
  const jamrRows = await sql`SELECT slug, data FROM maazab_tenants WHERE slug = 'jamr' LIMIT 1`;
  if (!jamrRows.length) {
    let legacy = null;
    try {
      const legRows = await sql`SELECT data FROM jamr_state WHERE id = 'main' LIMIT 1`;
      if (legRows.length && legRows[0].data) legacy = legRows[0].data;
    } catch {
      // jamr_state table may not exist on fresh DB
    }

    const jamrData = normalizeTenantData(structuredClone(INITIAL_STORE));
    if (legacy?.storeInfo?.logoImage) jamrData.storeInfo.logoImage = legacy.storeInfo.logoImage;
    if (legacy?.storeInfo?.coverImage) jamrData.storeInfo.coverImage = legacy.storeInfo.coverImage;
    if (legacy?.storeInfo?.accentColor) jamrData.storeInfo.accentColor = legacy.storeInfo.accentColor;
    if (legacy?.settings?.theme) jamrData.settings.theme = legacy.settings.theme;
    jamrData.settings.seedVersion = SHOWROOM_SEED_VERSION;

    const pinHash = hashSecret(process.env.ADMIN_PASSWORD || '2026');
    await sql`
      INSERT INTO maazab_tenants (slug, custom_domain, plan, billing_cycle, status, expires_at, admin_pin_hash, data, updated_at)
      VALUES ('jamr', '', 'diwan', 'lifetime', 'active', NULL, ${pinHash}, ${JSON.stringify(jamrData)}::jsonb, NOW())
      ON CONFLICT (slug) DO NOTHING
    `;

    for (const o of INITIAL_STORE.orders || []) {
      const id = `jamr::${o.code}`;
      await sql`
        INSERT INTO maazab_orders (id, tenant_slug, code, request_id, customer_phone, status, total, data, created_at, updated_at)
        VALUES (
          ${id},
          'jamr',
          ${o.code},
          ${o.requestId || null},
          ${String(o.customerPhone || '')},
          ${o.status || 'new'},
          ${Math.round(Number(o.total || 0))},
          ${JSON.stringify(o)}::jsonb,
          ${o.createdAt || new Date().toISOString()}::timestamptz,
          ${o.updatedAt || new Date().toISOString()}::timestamptz
        )
        ON CONFLICT (id) DO NOTHING
      `;
    }
  } else if (Number(jamrRows[0].data?.settings?.seedVersion || 0) < SHOWROOM_SEED_VERSION) {
    // One-time automatic upgrade of existing 'jamr' Neon row to the 6-category, 23-item, 9-order Showroom Edition
    const existing = jamrRows[0].data || {};
    const upgraded = normalizeTenantData(structuredClone(INITIAL_STORE));
    if (existing.storeInfo?.logoImage) upgraded.storeInfo.logoImage = existing.storeInfo.logoImage;
    if (existing.storeInfo?.coverImage) upgraded.storeInfo.coverImage = existing.storeInfo.coverImage;
    if (existing.storeInfo?.accentColor) upgraded.storeInfo.accentColor = existing.storeInfo.accentColor;
    upgraded.settings.theme = existing.settings?.theme || 'stage';
    upgraded.settings.stagePalette = existing.settings?.stagePalette || 'red';
    upgraded.nextOrderSeq = Math.max(111, Number(existing.nextOrderSeq || 111));
    upgraded.settings.seedVersion = SHOWROOM_SEED_VERSION;

    await sql`
      UPDATE maazab_tenants
      SET data = ${JSON.stringify(upgraded)}::jsonb, updated_at = NOW()
      WHERE slug = 'jamr'
    `;

    for (const o of INITIAL_STORE.orders || []) {
      const id = `jamr::${o.code}`;
      await sql`
        INSERT INTO maazab_orders (id, tenant_slug, code, request_id, customer_phone, status, total, data, created_at, updated_at)
        VALUES (
          ${id},
          'jamr',
          ${o.code},
          ${o.requestId || null},
          ${String(o.customerPhone || '')},
          ${o.status || 'new'},
          ${Math.round(Number(o.total || 0))},
          ${JSON.stringify(o)}::jsonb,
          ${o.createdAt || new Date().toISOString()}::timestamptz,
          ${o.updatedAt || new Date().toISOString()}::timestamptz
        )
        ON CONFLICT (id) DO UPDATE
          SET status = EXCLUDED.status,
              total = EXCLUDED.total,
              data = EXCLUDED.data,
              created_at = EXCLUDED.created_at,
              updated_at = EXCLUDED.updated_at
      `;
    }
  }

  // Seed or migrate 'forno' flagship wood-fired pizzeria demo tenant seamlessly
  const fornoRows = await sql`SELECT slug, data FROM maazab_tenants WHERE slug = 'forno' LIMIT 1`;
  if (!fornoRows.length) {
    const fornoData = normalizeTenantData(structuredClone(FORNO_INITIAL_STORE));
    fornoData.settings.seedVersion = SHOWROOM_SEED_VERSION;
    const pinHash = hashSecret(process.env.ADMIN_PASSWORD || '2026');
    await sql`
      INSERT INTO maazab_tenants (slug, custom_domain, plan, billing_cycle, status, expires_at, admin_pin_hash, data, updated_at)
      VALUES ('forno', '', 'diwan', 'lifetime', 'active', NULL, ${pinHash}, ${JSON.stringify(fornoData)}::jsonb, NOW())
      ON CONFLICT (slug) DO NOTHING
    `;
    for (const o of FORNO_INITIAL_STORE.orders || []) {
      const id = `forno::${o.code}`;
      await sql`
        INSERT INTO maazab_orders (id, tenant_slug, code, request_id, customer_phone, status, total, data, created_at, updated_at)
        VALUES (
          ${id},
          'forno',
          ${o.code},
          ${o.requestId || null},
          ${String(o.customerPhone || '')},
          ${o.status || 'new'},
          ${Math.round(Number(o.total || 0))},
          ${JSON.stringify(o)}::jsonb,
          ${o.createdAt || new Date().toISOString()}::timestamptz,
          ${o.updatedAt || new Date().toISOString()}::timestamptz
        )
        ON CONFLICT (id) DO NOTHING
      `;
    }
  } else if (Number(fornoRows[0].data?.settings?.seedVersion || 0) < SHOWROOM_SEED_VERSION) {
    const fornoUpgraded = normalizeTenantData(structuredClone(FORNO_INITIAL_STORE));
    fornoUpgraded.settings.seedVersion = SHOWROOM_SEED_VERSION;
    await sql`
      UPDATE maazab_tenants
      SET data = ${JSON.stringify(fornoUpgraded)}::jsonb, updated_at = NOW()
      WHERE slug = 'forno'
    `;
  }

  // Seed or migrate 'crispy' flagship Crispy Chicken & Iraqi Rizo demo tenant seamlessly
  const crispyRows = await sql`SELECT slug, data FROM maazab_tenants WHERE slug = 'crispy' LIMIT 1`;
  if (!crispyRows.length) {
    const crispyData = normalizeTenantData(structuredClone(CRISPY_INITIAL_STORE));
    crispyData.settings.seedVersion = SHOWROOM_SEED_VERSION;
    const pinHash = hashSecret(process.env.ADMIN_PASSWORD || '2026');
    await sql`
      INSERT INTO maazab_tenants (slug, custom_domain, plan, billing_cycle, status, expires_at, admin_pin_hash, data, updated_at)
      VALUES ('crispy', '', 'diwan', 'lifetime', 'active', NULL, ${pinHash}, ${JSON.stringify(crispyData)}::jsonb, NOW())
      ON CONFLICT (slug) DO NOTHING
    `;
    for (const o of CRISPY_INITIAL_STORE.orders || []) {
      const id = `crispy::${o.code}`;
      await sql`
        INSERT INTO maazab_orders (id, tenant_slug, code, request_id, customer_phone, status, total, data, created_at, updated_at)
        VALUES (
          ${id},
          'crispy',
          ${o.code},
          ${o.requestId || null},
          ${String(o.customerPhone || '')},
          ${o.status || 'new'},
          ${Math.round(Number(o.total || 0))},
          ${JSON.stringify(o)}::jsonb,
          ${o.createdAt || new Date().toISOString()}::timestamptz,
          ${o.updatedAt || new Date().toISOString()}::timestamptz
        )
        ON CONFLICT (id) DO NOTHING
      `;
    }
  } else if (Number(crispyRows[0].data?.settings?.seedVersion || 0) < SHOWROOM_SEED_VERSION) {
    const crispyUpgraded = normalizeTenantData(structuredClone(CRISPY_INITIAL_STORE));
    crispyUpgraded.settings.seedVersion = SHOWROOM_SEED_VERSION;
    await sql`
      UPDATE maazab_tenants
      SET data = ${JSON.stringify(crispyUpgraded)}::jsonb, updated_at = NOW()
      WHERE slug = 'crispy'
    `;
  }

  schemaReady = true;
}

function createNeonAdapter(sql) {
  return {
    hasDb: true,

    async getPlatform() {
      await ensureNeonSchema(sql);
      const rows = await sql`SELECT data FROM maazab_platform WHERE id = 'main' LIMIT 1`;
      const raw = rows[0]?.data || {};
      return {
        platform: normalizePlatformConfig(raw.platform),
        superPassHash: raw.superPassHash || hashSecret(process.env.SUPER_ADMIN_PASSWORD || 'ms2026'),
        superState: normalizeSuperState(raw.superState),
      };
    },

    async savePlatform({ platform, superPassHash, superState }) {
      await ensureNeonSchema(sql);
      const existing = await this.getPlatform();
      const doc = {
        platform: platform !== undefined ? platform : existing.platform,
        superPassHash: superPassHash !== undefined ? superPassHash : existing.superPassHash,
        superState: superState !== undefined ? normalizeSuperState(superState) : existing.superState,
      };
      await sql`
        INSERT INTO maazab_platform (id, data, updated_at)
        VALUES ('main', ${JSON.stringify(doc)}::jsonb, NOW())
        ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()
      `;
    },

    async findTenantSlugByDomain(host) {
      if (!host) return null;
      await ensureNeonSchema(sql);
      const rows = await sql`
        SELECT slug FROM maazab_tenants
        WHERE LOWER(custom_domain) = ${host.toLowerCase()} AND custom_domain <> ''
        LIMIT 1
      `;
      return rows[0]?.slug || null;
    },

    async getTenant(slug) {
      await ensureNeonSchema(sql);
      const rows = await sql`SELECT * FROM maazab_tenants WHERE slug = ${slug} LIMIT 1`;
      if (!rows.length) return null;
      const r = rows[0];
      return {
        meta: {
          ...(r.meta_extra && typeof r.meta_extra === 'object' ? r.meta_extra : {}),
          slug: r.slug,
          customDomain: r.custom_domain || '',
          plan: r.plan,
          billingCycle: r.billing_cycle || 'monthly',
          status: r.status || 'active',
          expiresAt: r.expires_at ? new Date(r.expires_at).toISOString() : null,
          adminPinHash: r.admin_pin_hash,
        },
        data: normalizeTenantData(r.data),
      };
    },

    async createTenant(meta, data) {
      await ensureNeonSchema(sql);
      const extra = extractMetaExtra(meta);
      await sql`
        INSERT INTO maazab_tenants (slug, custom_domain, plan, billing_cycle, status, expires_at, admin_pin_hash, data, meta_extra, updated_at)
        VALUES (
          ${meta.slug},
          ${meta.customDomain || ''},
          ${meta.plan},
          ${meta.billingCycle || 'monthly'},
          ${meta.status || 'active'},
          ${meta.expiresAt || null},
          ${meta.adminPinHash},
          ${JSON.stringify(data)}::jsonb,
          ${JSON.stringify(extra)}::jsonb,
          NOW()
        )
      `;
    },

    async saveTenantMeta(slug, meta) {
      await ensureNeonSchema(sql);
      const extra = extractMetaExtra(meta);
      await sql`
        UPDATE maazab_tenants
        SET custom_domain = ${meta.customDomain || ''},
            plan = ${meta.plan},
            billing_cycle = ${meta.billingCycle || 'monthly'},
            status = ${meta.status || 'active'},
            expires_at = ${meta.expiresAt || null},
            admin_pin_hash = ${meta.adminPinHash},
            meta_extra = ${JSON.stringify(extra)}::jsonb,
            updated_at = NOW()
        WHERE slug = ${slug}
      `;
    },

    async saveTenantData(slug, data) {
      await ensureNeonSchema(sql);
      await sql`
        UPDATE maazab_tenants
        SET data = ${JSON.stringify(data)}::jsonb, updated_at = NOW()
        WHERE slug = ${slug}
      `;
    },

    async deleteTenant(slug) {
      await ensureNeonSchema(sql);
      await sql`DELETE FROM maazab_orders WHERE tenant_slug = ${slug}`;
      const rows = await sql`DELETE FROM maazab_tenants WHERE slug = ${slug} RETURNING slug`;
      return rows.length > 0;
    },

    async listTenantsWithMetrics() {
      await ensureNeonSchema(sql);
      const { platform } = await this.getPlatform();
      const tRows = await sql`SELECT * FROM maazab_tenants ORDER BY updated_at DESC`;
      const mRows = await sql`
        SELECT tenant_slug,
               COUNT(*)::int AS order_count,
               COALESCE(SUM(CASE WHEN status <> 'cancelled' THEN total ELSE 0 END), 0)::bigint AS revenue
        FROM maazab_orders
        GROUP BY tenant_slug
      `;
      const metricMap = new Map(mRows.map((m) => [m.tenant_slug, m]));
      return tRows.map((r) => {
        const d = normalizeTenantData(r.data);
        const m = metricMap.get(r.slug);
        const meta = {
          ...(r.meta_extra && typeof r.meta_extra === 'object' ? r.meta_extra : {}),
          slug: r.slug,
          customDomain: r.custom_domain || '',
          plan: r.plan,
          billingCycle: r.billing_cycle || 'monthly',
          status: r.status || 'active',
          expiresAt: r.expires_at ? new Date(r.expires_at).toISOString() : null,
        };
        return {
          ...meta,
          isExpired: isTenantExpired(meta, platform),
          nameAr: d.storeInfo.nameAr,
          nameEn: d.storeInfo.nameEn,
          phonePrimary: d.storeInfo.phonePrimary,
          logoImage: d.storeInfo.logoImage,
          theme: d.settings.theme,
          orderCount: Number(m?.order_count || 0),
          revenue: Number(m?.revenue || 0),
          _tenantData: d,
        };
      });
    },

    async listAllOrdersByTenant() {
      await ensureNeonSchema(sql);
      const rows = await sql`SELECT tenant_slug, data FROM maazab_orders ORDER BY created_at DESC`;
      const grouped = {};
      for (const r of rows) {
        if (!grouped[r.tenant_slug]) grouped[r.tenant_slug] = [];
        grouped[r.tenant_slug].push(r.data);
      }
      return grouped;
    },

    async incrementOrderSeq(slug) {
      await ensureNeonSchema(sql);
      const rows = await sql`
        UPDATE maazab_tenants
        SET data = jsonb_set(
              data,
              '{nextOrderSeq}',
              to_jsonb(COALESCE((data->>'nextOrderSeq')::int, 101) + 1)
            ),
            updated_at = NOW()
        WHERE slug = ${slug}
        RETURNING (data->>'nextOrderSeq')::int AS next_seq
      `;
      return Math.max(101, Number(rows[0]?.next_seq || 102) - 1);
    },

    async listOrders(slug) {
      await ensureNeonSchema(sql);
      const rows = await sql`
        SELECT data FROM maazab_orders
        WHERE tenant_slug = ${slug}
        ORDER BY created_at DESC
        LIMIT 300
      `;
      return rows.map((r) => r.data);
    },

    async getOrderByCode(slug, code) {
      await ensureNeonSchema(sql);
      const rows = await sql`
        SELECT data FROM maazab_orders
        WHERE tenant_slug = ${slug} AND UPPER(code) = ${code.toUpperCase()}
        LIMIT 1
      `;
      return rows[0]?.data || null;
    },

    async getOrderByRequestId(slug, requestId) {
      await ensureNeonSchema(sql);
      const rows = await sql`
        SELECT data FROM maazab_orders
        WHERE tenant_slug = ${slug} AND request_id = ${requestId}
        LIMIT 1
      `;
      return rows[0]?.data || null;
    },

    async insertOrder(slug, order) {
      await ensureNeonSchema(sql);
      const id = `${slug}::${order.code}`;
      await sql`
        INSERT INTO maazab_orders (id, tenant_slug, code, request_id, customer_phone, status, total, data, created_at, updated_at)
        VALUES (
          ${id},
          ${slug},
          ${order.code},
          ${order.requestId || null},
          ${String(order.customerPhone || '')},
          ${order.status},
          ${Math.round(Number(order.total || 0))},
          ${JSON.stringify(order)}::jsonb,
          ${order.createdAt}::timestamptz,
          ${order.updatedAt}::timestamptz
        )
        ON CONFLICT (id) DO NOTHING
      `;
    },

    async updateOrder(slug, code, patch) {
      await ensureNeonSchema(sql);
      const existing = await this.getOrderByCode(slug, code);
      if (!existing) return null;
      const updated = {
        ...existing,
        ...(patch && typeof patch === 'object' ? patch : {}),
        code: existing.code,
        updatedAt: new Date().toISOString(),
      };
      await sql`
        UPDATE maazab_orders
        SET status = ${updated.status},
            customer_phone = ${String(updated.customerPhone || '')},
            total = ${Math.round(Number(updated.total || 0))},
            data = ${JSON.stringify(updated)}::jsonb,
            updated_at = NOW()
        WHERE tenant_slug = ${slug} AND UPPER(code) = ${code.toUpperCase()}
      `;
      return updated;
    },

    async updateOrderStatus(slug, code, status) {
      return this.updateOrder(slug, code, { status });
    },
  };
}

function createMemoryAdapter() {
  const mem = getMemoryDb();
  return {
    hasDb: false,
    async getPlatform() {
      return {
        platform: normalizePlatformConfig(mem.platform),
        superPassHash: mem.superPassHash,
        superState: normalizeSuperState(mem.superState),
      };
    },
    async savePlatform({ platform, superPassHash, superState }) {
      if (platform !== undefined) mem.platform = platform;
      if (superPassHash !== undefined) mem.superPassHash = superPassHash;
      if (superState !== undefined) mem.superState = normalizeSuperState(superState);
    },
    async findTenantSlugByDomain(host) {
      if (!host) return null;
      const entry = Object.values(mem.tenants).find(
        (t) => t.meta.customDomain && t.meta.customDomain.toLowerCase() === host.toLowerCase()
      );
      return entry?.meta.slug || null;
    },
    async getTenant(slug) {
      return mem.tenants[slug] || null;
    },
    async createTenant(meta, data) {
      mem.tenants[meta.slug] = { meta, data: normalizeTenantData(data) };
      mem.ordersByTenant[meta.slug] = [];
    },
    async saveTenantMeta(slug, meta) {
      if (mem.tenants[slug]) mem.tenants[slug].meta = meta;
    },
    async saveTenantData(slug, data) {
      if (mem.tenants[slug]) mem.tenants[slug].data = data;
    },
    async deleteTenant(slug) {
      if (!mem.tenants[slug]) return false;
      delete mem.tenants[slug];
      delete mem.ordersByTenant[slug];
      return true;
    },
    async listTenantsWithMetrics() {
      const plat = normalizePlatformConfig(mem.platform);
      return Object.values(mem.tenants).map(({ meta, data }) => {
        const orders = mem.ordersByTenant[meta.slug] || [];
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
      return mem.ordersByTenant || {};
    },
    async incrementOrderSeq(slug) {
      const t = mem.tenants[slug];
      const seq = t.data.nextOrderSeq++;
      return seq;
    },
    async listOrders(slug) {
      return mem.ordersByTenant[slug] || [];
    },
    async getOrderByCode(slug, code) {
      return (mem.ordersByTenant[slug] || []).find((o) => o.code.toUpperCase() === code.toUpperCase()) || null;
    },
    async getOrderByRequestId(slug, requestId) {
      return (mem.ordersByTenant[slug] || []).find((o) => o.requestId === requestId) || null;
    },
    async insertOrder(slug, order) {
      if (!mem.ordersByTenant[slug]) mem.ordersByTenant[slug] = [];
      mem.ordersByTenant[slug].unshift(order);
    },
    async updateOrder(slug, code, patch) {
      const order = (mem.ordersByTenant[slug] || []).find((o) => o.code.toUpperCase() === code.toUpperCase());
      if (!order) return null;
      Object.assign(order, patch || {}, { code: order.code, updatedAt: new Date().toISOString() });
      return order;
    },
    async updateOrderStatus(slug, code, status) {
      return this.updateOrder(slug, code, { status });
    },
  };
}

export default async function handler(req, res) {
  const sql = getSql();
  const adapter = sql ? createNeonAdapter(sql) : createMemoryAdapter();
  return handleApiRequest(req, res, adapter);
}
