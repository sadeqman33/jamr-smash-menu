import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Toaster, toast } from 'sonner';
import { CustomerStorefront } from './components/CustomerStorefront';
import { AdminDashboard } from './components/AdminDashboard';
import { apiRequest, playOrderChime } from './lib/api';

function getRouteFromPath() {
  return window.location.pathname.startsWith('/admin') ? 'admin' : 'customer';
}

export default function App() {
  const [route, setRoute] = useState(getRouteFromPath);
  const [loading, setLoading] = useState(true);
  const [storeInfo, setStoreInfo] = useState(null);
  const [settings, setSettings] = useState(null);
  const [categories, setCategories] = useState([]);
  const [addons, setAddons] = useState([]);
  const [menu, setMenu] = useState([]);
  const [orders, setOrders] = useState([]);
  const [stats, setStats] = useState({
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
  });

  const [liveConnected, setLiveConnected] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [trackedOrder, setTrackedOrder] = useState(null);

  const soundEnabledRef = useRef(soundEnabled);
  const routeRef = useRef(route);
  const knownCodesRef = useRef(new Set());
  const initializedRef = useRef(false);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    routeRef.current = route;
  }, [route]);

  const navigate = useCallback((nextRoute) => {
    const targetPath = nextRoute === 'admin' ? '/admin' : '/';
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPop = () => setRoute(getRouteFromPath());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const syncAllData = useCallback(async (isPoll = false) => {
    const [boot, ordersRes] = await Promise.all([
      apiRequest('/api/bootstrap'),
      apiRequest('/api/orders'),
    ]);
    setStoreInfo(boot.storeInfo);
    setSettings(boot.settings);
    setCategories(boot.categories);
    setAddons(boot.addons);
    setMenu(boot.menu);
    setOrders(ordersRes.orders);
    setStats(ordersRes.stats);
    setLiveConnected(true);
    setLoading(false);

    // Detect brand new orders for Admin audio + toast notification
    if (initializedRef.current && isPoll && routeRef.current === 'admin') {
      const newlyArrived = ordersRes.orders.filter((o) => !knownCodesRef.current.has(o.code));
      if (newlyArrived.length > 0) {
        if (soundEnabledRef.current) playOrderChime();
        for (const o of newlyArrived) {
          toast.info(`طلب جديد #${o.code} — ${o.customerName}`);
        }
      }
    }

    knownCodesRef.current = new Set(ordersRes.orders.map((o) => o.code));
    initializedRef.current = true;

    const savedCode = localStorage.getItem('jamr_last_order');
    if (savedCode) {
      const found = ordersRes.orders.find((o) => o.code === savedCode);
      if (found) setTrackedOrder(found);
    }
  }, []);

  useEffect(() => {
    syncAllData(false).catch(() => setLoading(false));
  }, [syncAllData]);

  // Real-time sync: SSE on localhost + clean smart visibility-aware polling on Vercel production
  useEffect(() => {
    const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    let es = null;

    if (isLocal) {
      es = new EventSource('/api/events');
      es.addEventListener('connected', () => setLiveConnected(true));
      es.onopen = () => setLiveConnected(true);
      es.onerror = () => setLiveConnected(false);

      es.addEventListener('order:created', (e) => {
        const data = JSON.parse(e.data);
        setOrders((prev) => (prev.some((o) => o.code === data.order.code) ? prev : [data.order, ...prev]));
        knownCodesRef.current.add(data.order.code);
        if (data.stats) setStats(data.stats);
        if (routeRef.current === 'admin') {
          if (soundEnabledRef.current) playOrderChime();
          toast.info(`طلب جديد #${data.order.code} — ${data.order.customerName}`);
        }
      });

      es.addEventListener('order:updated', (e) => {
        const data = JSON.parse(e.data);
        setOrders((prev) => prev.map((o) => (o.code === data.order.code ? data.order : o)));
        if (data.stats) setStats(data.stats);
        setTrackedOrder((curr) => (curr && curr.code === data.order.code ? data.order : curr));
      });

      es.addEventListener('menu:updated', (e) => {
        const data = JSON.parse(e.data);
        if (data.menu) setMenu(data.menu);
      });

      es.addEventListener('settings:updated', (e) => {
        const data = JSON.parse(e.data);
        if (data.settings) setSettings(data.settings);
      });

      es.addEventListener('storeInfo:updated', (e) => {
        const data = JSON.parse(e.data);
        if (data.storeInfo) setStoreInfo(data.storeInfo);
      });
    }

    const intervalMs = isLocal ? 15000 : 3500;
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        syncAllData(true).catch(() => setLiveConnected(false));
      }
    }, intervalMs);

    return () => {
      clearInterval(timer);
      if (es) es.close();
    };
  }, [syncAllData]);

  // Sync document title, theme-color meta, and CSS brand accent dynamically
  useEffect(() => {
    if (!storeInfo || !settings) return;
    document.title = `${storeInfo.nameAr}${storeInfo.nameEn ? ` | ${storeInfo.nameEn}` : ''}`;
    const accent = storeInfo.accentColor || '#C8281D';
    document.documentElement.style.setProperty('--brand-accent', accent);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      if (route === 'admin') {
        metaTheme.setAttribute('content', '#FFFFFF');
      } else if (settings.theme === 'twoguys') {
        metaTheme.setAttribute('content', '#193F32');
      } else if (settings.theme === 'joeburger') {
        metaTheme.setAttribute('content', '#FEFBF8');
      } else {
        metaTheme.setAttribute('content', '#FFFFFF');
      }
    }
  }, [storeInfo, settings, route]);

  async function handleLookupOrder(code) {
    const res = await apiRequest(`/api/orders/${encodeURIComponent(code)}`);
    setTrackedOrder(res.order);
    localStorage.setItem('jamr_last_order', res.order.code);
  }

  function handleOrderCreated(order) {
    setTrackedOrder(order);
    knownCodesRef.current.add(order.code);
    setOrders((prev) => (prev.some((o) => o.code === order.code) ? prev : [order, ...prev]));
    localStorage.setItem('jamr_last_order', order.code);
    syncAllData(false).catch(() => {});
  }

  if (loading || !storeInfo || !settings) {
    return (
      <div className="grid min-h-dvh place-items-center bg-[#F6F5F3] text-sm font-semibold text-[#625E58]">
        جاري التحميل...
      </div>
    );
  }

  return (
    <>
      <Toaster position="top-center" dir="rtl" richColors />

      {route === 'admin' ? (
        <AdminDashboard
          storeInfo={storeInfo}
          settings={settings}
          categories={categories}
          menu={menu}
          orders={orders}
          stats={stats}
          sseConnected={liveConnected}
          soundEnabled={soundEnabled}
          onToggleSound={() => setSoundEnabled((s) => !s)}
          onGoStorefront={() => navigate('customer')}
          onSyncNow={() => syncAllData(false)}
        />
      ) : (
        <CustomerStorefront
          storeInfo={storeInfo}
          settings={settings}
          categories={categories}
          addons={addons}
          menu={menu}
          trackedOrder={trackedOrder}
          onOrderCreated={handleOrderCreated}
          onLookupOrder={handleLookupOrder}
          onClearTrackedOrder={() => {
            setTrackedOrder(null);
            localStorage.removeItem('jamr_last_order');
          }}
          onGoAdmin={() => navigate('admin')}
          activeOrdersCount={stats.activeOrders}
        />
      )}
    </>
  );
}
