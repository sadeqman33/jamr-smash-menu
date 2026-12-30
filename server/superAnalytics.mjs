import crypto from 'node:crypto';
import {
  BAGHDAD_NEIGHBORHOODS,
  OVERRIDABLE_BOOLEAN_FEATURES,
  computeActiveBroadcastForTenant,
  evaluateTenantLifecycle,
  findNearestNeighborhood,
  getActivePlansCatalog,
  haversineKm,
  isValidIraqiMobile,
  normalizeIraqiPhone,
  resolveEffectiveFeatures,
  toIntlIraqiPhone,
} from './core.mjs';

export {
  OVERRIDABLE_BOOLEAN_FEATURES,
  computeActiveBroadcastForTenant,
  evaluateTenantLifecycle,
  getActivePlansCatalog,
  resolveEffectiveFeatures,
};

export function normalizeSuperState(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  return {
    billingLedger: Array.isArray(s.billingLedger) ? s.billingLedger : [],
    posDevices: Array.isArray(s.posDevices) ? s.posDevices : [],
    leads: Array.isArray(s.leads) ? s.leads : [],
    staffAccounts: Array.isArray(s.staffAccounts) ? s.staffAccounts : [],
    auditLogs: Array.isArray(s.auditLogs) ? s.auditLogs : [],
    nextReceiptSeq: Math.max(1001, Number(s.nextReceiptSeq || 1001)),
  };
}

export function appendAuditLog(
  superState,
  { actorName = 'المالك', actorRole = 'owner', action = 'update', targetSlug = null, summaryAr = '', isFinancial = false }
) {
  if (!superState) return;
  if (!Array.isArray(superState.auditLogs)) superState.auditLogs = [];
  superState.auditLogs.unshift({
    id: `aud-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`,
    actorName: String(actorName || 'المالك').slice(0, 50),
    actorRole: String(actorRole || 'owner'),
    action: String(action || 'update'),
    targetSlug: targetSlug || null,
    summaryAr: String(summaryAr || '').slice(0, 240),
    isFinancial: Boolean(isFinancial),
    createdAt: new Date().toISOString(),
  });
  if (superState.auditLogs.length > 250) {
    superState.auditLogs = superState.auditLogs.slice(0, 250);
  }
}

function getBaghdadMonthKey(isoString) {
  const ms = isoString ? new Date(isoString).getTime() : Date.now();
  if (!Number.isFinite(ms)) return '';
  const baghdad = new Date(ms + 3 * 3600 * 1000);
  return `${baghdad.getUTCFullYear()}-${String(baghdad.getUTCMonth() + 1).padStart(2, '0')}`;
}

function getBaghdadDayKey(isoString) {
  const ms = isoString ? new Date(isoString).getTime() : Date.now();
  if (!Number.isFinite(ms)) return '';
  const baghdad = new Date(ms + 3 * 3600 * 1000);
  return `${baghdad.getUTCFullYear()}-${String(baghdad.getUTCMonth() + 1).padStart(2, '0')}-${String(
    baghdad.getUTCDate()
  ).padStart(2, '0')}`;
}

function getBaghdadHour(isoString) {
  const ms = isoString ? new Date(isoString).getTime() : Date.now();
  if (!Number.isFinite(ms)) return 18;
  return new Date(ms + 3 * 3600 * 1000).getUTCHours();
}

