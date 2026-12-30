import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { Toaster, toast } from 'sonner';
import { MaazabLanding } from './components/MaazabLanding';
import { CustomerStorefront } from './components/CustomerStorefront';
import { AdminDashboard } from './components/AdminDashboard';
import { QrPagerView } from './components/QrPagerView';
import { apiRequest, playOrderChime } from './lib/api';
import { resolveStagePalette } from './lib/stagePalette';
import { captureAttributionFromUrl } from './lib/tracking';

const SuperAdminDashboard = lazy(() => import('./components/SuperAdminDashboard'));

// Capture UTMs & fbclid/ttclid immediately BEFORE any route normalization
captureAttributionFromUrl();

function parseLocation() {
  const pathname = decodeURIComponent(window.location.pathname).replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(window.location.search);
  const rawPreviewTheme = params.get('previewTheme') || '';
  const PREVIEW_THEME_ALIASES = { warm: 'joeburger', boutique: 'twoguys' };
  const previewTheme = PREVIEW_THEME_ALIASES[rawPreviewTheme] || rawPreviewTheme;
  const stageColor = params.get('stageColor') || '';
  const offerId = params.get('offer') || '';
  const promoCode = params.get('promo') || '';
  const openBuilder = params.get('builder') === '1';
  const openPizza = params.get('pizza') === '1';
  const openTray = params.get('tray') === '1';
  const dish = (params.get('dish') || '').toLowerCase();

  if (pathname === '/super-admin') {
    return { view: 'super-admin', slug: null, previewTheme, stageColor, offerId, promoCode, openBuilder, openPizza, openTray, dish, isCheckout: false };
  }
  if (pathname === '/admin') {
    return { view: 'admin', slug: 'jamr', previewTheme, stageColor, offerId, promoCode, openBuilder, openPizza, openTray, dish, isCheckout: false };
  }
  if (pathname === '/demo') {
    return { view: 'store', slug: 'jamr', previewTheme, stageColor, offerId, promoCode, openBuilder, openPizza, openTray, dish, isCheckout: false };
  }
  if (pathname === '/checkout') {
    return { view: 'store', slug: 'jamr', previewTheme, stageColor, offerId, promoCode, openBuilder, openPizza, openTray, dish, isCheckout: true };
  }

  const tenantPagerMatch = pathname.match(/^\/s\/([a-z0-9-]+)\/pager\/([A-Za-z0-9-]+)$/i);
  if (tenantPagerMatch) {
    return {
      view: 'pager',
      slug: tenantPagerMatch[1].toLowerCase(),
      pagerCode: tenantPagerMatch[2].toUpperCase(),
      previewTheme,
      stageColor,
      offerId,
      promoCode,
      isCheckout: false,
    };
  }

  const legacyPagerMatch = pathname.match(/^\/pager\/([A-Za-z0-9-]+)$/i);
  if (legacyPagerMatch) {
    return {
      view: 'pager',
      slug: 'jamr',
      pagerCode: legacyPagerMatch[1].toUpperCase(),
      previewTheme,
      stageColor,
      offerId,
      promoCode,
      isCheckout: false,
    };
  }

  const tenantAdminMatch = pathname.match(/^\/s\/([a-z0-9-]+)\/admin$/i);
  if (tenantAdminMatch) {
    return {
      view: 'admin',
      slug: tenantAdminMatch[1].toLowerCase(),
      previewTheme,
      stageColor,
      offerId,
      promoCode,
      isCheckout: false,
    };
  }

  const tenantCheckoutMatch = pathname.match(/^\/s\/([a-z0-9-]+)\/checkout$/i);
  if (tenantCheckoutMatch) {
    return {
      view: 'store',
      slug: tenantCheckoutMatch[1].toLowerCase(),
      previewTheme,
      stageColor,
      offerId,
      promoCode,
      isCheckout: true,
    };
  }

  const tenantStoreMatch = pathname.match(/^\/s\/([a-z0-9-]+)$/i);
  if (tenantStoreMatch) {
    return {
      view: 'store',
      slug: tenantStoreMatch[1].toLowerCase(),
      previewTheme,
      stageColor,
      offerId,
      promoCode,
      openBuilder,
      openPizza,
      openTray,
      dish,
      isCheckout: false,
    };
  }

  return { view: 'landing', slug: null, previewTheme, stageColor, offerId, promoCode, openBuilder, openPizza, openTray, dish, isCheckout: false };
}