export function computePlatformFinancials({ tenants = [], superState, platform }) {
  const st = normalizeSuperState(superState);
  const catalog = getActivePlansCatalog(platform);
  const planMap = new Map(catalog.map((p) => [p.id, p]));
  const currentMonthKey = getBaghdadMonthKey(new Date().toISOString());

  let mrr = 0;
  let paidActiveTenants = 0;
  let trialActiveTenants = 0;
  let graceTenants = 0;
  let expiringSoonTenants = 0;

  for (const t of tenants) {
    const life = t.lifecycle || evaluateTenantLifecycle(t, platform);
    if (life.lifecycleState === 'trial_active') trialActiveTenants += 1;
    if (life.lifecycleState === 'grace_period') graceTenants += 1;
    if (life.lifecycleState === 'expiring_soon') expiringSoonTenants += 1;

    // Exclude trial accounts & flagship showcase demos ('jamr', 'forno', 'crispy') from recurring MRR/ARR
    if (t.isTrial || t.slug === 'jamr' || t.slug === 'forno' || t.slug === 'crispy' || life.ordersBlocked) continue;
    paidActiveTenants += 1;
    if (t.plan === 'signature' || t.billingCycle === 'lifetime') continue;

    const pObj = planMap.get(t.plan);
    if (t.billingCycle === 'annual') {
      const annual = Number(t.customContractPrice || pObj?.annualPrice || 0);
      mrr += Math.round(annual / 12);
    } else {
      const monthly = Number(t.customContractPrice || pObj?.monthlyPrice || 0);
      mrr += monthly;
    }
  }

  let grossCollectedMonth = 0;
  let grossCollectedAllTime = 0;
  let expensesMonth = 0;
  let expensesAllTime = 0;
  let ownershipRevenueAllTime = 0;
  let subscriptionRevenueAllTime = 0;
  const byPaymentMethod = { cash: 0, zaincash: 0, qicard: 0, fib: 0, transfer: 0 };

  for (const entry of st.billingLedger) {
    const amt = Math.max(0, Number(entry.amount || 0));
    const isThisMonth = getBaghdadMonthKey(entry.createdAt) === currentMonthKey;
    if (entry.type === 'expense') {
      expensesAllTime += amt;
      if (isThisMonth) expensesMonth += amt;
    } else {
      grossCollectedAllTime += amt;
      if (isThisMonth) grossCollectedMonth += amt;
      if (entry.type === 'ownership') ownershipRevenueAllTime += amt;
      if (entry.type === 'subscription') subscriptionRevenueAllTime += amt;
      const pm = byPaymentMethod[entry.paymentMethod] !== undefined ? entry.paymentMethod : 'cash';
      byPaymentMethod[pm] += amt;
    }
  }

  let posHardwareCostMonth = 0;
  let posHardwareCostAllTime = 0;
  let posSalesAllTime = 0;
  let inStockCount = 0;
  let giftedCount = 0;
  let soldCount = 0;
  let ownershipIncludedCount = 0;

  for (const dev of st.posDevices) {
    const unitCost = Math.max(0, Number(dev.unitCost ?? platform?.posHardwareCost ?? 150000));
    const salePrice = Math.max(0, Number(dev.salePrice || 0));
    if (dev.status === 'in_stock' || dev.deliveryType === 'in_stock') {
      inStockCount += 1;
      continue;
    }
    if (dev.deliveryType === 'gifted_annual') giftedCount += 1;
    else if (dev.deliveryType === 'sold_standalone') {
      soldCount += 1;
      posSalesAllTime += salePrice;
    } else if (dev.deliveryType === 'included_ownership') {
      ownershipIncludedCount += 1;
    }

    if (dev.status === 'delivered') {
      posHardwareCostAllTime += unitCost;
      if (getBaghdadMonthKey(dev.deliveredAt || dev.createdAt) === currentMonthKey) {
        posHardwareCostMonth += unitCost;
      }
    }
  }

  const netProfitMonth = grossCollectedMonth - posHardwareCostMonth - expensesMonth;
  const netProfitAllTime = grossCollectedAllTime - posHardwareCostAllTime - expensesAllTime;

  return {
    mrr,
    arr: mrr * 12,
    paidActiveTenants,
    trialActiveTenants,
    graceTenants,
    expiringSoonTenants,
    grossCollectedMonth,
    grossCollectedAllTime,
    expensesMonth,
    expensesAllTime,
    posHardwareCostMonth,
    posHardwareCostAllTime,
    netProfitMonth,
    netProfitAllTime,
    ownershipRevenueAllTime,
    subscriptionRevenueAllTime,
    byPaymentMethod,
    posSummary: {
      totalDevices: st.posDevices.length,
      inStockCount,
      giftedCount,
      soldCount,
      ownershipIncludedCount,
      totalCost: posHardwareCostAllTime,
      totalSales: posSalesAllTime,
    },
  };
}