const EMPTY_STATS = {
  totalOrders: 0,
  activeOrders: 0,
  newCount: 0,
  preparingCount: 0,
  readyCount: 0,
  completedCount: 0,
  deliveryCount: 0,
  pickupCount: 0,
  totalRevenue: 0,
  avgOrderValue: 0,
};

export default function App() {
  const [loc, setLoc] = useState(parseLocation);
  const [platformData, setPlatformData] = useState(null);
  const [bootData, setBootData] = useState(null);
  const [bootError, setBootError] = useState('');
  const [loading, setLoading] = useState(true);

  // Admin state (only populated when adminAuthenticated === true!)
  const [adminAuthenticated, setAdminAuthenticated] = useState(false);
  const [adminSupportInfo, setAdminSupportInfo] = useState({ isSuperSupport: false, superStaffName: null });
  const [orders, setOrders] = useState([]);
  const [stats, setStats] = useState(EMPTY_STATS);
  const [adminPromoCodes, setAdminPromoCodes] = useState([]);
  const [adminBranches, setAdminBranches] = useState([]);
  const [liveConnected, setLiveConnected] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);

  // Customer personal order tracker state
  const [trackedOrder, setTrackedOrder] = useState(null);

  const soundEnabledRef = useRef(soundEnabled);
  const knownCodesRef = useRef(new Set());
  const knownApproachingRef = useRef(new Set());
  const adminInitializedRef = useRef(false);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  const navigatePath = useCallback((path) => {
    if (window.location.pathname + window.location.search !== path) {
      window.history.pushState({}, '', path);
    }
    setLoc(parseLocation());
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPop = () => setLoc(parseLocation());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Load platform info once (also checks customDomain mapping for white-label domains)
  useEffect(() => {
    apiRequest('/api/platform')
      .then((res) => {
        setPlatformData(res);
        if (res.hostTenantSlug && loc.view === 'landing') {
          setLoc((prev) => ({ ...prev, view: 'store', slug: res.hostTenantSlug }));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (loc.view === 'landing' || loc.view === 'super-admin') setLoading(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeSlug = loc.slug;

  // Preserve customer's own submitted details (phone, GPS, landmark, notes, branch contacts) across polling & reload
  const saveOwnOrderSnapshot = useCallback((slug, order) => {
    if (!slug || !order?.code) return;
    try {
      const snapshot = {
        code: order.code,
        customerPhone: order.customerPhone || '',
        gpsLocation: order.gpsLocation || null,
        deliveryLandmark: order.deliveryLandmark || '',
        carDetails: order.carDetails || '',
        notes: order.notes || '',
        branchWhatsappIntl: order.branchWhatsappIntl || '',
        branchPhone: order.branchPhone || '',
      };
      localStorage.setItem(`maazab_own_order_${slug}_${order.code}`, JSON.stringify(snapshot));
    } catch {
      // ignore storage restrictions
    }
  }, []);

  const mergeOwnOrderSnapshot = useCallback((slug, incoming, prev = null) => {
    if (!incoming) return null;
    let stored = null;
    try {
      const raw = localStorage.getItem(`maazab_own_order_${slug}_${incoming.code}`);
      if (raw) stored = JSON.parse(raw);
    } catch {
      stored = null;
    }
    const base = prev?.code === incoming.code ? prev : {};
    const own = stored || {};
    return {
      ...incoming,
      customerPhone: incoming.customerPhone || base.customerPhone || own.customerPhone || '',
      gpsLocation: incoming.gpsLocation || base.gpsLocation || own.gpsLocation || null,
      deliveryLandmark: incoming.deliveryLandmark || base.deliveryLandmark || own.deliveryLandmark || '',
      carDetails: incoming.carDetails || base.carDetails || own.carDetails || '',
      notes: incoming.notes || base.notes || own.notes || '',
      branchWhatsappIntl: incoming.branchWhatsappIntl || base.branchWhatsappIntl || own.branchWhatsappIntl || '',
      branchPhone: incoming.branchPhone || base.branchPhone || own.branchPhone || '',
    };
  }, []);

  // Load Tenant Bootstrap (Public)
  const syncBootstrap = useCallback(async (slug) => {
    if (!slug) return null;
    try {
      const boot = await apiRequest(`/api/s/${slug}/bootstrap`);
      setBootData(boot);
      setBootError('');
      setLiveConnected(true);
      return boot;
    } catch (err) {
      setBootError(err.message || 'المطعم غير موجود');
      setBootData(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  // Load Admin Orders (Authenticated Admin Only — NEVER called on customer route!)
  const syncAdminOrders = useCallback(async (slug, isPoll = false) => {
    if (!slug) return;
    try {
      const res = await apiRequest(`/api/s/${slug}/orders`);
      setOrders(res.orders || []);
      setStats(res.stats || EMPTY_STATS);
      setAdminPromoCodes(res.promoCodes || []);
      setAdminBranches(res.branches || []);
      setAdminAuthenticated(true);
      setLiveConnected(true);

      if (adminInitializedRef.current && isPoll) {
        const newlyArrived = (res.orders || []).filter((o) => !knownCodesRef.current.has(o.code));
        if (newlyArrived.length > 0) {
          if (soundEnabledRef.current) playOrderChime(true);
          for (const o of newlyArrived) {
            toast.info(`طلب جديد #${o.code} — ${o.customerName}`);
          }
        }
        const newlyApproaching = (res.orders || []).filter(
          (o) => o.customerApproaching && !knownApproachingRef.current.has(o.code)
        );
        if (newlyApproaching.length > 0) {
          if (soundEnabledRef.current) playOrderChime(false);
          for (const o of newlyApproaching) {
            toast.success(`🚗 الزبون وصل قرب الفرع — طلب #${o.code} (${o.customerName})`);
          }
        }
      }
      knownCodesRef.current = new Set((res.orders || []).map((o) => o.code));
      knownApproachingRef.current = new Set(
        (res.orders || []).filter((o) => o.customerApproaching).map((o) => o.code)
      );
      adminInitializedRef.current = true;
    } catch (err) {
      if (err.status === 401) {
        setAdminAuthenticated(false);
        setOrders([]);
      }
    }
  }, []);

  // Initial load when switching routes/slugs
  useEffect(() => {
    if (loc.view === 'landing' || loc.view === 'super-admin') {
      setLoading(false);
      return;
    }
    if (!activeSlug) return;
    setLoading(true);
    setTrackedOrder(null);
    adminInitializedRef.current = false;
    knownCodesRef.current = new Set();
    knownApproachingRef.current = new Set();

    syncBootstrap(activeSlug).then(async () => {
      if (loc.view === 'pager') return;
      if (loc.view === 'admin') {
        const sess = await apiRequest(`/api/s/${activeSlug}/admin/session`).catch(() => ({
          authenticated: false,
          isSuperSupport: false,
          superStaffName: null,
        }));
        setAdminSupportInfo({
          isSuperSupport: Boolean(sess.isSuperSupport),
          superStaffName: sess.superStaffName || null,
        });
        if (sess.authenticated) {
          setAdminAuthenticated(true);
          await syncAdminOrders(activeSlug, false);
        } else {
          setAdminAuthenticated(false);
        }
      } else {
        // Restore customer's own tracked order via single-order public endpoint
        const savedCode =
          localStorage.getItem(`maazab_last_order_${activeSlug}`) ||
          (activeSlug === 'jamr' ? localStorage.getItem('jamr_last_order') : null);
        if (savedCode) {
          apiRequest(`/api/s/${activeSlug}/orders/${encodeURIComponent(savedCode)}`)
            .then((r) => setTrackedOrder((prev) => mergeOwnOrderSnapshot(activeSlug, r.order, prev)))
            .catch(() => {});
        }
      }
    });
  }, [loc.view, activeSlug, syncBootstrap, syncAdminOrders]);

  // Visibility-aware polling & local SSE (Strictly scoped by route + auth!)
  useEffect(() => {
    if (!activeSlug || (loc.view !== 'store' && loc.view !== 'admin')) return;
    const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    let es = null;

    if (isLocal && (loc.view === 'store' || adminAuthenticated)) {
      es = new EventSource(`/api/s/${activeSlug}/events`);
      es.onopen = () => setLiveConnected(true);
      es.onerror = () => setLiveConnected(false);

      if (loc.view === 'admin' && adminAuthenticated) {
        es.addEventListener('order:created', (e) => {
          const data = JSON.parse(e.data);
          setOrders((prev) => (prev.some((o) => o.code === data.order.code) ? prev : [data.order, ...prev]));
          knownCodesRef.current.add(data.order.code);
          if (data.stats) setStats(data.stats);
          if (soundEnabledRef.current) playOrderChime(true);
          toast.info(`طلب جديد #${data.order.code} — ${data.order.customerName}`);
        });
      }

      es.addEventListener('order:updated', (e) => {
        const data = JSON.parse(e.data);
        if (loc.view === 'admin' && adminAuthenticated) {
          if (data.order?.customerApproaching && !knownApproachingRef.current.has(data.order.code)) {
            knownApproachingRef.current.add(data.order.code);
            if (soundEnabledRef.current) playOrderChime(false);
            toast.success(`🚗 الزبون وصل قرب الفرع — طلب #${data.order.code}`);
          }
          setOrders((prev) => prev.map((o) => (o.code === data.order.code ? data.order : o)));
          if (data.stats) setStats(data.stats);
        }
        setTrackedOrder((curr) =>
          curr && curr.code === data.order.code
            ? mergeOwnOrderSnapshot(activeSlug, data.order, curr)
            : curr
        );
      });

      es.addEventListener('menu:updated', (e) => {
        const data = JSON.parse(e.data);
        if (data.menu) setBootData((b) => (b ? { ...b, menu: data.menu } : b));
      });

      es.addEventListener('settings:updated', (e) => {
        const data = JSON.parse(e.data);
        if (data.settings) setBootData((b) => (b ? { ...b, settings: data.settings } : b));
      });

      es.addEventListener('storeInfo:updated', (e) => {
        const data = JSON.parse(e.data);
        if (data.storeInfo) setBootData((b) => (b ? { ...b, storeInfo: data.storeInfo } : b));
      });
    }

    const intervalMs = loc.view === 'admin' ? (isLocal ? 12000 : 3500) : 12000;
    const timer = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      if (loc.view === 'admin' && adminAuthenticated) {
        syncAdminOrders(activeSlug, true).catch(() => {});
        syncBootstrap(activeSlug).catch(() => {});
      } else if (loc.view === 'store') {
        syncBootstrap(activeSlug).catch(() => {});
      }
    }, intervalMs);

    return () => {
      clearInterval(timer);
      if (es) es.close();
    };
  }, [activeSlug, loc.view, adminAuthenticated, syncBootstrap, syncAdminOrders]);

  // Poll customer's tracked order status every 4s while active
  useEffect(() => {
    if (loc.view !== 'store' || !activeSlug || !trackedOrder?.code) return;
    if (['completed', 'cancelled'].includes(trackedOrder.status)) return;
    const t = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      apiRequest(`/api/s/${activeSlug}/orders/${encodeURIComponent(trackedOrder.code)}`)
        .then((r) => setTrackedOrder((prev) => mergeOwnOrderSnapshot(activeSlug, r.order, prev)))
        .catch(() => {});
    }, 4000);
    return () => clearInterval(t);
  }, [loc.view, activeSlug, trackedOrder?.code, trackedOrder?.status]);

  // Dynamic document title & theme-color
  useEffect(() => {
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (loc.view === 'landing') {
      const pName = platformData?.platform?.nameAr || 'مَعزَب';
      const parent = platformData?.platform?.parentBrand || 'MS Group';
      document.title = `${pName} | Maazab — نظام المطاعم من ${parent}`;
      metaTheme?.setAttribute('content', '#F6F5F3');
      return;
    }
    if (loc.view === 'super-admin') {
      document.title = 'مَعزَب — Super Admin | MS Group';
      metaTheme?.setAttribute('content', '#141413');
      return;
    }
    if (!bootData?.storeInfo || !bootData?.settings) return;
    const { storeInfo, settings } = bootData;
    document.title = `${storeInfo.nameAr}${storeInfo.nameEn ? ` | ${storeInfo.nameEn}` : ''}`;
    document.documentElement.style.setProperty('--brand-accent', storeInfo.accentColor || '#C8281D');

    const activeTheme = loc.previewTheme || settings.theme;
    if (metaTheme) {
      if (loc.view === 'admin') metaTheme.setAttribute('content', '#FFFFFF');
      else if (loc.view === 'pager') metaTheme.setAttribute('content', '#161514');
      else if (activeTheme === 'stage') {
        const pal = resolveStagePalette(
          loc.stageColor || settings.stagePalette || 'red',
          storeInfo.accentColor
        );
        metaTheme.setAttribute('content', pal.themeColor);
      } else if (activeTheme === 'twoguys') metaTheme.setAttribute('content', '#193F32');
      else if (activeTheme === 'joeburger') metaTheme.setAttribute('content', '#FEFBF8');
      else metaTheme.setAttribute('content', '#FFFFFF');
    }
  }, [loc.view, loc.previewTheme, loc.stageColor, bootData, platformData]);

  async function handleLookupOrder(code) {
    const res = await apiRequest(`/api/s/${activeSlug}/orders/${encodeURIComponent(code)}`);
    setTrackedOrder((prev) => mergeOwnOrderSnapshot(activeSlug, res.order, prev));
    localStorage.setItem(`maazab_last_order_${activeSlug}`, res.order.code);
  }

  function handleOrderCreated(order) {
    saveOwnOrderSnapshot(activeSlug, order);
    setTrackedOrder((prev) => mergeOwnOrderSnapshot(activeSlug, order, prev));
    localStorage.setItem(`maazab_last_order_${activeSlug}`, order.code);
  }

  if (loc.view === 'super-admin') {
    return (
      <>
        <Toaster position="top-center" dir="rtl" richColors />
        <Suspense
          fallback={
            <div className="grid min-h-dvh place-items-center bg-[#141413] text-sm font-bold text-white/75">
              جاري فتح غرفة عمليات مَعزَب...
            </div>
          }
        >
          <SuperAdminDashboard
            onGoLanding={() => navigatePath('/')}
            onOpenTenantStore={(slug) => navigatePath(`/s/${slug}`)}
            onOpenTenantAdmin={(slug) => navigatePath(`/s/${slug}/admin`)}
          />
        </Suspense>
      </>
    );
  }

  if (loc.view === 'landing') {
    return (
      <>
        <Toaster position="top-center" dir="rtl" richColors />
        <MaazabLanding
          platform={platformData?.platform}
          plans={platformData?.plans || []}
          demoSlug={platformData?.demoSlug || 'jamr'}
          pizzaDemoSlug={platformData?.pizzaDemoSlug || 'forno'}
          crispyDemoSlug={platformData?.crispyDemoSlug || 'crispy'}
          initialDish={loc.dish}
          onOpenDemo={(slugOrPath, theme) => {
            if (String(slugOrPath || '').startsWith('/')) {
              navigatePath(slugOrPath);
            } else {
              navigatePath(theme ? `/s/${slugOrPath}?previewTheme=${theme}` : `/s/${slugOrPath}`);
            }
          }}
          onOpenSuperAdmin={() => navigatePath('/super-admin')}
        />
      </>
    );
  }

  if (loading) {
    return (
      <div className="grid min-h-dvh place-items-center bg-[#F6F5F3] text-sm font-semibold text-[#625E58]">
        جاري التحميل...
      </div>
    );
  }

  if (bootError || !bootData) {
    return (
      <div className="grid min-h-dvh place-items-center bg-[#F6F5F3] px-4 text-center">
        <div className="max-w-[380px] rounded-2xl border border-[#E7E4DE] bg-white p-6">
          <h1 className="m-0 text-lg font-extrabold text-[#141413]">المطعم غير موجود</h1>
          <p className="mt-1.5 text-xs text-[#625E58]">{bootError || 'تأكد من صحة رابط المنيو'}</p>
          <button
            type="button"
            onClick={() => navigatePath('/')}
            className="mt-4 inline-flex h-10 items-center justify-center rounded-xl bg-[#141413] px-5 text-xs font-bold text-white"
          >
            العودة لمنصة مَعزَب
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <Toaster position="top-center" dir="rtl" richColors />

      {loc.view === 'pager' ? (
        <QrPagerView
          tenantSlug={activeSlug}
          pagerCode={loc.pagerCode}
          bootData={bootData}
          onOpenMenu={() => navigatePath(`/s/${activeSlug}`)}
        />
      ) : loc.view === 'admin' ? (
        <AdminDashboard
          tenantSlug={activeSlug}
          tenantMeta={bootData.tenant}
          platform={bootData.platform}
          adminAuthenticated={adminAuthenticated}
          isSuperSupport={adminSupportInfo.isSuperSupport}
          superStaffName={adminSupportInfo.superStaffName}
          onBackToSuperAdmin={() => navigatePath('/super-admin')}
          onLoginSuccess={async () => {
            setAdminAuthenticated(true);
            await Promise.all([syncBootstrap(activeSlug), syncAdminOrders(activeSlug, false)]);
          }}
          onLogout={() => {
            setAdminAuthenticated(false);
            setOrders([]);
          }}
          storeInfo={bootData.storeInfo}
          settings={bootData.settings}
          burgerBuilder={bootData.burgerBuilder}
          pizzaBuilder={bootData.pizzaBuilder}
          trayBuilder={bootData.trayBuilder}
          categories={bootData.categories}
          menu={bootData.menu}
          orders={orders}
          stats={stats}
          promoCodes={adminPromoCodes}
          branches={adminBranches.length ? adminBranches : bootData.branches}
          sseConnected={liveConnected}
          soundEnabled={soundEnabled}
          onToggleSound={() => setSoundEnabled((s) => !s)}
          onGoStorefront={() => navigatePath(`/s/${activeSlug}`)}
          onSyncNow={async () => {
            await Promise.all([syncBootstrap(activeSlug), syncAdminOrders(activeSlug, false)]);
          }}
        />
      ) : (
        <CustomerStorefront
          tenantSlug={activeSlug}
          tenantMeta={bootData.tenant}
          platform={bootData.platform}
          storeInfo={bootData.storeInfo}
          settings={bootData.settings}
          branches={bootData.branches}
          categories={bootData.categories}
          modifierGroups={bootData.modifierGroups}
          burgerBuilder={bootData.burgerBuilder}
          pizzaBuilder={bootData.pizzaBuilder}
          trayBuilder={bootData.trayBuilder}
          addons={bootData.addons}
          menu={bootData.menu}
          baghdadAreas={bootData.baghdadAreas}
          trackedOrder={trackedOrder}
          onOrderCreated={handleOrderCreated}
          onLookupOrder={handleLookupOrder}
          onClearTrackedOrder={() => {
            setTrackedOrder(null);
            localStorage.removeItem(`maazab_last_order_${activeSlug}`);
          }}
          onGoLanding={() => navigatePath('/')}
          previewTheme={loc.previewTheme}
          previewStagePalette={loc.stageColor}
          initialCheckoutOpen={loc.isCheckout}
          initialOfferId={loc.offerId}
          initialPromoCode={loc.promoCode}
          initialBuilderOpen={Boolean(loc.openBuilder)}
          initialPizzaOpen={Boolean(loc.openPizza)}
          initialTrayOpen={Boolean(loc.openTray)}
        />
      )}
    </>
  );
}