function classifyOrderSource(order) {
  const attr = order?.attribution;
  if (!attr || typeof attr !== 'object') return 'مباشر / QR';
  const src = String(attr.utm_source || '').toLowerCase();
  const ref = String(attr.referrer || '').toLowerCase();
  if (src.includes('ig') || src.includes('insta') || ref.includes('instagram')) return 'Instagram';
  if (src.includes('tt') || src.includes('tiktok') || attr.ttclid || ref.includes('tiktok')) return 'TikTok';
  if (src.includes('fb') || src.includes('facebook') || src.includes('meta') || attr.fbclid || ref.includes('facebook')) {
    return 'Facebook / Meta';
  }
  if (src.includes('wa') || src.includes('whatsapp') || ref.includes('wa.me')) return 'WhatsApp';
  if (src) return src;
  return 'مباشر / QR';
}

function formatHourAr(h) {
  const hr = ((h % 24) + 24) % 24;
  if (hr === 0) return '12:00 ص';
  if (hr < 12) return `${hr}:00 ص`;
  if (hr === 12) return '12:00 م';
  return `${hr - 12}:00 م`;
}

export function computeTenantIntelligence({ meta, data, orders = [], platform = null, includeCustomerPii = false }) {
  const list = Array.isArray(orders) ? orders : [];
  const nowMs = Date.now();
  const todayKey = getBaghdadDayKey(new Date(nowMs).toISOString());
  const ms7d = nowMs - 7 * 86400 * 1000;
  const ms30d = nowMs - 30 * 86400 * 1000;

  const makePeriodBucket = () => ({
    totalOrders: 0,
    validOrders: 0,
    completedOrders: 0,
    activeOrders: 0,
    cancelledOrders: 0,
    deliveryOrders: 0,
    pickupOrders: 0,
    pagerOrders: 0,
    revenue: 0,
    deliveredRevenue: 0,
  });

  const periods = {
    today: makePeriodBucket(),
    last7d: makePeriodBucket(),
    last30d: makePeriodBucket(),
    allTime: makePeriodBucket(),
  };

  const activeDayKeys30d = new Set();
  const hourlyCounts = Array.from({ length: 24 }, (_, hour) => ({ hour, labelAr: formatHourAr(hour), count: 0 }));
  const dishMap = new Map();
  const sourceMap = new Map();
  const customerMap = new Map();
  const areaOrderStats = new Map();

  let lastOrderMs = 0;
  let lastOrderAt = null;
  let customBurgerOrders = 0;

  const activeBranches = (Array.isArray(data?.branches) ? data.branches : []).filter((b) => b.active !== false);
  const refBranches = activeBranches.length
    ? activeBranches
    : [{ id: 'main', nameAr: data?.storeInfo?.addressShort || 'الفرع الرئيسي', coordinates: data?.storeInfo?.coordinates || { lat: 33.3152, lng: 44.3468 } }];

  function recordIntoPeriod(bucket, o) {
    bucket.totalOrders += 1;
    const isCancelled = o.status === 'cancelled';
    const isCompleted = o.status === 'completed';
    if (isCancelled) bucket.cancelledOrders += 1;
    else {
      bucket.validOrders += 1;
      bucket.revenue += Number(o.total || 0);
      if (isCompleted) {
        bucket.completedOrders += 1;
        bucket.deliveredRevenue += Number(o.total || 0);
      } else {
        bucket.activeOrders += 1;
      }
      if (o.isPager) bucket.pagerOrders += 1;
      else if (o.fulfillmentType === 'delivery') bucket.deliveryOrders += 1;
      else bucket.pickupOrders += 1;
    }
  }

  for (const o of list) {
    const createdMs = o.createdAt ? new Date(o.createdAt).getTime() : 0;
    if (createdMs > lastOrderMs) {
      lastOrderMs = createdMs;
      lastOrderAt = o.createdAt;
    }
    const dayKey = getBaghdadDayKey(o.createdAt);

    recordIntoPeriod(periods.allTime, o);
    if (createdMs >= ms30d) {
      recordIntoPeriod(periods.last30d, o);
      if (dayKey) activeDayKeys30d.add(dayKey);
    }
    if (createdMs >= ms7d) recordIntoPeriod(periods.last7d, o);
    if (dayKey === todayKey) recordIntoPeriod(periods.today, o);

    if (o.status === 'cancelled') continue;

    // Peak hour histogram (Baghdad UTC+3)
    const hr = getBaghdadHour(o.createdAt);
    hourlyCounts[hr].count += 1;

    // Attribution sources
    const srcLabel = classifyOrderSource(o);
    const prevSrc = sourceMap.get(srcLabel) || { source: srcLabel, orders: 0, revenue: 0 };
    prevSrc.orders += 1;
    prevSrc.revenue += Number(o.total || 0);
    sourceMap.set(srcLabel, prevSrc);

    // Winning dishes & custom burger adoption
    let hasCustomBurger = false;
    for (const item of o.items || []) {
      if (item.itemId === 'pager-ticket') continue;
      if (
        item.itemId === '__custom_burger__' ||
        item.itemId === '__custom_pizza__' ||
        item.itemId === '__custom_tray__' ||
        item.isCustomBurger
      ) {
        hasCustomBurger = true;
      }
      const dKey = item.itemId || item.nameAr;
      const d = dishMap.get(dKey) || { itemId: dKey, nameAr: item.nameAr || dKey, quantity: 0, revenue: 0 };
      d.quantity += Math.max(1, Number(item.quantity || 1));
      d.revenue += Number(item.lineTotal || 0);
      dishMap.set(dKey, d);
    }
    if (hasCustomBurger) customBurgerOrders += 1;

    // Delivery area matching against 37 Baghdad neighborhoods
    if (!o.isPager && o.fulfillmentType === 'delivery') {
      let matchedName = '';
      const areaRaw = String(o.deliveryArea || '').trim();
      if (areaRaw) {
        const hit = BAGHDAD_NEIGHBORHOODS.find(
          (n) => n.nameAr === areaRaw || (areaRaw.length >= 4 && (areaRaw.includes(n.nameAr) || n.nameAr.includes(areaRaw)))
        );
        matchedName = hit ? hit.nameAr : areaRaw;
      } else if (o.gpsLocation && Number.isFinite(Number(o.gpsLocation.lat))) {
        const near = findNearestNeighborhood(o.gpsLocation);
        if (near) matchedName = near.nameAr;
      }
      if (matchedName) {
        const aRec = areaOrderStats.get(matchedName) || { orders: 0, completed: 0, revenue: 0 };
        aRec.orders += 1;
        if (o.status === 'completed') aRec.completed += 1;
        aRec.revenue += Number(o.total || 0);
        areaOrderStats.set(matchedName, aRec);
      }
    }

    // Customer aggregation
    const normPhone = normalizeIraqiPhone(o.customerPhone);
    if (isValidIraqiMobile(normPhone)) {
      const curr = customerMap.get(normPhone);
      if (!curr) {
        customerMap.set(normPhone, {
          phone: normPhone,
          intlPhone: `+${toIntlIraqiPhone(normPhone)}`,
          name: o.customerName || 'زبون',
          ordersCount: 1,
          completedCount: o.status === 'completed' ? 1 : 0,
          totalSpent: Number(o.total || 0),
          lastArea: o.deliveryArea || (o.fulfillmentType === 'pickup' ? 'استلام من الفرع' : 'بغداد'),
          lastOrderAt: o.createdAt || '',
          lastOrderMs: createdMs,
        });
      } else {
        curr.ordersCount += 1;
        if (o.status === 'completed') curr.completedCount += 1;
        curr.totalSpent += Number(o.total || 0);
        if (createdMs >= curr.lastOrderMs) {
          curr.lastOrderMs = createdMs;
          curr.lastOrderAt = o.createdAt || curr.lastOrderAt;
          if (o.customerName && !o.customerName.startsWith('زبون الصالة')) curr.name = o.customerName;
          if (o.deliveryArea) curr.lastArea = o.deliveryArea;
        }
      }
    }
  }

  const all = periods.allTime;
  const nonCancelled = Math.max(0, all.validOrders);
  const completionRatePct = all.totalOrders > 0 ? Math.round((all.completedOrders / all.totalOrders) * 100) : 0;
  const cancellationRatePct = all.totalOrders > 0 ? Math.round((all.cancelledOrders / all.totalOrders) * 100) : 0;
  const deliverySharePct = nonCancelled > 0 ? Math.round((all.deliveryOrders / nonCancelled) * 100) : 0;
  const avgOrderValue = nonCancelled > 0 ? Math.round(all.revenue / nonCancelled) : 0;

  // Activity health
  const daysSinceLastOrder = lastOrderMs > 0 ? Math.max(0, Math.floor((nowMs - lastOrderMs) / (86400 * 1000))) : null;
  let activityStatus = 'dormant';
  let activityLabelAr = 'خامل — يحتاج متابعة';
  if (periods.last7d.validOrders >= 4 || (daysSinceLastOrder !== null && daysSinceLastOrder <= 2)) {
    activityStatus = 'thriving';
    activityLabelAr = 'نشط بقوة 🔥';
  } else if (periods.last30d.validOrders >= 1 && (daysSinceLastOrder === null || daysSinceLastOrder <= 7)) {
    activityStatus = 'moderate';
    activityLabelAr = 'نشاط متوسط ⚡';
  } else if (daysSinceLastOrder !== null) {
    activityLabelAr = `خامل منذ ${daysSinceLastOrder} يوم ⚠️`;
  } else {
    activityLabelAr = 'لم يستلم طلبات بعد';
  }

  // Menu & marketing readiness
  const menuList = Array.isArray(data?.menu) ? data.menu : [];
  const menuCount = menuList.length;
  const availableMenuCount = menuList.filter((m) => m.available !== false).length;
  const withPhotoCount = menuList.filter((m) => Boolean(m.image)).length;
  const photoCoveragePct = menuCount > 0 ? Math.round((withPhotoCount / menuCount) * 100) : 0;
  const pixelReady = Boolean(data?.settings?.metaPixelId || data?.settings?.tiktokPixelId);
  const capiReady = Boolean(data?.settings?.capiToken || process.env.META_CAPI_TOKEN);
  const whatsappReady = Boolean(data?.settings?.whatsappGatewayMode && data.settings.whatsappGatewayMode !== 'manual');

  // Peak ordering 3-hour window
  let bestWindowStart = 19;
  let bestWindowCount = -1;
  for (let start = 0; start < 24; start += 1) {
    const sum3 = hourlyCounts[start].count + hourlyCounts[(start + 1) % 24].count + hourlyCounts[(start + 2) % 24].count;
    if (sum3 > bestWindowCount) {
      bestWindowCount = sum3;
      bestWindowStart = start;
    }
  }
  const bestPeakWindowAr =
    bestWindowCount > 0
      ? `${formatHourAr(bestWindowStart)} – ${formatHourAr((bestWindowStart + 3) % 24)}`
      : '8:00 م – 11:00 م (افتراضي)';

  // 37-Neighborhood Baghdad Geographic Coverage Radar
  const coveredActive = [];
  const uncoveredOpportunities = [];
  const outOfRange = [];
  const seenAreaNames = new Set();

  for (const nb of BAGHDAD_NEIGHBORHOODS) {
    seenAreaNames.add(nb.nameAr);
    let minKm = Infinity;
    let nearestBranchName = refBranches[0]?.nameAr || 'الفرع الرئيسي';
    for (const br of refBranches) {
      const d = haversineKm({ lat: nb.lat, lng: nb.lng }, br.coordinates || data?.storeInfo?.coordinates);
      if (d !== null && d < minKm) {
        minKm = d;
        nearestBranchName = br.nameAr || nearestBranchName;
      }
    }
    const distanceKm = Number.isFinite(minKm) ? minKm : 99;
    const stats = areaOrderStats.get(nb.nameAr);

    if (stats && stats.orders > 0) {
      coveredActive.push({
        nameAr: nb.nameAr,
        side: nb.side,
        distanceKm,
        nearestBranchName,
        orders: stats.orders,
        completed: stats.completed,
        revenue: stats.revenue,
      });
    } else if (distanceKm <= 6.5) {
      uncoveredOpportunities.push({
        nameAr: nb.nameAr,
        side: nb.side,
        distanceKm,
        nearestBranchName,
        orders: 0,
      });
    } else if (distanceKm > 8.5) {
      outOfRange.push({
        nameAr: nb.nameAr,
        side: nb.side,
        distanceKm,
        nearestBranchName,
        orders: 0,
      });
    } else {
      // Between 6.5km and 8.5km with 0 orders: secondary expansion zone
      uncoveredOpportunities.push({
        nameAr: nb.nameAr,
        side: nb.side,
        distanceKm,
        nearestBranchName,
        orders: 0,
        secondary: true,
      });
    }
  }

  // Include any custom non-Baghdad-list deliveryArea strings that received orders
  for (const [areaName, stats] of areaOrderStats.entries()) {
    if (!seenAreaNames.has(areaName) && stats.orders > 0) {
      coveredActive.push({
        nameAr: areaName,
        side: 'أخرى',
        distanceKm: null,
        nearestBranchName: refBranches[0]?.nameAr || '',
        orders: stats.orders,
        completed: stats.completed,
        revenue: stats.revenue,
      });
    }
  }

  coveredActive.sort((a, b) => b.orders - a.orders || b.revenue - a.revenue);
  uncoveredOpportunities.sort((a, b) => (a.distanceKm ?? 99) - (b.distanceKm ?? 99));
  outOfRange.sort((a, b) => (b.distanceKm ?? 0) - (a.distanceKm ?? 0));

  const topDishes = [...dishMap.values()].sort((a, b) => b.quantity - a.quantity || b.revenue - a.revenue).slice(0, 6);
  const sourceBreakdown = [...sourceMap.values()].sort((a, b) => b.orders - a.orders);

  // Customer segments
  const allCustomers = [...customerMap.values()].map((c) => {
    const daysInactive = c.lastOrderMs > 0 ? Math.max(0, Math.floor((nowMs - c.lastOrderMs) / (86400 * 1000))) : 0;
    let segment = 'جديد';
    if (c.ordersCount >= 3 || c.totalSpent >= 35000) segment = 'VIP';
    else if (c.ordersCount >= 2) segment = 'متكرر';
    else if (daysInactive >= 14) segment = 'خامل';
    return {
      ...c,
      avgBasket: Math.round(c.totalSpent / Math.max(1, c.ordersCount)),
      daysInactive,
      segment,
    };
  });
  allCustomers.sort((a, b) => b.totalSpent - a.totalSpent || b.ordersCount - a.ordersCount);

  const uniqueCustomers = allCustomers.length;
  const repeatCustomers = allCustomers.filter((c) => c.ordersCount >= 2).length;
  const vipCustomers = allCustomers.filter((c) => c.segment === 'VIP').length;
  const dormantCustomers = allCustomers.filter((c) => c.daysInactive >= 14).length;
  const repeatRatePct = uniqueCustomers > 0 ? Math.round((repeatCustomers / uniqueCustomers) * 100) : 0;

  // Ready-to-send Iraqi Arabic Ad Advisory WhatsApp Report
  const storeName = data?.storeInfo?.nameAr || meta?.slug || 'مطعمكم';
  const topCoveredStr = coveredActive.slice(0, 3).map((a) => `${a.nameAr} (${a.orders} طلب)`).join('، ') || 'لا توجد طلبات توصيل بعد';
  const topOppStr = uncoveredOpportunities.slice(0, 4).map((a) => `${a.nameAr} (${a.distanceKm} كم)`).join('، ') || 'تغطية ممتازة لمعظم المناطق القريبة';
  const excludeStr = outOfRange.slice(0, 4).map((a) => a.nameAr).join('، ');
  const heroDish = topDishes[0]?.nameAr || 'أقوى وجبة بالمنيو';

  const whatsappAdvisoryText = [
    `مرحباً فريق *${storeName}* 👋`,
    `هذا تقرير إرشاد الحملات الإعلانية السريع من *مَعزَب (MS Group)* بناءً على بيانات نظامكم الحقيقية:`,
    '',
    `📊 *ملخص الأداء:*`,
    `• إجمالي الطلبات: ${all.totalOrders} طلب (${all.deliveryOrders} توصيل · ${all.pickupOrders} استلام · نسبة الإنجاز ${completionRatePct}%)`,
    `• متوسط السلة: ${avgOrderValue.toLocaleString('en-US')} د.ع · قاعدة الزبائن الفعليين: ${uniqueCustomers} زبون (نسبة التكرار ${repeatRatePct}%)`,
    `• أقوى وجبة تبيع حالياً (نرشّحها لفيديو الإعلان): *${heroDish}*`,
    `• أفضل وقت لتشغيل الإعلان الممول: *${bestPeakWindowAr}*`,
    '',
    `🗺️ *توصية الاستهداف الجغرافي (Meta / TikTok):*`,
    `🟢 أقوى مناطقكم حالياً: ${topCoveredStr}`,
    `🟡 مناطق قريبة من فرعكم بس طلباتها صفر (فرص إعلانية ذهبية!): *${topOppStr}*`,
    excludeStr ? `🔴 مناطق بعيدة يُنصح باستثنائها لتوفير الميزانية: ${excludeStr}` : null,
    !pixelReady ? `⚠️ ملاحظة مهمة: لاحظنا إن بكسل الإعلانات (Meta/TikTok Pixel) غير مربوط بعد — نقدر نربطه إلكم بدقائق لخفض كلفة الطلب!` : null,
    '',
    `إذا تحبون نضبط خطة الحملة الجاية سويةً أو نسويلكم جمهور مشابه (Lookalike) من زبائنكم، إحنا حاضرين 🔥`,
  ]
    .filter((line) => line !== null)
    .join('\n');

  return {
    slug: meta?.slug,
    nameAr: storeName,
    plan: meta?.plan,
    isTrial: Boolean(meta?.isTrial),
    lifecycle: evaluateTenantLifecycle(meta, platform),
    activity: {
      status: activityStatus,
      labelAr: activityLabelAr,
      lastOrderAt,
      daysSinceLastOrder,
      activeDays30d: activeDayKeys30d.size,
      isOpen: data?.settings?.isOpen !== false,
      menuCount,
      availableMenuCount,
      photoCoveragePct,
      pixelReady,
      capiReady,
      whatsappReady,
      burgerBuilderEnabled: Boolean(resolveEffectiveFeatures(meta, platform).burgerBuilder && data?.burgerBuilder?.enabled),
      customBurgerOrders,
    },
    periods,
    rates: {
      completionRatePct,
      cancellationRatePct,
      deliverySharePct,
      avgOrderValue,
    },
    peakHours: {
      hourlyCounts,
      bestPeakWindowAr,
    },
    topDishes,
    sourceBreakdown,
    geographicRadar: {
      branchCount: refBranches.length,
      branches: refBranches.map((b) => ({ id: b.id, nameAr: b.nameAr, coordinates: b.coordinates })),
      coveredActive,
      uncoveredOpportunities,
      outOfRange,
    },
    customersIntel: {
      uniqueCustomers,
      repeatCustomers,
      repeatRatePct,
      vipCustomers,
      dormantCustomers,
      piiIncluded: Boolean(includeCustomerPii),
      customersList: includeCustomerPii ? allCustomers : [],
    },
    whatsappAdvisoryText,
  };
}

export function buildMetaCustomAudienceCsv(orders = []) {
  const byPhone = new Map();
  for (const o of orders || []) {
    if (o.status === 'cancelled') continue;
    const norm = normalizeIraqiPhone(o.customerPhone);
    if (!isValidIraqiMobile(norm)) continue;
    const existing = byPhone.get(norm);
    const fn = String(o.customerName || '').trim().split(/\s+/)[0] || '';
    if (!existing) {
      byPhone.set(norm, {
        phone: `+${toIntlIraqiPhone(norm)}`,
        fn,
        ct: o.deliveryArea || 'Baghdad',
        country: 'IQ',
        value: Number(o.total || 0),
        ordersCount: 1,
      });
    } else {
      existing.value += Number(o.total || 0);
      existing.ordersCount += 1;
      if (!existing.fn && fn) existing.fn = fn;
      if (o.deliveryArea) existing.ct = o.deliveryArea;
    }
  }

  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = ['phone,fn,ct,country,value,orders_count'];
  for (const r of [...byPhone.values()].sort((a, b) => b.value - a.value)) {
    lines.push([r.phone, r.fn, r.ct, r.country, r.value, r.ordersCount].map(esc).join(','));
  }
  return `\uFEFF${lines.join('\n')}`;
}
