import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  Moped,
  Storefront,
  MapPin,
  Phone,
  Star,
  Plus,
  Minus,
  Check,
  NavigationArrow,
  WhatsappLogo,
  Car,
  Receipt,
  Clock,
  Timer,
  ArrowLeft,
  ArrowRight,
  X,
  Flame,
  Fire,
  ShoppingBag,
  House,
  SlidersHorizontal,
  Tag,
  Gift,
  Sparkle,
  BellRinging,
  PencilSimple,
} from '@phosphor-icons/react';
import { toast } from 'sonner';
import { BottomSheet, Button, Tabs, TabsList, TabsTrigger } from './ui/primitives';
import { LoyaltyStampCard } from './LoyaltyStampCard';
import { cn } from '../lib/cn';
import {
  apiRequest,
  buildWhatsappOrderText,
  estimateDeliveryClient,
  formatIQD,
  isValidIraqiMobileClient,
  normalizeIraqiPhoneClient,
  ORDER_STATUS_META,
  PAYMENT_LABELS,
  toWhatsappLink,
} from '../lib/api';
import {
  getStoredAttribution,
  initPixels,
  trackAddToCart,
  trackInitiateCheckout,
  trackPurchase,
  trackViewContent,
} from '../lib/tracking';
import { buildStageCssVars, resolveStagePalette, STAGE_PALETTE_OPTIONS } from '../lib/stagePalette';
import { locateFastGps } from '../lib/gps';
import { evaluateCustomBurgerClient, serializeCustomBurgerKey } from '../lib/burgerBuilder';
import { evaluateCustomPizzaClient, serializeCustomPizzaKey } from '../lib/pizzaBuilder';
import { evaluateCustomTrayClient, serializeCustomTrayKey } from '../lib/trayBuilder';

const loadBaghdadLocationPicker = () => import('./BaghdadLocationPicker');
const BaghdadLocationPicker = lazy(loadBaghdadLocationPicker);
const loadBurgerBuilderSheet = () => import('./BurgerBuilderSheet');
const BurgerBuilderSheet = lazy(loadBurgerBuilderSheet);
const loadPizzaBuilderSheet = () => import('./PizzaBuilderSheet');
const PizzaBuilderSheet = lazy(loadPizzaBuilderSheet);
const loadTrayBuilderSheet = () => import('./TrayBuilderSheet');
const TrayBuilderSheet = lazy(loadTrayBuilderSheet);

const PICKUP_SLOTS = [
  { id: 'asap', label: 'أقرب وقت' },
  { id: '30m', label: 'بعد 30 د' },
  { id: '45m', label: 'بعد 45 د' },
];

const PAYMENT_OPTIONS = [
  { id: 'cash', label: 'كاش' },
  { id: 'zaincash', label: 'زين كاش' },
  { id: 'card', label: 'بطاقة' },
];

const FALLBACK_AREAS = ['المنصور', 'الكرادة', 'الجادرية', 'اليرموك', 'زيونة', 'الأعظمية'];
const CUSTOMER_PROFILE_KEY = 'maazab_customer_v1';

function makeUuid() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return `req-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function loadSavedCart(slug) {
  try {
    const raw =
      localStorage.getItem(`maazab_cart_${slug}_v2`) ||
      (slug === 'jamr' ? localStorage.getItem('jamr_cart_v1') : null);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadCustomerProfile() {
  try {
    const raw = localStorage.getItem(CUSTOMER_PROFILE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function CustomerStorefront({
  tenantSlug = 'jamr',
  tenantMeta,
  platform,
  storeInfo,
  settings,
  branches = [],
  categories = [],
  modifierGroups = [],
  burgerBuilder = null,
  pizzaBuilder = null,
  trayBuilder = null,
  addons = [],
  menu = [],
  baghdadAreas = [],
  trackedOrder,
  onOrderCreated,
  onLookupOrder,
  onClearTrackedOrder,
  onGoLanding,
  previewTheme = '',
  previewStagePalette = '',
  initialCheckoutOpen = false,
  initialOfferId = '',
  initialPromoCode = '',
  initialBuilderOpen = false,
  initialPizzaOpen = false,
  initialTrayOpen = false,
}) {
  const features = tenantMeta?.features || {};
  const isSuspendedOrExpired = Boolean(tenantMeta?.isExpired);

  const chosenTheme = ['clean', 'joeburger', 'twoguys', 'stage'].includes(previewTheme)
    ? previewTheme
    : ['clean', 'joeburger', 'twoguys', 'stage'].includes(settings?.theme)
    ? settings.theme
    : 'clean';

  const isJoe = chosenTheme === 'joeburger';
  const isStage = chosenTheme === 'stage';
  const isTwoGuys = chosenTheme === 'twoguys' || isStage;
  const sheetTone = isTwoGuys ? 'forest' : isJoe ? 'cream' : 'light';

  const activeStagePaletteId = previewStagePalette || settings?.stagePalette || 'red';
  const stagePalette = useMemo(
    () => resolveStagePalette(activeStagePaletteId, storeInfo?.accentColor),
    [activeStagePaletteId, storeInfo?.accentColor]
  );
  const stageStyleVars = useMemo(
    () => (isStage ? buildStageCssVars(stagePalette) : undefined),
    [isStage, stagePalette]
  );

  const customBrandHex =
    storeInfo?.accentColor && storeInfo.accentColor.toUpperCase() !== '#C8281D'
      ? storeInfo.accentColor
      : null;
  const themeAccent = isStage
    ? stagePalette.accent
    : customBrandHex || (isJoe ? '#FF562A' : isTwoGuys ? '#E6624D' : '#C8281D');

  const savedProfile = useMemo(loadCustomerProfile, []);

  const [fulfillmentType, setFulfillmentType] = useState(
    savedProfile.fulfillmentType || (settings.deliveryEnabled ? 'delivery' : 'pickup')
  );
  const [activeCategory, setActiveCategory] = useState('all');
  const [cart, setCart] = useState(() => loadSavedCart(tenantSlug));
  const [requestId, setRequestId] = useState(makeUuid);

  // Persist cart & regenerate idempotency key when cart changes
  useEffect(() => {
    try {
      localStorage.setItem(`maazab_cart_${tenantSlug}_v2`, JSON.stringify(cart));
    } catch {
      // ignore quota
    }
    setRequestId(makeUuid());
  }, [cart, tenantSlug]);

  // Initialize Meta/TikTok Pixels when allowed by tenant plan
  useEffect(() => {
    if (!features.pixels) return;
    initPixels({
      metaPixelId: settings?.metaPixelId || import.meta.env.VITE_META_PIXEL_ID,
      tiktokPixelId: settings?.tiktokPixelId || import.meta.env.VITE_TIKTOK_PIXEL_ID,
      enabled: true,
    });
  }, [features.pixels, settings?.metaPixelId, settings?.tiktokPixelId]);

  // Vaul Bottom Sheets
  const [customizingItem, setCustomizingItem] = useState(null);
  const [editingCartKey, setEditingCartKey] = useState(null);
  const [builderOpen, setBuilderOpen] = useState(false);
  const [editingBuilderEntry, setEditingBuilderEntry] = useState(null);
  const [pizzaBuilderOpen, setPizzaBuilderOpen] = useState(false);
  const [editingPizzaEntry, setEditingPizzaEntry] = useState(null);
  const [trayBuilderOpen, setTrayBuilderOpen] = useState(false);
  const [editingTrayEntry, setEditingTrayEntry] = useState(null);
  const [cancellingOrder, setCancellingOrder] = useState(false);
  const [selectedModifiers, setSelectedModifiers] = useState({});
  const [selectedAddonIds, setSelectedAddonIds] = useState([]);
  const [selectedRemovals, setSelectedRemovals] = useState([]);
  const [modalQty, setModalQty] = useState(1);

  const [cartOpen, setCartOpen] = useState(false);
  const [trackerOpen, setTrackerOpen] = useState(false);
  const [lookupCodeInput, setLookupCodeInput] = useState('');
  const [lookupError, setLookupError] = useState('');

  const activeBranches = useMemo(
    () => (branches || []).filter((b) => b.active !== false),
    [branches]
  );

  // Checkout Form (persisted in localStorage)
  const [customerName, setCustomerName] = useState(savedProfile.customerName || '');
  const [customerPhone, setCustomerPhone] = useState(savedProfile.customerPhone || '');
  const [deliveryArea, setDeliveryArea] = useState(savedProfile.deliveryArea || 'المنصور');
  const [deliveryLandmark, setDeliveryLandmark] = useState(savedProfile.deliveryLandmark || '');
  const [gpsLocation, setGpsLocation] = useState(savedProfile.gpsLocation || null);
  const [gpsStatus, setGpsStatus] = useState('');
  const [gpsError, setGpsError] = useState('');
  const [pickupBranchId, setPickupBranchId] = useState(
    savedProfile.pickupBranchId || activeBranches[0]?.id || 'mansour'
  );
  const [pickupSlot, setPickupSlot] = useState('asap');
  const [pickupStyle, setPickupStyle] = useState('counter');
  const [carDetails, setCarDetails] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  // Promo Code & Loyalty State
  const [promoInput, setPromoInput] = useState(initialPromoCode || '');
  const [appliedPromo, setAppliedPromo] = useState(null);
  const [promoError, setPromoError] = useState('');
  const [applyingPromo, setApplyingPromo] = useState(false);
  const [loyaltyStatus, setLoyaltyStatus] = useState(null);

  const deepLinkHandledRef = useRef(false);
  const promoAutoAppliedRef = useRef(false);
  const formErrorRef = useRef(null);
  const [stageSpotlightIdx, setStageSpotlightIdx] = useState(0);
  const stageTouchStartRef = useRef(null);
  const simpleGpsCancelRef = useRef(null);

  // Ensure selected pickup branch stays valid if tenant branches load asynchronously
  useEffect(() => {
    if (!activeBranches.length) return;
    if (!activeBranches.some((b) => b.id === pickupBranchId)) {
      setPickupBranchId(activeBranches[0].id);
    }
  }, [activeBranches, pickupBranchId]);

  // Auto-close checkout sheet if the customer removes the last item
  useEffect(() => {
    if (cartOpen && cart.length === 0) {
      setCartOpen(false);
    }
  }, [cartOpen, cart.length]);

  // Preload BaghdadLocationPicker chunk immediately when user starts shopping or after brief idle
  useEffect(() => {
    if (!features.mapPicker) return;
    if (cart.length > 0) {
      loadBaghdadLocationPicker().catch(() => {});
      return;
    }
    const t = setTimeout(() => {
      loadBaghdadLocationPicker().catch(() => {});
    }, 800);
    return () => clearTimeout(t);
  }, [features.mapPicker, cart.length]);

  // Preload Burger / Pizza / Tray Builder sheet chunks silently after idle so opening feels instantaneous
  const canUseBurgerBuilder = Boolean(features.burgerBuilder && burgerBuilder?.enabled);
  const canUsePizzaBuilder = Boolean(features.pizzaBuilder && pizzaBuilder?.enabled);
  const canUseTrayBuilder = Boolean(features.trayBuilder && trayBuilder?.enabled);
  useEffect(() => {
    if (!canUseBurgerBuilder && !canUsePizzaBuilder && !canUseTrayBuilder) return;
    const t = setTimeout(() => {
      if (canUseBurgerBuilder) loadBurgerBuilderSheet().catch(() => {});
      if (canUsePizzaBuilder) loadPizzaBuilderSheet().catch(() => {});
      if (canUseTrayBuilder) loadTrayBuilderSheet().catch(() => {});
    }, 1500);
    return () => clearTimeout(t);
  }, [canUseBurgerBuilder, canUsePizzaBuilder, canUseTrayBuilder]);

  useEffect(() => () => simpleGpsCancelRef.current?.(), []);

  // Persist customer checkout fields smoothly
  useEffect(() => {
    try {
      localStorage.setItem(
        CUSTOMER_PROFILE_KEY,
        JSON.stringify({
          customerName,
          customerPhone,
          deliveryArea,
          deliveryLandmark,
          gpsLocation,
          fulfillmentType,
          pickupBranchId,
        })
      );
    } catch {
      // ignore
    }
  }, [customerName, customerPhone, deliveryArea, deliveryLandmark, gpsLocation, fulfillmentType, pickupBranchId]);

  // Handle smart ad deep-links (/s/:slug/checkout, ?offer=<id>, ?promo=<CODE>)
  useEffect(() => {
    if (deepLinkHandledRef.current || !menu.length) return;
    deepLinkHandledRef.current = true;

    if (initialCheckoutOpen) {
      if (cart.length > 0) {
        setCartOpen(true);
      } else {
        // Zero dead-end! Keep all UTM/fbclid params and land directly on the menu
        const qs = window.location.search || '';
        window.history.replaceState({}, '', `/s/${tenantSlug}${qs}`);
      }
    }

    if ((initialTrayOpen || (initialBuilderOpen && !canUseBurgerBuilder && !canUsePizzaBuilder)) && canUseTrayBuilder) {
      setEditingTrayEntry(null);
      setTrayBuilderOpen(true);
    } else if ((initialPizzaOpen || (initialBuilderOpen && !canUseBurgerBuilder)) && canUsePizzaBuilder) {
      setEditingPizzaEntry(null);
      setPizzaBuilderOpen(true);
    } else if (initialBuilderOpen && canUseBurgerBuilder) {
      setEditingBuilderEntry(null);
      setBuilderOpen(true);
    } else if (initialOfferId) {
      const target = menu.find((m) => m.id === initialOfferId && m.available);
      if (target) openCustomizeSheet(target);
    }
  }, [menu, initialCheckoutOpen, initialOfferId, initialBuilderOpen, initialPizzaOpen, initialTrayOpen, canUseBurgerBuilder, canUsePizzaBuilder, canUseTrayBuilder, cart.length, tenantSlug]);

  // Debounced Phone Loyalty Check (supports Arabic-Indic & Persian digits seamlessly)
  useEffect(() => {
    if (!features.loyalty) {
      setLoyaltyStatus(null);
      return;
    }
    if (!isValidIraqiMobileClient(customerPhone)) {
      setLoyaltyStatus(null);
      return;
    }
    const normalizedPhone = normalizeIraqiPhoneClient(customerPhone);
    const t = setTimeout(() => {
      apiRequest(`/api/s/${tenantSlug}/loyalty?phone=${encodeURIComponent(normalizedPhone)}`)
        .then((res) => {
          if (res?.enabled && res.validPhone) setLoyaltyStatus(res);
          else setLoyaltyStatus(null);
        })
        .catch(() => {});
    }, 380);
    return () => clearTimeout(t);
  }, [customerPhone, features.loyalty, tenantSlug]);

  const coverItem = useMemo(
    () => menu.find((m) => m.id === 'jamr-ad-box') || menu[0],
    [menu]
  );

  const heroImage = storeInfo.coverImage || coverItem?.image || '/images/jamr-box.jpg';

  const effectiveFulfillment =
    fulfillmentType === 'delivery' && !settings.deliveryEnabled
      ? 'pickup'
      : fulfillmentType === 'pickup' && !settings.pickupEnabled
      ? 'delivery'
      : fulfillmentType;

  const visibleMenu = useMemo(() => {
    if (activeCategory === 'all') return menu;
    return menu.filter((item) => item.categoryId === activeCategory);
  }, [menu, activeCategory]);

  const popularMenu = useMemo(() => {
    const featured = menu.filter((m) => m.featured && m.available);
    return featured.length >= 2 ? featured : menu.filter((m) => m.available).slice(0, 4);
  }, [menu]);

  const stageSpotlightItems = useMemo(() => {
    const preferredIds = ['jamr-monster', 'smoky-truffle', 'jamr-ad-box'];
    const picked = [];
    for (const pid of preferredIds) {
      const found = menu.find((m) => m.id === pid && m.available);
      if (found) picked.push(found);
    }
    for (const cand of popularMenu) {
      if (picked.length >= 3) break;
      if (!picked.some((p) => p.id === cand.id)) picked.push(cand);
    }
    if (!picked.length && menu.length) picked.push(menu[0]);
    return picked.slice(0, 3);
  }, [menu, popularMenu]);

  const stageFriesCutout = useMemo(() => {
    const found =
      menu.find((m) => m.id === 'loaded-ember-fries' && m.available) ||
      menu.find((m) => m.categoryId === 'sides' && m.available);
    return found?.cutoutImage || '/images/cutouts/jamr-fries.webp';
  }, [menu]);

  const stageDrinkCutout = useMemo(() => {
    const found =
      menu.find((m) => m.id === 'cola-ice' && m.available) ||
      menu.find((m) => m.id === 'pomegranate-mojito' && m.available) ||
      menu.find((m) => m.categoryId === 'drinks' && m.available);
    return found?.cutoutImage || '/images/cutouts/jamr-cola-ice.webp';
  }, [menu]);

  function getStageVisual(item) {
    const src = item?.cutoutImage || item?.image || '';
    const isCutout =
      Boolean(item?.cutoutImage) ||
      /^data:image\/(webp|png)/i.test(src) ||
      /\.(webp|png)(\?|$)/i.test(src);
    return { src, isCutout };
  }

  const groupedSections = useMemo(() => {
    if (activeCategory !== 'all') {
      const cat = categories.find((c) => c.id === activeCategory);
      return [
        {
          id: activeCategory,
          nameAr: cat?.nameAr || 'المنيو',
          nameEn: cat?.nameEn || 'MENU',
          items: visibleMenu,
        },
      ];
    }
    return categories
      .map((c) => ({
        ...c,
        items: menu.filter((m) => m.categoryId === c.id),
      }))
      .filter((s) => s.items.length > 0);
  }, [activeCategory, categories, menu, visibleMenu]);

  const getModifierGroupsForItem = (item) => {
    if (!item || !features.advancedModifiers) return [];
    return (modifierGroups || []).filter(
      (g) =>
        Array.isArray(g.categories) &&
        g.categories.includes(item.categoryId) &&
        (!Array.isArray(g.includeItemIds) || g.includeItemIds.includes(item.id)) &&
        (!Array.isArray(g.excludeItemIds) || !g.excludeItemIds.includes(item.id))
    );
  };

  const getAddonsForItem = (item) => {
    if (!item) return [];
    return (addons || []).filter(
      (a) =>
        a.categories &&
        a.categories.includes(item.categoryId) &&
        (!Array.isArray(a.includeItemIds) || a.includeItemIds.includes(item.id)) &&
        (!Array.isArray(a.excludeItemIds) || !a.excludeItemIds.includes(item.id))
    );
  };

  const cartItemsEnriched = useMemo(() => {
    return cart
      .map((entry) => {
        if (entry.isCustomBurger || entry.itemId === '__custom_burger__') {
          const ev = evaluateCustomBurgerClient(entry.customBurger, burgerBuilder);
          return {
            ...entry,
            isCustomBurger: true,
            item: {
              id: '__custom_burger__',
              nameAr: ev.titleAr,
              price: ev.unitPrice,
              available: Boolean(features.burgerBuilder && burgerBuilder?.enabled),
            },
            chosenModifiers: ev.modifiers,
            chosenAddons: ev.addons,
            removals: [],
            unitTotal: ev.unitPrice,
            lineTotal: ev.unitPrice * entry.quantity,
          };
        }
        if (entry.isCustomPizza || entry.itemId === '__custom_pizza__') {
          const ev = evaluateCustomPizzaClient(entry.customPizza, pizzaBuilder);
          return {
            ...entry,
            isCustomPizza: true,
            item: {
              id: '__custom_pizza__',
              nameAr: ev.titleAr,
              price: ev.unitPrice,
              available: Boolean(features.pizzaBuilder && pizzaBuilder?.enabled),
            },
            chosenModifiers: ev.modifiers,
            chosenAddons: ev.addons,
            removals: [],
            unitTotal: ev.unitPrice,
            lineTotal: ev.unitPrice * entry.quantity,
          };
        }
        if (entry.isCustomTray || entry.itemId === '__custom_tray__') {
          const ev = evaluateCustomTrayClient(entry.customTray, trayBuilder);
          return {
            ...entry,
            isCustomTray: true,
            item: {
              id: '__custom_tray__',
              nameAr: ev.titleAr,
              price: ev.unitPrice,
              available: Boolean(features.trayBuilder && trayBuilder?.enabled),
            },
            chosenModifiers: ev.modifiers,
            chosenAddons: ev.addons,
            removals: [],
            unitTotal: ev.unitPrice,
            lineTotal: ev.unitPrice * entry.quantity,
          };
        }
        const item = menu.find((m) => m.id === entry.itemId);
        if (!item) return null;
        const chosenModifiers = [];
        const modSel = entry.modifierSelections || {};
        for (const grp of modifierGroups || []) {
          const optId = modSel[grp.id];
          if (!optId) continue;
          const opt = (grp.options || []).find((o) => o.id === optId);
          if (opt && (opt.price > 0 || opt.id !== grp.defaultOptionId)) {
            chosenModifiers.push(opt);
          }
        }
        const chosenAddons = (entry.addonIds || [])
          .map((aid) => addons.find((a) => a.id === aid))
          .filter(Boolean);
        const removals = Array.isArray(entry.removals) ? entry.removals : [];
        const unitTotal =
          item.price +
          chosenModifiers.reduce((s, m) => s + Number(m.price || 0), 0) +
          chosenAddons.reduce((s, a) => s + Number(a.price || 0), 0);
        return {
          ...entry,
          item,
          chosenModifiers,
          chosenAddons,
          removals,
          unitTotal,
          lineTotal: unitTotal * entry.quantity,
        };
      })
      .filter(Boolean);
  }, [cart, menu, modifierGroups, addons, burgerBuilder, features.burgerBuilder]);

  const qtyByItem = useMemo(() => {
    const map = {};
    for (const c of cart) map[c.itemId] = (map[c.itemId] || 0) + c.quantity;
    return map;
  }, [cart]);

  const totalItemCount = useMemo(
    () => cartItemsEnriched.reduce((s, c) => s + c.quantity, 0),
    [cartItemsEnriched]
  );

  const subtotal = useMemo(
    () => cartItemsEnriched.reduce((s, c) => s + c.lineTotal, 0),
    [cartItemsEnriched]
  );

  // Re-evaluate applied promo when subtotal changes
  const effectiveDiscount = useMemo(() => {
    if (!appliedPromo || !features.promoCodes) return 0;
    if (appliedPromo.promo?.type === 'free_delivery') return 0;
    if (appliedPromo.promo?.type === 'fixed') {
      return Math.min(subtotal, Number(appliedPromo.promo.value || 0));
    }
    const raw = Math.round((subtotal * Number(appliedPromo.promo?.value || 0)) / 100);
    const cap = Number(appliedPromo.promo?.maxDiscount || 0);
    return Math.min(subtotal, cap > 0 ? Math.min(raw, cap) : raw);
  }, [appliedPromo, subtotal, features.promoCodes]);

  const loyaltyRewardType = loyaltyStatus?.rewardType || settings?.loyaltyRewardType || 'free_delivery';
  const loyaltyRewardUnlocked = Boolean(features.loyalty && loyaltyStatus?.isRewardOrder);
  const loyaltyFreeDelivery = Boolean(
    loyaltyRewardUnlocked && loyaltyRewardType === 'free_delivery' && effectiveFulfillment === 'delivery'
  );
  const loyaltyFixedDiscount = useMemo(() => {
    if (!loyaltyRewardUnlocked || loyaltyRewardType !== 'fixed_discount') return 0;
    const afterPromo = Math.max(0, subtotal - effectiveDiscount);
    return Math.min(afterPromo, Number(loyaltyStatus?.rewardDiscountAmount || settings?.loyaltyDiscountAmount || 3000));
  }, [loyaltyRewardUnlocked, loyaltyRewardType, subtotal, effectiveDiscount, loyaltyStatus, settings]);
  const loyaltyFreeItem = useMemo(() => {
    if (!loyaltyRewardUnlocked || loyaltyRewardType !== 'free_item') return null;
    if (loyaltyStatus?.rewardFreeItem) return loyaltyStatus.rewardFreeItem;
    return (
      menu.find((m) => m.id === settings?.loyaltyFreeItemId && m.available) ||
      menu.find((m) => m.categoryId === 'drinks' && m.available) ||
      null
    );
  }, [loyaltyRewardUnlocked, loyaltyRewardType, loyaltyStatus, menu, settings]);

  const promoFreeDelivery = Boolean(appliedPromo?.freeDelivery);
  const subtotalAfterDiscount = Math.max(0, subtotal - effectiveDiscount - loyaltyFixedDiscount);

  const deliveryEstimate = useMemo(
    () =>
      estimateDeliveryClient({
        fulfillmentType: effectiveFulfillment,
        subtotal,
        subtotalAfterDiscount,
        settings,
        storeInfo,
        branches,
        baghdadAreas,
        gpsLocation,
        deliveryArea,
        distancePricingEnabled: Boolean(features.distancePricing),
        freeDeliveryOverride: loyaltyFreeDelivery || promoFreeDelivery,
      }),
    [
      effectiveFulfillment,
      subtotal,
      subtotalAfterDiscount,
      settings,
      storeInfo,
      branches,
      baghdadAreas,
      gpsLocation,
      deliveryArea,
      features.distancePricing,
      loyaltyFreeDelivery,
      promoFreeDelivery,
    ]
  );

  const deliveryFee = deliveryEstimate.deliveryFee;
  const grandTotal = subtotalAfterDiscount + deliveryFee;

  // Cross-sell items inside Cart (drinks, dips, loaded fries, cookie not currently in cart)
  const crossSellItems = useMemo(() => {
    if (!features.advancedModifiers) return [];
    const inCartIds = new Set(cart.map((c) => c.itemId));
    const candidates = menu.filter(
      (m) =>
        m.available &&
        !inCartIds.has(m.id) &&
        (m.crossSell || ['drinks', 'sauces', 'sides'].includes(m.categoryId))
    );
    return candidates.slice(0, 6);
  }, [menu, cart, features.advancedModifiers]);

  // Auto-apply initial ?promo=CODE once cart has subtotal (only once — respects manual removal)
  useEffect(() => {
    if (
      promoAutoAppliedRef.current ||
      !initialPromoCode ||
      !features.promoCodes ||
      appliedPromo ||
      subtotal <= 0
    ) {
      return;
    }
    promoAutoAppliedRef.current = true;
    handleApplyPromo(null, initialPromoCode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPromoCode, features.promoCodes, subtotal]);

  // Clear applied promo automatically if cart subtotal drops below promo minSubtotal
  useEffect(() => {
    const minSub = Number(appliedPromo?.promo?.minSubtotal || 0);
    if (appliedPromo && minSub > 0 && subtotal > 0 && subtotal < minSub) {
      const code = appliedPromo.promo?.code || '';
      setAppliedPromo(null);
      setPromoError(
        `تم إيقاف كود ${code} لأن مجموع السلة أصبح أقل من الحد الأدنى (${formatIQD(minSub)})`
      );
    }
  }, [appliedPromo, subtotal]);

  function addToCart(
    item,
    addonIds = [],
    qty = 1,
    modifierSelections = {},
    removals = [],
    replaceKey = null
  ) {
    if (!item.available || isSuspendedOrExpired) return;
    const sortedAddons = [...addonIds].sort();
    const sortedRems = [...removals].sort();

    // Normalize modifierSelections: ignore zero-price default options so quick-add & default customizer merge seamlessly
    const normalizedMods = {};
    let modExtraPrice = 0;
    for (const grp of getModifierGroupsForItem(item)) {
      const chosenId = modifierSelections?.[grp.id];
      if (!chosenId) continue;
      const opt = (grp.options || []).find((o) => o.id === chosenId);
      if (opt && (Number(opt.price || 0) > 0 || opt.id !== grp.defaultOptionId)) {
        normalizedMods[grp.id] = opt.id;
        modExtraPrice += Number(opt.price || 0);
      }
    }
    const addonExtraPrice = sortedAddons.reduce(
      (sum, aid) => sum + Number(addons.find((a) => a.id === aid)?.price || 0),
      0
    );
    const unitTotal = Number(item.price || 0) + modExtraPrice + addonExtraPrice;

    const modKey = Object.keys(normalizedMods)
      .sort()
      .map((k) => `${k}=${normalizedMods[k]}`)
      .join('&');
    const key = `${item.id}::${modKey}::${sortedAddons.join(',')}::${sortedRems.join(',')}`;

    setCart((prev) => {
      const base = replaceKey ? prev.filter((p) => p.key !== replaceKey) : prev;
      const existing = base.find((p) => p.key === key);
      if (existing) {
        return base.map((p) => (p.key === key ? { ...p, quantity: p.quantity + qty } : p));
      }
      return [
        ...base,
        {
          key,
          itemId: item.id,
          modifierSelections: normalizedMods,
          addonIds: sortedAddons,
          removals: sortedRems,
          quantity: qty,
        },
      ];
    });
    if (!replaceKey) trackAddToCart(item, qty, unitTotal);
  }

  function addCustomBurgerToCart(customSpec, qty = 1, replaceKey = null) {
    if (!canUseBurgerBuilder || isSuspendedOrExpired) return;
    const ev = evaluateCustomBurgerClient(customSpec, burgerBuilder);
    if (!ev.valid) return;
    const key = serializeCustomBurgerKey(customSpec);
    setCart((prev) => {
      const base = replaceKey ? prev.filter((p) => p.key !== replaceKey) : prev;
      const existing = base.find((p) => p.key === key);
      if (existing) {
        return base.map((p) => (p.key === key ? { ...p, quantity: p.quantity + qty } : p));
      }
      return [
        ...base,
        {
          key,
          itemId: '__custom_burger__',
          isCustomBurger: true,
          customBurger: customSpec,
          modifierSelections: {},
          addonIds: [],
          removals: [],
          quantity: qty,
        },
      ];
    });
    if (!replaceKey) {
      trackAddToCart({ id: '__custom_burger__', nameAr: ev.titleAr, price: ev.unitPrice }, qty, ev.unitPrice);
    }
    toast.success(replaceKey ? `تم تحديث ${ev.titleAr} 🍔` : `تمت إضافة ${ev.titleAr} للسلة 🔥`);
  }

  function addCustomPizzaToCart(customSpec, qty = 1, replaceKey = null) {
    if (!canUsePizzaBuilder || isSuspendedOrExpired) return;
    const ev = evaluateCustomPizzaClient(customSpec, pizzaBuilder);
    if (!ev.valid) return;
    const key = serializeCustomPizzaKey(customSpec);
    setCart((prev) => {
      const base = replaceKey ? prev.filter((p) => p.key !== replaceKey) : prev;
      const existing = base.find((p) => p.key === key);
      if (existing) {
        return base.map((p) => (p.key === key ? { ...p, quantity: p.quantity + qty } : p));
      }
      return [
        ...base,
        {
          key,
          itemId: '__custom_pizza__',
          isCustomPizza: true,
          customPizza: customSpec,
          modifierSelections: {},
          addonIds: [],
          removals: [],
          quantity: qty,
        },
      ];
    });
    if (!replaceKey) {
      trackAddToCart({ id: '__custom_pizza__', nameAr: ev.titleAr, price: ev.unitPrice }, qty, ev.unitPrice);
    }
    toast.success(replaceKey ? `تم تحديث ${ev.titleAr} 🍕` : `تمت إضافة ${ev.titleAr} للسلة 🔥`);
  }

  function addCustomTrayToCart(customSpec, qty = 1, replaceKey = null) {
    if (!canUseTrayBuilder || isSuspendedOrExpired) return;
    const ev = evaluateCustomTrayClient(customSpec, trayBuilder);
    if (!ev.valid) return;
    const key = serializeCustomTrayKey(customSpec);
    setCart((prev) => {
      const base = replaceKey ? prev.filter((p) => p.key !== replaceKey) : prev;
      const existing = base.find((p) => p.key === key);
      if (existing) {
        return base.map((p) => (p.key === key ? { ...p, quantity: p.quantity + qty } : p));
      }
      return [
        ...base,
        {
          key,
          itemId: '__custom_tray__',
          isCustomTray: true,
          customTray: customSpec,
          modifierSelections: {},
          addonIds: [],
          removals: [],
          quantity: qty,
        },
      ];
    });
    if (!replaceKey) {
      trackAddToCart({ id: '__custom_tray__', nameAr: ev.titleAr, price: ev.unitPrice }, qty, ev.unitPrice);
    }
    toast.success(replaceKey ? `تم تحديث ${ev.titleAr} 🍗` : `تمت إضافة ${ev.titleAr} للسلة 🔥`);
  }

  async function handleCustomerCancelOrder() {
    if (!trackedOrder?.code || trackedOrder.status !== 'new' || cancellingOrder) return;
    setCancellingOrder(true);
    try {
      const res = await apiRequest(`/api/s/${tenantSlug}/orders/${encodeURIComponent(trackedOrder.code)}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ customerPhone: trackedOrder.customerPhone || customerPhone || '' }),
      });
      if (res?.order) onOrderCreated(res.order);
      toast.success('تم إلغاء الطلب مجاناً قبل بدء التحضير');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setCancellingOrder(false);
    }
  }

  function adjustPlainItem(item, delta) {
    const plainKey = `${item.id}::::::`;
    setCart((prev) => {
      const exact = prev.find((p) => p.key === plainKey);
      if (exact) {
        return prev
          .map((p) => (p.key === plainKey ? { ...p, quantity: p.quantity + delta } : p))
          .filter((p) => p.quantity > 0);
      }
      const sameItemEntries = prev.filter((p) => p.itemId === item.id);
      if (delta > 0 && sameItemEntries.length === 1) {
        const onlyEntry = sameItemEntries[0];
        return prev.map((p) =>
          p.key === onlyEntry.key ? { ...p, quantity: p.quantity + 1 } : p
        );
      }
      if (delta < 0) {
        const lastIdx = [...prev].reverse().findIndex((p) => p.itemId === item.id);
        if (lastIdx === -1) return prev;
        const idx = prev.length - 1 - lastIdx;
        return prev
          .map((p, i) => (i === idx ? { ...p, quantity: p.quantity - 1 } : p))
          .filter((p) => p.quantity > 0);
      }
      trackAddToCart(item, 1, item.price);
      return [
        ...prev,
        {
          key: plainKey,
          itemId: item.id,
          modifierSelections: {},
          addonIds: [],
          removals: [],
          quantity: 1,
        },
      ];
    });
  }

  function updateCartQty(key, delta) {
    setCart((prev) =>
      prev
        .map((p) => (p.key === key ? { ...p, quantity: p.quantity + delta } : p))
        .filter((p) => p.quantity > 0)
    );
  }

  function openCustomizeSheet(item, existingEntry = null) {
    if (!item || !item.available || isSuspendedOrExpired) return;
    const defaults = {};
    for (const grp of getModifierGroupsForItem(item)) {
      defaults[grp.id] =
        existingEntry?.modifierSelections?.[grp.id] ||
        grp.defaultOptionId ||
        grp.options?.[0]?.id ||
        '';
    }
    setCustomizingItem(item);
    setEditingCartKey(existingEntry?.key || null);
    setSelectedModifiers(defaults);
    setSelectedAddonIds(existingEntry?.addonIds ? [...existingEntry.addonIds] : []);
    setSelectedRemovals(existingEntry?.removals ? [...existingEntry.removals] : []);
    setModalQty(existingEntry?.quantity || 1);
    if (!existingEntry) trackViewContent(item);
  }

  function toggleAddon(addonId) {
    setSelectedAddonIds((prev) =>
      prev.includes(addonId) ? prev.filter((id) => id !== addonId) : [...prev, addonId]
    );
  }

  function toggleRemoval(label) {
    setSelectedRemovals((prev) =>
      prev.includes(label) ? prev.filter((x) => x !== label) : [...prev, label]
    );
  }

  function handleSimpleGps() {
    simpleGpsCancelRef.current?.();
    setGpsError('');
    setGpsStatus('جاري التحديد السريع ⚡...');
    simpleGpsCancelRef.current = locateFastGps({
      onFix: (fix) => {
        setGpsLocation({ lat: fix.lat, lng: fix.lng });
        setGpsStatus(
          fix.isRefined
            ? `تم تثبيت موقعك بدقة (±${fix.accuracy}م) ✓`
            : `تم تحديد موقعك فوراً (±${fix.accuracy}م)`
        );
      },
      onError: (msg) => {
        setGpsStatus('');
        setGpsError(msg);
      },
    });
  }

  async function handleApplyPromo(e, overrideCode = null) {
    if (e) e.preventDefault();
    const codeToTry = String(overrideCode ?? promoInput).trim();
    if (!codeToTry) return;
    setPromoError('');
    setApplyingPromo(true);
    try {
      const res = await apiRequest(`/api/s/${tenantSlug}/promo/validate`, {
        method: 'POST',
        body: JSON.stringify({ code: codeToTry, subtotal }),
      });
      setAppliedPromo(res);
      setPromoInput(res.promo?.code || codeToTry.toUpperCase());
      toast.success(res.messageAr || 'تم تطبيق كود الخصم');
    } catch (err) {
      setAppliedPromo(null);
      setPromoError(err.message);
    } finally {
      setApplyingPromo(false);
    }
  }

  function openCartModal() {
    if (totalItemCount === 0) {
      toast.info('أضف أصنافاً للسلة أولاً');
      return;
    }
    trackInitiateCheckout(grandTotal, totalItemCount);
    setCartOpen(true);
  }

  async function handleSubmitOrder(e) {
    e.preventDefault();
    setFormError('');
    if (!cartItemsEnriched.length || isSuspendedOrExpired) return;

    const showValidationError = (msg) => {
      setFormError(msg);
      toast.error(msg);
      setTimeout(() => {
        formErrorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 40);
    };

    const unavailableEntry = cartItemsEnriched.find((c) => !c.item.available);
    if (unavailableEntry) {
      showValidationError(`الصنف "${unavailableEntry.item.nameAr}" نفذ حالياً — يرجى حذفه من السلة للمتابعة`);
      return;
    }
    if (!String(customerName || '').trim()) {
      showValidationError('يرجى كتابة اسمك الكامل');
      return;
    }
    if (!isValidIraqiMobileClient(customerPhone)) {
      showValidationError('يرجى إدخال رقم موبايل عراقي صحيح من 11 مرتبة (07...)');
      return;
    }
    if (effectiveFulfillment === 'delivery' && !String(deliveryArea || '').trim()) {
      showValidationError('يرجى تحديد منطقتك في بغداد للتوصيل');
      return;
    }

    setSubmitting(true);
    const eventId = makeUuid();
    try {
      const normalizedPhone = normalizeIraqiPhoneClient(customerPhone);
      const res = await apiRequest(`/api/s/${tenantSlug}/orders`, {
        method: 'POST',
        body: JSON.stringify({
          requestId,
          eventId,
          fulfillmentType: effectiveFulfillment,
          branchId: effectiveFulfillment === 'pickup' ? pickupBranchId : undefined,
          paymentMethod,
          customerName,
          customerPhone: normalizedPhone,
          deliveryArea,
          deliveryLandmark,
          gpsLocation,
          pickupSlot,
          pickupStyle,
          carDetails,
          notes,
          promoCode: appliedPromo?.promo?.code || null,
          attribution: getStoredAttribution(),
          items: cartItemsEnriched.map((c) => ({
            itemId: c.itemId,
            quantity: c.quantity,
            modifierSelections: c.modifierSelections || {},
            addonIds: c.addonIds || [],
            removals: c.removals || [],
            ...(c.isCustomBurger ? { customBurger: c.customBurger } : {}),
            ...(c.isCustomPizza ? { customPizza: c.customPizza } : {}),
            ...(c.isCustomTray ? { customTray: c.customTray } : {}),
          })),
        }),
      });
      trackPurchase(res.order);
      setCart([]);
      setAppliedPromo(null);
      setPromoInput('');
      setCartOpen(false);
      setNotes('');
      onOrderCreated(res.order);
      setTrackerOpen(true);
      toast.success(`تم استلام طلبك #${res.order.code}`);
    } catch (err) {
      showValidationError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLookupSubmit(e) {
    e.preventDefault();
    setLookupError('');
    const code = lookupCodeInput.trim().toUpperCase();
    if (!code) return;
    try {
      await onLookupOrder(code);
      setLookupCodeInput('');
    } catch (err) {
      setLookupError(err.message);
    }
  }

  const customizeModGroups = getModifierGroupsForItem(customizingItem);
  const customizeAddonsList = getAddonsForItem(customizingItem);
  const customizeRemovalsList =
    features.advancedModifiers && Array.isArray(customizingItem?.removableIngredients)
      ? customizingItem.removableIngredients
      : [];

  const customizeTotal = useMemo(() => {
    if (!customizingItem) return 0;
    let extra = 0;
    for (const grp of customizeModGroups) {
      const opt = (grp.options || []).find((o) => o.id === selectedModifiers[grp.id]);
      if (opt) extra += Number(opt.price || 0);
    }
    for (const id of selectedAddonIds) {
      const found = addons.find((a) => a.id === id);
      if (found) extra += Number(found.price || 0);
    }
    return (customizingItem.price + extra) * modalQty;
  }, [customizingItem, customizeModGroups, selectedModifiers, selectedAddonIds, addons, modalQty]);

  const freeDeliveryRemaining =
    effectiveFulfillment === 'delivery' &&
    settings.freeDeliveryThreshold > 0 &&
    !loyaltyFreeDelivery &&
    !promoFreeDelivery
      ? Math.max(0, settings.freeDeliveryThreshold - subtotal)
      : 0;

  const freeDeliveryPct =
    loyaltyFreeDelivery || promoFreeDelivery || freeDeliveryRemaining === 0
      ? 100
      : Math.min(100, Math.round((subtotal / Math.max(1, settings.freeDeliveryThreshold)) * 100));

  // Shared CSS token helpers
  const inputCls = isTwoGuys
    ? 'h-11 w-full rounded-[14px] border border-[var(--stage-text,#F6EFE4)]/18 bg-[var(--stage-card,#22503F)] px-3 text-sm text-[var(--stage-text,#F6EFE4)] placeholder:text-[var(--stage-text,#F6EFE4)]/45 outline-none focus:border-[var(--stage-text,#F6EFE4)]/65'
    : isJoe
    ? 'h-11 w-full rounded-xl border border-[#EAE3DE] bg-white px-3 text-sm text-[#1A0E0C] placeholder:text-[#6E605B]/60 outline-none focus:border-[var(--brand-accent)]'
    : 'h-11 w-full rounded-xl border border-[#E7E4DE] bg-white px-3 text-sm text-[#141413] outline-none focus:border-[#141413]';

  const labelCls = isTwoGuys
    ? 'mb-1 block text-xs font-semibold text-[var(--stage-text,#F6EFE4)]/75'
    : isJoe
    ? 'mb-1 block text-xs font-semibold text-[#6E605B]'
    : 'mb-1 block text-xs font-semibold text-[#625E58]';

  const panelCls = isTwoGuys
    ? 'rounded-[22px] border border-[var(--stage-text,#F6EFE4)]/14 bg-[var(--stage-deep,#10291F)]'
    : isJoe
    ? 'rounded-2xl border border-[#EAE3DE] bg-[#FAF0E8]/60'
    : 'rounded-2xl border border-[#ECEAE4] bg-[#FAF9F7]';

  const chipBtnCls = (active) =>
    cn(
      'h-9 rounded-xl border text-xs font-semibold transition-colors',
      isTwoGuys
        ? active
          ? 'border-[var(--stage-text,#F6EFE4)] bg-[var(--stage-text,#F6EFE4)] text-[var(--stage-bg,#193F32)]'
          : 'border-[var(--stage-text,#F6EFE4)]/18 bg-[var(--stage-card,#22503F)] text-[var(--stage-text,#F6EFE4)]/85'
        : isJoe
        ? active
          ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)] text-white'
          : 'border-[#EAE3DE] bg-white text-[#6E605B]'
        : active
        ? 'border-[#141413] bg-[#141413] text-white'
        : 'border-[#E7E4DE] bg-white text-[#625E58]'
    );

  // High-Impact Interactive Dish Builder Promo Banner (Burger, Pizza & Crispy/Rizo Tray Across All 4 Themes!)
  const render3DBurgerBuilderBanner = () => {
    if ((!canUseBurgerBuilder && !canUsePizzaBuilder && !canUseTrayBuilder) || isSuspendedOrExpired) return null;
    const minPizzaPrice = Math.min(
      ...((pizzaBuilder?.sizes || []).filter((s) => s.available !== false).map((s) => Number(s.basePrice || 8000))),
      8000
    );
    const minTrayPrice = Math.min(
      ...((trayBuilder?.chickenItems || []).filter((x) => x.available !== false).map((x) => Number(x.price || 5000))),
      5000
    );
    return (
      <div className="mb-5 space-y-2.5">
        {canUseBurgerBuilder && (
          <button
            type="button"
            onClick={() => {
              setEditingBuilderEntry(null);
              setBuilderOpen(true);
            }}
            className={cn(
              'group relative flex w-full items-center justify-between gap-3 overflow-hidden rounded-[26px] border p-4 text-right shadow-lg transition-transform active:scale-[0.99]',
              isTwoGuys
                ? 'border-[var(--stage-cta-bg,#FFB020)]/45 bg-gradient-to-l from-[var(--stage-card,#22503F)] via-[var(--stage-deep,#10291F)] to-[var(--stage-card,#22503F)] text-[var(--stage-text,#F6EFE4)]'
                : 'border-[#141413]/15 bg-gradient-to-l from-[#1C0F0D] via-[#5C0C0C] to-[#8E1616] text-white'
            )}
          >
            <div className="min-w-0 flex-1">
              <div className="inline-flex items-center gap-1 rounded-full bg-[#FFB020] px-2.5 py-0.5 text-[10px] font-black text-[#1D0B09]">
                <Sparkle size={11} weight="fill" />
                <span>جديد · طبقة بطبقة على ذوقك</span>
              </div>
              <h3 className="mt-1.5 m-0 text-[16px] font-black leading-snug text-white">
                {burgerBuilder?.titleAr || 'اصنع برجرك بنفسك'}
              </h3>
              <p className="mt-0.5 m-0 text-[11.5px] leading-relaxed text-white/80">
                {burgerBuilder?.subtitleAr || 'اختار الخبز واللحم والجبن والصوصات وشوف برجرك ينبني قدّامك طبقة بطبقة!'}
              </p>
              <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-extrabold text-[#FFB020] ring-1 ring-white/15">
                <span>ابتداءً من {formatIQD(burgerBuilder?.basePrice || 3000)}</span>
                <span>·</span>
                <span>صمّم برجرك الآن ←</span>
              </div>
            </div>

            <div className="relative grid h-20 w-20 shrink-0 place-items-center rounded-2xl bg-[#FFF7EE] ring-1 ring-white/25">
              <img
                src="/images/cutouts/jamr-monster.webp"
                alt="اصنع برجرك بنفسك"
                className="stage-cutout-shadow h-18 w-18 object-contain transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3"
              />
              <span className="absolute -bottom-1.5 rounded-full bg-[#FFB020] px-2 py-0.5 text-[9px] font-black text-[#1D0B09] shadow-sm">
                على ذوقك
              </span>
            </div>
          </button>
        )}

        {canUsePizzaBuilder && (
          <button
            type="button"
            onClick={() => {
              setEditingPizzaEntry(null);
              setPizzaBuilderOpen(true);
            }}
            className={cn(
              'group relative flex w-full items-center justify-between gap-3 overflow-hidden rounded-[26px] border p-4 text-right shadow-lg transition-transform active:scale-[0.99]',
              isTwoGuys
                ? 'border-[var(--stage-cta-bg,#FFB020)]/45 bg-gradient-to-l from-[var(--stage-card,#22503F)] via-[var(--stage-deep,#10291F)] to-[var(--stage-card,#22503F)] text-[var(--stage-text,#F6EFE4)]'
                : 'border-[#141413]/15 bg-gradient-to-l from-[#2A0E0A] via-[#7C1910] to-[#B52815] text-white'
            )}
          >
            <div className="min-w-0 flex-1">
              <div className="inline-flex items-center gap-1 rounded-full bg-[#FFB020] px-2.5 py-0.5 text-[10px] font-black text-[#1D0B09]">
                <Sparkle size={11} weight="fill" />
                <span>جديد · كاملة أو نص بنص 🌓</span>
              </div>
              <h3 className="mt-1.5 m-0 text-[16px] font-black leading-snug text-white">
                {pizzaBuilder?.titleAr || 'اصنع بيتزتك عالحطب'}
              </h3>
              <p className="mt-0.5 m-0 text-[11.5px] leading-relaxed text-white/85">
                {pizzaBuilder?.subtitleAr ||
                  'اختار الحجم والعجينة والصوص ورتّب إضافاتك كاملة أو نص بنص قدّام عينك!'}
              </p>
              <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-extrabold text-[#FFB020] ring-1 ring-white/15">
                <span>ابتداءً من {formatIQD(minPizzaPrice)}</span>
                <span>·</span>
                <span>صمّم بيتزتك الآن ←</span>
              </div>
            </div>

            <div className="relative grid h-20 w-20 shrink-0 place-items-center rounded-2xl bg-[#FFF7EE] ring-1 ring-white/25">
              <img
                src="/images/pizza/base-neapolitan.webp"
                alt="اصنع بيتزتك عالحطب"
                className="h-17 w-17 object-contain drop-shadow-[0_6px_8px_rgba(38,18,8,0.28)] transition-transform duration-300 group-hover:scale-110 group-hover:rotate-12"
              />
              <span className="absolute -bottom-1.5 rounded-full bg-[#FFB020] px-2 py-0.5 text-[9px] font-black text-[#1D0B09] shadow-sm">
                نص بنص
              </span>
            </div>
          </button>
        )}

        {canUseTrayBuilder && (
          <button
            type="button"
            onClick={() => {
              setEditingTrayEntry(null);
              setTrayBuilderOpen(true);
            }}
            className={cn(
              'group relative flex w-full items-center justify-between gap-3 overflow-hidden rounded-[26px] border p-4 text-right shadow-lg transition-transform active:scale-[0.99]',
              isTwoGuys
                ? 'border-[var(--stage-cta-bg,#FFB020)]/45 bg-gradient-to-l from-[var(--stage-card,#22503F)] via-[var(--stage-deep,#10291F)] to-[var(--stage-card,#22503F)] text-[var(--stage-text,#F6EFE4)]'
                : 'border-[#141413]/15 bg-gradient-to-l from-[#4A0810] via-[#A91220] to-[#D41B2C] text-white'
            )}
          >
            <div className="min-w-0 flex-1">
              <div className="inline-flex items-center gap-1 rounded-full bg-[#FFD166] px-2.5 py-0.5 text-[10px] font-black text-[#26090C]">
                <Sparkle size={11} weight="fill" />
                <span>جديد · صمّم صينيتك بيدك 🍗🍚</span>
              </div>
              <h3 className="mt-1.5 m-0 text-[16px] font-black leading-snug text-white">
                {trayBuilder?.titleAr || 'صمّم صينية الكرسبي والريزو'}
              </h3>
              <p className="mt-0.5 m-0 text-[11.5px] leading-relaxed text-white/85">
                {trayBuilder?.subtitleAr ||
                  'اختار البروستد والريزو ونكهة كل قطعة والفنجر المحمّل وشوف صينيتك تتعبّى قدّامك!'}
              </p>
              <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-extrabold text-[#FFD166] ring-1 ring-white/15">
                <span>ابتداءً من {formatIQD(minTrayPrice)}</span>
                <span>·</span>
                <span>عبّي صينيتك الآن ←</span>
              </div>
            </div>

            <div className="relative grid h-20 w-20 shrink-0 place-items-center rounded-2xl bg-[#FFF7EE] ring-1 ring-white/25">
              <img
                src="/images/tray/rizo-classic.webp"
                alt="صمّم صينية الكرسبي والريزو"
                className="h-17 w-17 object-contain drop-shadow-[0_6px_8px_rgba(38,18,8,0.28)] transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3"
              />
              <span className="absolute -bottom-1.5 rounded-full bg-[#FFD166] px-2 py-0.5 text-[9px] font-black text-[#26090C] shadow-sm">
                كنتاكي وريزو
              </span>
            </div>
          </button>
        )}
      </div>
    );
  };

  // Subtle Viral Platform Badge (only on Dhiyafa 25k plan when !hidePlatformBadge)
  const renderViralBadge = () => {
    if (features.hidePlatformBadge) return null;
    return (
      <div className="px-4 pt-4 pb-2 text-center">
        <button
          type="button"
          onClick={onGoLanding}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[11px] font-semibold transition-opacity hover:opacity-85',
            isTwoGuys
              ? 'border-[var(--stage-text,#F6EFE4)]/18 bg-[var(--stage-deep,#10291F)] text-[var(--stage-text,#F6EFE4)]/85'
              : isJoe
              ? 'border-[#EAE3DE] bg-white text-[#6E605B]'
              : 'border-[#E7E4DE] bg-white text-[#625E58]'
          )}
        >
          <Sparkle size={12} weight="fill" className="text-[var(--brand-accent)]" />
          <span>
            يعمل بنظام <strong>{platform?.nameAr || 'مَعزَب'}</strong> • {platform?.parentBrand || 'MS Group'} — احصل على منيو لمطعمك
          </span>
        </button>
      </div>
    );
  };

  // Preview Theme Bar (only shown when inspecting a theme from the Maazab landing page)
  const renderPreviewBar = () => {
    if (!previewTheme) return null;
    return (
      <div className="sticky top-0 z-[45] bg-[#141413] px-3 py-2 text-xs text-white">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onGoLanding}
            className="inline-flex items-center gap-1 font-bold text-white hover:opacity-85"
          >
            <ArrowRight size={14} weight="bold" />
            <span>رجوع لمنصة {platform?.nameAr || 'مَعزَب'}</span>
          </button>
          <div className="flex items-center gap-1">
            {[
              { id: 'stage', urlId: 'stage', label: 'مجسّم 3D' },
              { id: 'clean', urlId: 'clean', label: 'عصري نظيف' },
              { id: 'joeburger', urlId: 'warm', label: 'كريمي دافئ' },
              { id: 'twoguys', urlId: 'boutique', label: 'بوتيك زمردي' },
            ].map((th) => (
              <button
                key={th.id}
                type="button"
                onClick={() => {
                  const u = new URL(window.location.href);
                  u.searchParams.set('previewTheme', th.urlId);
                  window.location.href = u.toString();
                }}
                className={cn(
                  'rounded-full px-2.5 py-0.5 text-[11px] font-bold transition-colors',
                  chosenTheme === th.id ? 'bg-[#C8281D] text-white' : 'bg-white/15 text-white/80'
                )}
              >
                {th.label}
              </button>
            ))}
          </div>
        </div>
        {isStage && (
          <div className="mt-1.5 flex items-center justify-center gap-1.5 border-t border-white/10 pt-1.5">
            <span className="text-[10.5px] text-white/65">لون المسرح:</span>
            {STAGE_PALETTE_OPTIONS.filter((p) => p.id !== 'custom').map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  const u = new URL(window.location.href);
                  u.searchParams.set('previewTheme', 'stage');
                  u.searchParams.set('stageColor', p.id);
                  window.location.href = u.toString();
                }}
                className={cn(
                  'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-bold',
                  activeStagePaletteId === p.id
                    ? 'bg-white text-[#141413]'
                    : 'bg-white/12 text-white/80'
                )}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full ring-1 ring-white/40"
                  style={{ backgroundColor: p.swatch }}
                />
                <span>{p.shortAr}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  };

  const renderExpiredBanner = () => {
    if (!isSuspendedOrExpired) return null;
    return (
      <div className="bg-[#FDF2F1] px-4 py-2.5 text-center text-xs font-bold text-[#C8281D]">
        عذراً، استقبال الطلبات على هذا المنيو متوقف مؤقتاً حالياً.
      </div>
    );
  };

  // =========================================================================
  // THEME 1: CLEAN (Daylight Deliveroo / Toters)
  // =========================================================================
  const renderCleanTheme = () => (
    <div
      style={{ '--brand-accent': themeAccent }}
      className="min-h-dvh bg-[#F6F5F3] pb-28 text-[#141413]"
    >
      {renderPreviewBar()}
      {renderExpiredBanner()}
      <div className="mx-auto w-full max-w-[680px] bg-white shadow-[0_0_0_1px_#EAE7E1] sm:my-4 sm:overflow-hidden sm:rounded-[24px]">
        {/* Edge-to-Edge Cover Photo */}
        <div className="relative h-[176px] w-full overflow-hidden bg-[#161311] sm:h-[225px]">
          <img
            src={heroImage}
            alt={storeInfo.nameAr}
            className="h-full w-full object-cover object-center"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/45 via-transparent to-black/25" />

          {/* Clean Floating Action Bar Over Cover (NO public Admin button!) */}
          <div className="absolute inset-x-0 top-0 flex items-center justify-between px-4 pt-3.5">
            <div className="flex items-center gap-2">
              <a
                href={`tel:${storeInfo.phonePrimary}`}
                aria-label="اتصال"
                className="grid h-9 w-9 place-items-center rounded-full bg-white/95 text-[#141413] shadow-sm backdrop-blur-sm transition-opacity active:opacity-80"
              >
                <Phone size={18} weight="bold" />
              </a>
              <a
                href={storeInfo.mapsUrl}
                target="_blank"
                rel="noreferrer"
                aria-label="الموقع"
                className="grid h-9 w-9 place-items-center rounded-full bg-white/95 text-[#141413] shadow-sm backdrop-blur-sm transition-opacity active:opacity-80"
              >
                <MapPin size={18} weight="bold" />
              </a>
            </div>

            <button
              type="button"
              onClick={() => setTrackerOpen(true)}
              aria-label="تتبع الطلب"
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white/95 px-3.5 text-xs font-semibold text-[#141413] shadow-sm backdrop-blur-sm"
            >
              <Receipt size={16} weight="bold" />
              {trackedOrder ? (
                <span className="ltr-num font-mono font-bold">#{trackedOrder.code}</span>
              ) : (
                <span>تتبع طلبي</span>
              )}
            </button>
          </div>
        </div>

        {/* Overlapping White Restaurant Sheet */}
        <section className="relative z-10 -mt-5 rounded-t-[24px] bg-white px-4 pt-4 pb-3">
          <div className="flex items-start gap-3">
            <div className="h-14 w-14 shrink-0 overflow-hidden rounded-2xl border border-[#ECEAE4] bg-[#141210] shadow-xs">
              <img
                src={storeInfo.logoImage}
                alt={storeInfo.nameEn}
                className="h-full w-full object-cover"
              />
            </div>

            <div className="min-w-0 flex-1 pt-0.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <h1 className="m-0 truncate text-xl font-extrabold tracking-tight text-[#141413]">
                    {storeInfo.nameAr}
                  </h1>
                  <span className="shrink-0 font-mono text-xs font-semibold tracking-wider text-[#8E8980]">
                    {storeInfo.nameEn}
                  </span>
                </div>

                <span
                  className={cn(
                    'inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                    settings.isOpen && !isSuspendedOrExpired
                      ? 'bg-[#EEFBF3] text-[#15803D]'
                      : 'bg-[#FDF2F1] text-[var(--brand-accent)]'
                  )}
                >
                  <span
                    className={cn(
                      'h-1.5 w-1.5 rounded-full',
                      settings.isOpen && !isSuspendedOrExpired
                        ? 'bg-[#15803D]'
                        : 'bg-[var(--brand-accent)]'
                    )}
                  />
                  {settings.isOpen && !isSuspendedOrExpired ? 'مفتوح' : 'مغلق'}
                </span>
              </div>

              <div className="mt-1 flex items-center gap-1.5 text-xs text-[#625E58]">
                <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-[#141413]">
                  <Star size={13} weight="fill" className="text-[#EAB308]" />
                  <span className="tabular">{storeInfo.rating}</span>
                  <span className="font-normal text-[#8E8980]">({storeInfo.reviewCount})</span>
                </span>
                <span className="text-[#D4D0C8]">·</span>
                <span className="truncate">{storeInfo.addressShort}</span>
              </div>
              <div className="mt-0.5 text-[11.5px] text-[#8E8980]">
                يومياً {storeInfo.hoursText}
              </div>
            </div>
          </div>

          {/* Delivery vs Pickup Segmented Control */}
          <div className="mt-4">
            <Tabs value={effectiveFulfillment} onValueChange={(val) => setFulfillmentType(val)}>
              <TabsList>
                <TabsTrigger value="delivery" disabled={!settings.deliveryEnabled}>
                  <Moped size={16} weight="bold" />
                  <span>توصيل</span>
                </TabsTrigger>
                <TabsTrigger value="pickup" disabled={!settings.pickupEnabled}>
                  <Storefront size={16} weight="bold" />
                  <span>استلام من الفرع</span>
                </TabsTrigger>
              </TabsList>
            </Tabs>

            <div className="mt-2.5 grid grid-cols-2 divide-x divide-x-reverse divide-[#ECEAE4] rounded-xl border border-[#ECEAE4] bg-[#FAF9F7] py-2 text-center">
              <div className="px-2">
                <div className="text-[11px] text-[#8E8980]">
                  {effectiveFulfillment === 'delivery' ? 'وقت التوصيل' : 'وقت التجهيز'}
                </div>
                <div className="mt-0.5 text-xs font-bold text-[#141413]">
                  {effectiveFulfillment === 'delivery'
                    ? settings.estimatedDeliveryMins
                    : settings.estimatedPickupMins}
                </div>
              </div>
              <div className="px-2">
                <div className="text-[11px] text-[#8E8980]">
                  {effectiveFulfillment === 'delivery' ? 'رسوم التوصيل' : 'رسوم الخدمة'}
                </div>
                <div className="tabular mt-0.5 text-xs font-bold text-[#141413]">
                  {effectiveFulfillment === 'delivery'
                    ? features.distancePricing && settings.deliveryPricingMode === 'distance'
                      ? 'حسب المسافة (من 2,000 د.ع)'
                      : settings.deliveryFee === 0
                      ? 'مجاني'
                      : formatIQD(settings.deliveryFee)
                    : 'مجاني (0 د.ع)'}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Sticky Underline Category Tabs */}
        <nav
          aria-label="أقسام المنيو"
          className="sticky top-0 z-30 border-y border-[#ECEAE4] bg-white/95 px-4 backdrop-blur-md"
        >
          <div className="no-scrollbar flex items-center gap-5 overflow-x-auto">
            {[
              { id: 'all', label: `الكل (${menu.length})` },
              ...categories.map((c) => ({ id: c.id, label: c.nameAr })),
            ].map((tab) => {
              const active = activeCategory === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveCategory(tab.id)}
                  className={cn(
                    'relative shrink-0 py-3 text-[13px] font-semibold whitespace-nowrap transition-colors',
                    active ? 'text-[#141413]' : 'text-[#8E8980] hover:text-[#141413]'
                  )}
                >
                  {tab.label}
                  {active && (
                    <span className="absolute inset-x-0 bottom-0 h-[2.5px] rounded-full bg-[var(--brand-accent)]" />
                  )}
                </button>
              );
            })}
          </div>
        </nav>

        {/* Divided Menu List */}
        <section className="divide-y divide-[#ECEAE4] px-4">
          <div className="pt-4">{render3DBurgerBuilderBanner()}</div>
          {visibleMenu.map((item) => {
            const qty = qtyByItem[item.id] || 0;
            const isPromo = Boolean(item.originalPrice);
            return (
              <article
                key={item.id}
                onClick={() => item.available && openCustomizeSheet(item)}
                className={cn(
                  'flex cursor-pointer items-center justify-between gap-3.5 py-4 transition-colors active:bg-[#FAF9F7]',
                  !item.available && 'cursor-not-allowed opacity-45'
                )}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h2 className="m-0 text-[15px] font-bold leading-snug text-[#141413]">
                      {item.nameAr}
                    </h2>
                    {!item.available ? (
                      <span className="rounded-md bg-[#F1EFEA] px-1.5 py-0.5 text-[10px] font-semibold text-[#625E58]">
                        نفذ
                      </span>
                    ) : (
                      item.badge && (
                        <span
                          className={cn(
                            'rounded-md px-1.5 py-0.5 text-[10px] font-semibold',
                            isPromo
                              ? 'bg-[#FDF2F1] text-[var(--brand-accent)]'
                              : 'bg-[#F4F3EF] text-[#625E58]'
                          )}
                        >
                          {item.badge}
                        </span>
                      )
                    )}
                  </div>

                  <p className="mt-1 line-clamp-2 text-[12.5px] leading-relaxed text-[#625E58]">
                    {item.description}
                  </p>

                  <div className="mt-2.5 flex items-baseline gap-2">
                    <span className="tabular text-[14px] font-bold text-[#141413]">
                      {formatIQD(item.price)}
                    </span>
                    {item.originalPrice && (
                      <span className="tabular text-xs text-[#8E8980] line-through">
                        {formatIQD(item.originalPrice)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="relative h-[104px] w-[104px] shrink-0 overflow-hidden rounded-2xl bg-[#F1EFEA]">
                  <img
                    src={item.image}
                    alt={item.nameAr}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />

                  {item.available && !isSuspendedOrExpired && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="absolute bottom-1.5 left-1.5"
                    >
                      {qty > 0 ? (
                        <div className="inline-flex h-8 items-center gap-1 rounded-full border border-black/10 bg-white px-1 shadow-md">
                          <button
                            type="button"
                            aria-label="تقليل"
                            onClick={() => adjustPlainItem(item, -1)}
                            className="grid h-6 w-6 place-items-center rounded-full text-[#141413] hover:bg-[#F1EFEA]"
                          >
                            <Minus size={13} weight="bold" />
                          </button>
                          <span className="ltr-num min-w-[16px] text-center text-xs font-bold text-[#141413]">
                            {qty}
                          </span>
                          <button
                            type="button"
                            aria-label="زيادة"
                            onClick={() => adjustPlainItem(item, 1)}
                            className="grid h-6 w-6 place-items-center rounded-full bg-[var(--brand-accent)] text-white"
                          >
                            <Plus size={13} weight="bold" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          aria-label={`إضافة ${item.nameAr}`}
                          onClick={() => addToCart(item, [], 1)}
                          className="grid h-8 w-8 place-items-center rounded-full border border-black/10 bg-white text-[#141413] shadow-md transition-transform active:scale-92"
                        >
                          <Plus size={17} weight="bold" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </section>

        {/* Location & Contact Footer */}
        <section id="store-footer" className="border-t border-[#ECEAE4] bg-[#FAF9F7] px-4 py-5">
          <div className="overflow-hidden rounded-2xl border border-[#E7E4DE] bg-white">
            <div className="h-[155px] w-full bg-[#F1EFEA]">
              <iframe
                title={`موقع ${storeInfo.nameAr}`}
                referrerPolicy="no-referrer-when-downgrade"
                className="h-full w-full border-0"
                src={`https://maps.google.com/maps?q=${storeInfo.coordinates?.lat || 33.3152},${storeInfo.coordinates?.lng || 44.3468}&z=15&output=embed`}
              />
            </div>

            <div className="p-3.5">
              <div className="text-[13px] font-bold text-[#141413]">{storeInfo.addressAr}</div>
              <div className="mt-1 flex items-center gap-2 text-xs text-[#625E58]">
                <Clock size={14} />
                <span>يومياً {storeInfo.hoursText}</span>
                <span>·</span>
                <span className="ltr-num font-mono">{storeInfo.phonePrimary}</span>
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2">
                <a
                  href={storeInfo.mapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#141413] text-xs font-semibold text-white"
                >
                  <NavigationArrow size={15} weight="fill" />
                  <span>الخريطة</span>
                </a>
                <a
                  href={`tel:${storeInfo.phonePrimary}`}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#E7E4DE] bg-white text-xs font-semibold text-[#141413]"
                >
                  <Phone size={15} weight="bold" />
                  <span>اتصال</span>
                </a>
                <a
                  href={toWhatsappLink(storeInfo.whatsappIntl || storeInfo.phonePrimary)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#E7E4DE] bg-white text-xs font-semibold text-[#141413]"
                >
                  <WhatsappLogo size={16} weight="fill" className="text-[#15803D]" />
                  <span>واتساب</span>
                </a>
              </div>
            </div>
          </div>
          {renderViralBadge()}
        </section>
      </div>

      {/* Pinned Bottom Cart Bar */}
      {totalItemCount > 0 && !cartOpen && (
        <div className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-[680px] px-4 pb-safe pt-2">
          <button
            type="button"
            onClick={openCartModal}
            className="flex h-[54px] w-full items-center justify-between rounded-2xl bg-[#141413] px-4 text-white shadow-[0_10px_28px_rgba(20,20,19,0.28)] transition-opacity active:opacity-90"
          >
            <div className="flex items-center gap-2.5">
              <span className="ltr-num inline-flex h-7 min-w-[28px] items-center justify-center rounded-lg bg-[var(--brand-accent)] px-2 text-xs font-bold text-white">
                {totalItemCount}
              </span>
              <span className="text-sm font-bold">عرض السلة وإتمام الطلب</span>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="tabular text-sm font-bold">{formatIQD(subtotal)}</span>
              <ArrowLeft size={16} weight="bold" />
            </div>
          </button>
        </div>
      )}
    </div>
  );

  // =========================================================================
  // THEME 2: JOE BURGER STYLE (Warm Cream #FEFBF8 + Flame #FF562A App Shell)
  // =========================================================================
  const renderJoeBurgerTheme = () => (
    <div
      style={{ '--brand-accent': themeAccent }}
      className={cn(
        'theme-joeburger min-h-dvh bg-[#FEFBF8] text-[#1A0E0C]',
        totalItemCount > 0 ? 'pb-36' : 'pb-24'
      )}
    >
      {renderPreviewBar()}
      {renderExpiredBanner()}
      <div className="mx-auto min-h-dvh w-full max-w-[448px] bg-[#FEFBF8] sm:border-x sm:border-[#EAE3DE]">
        {/* Sticky App Header */}
        <header className="sticky top-0 z-40 flex h-[58px] items-center justify-between gap-2 border-b border-[#EAE3DE] bg-[#FEFBF8]/95 px-4 backdrop-blur-md">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="h-9 w-9 shrink-0 overflow-hidden rounded-xl border border-[#EAE3DE] bg-white">
              <img
                src={storeInfo.logoImage}
                alt={storeInfo.nameEn}
                className="h-full w-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <div className="truncate text-[15px] font-extrabold leading-tight text-[#1A0E0C]">
                {storeInfo.nameAr}
              </div>
              <div className="truncate text-[11px] font-medium text-[#6E605B]">
                {storeInfo.tagline || storeInfo.subtitleAr}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <a
              href={`tel:${storeInfo.phonePrimary}`}
              aria-label="اتصال"
              className="grid h-9 w-9 place-items-center rounded-full bg-[#FAF0E8] text-[#1A0E0C] transition-colors active:opacity-80"
            >
              <Phone size={16} weight="bold" />
            </a>
            <button
              type="button"
              onClick={openCartModal}
              aria-label="السلة"
              className="relative grid h-9 w-9 place-items-center rounded-full bg-[#FAF0E8] text-[#1A0E0C] transition-colors active:opacity-80"
            >
              <ShoppingBag size={18} weight="bold" />
              {totalItemCount > 0 && (
                <span className="ltr-num absolute -top-1 -left-1 grid h-5 min-w-[20px] place-items-center rounded-full bg-[var(--brand-accent)] px-1 text-[10px] font-bold text-white shadow-xs">
                  {totalItemCount}
                </span>
              )}
            </button>
          </div>
        </header>

        {/* Warm Peach Promo Strip */}
        <div className="flex items-center justify-center gap-1.5 border-b border-[#EAE3DE] bg-gradient-to-l from-[#FFE6D2]/60 via-[#FFE6D2] to-[#FFE6D2]/60 px-4 py-2 text-center text-xs font-extrabold text-[var(--brand-accent)]">
          <Flame size={14} weight="fill" className="shrink-0" />
          <span className="truncate">
            {features.loyalty
              ? `كل ${settings.loyaltyEveryNthOrder || 5} طلبات توصيلك مجاني · أو مجاني فوق ${formatIQD(settings.freeDeliveryThreshold)}`
              : settings.freeDeliveryThreshold > 0
              ? `توصيل مجاني للطلبات فوق ${formatIQD(settings.freeDeliveryThreshold)}`
              : storeInfo.tagline}
          </span>
          <Flame size={14} weight="fill" className="shrink-0" />
        </div>

        {/* Full-Bleed Hero Banner + Overlapping White Info Card */}
        <div className="relative h-[184px] w-full overflow-hidden bg-[#1A0E0C]">
          <img
            src={heroImage}
            alt={storeInfo.nameAr}
            className="h-full w-full object-cover object-center"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#1A0E0C]/40 via-transparent to-transparent" />
        </div>

        <section className="relative z-10 mx-4 -mt-10 rounded-2xl border border-[#EAE3DE] bg-white p-4 shadow-[0_8px_24px_rgba(26,14,12,0.08)]">
          <div className="flex items-center gap-3">
            <div className="h-14 w-14 shrink-0 overflow-hidden rounded-2xl border border-[#EAE3DE] bg-[#FAF0E8]">
              <img
                src={storeInfo.logoImage}
                alt={storeInfo.nameEn}
                className="h-full w-full object-cover"
              />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <h1 className="m-0 truncate text-lg font-extrabold text-[#1A0E0C]">
                  {storeInfo.nameAr}
                </h1>
                <span
                  className={cn(
                    'inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold',
                    settings.isOpen && !isSuspendedOrExpired
                      ? 'bg-[#EEFBF3] text-[#15803D]'
                      : 'bg-[#FFE6D2] text-[var(--brand-accent)]'
                  )}
                >
                  <span
                    className={cn(
                      'h-1.5 w-1.5 rounded-full',
                      settings.isOpen && !isSuspendedOrExpired
                        ? 'bg-[#15803D]'
                        : 'bg-[var(--brand-accent)]'
                    )}
                  />
                  {settings.isOpen && !isSuspendedOrExpired ? 'مفتوح هسه' : 'مغلق'}
                </span>
              </div>
              <div className="mt-0.5 truncate text-xs text-[#6E605B]">
                {storeInfo.subtitleAr} · {storeInfo.addressShort}
              </div>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-y-1.5 border-t border-[#EAE3DE] pt-3 text-[11.5px] font-semibold text-[#6E605B]">
            <span className="inline-flex items-center gap-1">
              <Clock size={14} weight="bold" className="text-[var(--brand-accent)]" />
              <span>{storeInfo.hoursText}</span>
            </span>
            <span className="inline-flex items-center gap-1 text-[#1A0E0C]">
              <Moped size={14} weight="bold" className="text-[var(--brand-accent)]" />
              <span>
                {effectiveFulfillment === 'delivery'
                  ? features.distancePricing && settings.deliveryPricingMode === 'distance'
                    ? 'التوصيل حسب المسافة'
                    : `التوصيل ${formatIQD(settings.deliveryFee)}`
                  : 'استلام مجاني'}
              </span>
            </span>
            <span className="inline-flex items-center gap-1">
              <Timer size={14} weight="bold" className="text-[var(--brand-accent)]" />
              <span>
                {effectiveFulfillment === 'delivery'
                  ? settings.estimatedDeliveryMins
                  : settings.estimatedPickupMins}
              </span>
            </span>
          </div>
        </section>

        {/* Delivery / Pickup Toggle */}
        <div className="mx-4 mt-3">
          <Tabs value={effectiveFulfillment} onValueChange={setFulfillmentType}>
            <TabsList tone="cream">
              <TabsTrigger value="delivery" tone="cream" disabled={!settings.deliveryEnabled}>
                <Moped size={15} weight="bold" />
                <span>توصيل لباب البيت</span>
              </TabsTrigger>
              <TabsTrigger value="pickup" tone="cream" disabled={!settings.pickupEnabled}>
                <Storefront size={15} weight="bold" />
                <span>استلام من الفرع</span>
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        {/* Sticky Frosted Category Underline Tabs */}
        <nav
          aria-label="أقسام المنيو"
          className="sticky top-[58px] z-30 mt-3 border-b border-[#EAE3DE] bg-[#FEFBF8]/95 px-4 backdrop-blur-md"
        >
          <div className="no-scrollbar flex items-center gap-5 overflow-x-auto">
            {[
              { id: 'all', label: 'كل الأصناف' },
              ...categories.map((c) => ({ id: c.id, label: c.nameAr })),
            ].map((tab) => {
              const active = activeCategory === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveCategory(tab.id)}
                  className={cn(
                    'relative shrink-0 py-3 text-[13.5px] font-bold whitespace-nowrap transition-colors',
                    active ? 'text-[#1A0E0C]' : 'text-[#6E605B] hover:text-[#1A0E0C]'
                  )}
                >
                  {tab.label}
                  {active && (
                    <span className="absolute inset-x-0 bottom-0 h-[3px] rounded-full bg-[var(--brand-accent)]" />
                  )}
                </button>
              );
            })}
          </div>
        </nav>

        {/* Horizontal Popular Carousel */}
        {activeCategory === 'all' && popularMenu.length > 0 && (
          <section className="pt-5 pb-2">
            <div className="mb-3 flex items-center justify-between px-4">
              <div className="flex items-center gap-1.5">
                <h2 className="m-0 text-lg font-extrabold text-[#1A0E0C]">الأكثر طلباً</h2>
                <Fire size={19} weight="fill" className="text-[var(--brand-accent)]" />
              </div>
              <span className="text-[11px] font-semibold text-[#6E605B]">جربه هسه</span>
            </div>

            <div className="no-scrollbar flex gap-3 overflow-x-auto px-4 pb-2">
              {popularMenu.map((item) => {
                const qty = qtyByItem[item.id] || 0;
                return (
                  <article
                    key={`pop-${item.id}`}
                    onClick={() => openCustomizeSheet(item)}
                    className="w-[156px] shrink-0 cursor-pointer"
                  >
                    <div className="relative h-[156px] w-[156px] overflow-hidden rounded-2xl border border-[#EAE3DE] bg-[#FAF0E8]">
                      <img
                        src={item.image}
                        alt={item.nameAr}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                      {!isSuspendedOrExpired && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="absolute bottom-2 left-2"
                        >
                          {qty > 0 ? (
                            <button
                              type="button"
                              onClick={() => addToCart(item, [], 1)}
                              className="ltr-num inline-flex h-9 min-w-[36px] items-center justify-center rounded-full bg-[var(--brand-accent)] px-2.5 text-xs font-extrabold text-white shadow-md"
                            >
                              {qty}
                            </button>
                          ) : (
                            <button
                              type="button"
                              aria-label={`إضافة ${item.nameAr}`}
                              onClick={() => {
                                addToCart(item, [], 1);
                                toast.success(`تمت إضافة ${item.nameAr}`);
                              }}
                              className="grid h-9 w-9 place-items-center rounded-full bg-white text-[var(--brand-accent)] shadow-md transition-transform active:scale-92"
                            >
                              <Plus size={18} weight="bold" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="mt-2 truncate text-[13.5px] font-bold text-[#1A0E0C]">
                      {item.nameAr}
                    </div>
                    <div className="mt-0.5 flex items-baseline gap-1.5">
                      <span className="tabular text-[13.5px] font-extrabold text-[var(--brand-accent)]">
                        {formatIQD(item.price)}
                      </span>
                      {item.originalPrice && (
                        <span className="tabular text-[11px] font-medium text-[#EE0F1F] line-through">
                          {formatIQD(item.originalPrice)}
                        </span>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* Borderless Menu Sections */}
        <div className="px-4 pt-3">{render3DBurgerBuilderBanner()}</div>
        {groupedSections.map((sec) => (
          <section key={sec.id} className="pt-4">
            <div className="flex items-baseline justify-between px-4 pb-1">
              <h2 className="m-0 text-lg font-extrabold text-[#1A0E0C]">{sec.nameAr}</h2>
              {sec.nameEn && (
                <span className="text-[11px] font-semibold tracking-wide text-[#6E605B]">
                  {sec.nameEn}
                </span>
              )}
            </div>

            <div className="divide-y divide-[#EAE3DE] px-4">
              {sec.items.map((item) => {
                const qty = qtyByItem[item.id] || 0;
                const hasCustom =
                  getAddonsForItem(item).length > 0 || getModifierGroupsForItem(item).length > 0;
                return (
                  <article
                    key={item.id}
                    onClick={() => item.available && openCustomizeSheet(item)}
                    className={cn(
                      'flex cursor-pointer items-center justify-between gap-3.5 py-4 transition-colors active:bg-[#FAF0E8]/50',
                      !item.available && 'cursor-not-allowed opacity-45'
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="m-0 text-[15px] font-extrabold leading-snug text-[#1A0E0C]">
                          {item.nameAr}
                        </h3>
                        {!item.available ? (
                          <span className="rounded-full bg-[#F7F0EB] px-2 py-0.5 text-[10px] font-bold text-[#6E605B]">
                            خلص اليوم
                          </span>
                        ) : (
                          item.badge && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#FFE6D2] px-2 py-0.5 text-[10px] font-bold text-[var(--brand-accent)]">
                              <Flame size={10} weight="fill" />
                              {item.badge}
                            </span>
                          )
                        )}
                      </div>

                      {item.nameEn && (
                        <div className="mt-0.5 text-[11px] font-medium text-[#6E605B]">
                          {item.nameEn}
                        </div>
                      )}

                      <p className="mt-1 line-clamp-2 text-[12.5px] leading-relaxed text-[#6E605B]">
                        {item.description}
                      </p>

                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-baseline gap-2">
                          <span className="tabular text-[14.5px] font-extrabold text-[var(--brand-accent)]">
                            {formatIQD(item.price)}
                          </span>
                          {item.originalPrice && (
                            <span className="tabular text-xs font-semibold text-[#EE0F1F] line-through">
                              {formatIQD(item.originalPrice)}
                            </span>
                          )}
                        </div>

                        {item.available && !isSuspendedOrExpired && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (hasCustom && qty === 0) {
                                openCustomizeSheet(item);
                              } else {
                                addToCart(item, [], 1);
                                toast.success(`تمت إضافة ${item.nameAr}`);
                              }
                            }}
                            className={cn(
                              'inline-flex h-8 items-center gap-1 rounded-full px-3 text-xs font-bold transition-transform active:scale-95',
                              qty > 0
                                ? 'bg-[#1A0E0C] text-white'
                                : 'bg-[var(--brand-accent)] text-white'
                            )}
                          >
                            {qty > 0 ? (
                              <>
                                <Check size={13} weight="bold" />
                                <span>في السلة · {qty}</span>
                              </>
                            ) : hasCustom ? (
                              <>
                                <SlidersHorizontal size={13} weight="bold" />
                                <span>تخصيص</span>
                              </>
                            ) : (
                              <>
                                <Plus size={13} weight="bold" />
                                <span>إضافة</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="h-[112px] w-[112px] shrink-0 overflow-hidden rounded-2xl border border-[#EAE3DE] bg-[#FAF0E8]">
                      <img
                        src={item.image}
                        alt={item.nameAr}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        ))}

        {/* Warm Baghdad Footer */}
        <footer id="store-footer" className="mt-6 border-t border-[#EAE3DE] bg-[#FAF0E8]/70 px-4 py-6 text-center">
          <div className="text-sm font-extrabold text-[#1A0E0C]">
            {storeInfo.nameAr} · {storeInfo.nameEn}
          </div>
          <div className="mt-1 text-xs text-[#6E605B]">{storeInfo.addressAr}</div>

          <a
            href={`tel:${storeInfo.phonePrimary}`}
            className="mt-3 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-extrabold text-[var(--brand-accent)] shadow-xs ring-1 ring-[#EAE3DE]"
          >
            <Phone size={16} weight="fill" />
            <span className="ltr-num font-mono">{storeInfo.phonePrimary}</span>
          </a>
          <div className="mt-1 text-[11px] text-[#6E605B]">اضغط الرقم للاتصال بنا مباشرة</div>

          <div className="mt-4 flex items-center justify-center gap-2">
            <a
              href={storeInfo.mapsUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#EAE3DE] bg-white px-3.5 text-xs font-bold text-[#1A0E0C]"
            >
              <MapPin size={14} weight="fill" className="text-[var(--brand-accent)]" />
              <span>موقعنا</span>
            </a>
            <a
              href={toWhatsappLink(storeInfo.whatsappIntl || storeInfo.phonePrimary)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#EAE3DE] bg-white px-3.5 text-xs font-bold text-[#1A0E0C]"
            >
              <WhatsappLogo size={15} weight="fill" className="text-[#15803D]" />
              <span>واتساب</span>
            </a>
          </div>
          {renderViralBadge()}
        </footer>
      </div>

      {/* Floating Flame Pill View-Cart Bar */}
      {totalItemCount > 0 && !cartOpen && (
        <div className="fixed inset-x-0 bottom-[66px] z-40 mx-auto max-w-[448px] px-4">
          <button
            type="button"
            onClick={openCartModal}
            className="flex h-[50px] w-full items-center justify-between rounded-full bg-[var(--brand-accent)] px-4 text-white shadow-[0_10px_26px_rgba(255,86,42,0.34)] transition-opacity active:opacity-90"
          >
            <div className="flex items-center gap-2.5">
              <span className="ltr-num inline-flex h-7 min-w-[28px] items-center justify-center rounded-full bg-white px-2 text-xs font-extrabold text-[var(--brand-accent)]">
                {totalItemCount}
              </span>
              <span className="text-sm font-extrabold">عرض السلة والدفع</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="tabular text-sm font-extrabold">{formatIQD(subtotal)}</span>
              <ArrowLeft size={16} weight="bold" />
            </div>
          </button>
        </div>
      )}

      {/* Native-Style 4-Tab Bottom Navigation (4th tab = موقعنا — NO public Admin button!) */}
      <nav
        aria-label="التنقل السفلي"
        className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-[448px] border-t border-[#EAE3DE] bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md"
      >
        <div className="grid h-[58px] grid-cols-4 items-center">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex flex-col items-center justify-center gap-0.5 text-[var(--brand-accent)]"
          >
            <House size={20} weight="fill" />
            <span className="text-[10.5px] font-bold">المنيو</span>
          </button>

          <button
            type="button"
            onClick={openCartModal}
            className="relative flex flex-col items-center justify-center gap-0.5 text-[#6E605B] hover:text-[#1A0E0C]"
          >
            <div className="relative">
              <ShoppingBag size={20} weight="bold" />
              {totalItemCount > 0 && (
                <span className="ltr-num absolute -top-1.5 -left-2.5 grid h-4 min-w-[16px] place-items-center rounded-full bg-[var(--brand-accent)] px-1 text-[9.5px] font-bold text-white">
                  {totalItemCount}
                </span>
              )}
            </div>
            <span className="text-[10.5px] font-bold">السلة</span>
          </button>

          <button
            type="button"
            onClick={() => setTrackerOpen(true)}
            className="flex flex-col items-center justify-center gap-0.5 text-[#6E605B] hover:text-[#1A0E0C]"
          >
            <Receipt size={20} weight="bold" />
            <span className="text-[10.5px] font-bold">
              {trackedOrder ? `#${trackedOrder.code}` : 'طلبي'}
            </span>
          </button>

          <a
            href="#store-footer"
            className="flex flex-col items-center justify-center gap-0.5 text-[#6E605B] hover:text-[#1A0E0C]"
          >
            <MapPin size={20} weight="bold" />
            <span className="text-[10.5px] font-bold">موقعنا</span>
          </a>
        </div>
      </nav>
    </div>
  );

  // =========================================================================
  // THEME 3: 2GUYS STYLE (Botanical Deep Forest Green #193F32 + Coral #E6624D)
  // =========================================================================
  const renderTwoGuysTheme = () => {
    let runningIdx = 0;

    return (
      <div
        style={{ '--brand-accent': themeAccent }}
        className="theme-twoguys min-h-dvh bg-[#193F32] pb-28 text-[#F6EFE4]"
      >
        {renderPreviewBar()}
        {renderExpiredBanner()}
        <div className="mx-auto w-full max-w-[480px] px-4">
          {/* Minimal Non-Sticky Top Bar (NO public Admin button!) */}
          <header className="flex items-center justify-between gap-2 pt-4 pb-3.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="h-10 w-10 shrink-0 overflow-hidden rounded-full border border-[#F6EFE4]/20 bg-[#10291F]">
                <img
                  src={storeInfo.logoImage}
                  alt={storeInfo.nameEn}
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="min-w-0 leading-none">
                <div className="truncate text-[19px] font-bold tracking-tight text-[#F6EFE4]">
                  {storeInfo.nameAr}
                </div>
                <div className="mt-1 truncate font-mono text-[10.5px] font-bold tracking-[0.16em] text-[var(--brand-accent)] uppercase">
                  {storeInfo.nameEn}
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F6EFE4]/15 bg-[#10291F]/55 px-2.5 py-1.5 text-[10.5px] font-medium text-[#F6EFE4]/85">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--brand-accent)]" />
                <span className="max-w-[100px] truncate sm:max-w-[140px]">
                  {storeInfo.addressShort}
                </span>
              </span>
              <button
                type="button"
                onClick={() => setTrackerOpen(true)}
                aria-label="تتبع الطلب"
                className="grid h-9 w-9 place-items-center rounded-full border border-[#F6EFE4]/15 bg-[#10291F]/60 text-[#F6EFE4] transition-colors hover:bg-[#22503F]"
              >
                <Receipt size={16} weight="bold" />
              </button>
              <a
                href={`tel:${storeInfo.phonePrimary}`}
                aria-label="اتصال"
                className="grid h-9 w-9 place-items-center rounded-full border border-[#F6EFE4]/15 bg-[#10291F]/60 text-[#F6EFE4] transition-colors hover:bg-[#22503F]"
              >
                <Phone size={16} weight="bold" />
              </a>
            </div>
          </header>

          {/* Editorial Rounded-[30px] Poster Hero Card */}
          <section className="relative flex aspect-[4/4.1] w-full flex-col justify-end overflow-hidden rounded-[30px] border border-[#F6EFE4]/12 bg-[#10291F] p-5 sm:aspect-[4/3.6]">
            <img
              src={heroImage}
              alt={storeInfo.nameAr}
              className="absolute inset-0 h-full w-full object-cover object-center"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#10291F]/15 via-[#10291F]/50 to-[#10291F]/95" />

            <div className="relative z-10 space-y-2.5">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-accent)] px-3 py-1 text-[11px] font-bold text-[#F6EFE4] shadow-sm">
                <Flame size={13} weight="fill" />
                <span>
                  {storeInfo.subtitleAr} · {settings.isOpen && !isSuspendedOrExpired ? 'مفتوح الآن' : 'مغلق'}
                </span>
              </div>

              <h1 className="m-0 text-[34px] font-bold leading-[1.06] tracking-[-0.02em] text-[#F6EFE4] sm:text-[40px]">
                {storeInfo.nameAr}{' '}
                <span className="text-[var(--brand-accent)]">على أصوله.</span>
              </h1>

              <p className="m-0 max-w-[92%] text-[13.5px] leading-relaxed text-[#F6EFE4]/75">
                {storeInfo.tagline} · {storeInfo.addressShort}
              </p>

              <div className="flex flex-wrap items-center gap-2 pt-1.5">
                <a
                  href="#boutique-menu"
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-[var(--brand-accent)] px-6 text-sm font-bold text-[#F6EFE4] shadow-md transition-opacity active:opacity-90"
                >
                  <span>اطلب هسه</span>
                  <ArrowLeft size={15} weight="bold" />
                </a>

                <span className="inline-flex h-11 items-center gap-1.5 rounded-full border border-[#F6EFE4]/15 bg-[#193F32]/80 px-3.5 text-xs font-medium text-[#F6EFE4]/90 backdrop-blur-sm">
                  <Clock size={14} weight="bold" className="text-[var(--brand-accent)]" />
                  <span>{storeInfo.hoursText}</span>
                </span>
              </div>
            </div>
          </section>

          {/* Sticky Category Pill Bar */}
          <nav
            id="boutique-menu"
            aria-label="أقسام المنيو"
            className="sticky top-0 z-30 -mx-4 mt-3 bg-[#193F32]/95 px-4 py-3 backdrop-blur-md"
          >
            <div className="no-scrollbar flex items-center gap-2 overflow-x-auto">
              {[
                { id: 'all', label: 'الكل' },
                ...categories.map((c) => ({ id: c.id, label: c.nameAr })),
              ].map((tab) => {
                const active = activeCategory === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveCategory(tab.id)}
                    className={cn(
                      'h-10 shrink-0 rounded-full px-4 text-[13px] font-semibold whitespace-nowrap transition-colors',
                      active
                        ? 'bg-[#F6EFE4] font-bold text-[#193F32] shadow-xs'
                        : 'border border-[#F6EFE4]/15 bg-transparent text-[#F6EFE4]/80 hover:border-[#F6EFE4]/35'
                    )}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </nav>

          {/* 2-Column Protruding Circular Cutout Cards + Solo Full-Width Card */}
          <div className="space-y-7 pt-2">
            {render3DBurgerBuilderBanner()}
            {groupedSections.map((sec) => {
              const secStart = runningIdx + 1;
              const secEnd = runningIdx + sec.items.length;
              return (
                <section key={sec.id}>
                  <div className="mb-1 flex items-baseline justify-between">
                    <h2 className="m-0 text-[26px] font-bold tracking-tight text-[#F6EFE4]">
                      {sec.nameAr}
                    </h2>
                    <span className="ltr-num font-mono text-[11px] font-bold tracking-[0.14em] text-[var(--brand-accent)] uppercase">
                      {String(secStart).padStart(2, '0')} — {String(secEnd).padStart(2, '0')}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-x-3 gap-y-12 pt-11">
                    {sec.items.map((item, idx) => {
                      runningIdx += 1;
                      const itemNumber = String(runningIdx).padStart(2, '0');
                      const qty = qtyByItem[item.id] || 0;
                      const isOddTail = sec.items.length % 2 === 1 && idx === sec.items.length - 1;

                      if (isOddTail) {
                        return (
                          <article
                            key={item.id}
                            onClick={() => item.available && openCustomizeSheet(item)}
                            className={cn(
                              'col-span-2 -mt-4 flex cursor-pointer items-center justify-between gap-3.5 rounded-[26px] border border-[#F6EFE4]/12 bg-[#22503F] p-3.5 transition-colors hover:bg-[#285A48]',
                              !item.available && 'cursor-not-allowed opacity-45'
                            )}
                          >
                            <div className="flex min-w-0 items-center gap-3.5">
                              <div className="relative h-[86px] w-[86px] shrink-0 overflow-hidden rounded-full bg-[#10291F] shadow-[0_12px_18px_rgba(0,0,0,0.42)] ring-2 ring-[#F6EFE4]/15">
                                <img
                                  src={item.image}
                                  alt={item.nameAr}
                                  loading="lazy"
                                  className="h-full w-full object-cover"
                                />
                              </div>
                              <div className="min-w-0">
                                <div className="font-mono text-[10.5px] font-bold text-[var(--brand-accent)]">
                                  {itemNumber}
                                </div>
                                <h3 className="m-0 truncate text-[16px] font-bold text-[#F6EFE4]">
                                  {item.nameAr}
                                </h3>
                                {item.nameEn && (
                                  <div className="mt-0.5 truncate text-[10px] font-medium tracking-[0.14em] text-[#F6EFE4]/55 uppercase">
                                    {item.nameEn}
                                  </div>
                                )}
                                <div className="tabular mt-2 text-[14px] font-bold text-[#F6EFE4]">
                                  {formatIQD(item.price)}
                                </div>
                              </div>
                            </div>

                            {item.available && !isSuspendedOrExpired && (
                              <button
                                type="button"
                                aria-label={`إضافة ${item.nameAr}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  addToCart(item, [], 1);
                                  toast.success(`تمت إضافة ${item.nameAr}`);
                                }}
                                className={cn(
                                  'grid h-10 min-w-[40px] shrink-0 place-items-center rounded-full px-2.5 shadow-md transition-transform active:scale-92',
                                  qty > 0
                                    ? 'bg-[#F6EFE4] font-mono text-xs font-extrabold text-[#193F32]'
                                    : 'bg-[var(--brand-accent)] text-[#F6EFE4]'
                                )}
                              >
                                {qty > 0 ? qty : <Plus size={18} weight="bold" />}
                              </button>
                            )}
                          </article>
                        );
                      }

                      return (
                        <article
                          key={item.id}
                          onClick={() => item.available && openCustomizeSheet(item)}
                          className={cn(
                            'relative flex cursor-pointer flex-col justify-between rounded-[26px] border border-[#F6EFE4]/12 bg-[#22503F] px-3 pt-2 pb-3.5 transition-colors hover:bg-[#285A48]',
                            !item.available && 'cursor-not-allowed opacity-45'
                          )}
                        >
                          <span className="ltr-num absolute top-3 right-3 font-mono text-[11px] font-bold text-[var(--brand-accent)]">
                            {itemNumber}
                          </span>

                          <div className="mx-auto -mt-11 mb-2.5 h-[108px] w-[108px] shrink-0 overflow-hidden rounded-full bg-[#10291F] shadow-[0_14px_20px_rgba(0,0,0,0.44)] ring-2 ring-[#F6EFE4]/15 sm:h-[124px] sm:w-[124px]">
                            <img
                              src={item.image}
                              alt={item.nameAr}
                              loading="lazy"
                              className="h-full w-full object-cover"
                            />
                          </div>

                          <div className="min-w-0">
                            <h3 className="m-0 line-clamp-2 min-h-[2.45rem] text-[14.5px] font-bold leading-snug text-[#F6EFE4]">
                              {item.nameAr}
                            </h3>
                            <div className="mt-0.5 truncate text-[10px] font-medium tracking-[0.14em] text-[#F6EFE4]/55 uppercase">
                              {item.nameEn || 'SIGNATURE'}
                            </div>
                          </div>

                          <div className="mt-3 flex items-center justify-between gap-1.5">
                            <div className="min-w-0">
                              <div className="tabular truncate text-[13.5px] font-bold text-[#F6EFE4]">
                                {formatIQD(item.price)}
                              </div>
                              {item.originalPrice && (
                                <div className="tabular text-[10.5px] text-[#F6EFE4]/45 line-through">
                                  {formatIQD(item.originalPrice)}
                                </div>
                              )}
                            </div>

                            {!item.available ? (
                              <span className="rounded-full bg-black/35 px-2.5 py-1 text-[10.5px] font-bold text-[#F6EFE4]/85">
                                نفذ حالياً
                              </span>
                            ) : !isSuspendedOrExpired ? (
                              <button
                                type="button"
                                aria-label={`إضافة ${item.nameAr}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  addToCart(item, [], 1);
                                  toast.success(`تمت إضافة ${item.nameAr}`);
                                }}
                                className={cn(
                                  'grid h-9 min-w-[36px] shrink-0 place-items-center rounded-full px-2 shadow-sm transition-transform active:scale-92',
                                  qty > 0
                                    ? 'bg-[#F6EFE4] font-mono text-xs font-extrabold text-[#193F32]'
                                    : 'bg-[var(--brand-accent)] text-[#F6EFE4]'
                                )}
                              >
                                {qty > 0 ? qty : <Plus size={17} weight="bold" />}
                              </button>
                            ) : null}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>

          {/* Forest Contact & Location Footer Card */}
          <footer id="store-footer" className="mt-8 rounded-[26px] border border-[#F6EFE4]/12 bg-[#10291F] p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-sm font-bold text-[#F6EFE4]">{storeInfo.addressAr}</div>
                <div className="mt-1 flex items-center gap-2 text-xs text-[#F6EFE4]/65">
                  <Clock size={14} />
                  <span>يومياً {storeInfo.hoursText}</span>
                  <span>·</span>
                  <span className="ltr-num font-mono">{storeInfo.phonePrimary}</span>
                </div>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#22503F] px-2.5 py-1 text-[11px] font-bold text-[#F6EFE4]">
                <Star size={12} weight="fill" className="text-[var(--brand-accent)]" />
                {storeInfo.rating}
              </span>
            </div>

            <div className="mt-3.5 grid grid-cols-3 gap-2">
              <a
                href={storeInfo.mapsUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[#F6EFE4] text-xs font-bold text-[#193F32]"
              >
                <NavigationArrow size={14} weight="fill" />
                <span>الخريطة</span>
              </a>
              <a
                href={`tel:${storeInfo.phonePrimary}`}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-[#F6EFE4]/15 bg-[#22503F] text-xs font-bold text-[#F6EFE4]"
              >
                <Phone size={14} weight="bold" />
                <span>اتصال</span>
              </a>
              <a
                href={toWhatsappLink(storeInfo.whatsappIntl || storeInfo.phonePrimary)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[#25B864] text-xs font-bold text-white"
              >
                <WhatsappLogo size={15} weight="fill" />
                <span>واتساب</span>
              </a>
            </div>
          </footer>
          {renderViralBadge()}
        </div>

        {/* Floating Frosted-Glass Pill Bottom Cart Bar */}
        {!cartOpen && totalItemCount > 0 && (
          <div className="fixed inset-x-0 bottom-3.5 z-40 mx-auto max-w-[448px] px-4 pb-[env(safe-area-inset-bottom)]">
            <div className="flex items-center gap-2 rounded-full border border-[#F6EFE4]/15 bg-[#10291F]/84 p-1.5 shadow-[0_14px_32px_rgba(0,0,0,0.45)] backdrop-blur-lg">
              <button
                type="button"
                aria-label="أعلى الصفحة"
                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[#22503F] text-[#F6EFE4] transition-colors hover:bg-[#285A48]"
              >
                <House size={20} weight="bold" />
              </button>

              <button
                type="button"
                onClick={openCartModal}
                className="flex h-12 flex-1 items-center justify-between rounded-full bg-[var(--brand-accent)] px-4 text-[#F6EFE4] transition-opacity active:opacity-90"
              >
                <div className="flex items-center gap-2">
                  <ShoppingBag size={18} weight="bold" />
                  <span className="text-sm font-bold">السلة</span>
                  <span className="ltr-num inline-flex h-6 min-w-[24px] items-center justify-center rounded-full bg-[#F6EFE4] px-1.5 font-mono text-xs font-extrabold text-[#193F32]">
                    {totalItemCount}
                  </span>
                </div>
                <span className="tabular text-sm font-bold">{formatIQD(subtotal)}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  // =========================================================================
  // THEME 4: 3D LIVE STAGE (Frameless Alpha Cutouts + Dual Contact Shadows)
  // =========================================================================
  const renderStageTheme = () => {
    const activeHero =
      stageSpotlightItems[stageSpotlightIdx % Math.max(1, stageSpotlightItems.length)] ||
      menu[0];
    const heroVis = getStageVisual(activeHero);

    const handleStageSwipeStart = (e) => {
      const t = e.touches?.[0];
      stageTouchStartRef.current = t ? { x: t.clientX, y: t.clientY } : null;
    };
    const handleStageSwipeEnd = (e) => {
      if (!stageTouchStartRef.current || stageSpotlightItems.length < 2) return;
      const t = e.changedTouches?.[0];
      const start = stageTouchStartRef.current;
      stageTouchStartRef.current = null;
      if (!t || typeof t.clientX !== 'number') return;
      const dx = t.clientX - start.x;
      const dy = t.clientY - start.y;
      // Ignore vertical/diagonal page scrolls — only switch spotlight on clear horizontal swipe
      if (Math.abs(dx) < 42 || Math.abs(dx) <= Math.abs(dy) * 1.5) return;
      setStageSpotlightIdx((prev) =>
        dx > 0
          ? (prev + 1) % stageSpotlightItems.length
          : (prev - 1 + stageSpotlightItems.length) % stageSpotlightItems.length
      );
    };

    const triggerQuickAdd = (e, item) => {
      e.stopPropagation();
      try {
        navigator.vibrate?.(15);
      } catch {
        // ignore unsupported vibration
      }
      addToCart(item, [], 1);
      toast.success(`تمت إضافة ${item.nameAr}`);
    };

    return (
      <div
        style={stageStyleVars}
        className="theme-stage min-h-dvh overflow-x-clip bg-[var(--stage-bg)] pb-28 text-[var(--stage-text)]"
      >
        {renderPreviewBar()}
        {renderExpiredBanner()}
        <div className="mx-auto w-full max-w-[480px] px-4">
          {/* Minimal Non-Sticky Top Bar (NO public Admin button!) */}
          <header className="flex items-center justify-between gap-2 pt-4 pb-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="h-10 w-10 shrink-0 overflow-hidden rounded-full border border-[var(--stage-text)]/20 bg-[var(--stage-deep)]">
                <img
                  src={storeInfo.logoImage}
                  alt={storeInfo.nameEn}
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="min-w-0 leading-none">
                <div className="truncate text-[19px] font-bold tracking-tight text-[var(--stage-text)]">
                  {storeInfo.nameAr}
                </div>
                <div className="mt-1 truncate font-mono text-[10.5px] font-bold tracking-[0.16em] text-[var(--brand-accent)] uppercase">
                  {storeInfo.nameEn}
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--stage-text)]/18 bg-[var(--stage-deep)]/65 px-2.5 py-1.5 text-[10.5px] font-medium text-[var(--stage-text)]/90">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--brand-accent)]" />
                <span className="max-w-[96px] truncate sm:max-w-[140px]">
                  {storeInfo.addressShort}
                </span>
              </span>
              <button
                type="button"
                onClick={() => setTrackerOpen(true)}
                aria-label="تتبع الطلب"
                className="grid h-9 w-9 place-items-center rounded-full border border-[var(--stage-text)]/18 bg-[var(--stage-deep)]/70 text-[var(--stage-text)] transition-colors hover:bg-[var(--stage-card)]"
              >
                <Receipt size={16} weight="bold" />
              </button>
              <a
                href={`tel:${storeInfo.phonePrimary}`}
                aria-label="اتصال"
                className="grid h-9 w-9 place-items-center rounded-full border border-[var(--stage-text)]/18 bg-[var(--stage-deep)]/70 text-[var(--stage-text)] transition-colors hover:bg-[var(--stage-card)]"
              >
                <Phone size={16} weight="bold" />
              </a>
            </div>
          </header>

          {/* ==================== HERO SPOTLIGHT STAGE ==================== */}
          {activeHero && (
            <section
              onTouchStart={handleStageSwipeStart}
              onTouchEnd={handleStageSwipeEnd}
              style={{
                background: `linear-gradient(to bottom, var(--stage-hero-top), var(--stage-hero-mid), var(--stage-deep))`,
              }}
              className="relative overflow-hidden rounded-[32px] border border-[var(--stage-text)]/15 px-4 pt-4 pb-5 text-center shadow-[0_20px_42px_rgba(12,4,4,0.45)]"
            >
              {/* Soft Studio Radial Stage Rim Light */}
              <div
                className="pointer-events-none absolute inset-x-0 top-6 mx-auto h-56 w-56 rounded-full"
                style={{
                  background:
                    'radial-gradient(circle, rgba(255,248,242,0.16) 0%, rgba(255,176,32,0.08) 42%, transparent 72%)',
                }}
              />

              <div className="relative z-10 flex items-center justify-between gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--stage-deep)]/70 px-3 py-1 font-bold text-[var(--stage-text)] ring-1 ring-[var(--stage-text)]/15">
                  <Flame size={13} weight="fill" className="text-[var(--brand-accent)]" />
                  <span>
                    {settings.isOpen && !isSuspendedOrExpired ? 'مفتوح الآن' : 'مغلق'} · {storeInfo.hoursText}
                  </span>
                </span>
                {activeHero.badge && (
                  <span className="rounded-full bg-[var(--stage-badge-bg)] px-2.5 py-1 text-[10.5px] font-extrabold text-[var(--stage-badge-fg)]">
                    {activeHero.badge}
                  </span>
                )}
              </div>

              {/* Giant Frameless 3D Hero Dish Seated on Dual Contact Shadow */}
              <button
                type="button"
                onClick={() => activeHero.available && openCustomizeSheet(activeHero)}
                className="group relative mx-auto mt-2 flex h-[212px] w-[236px] flex-col items-center justify-end sm:h-[238px] sm:w-[260px]"
                aria-label={`تخصيص وطلب ${activeHero.nameAr}`}
              >
                {/* Ground Contact Shadow */}
                <span className="pointer-events-none absolute bottom-2 left-1/2 h-4 w-[66%] -translate-x-1/2 rounded-full bg-black/70 blur-[8px] transition-all duration-300 group-hover:scale-x-75 group-hover:opacity-45 group-active:scale-x-70" />

                {heroVis.isCutout ? (
                  <img
                    key={activeHero.id}
                    src={heroVis.src}
                    alt={activeHero.nameAr}
                    className="stage-drop-in stage-cutout-shadow pointer-events-none relative z-10 h-[204px] w-[204px] select-none object-contain object-bottom transition-transform duration-300 ease-out group-hover:-translate-y-2 group-hover:scale-[1.05] group-active:-translate-y-2.5 sm:h-[228px] sm:w-[228px]"
                  />
                ) : (
                  <div
                    key={activeHero.id}
                    className="stage-drop-in relative z-10 h-[176px] w-[176px] overflow-hidden rounded-3xl shadow-[0_18px_28px_rgba(0,0,0,0.5)] ring-1 ring-[var(--stage-text)]/15"
                  >
                    <img
                      src={heroVis.src}
                      alt={activeHero.nameAr}
                      className="h-full w-full object-cover"
                    />
                  </div>
                )}
              </button>

              <div className="relative z-10 mt-1">
                <h1 className="m-0 text-[22px] font-extrabold leading-tight tracking-tight text-[var(--stage-text)] sm:text-[25px]">
                  {activeHero.nameAr}
                </h1>
                <p className="mx-auto mt-1 m-0 max-w-[320px] line-clamp-1 text-xs text-[var(--stage-text)]/72">
                  {activeHero.description}
                </p>

                {/* 3-Spotlight Switcher Pills */}
                {stageSpotlightItems.length > 1 && (
                  <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
                    {stageSpotlightItems.map((sp, i) => {
                      const active = sp.id === activeHero.id;
                      const shortTitle = sp.nameAr.split(' ').slice(0, 2).join(' ');
                      return (
                        <button
                          key={sp.id}
                          type="button"
                          onClick={() => setStageSpotlightIdx(i)}
                          className={cn(
                            'h-8 rounded-full px-3 text-[11px] font-bold transition-all',
                            active
                              ? 'bg-[var(--stage-text)] text-[var(--stage-bg)] shadow-xs'
                              : 'border border-[var(--stage-text)]/20 bg-[var(--stage-deep)]/60 text-[var(--stage-text)]/82 hover:border-[var(--stage-text)]/45'
                          )}
                        >
                          {shortTitle}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Single Crystal-Clear Primary CTA */}
                <button
                  type="button"
                  disabled={!activeHero.available || isSuspendedOrExpired}
                  onClick={() => openCustomizeSheet(activeHero)}
                  className="mt-3.5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--stage-cta-bg)] px-6 text-sm font-black text-[var(--stage-cta-fg)] shadow-[0_12px_24px_rgba(0,0,0,0.3)] transition-transform active:scale-98 disabled:opacity-50"
                >
                  <span>اطلبه هسه</span>
                  <span className="tabular">· {formatIQD(activeHero.price)}</span>
                </button>
              </div>
            </section>
          )}

          {/* Sticky Stage Category Pill Bar */}
          <nav
            id="stage-menu"
            aria-label="أقسام المنيو"
            className="sticky top-0 z-30 -mx-4 mt-3 bg-[var(--stage-bg)]/95 px-4 py-3 backdrop-blur-md"
          >
            <div className="no-scrollbar flex items-center gap-2 overflow-x-auto">
              {[
                { id: 'all', label: `الكل (${menu.length})` },
                ...categories.map((c) => ({ id: c.id, label: c.nameAr })),
              ].map((tab) => {
                const active = activeCategory === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveCategory(tab.id)}
                    className={cn(
                      'h-10 shrink-0 rounded-full px-4 text-[13px] font-semibold whitespace-nowrap transition-colors',
                      active
                        ? 'bg-[var(--stage-text)] font-bold text-[var(--stage-bg)] shadow-xs'
                        : 'border border-[var(--stage-text)]/20 bg-transparent text-[var(--stage-text)]/85 hover:border-[var(--stage-text)]/40'
                    )}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </nav>

          {/* ==================== 2-COLUMN OUT-OF-BOUNDS 3D PEDESTAL CARDS ==================== */}
          <div className="space-y-8 pt-2">
            {render3DBurgerBuilderBanner()}
            {groupedSections.map((sec) => (
              <section key={sec.id}>
                <div className="mb-1 flex items-baseline justify-between">
                  <h2 className="m-0 text-[24px] font-extrabold tracking-tight text-[var(--stage-text)]">
                    {sec.nameAr}
                  </h2>
                  <span className="ltr-num font-mono text-[11px] font-bold tracking-[0.12em] text-[var(--brand-accent)] uppercase">
                    {sec.items.length} {sec.items.length === 1 ? 'ITEM' : 'ITEMS'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-x-3.5 gap-y-16 pt-14">
                  {sec.items.map((item, idx) => {
                    const qty = qtyByItem[item.id] || 0;
                    const vis = getStageVisual(item);
                    const isOddTail = sec.items.length % 2 === 1 && idx === sec.items.length - 1;

                    if (isOddTail) {
                      return (
                        <article
                          key={item.id}
                          onClick={() => item.available && openCustomizeSheet(item)}
                          className={cn(
                            'group relative col-span-2 -mt-4 flex cursor-pointer items-center justify-between gap-3 overflow-visible rounded-[26px] border border-[var(--stage-text)]/15 bg-[var(--stage-card)] px-3.5 py-3 transition-colors hover:bg-[var(--stage-card-hover)]',
                            !item.available && 'cursor-not-allowed opacity-45'
                          )}
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            {/* Out-of-Bounds Frameless 3D Cutout */}
                            <div className="relative -mt-8 flex h-[112px] w-[112px] shrink-0 items-end justify-center overflow-visible">
                              <span
                                className="pointer-events-none absolute inset-0 rounded-full"
                                style={{
                                  background:
                                    'radial-gradient(circle at 50% 58%, rgba(255,248,242,0.14) 0%, transparent 70%)',
                                }}
                              />
                              <span className="pointer-events-none absolute bottom-1 left-1/2 h-3 w-[68%] -translate-x-1/2 rounded-full bg-black/65 blur-[6px] transition-all duration-300 group-hover:scale-x-75 group-hover:opacity-40 group-active:scale-x-70 group-active:opacity-35" />
                              {vis.isCutout ? (
                                <img
                                  src={vis.src}
                                  alt={item.nameAr}
                                  loading="lazy"
                                  className="stage-cutout-shadow pointer-events-none relative z-10 h-[112px] w-[112px] select-none object-contain object-bottom transition-transform duration-300 ease-out group-hover:-translate-y-2 group-hover:scale-[1.06] group-active:-translate-y-2.5 group-active:scale-[1.07]"
                                />
                              ) : (
                                <div className="relative z-10 h-[92px] w-[92px] overflow-hidden rounded-2xl shadow-[0_14px_20px_rgba(0,0,0,0.45)] ring-1 ring-[var(--stage-text)]/15 transition-transform duration-300 group-hover:-translate-y-1.5">
                                  <img
                                    src={vis.src}
                                    alt={item.nameAr}
                                    loading="lazy"
                                    className="h-full w-full object-cover"
                                  />
                                </div>
                              )}
                            </div>

                            <div className="min-w-0">
                              <h3 className="m-0 line-clamp-1 text-[15.5px] font-extrabold text-[var(--stage-text)]">
                                {item.nameAr}
                              </h3>
                              <div className="mt-1 flex items-baseline gap-2">
                                <span className="tabular text-[14.5px] font-extrabold text-[var(--stage-text)]">
                                  {formatIQD(item.price)}
                                </span>
                                {item.originalPrice && (
                                  <span className="tabular text-[11px] text-[var(--stage-text)]/50 line-through">
                                    {formatIQD(item.originalPrice)}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          {item.available && !isSuspendedOrExpired && (
                            <button
                              type="button"
                              aria-label={`إضافة ${item.nameAr}`}
                              onClick={(e) => triggerQuickAdd(e, item)}
                              className={cn(
                                'grid h-10 min-w-[40px] shrink-0 place-items-center rounded-full px-2.5 shadow-md transition-transform active:scale-90',
                                qty > 0
                                  ? 'bg-[var(--stage-text)] font-mono text-xs font-extrabold text-[var(--stage-bg)]'
                                  : 'bg-[var(--stage-cta-bg)] text-[var(--stage-cta-fg)]'
                              )}
                            >
                              {qty > 0 ? qty : <Plus size={18} weight="bold" />}
                            </button>
                          )}
                        </article>
                      );
                    }

                    return (
                      <article
                        key={item.id}
                        onClick={() => item.available && openCustomizeSheet(item)}
                        className={cn(
                          'group relative flex cursor-pointer flex-col justify-between overflow-visible rounded-[26px] border border-[var(--stage-text)]/15 bg-[var(--stage-card)] px-3 pt-1 pb-3.5 transition-colors hover:bg-[var(--stage-card-hover)]',
                          !item.available && 'cursor-not-allowed opacity-45'
                        )}
                      >
                        {/* Out-of-Bounds Frameless 3D Dish with Dual Contact Shadow + Pick-Up Physics */}
                        <div className="relative mx-auto -mt-14 mb-2 flex h-[132px] w-[132px] shrink-0 items-end justify-center overflow-visible sm:h-[146px] sm:w-[146px]">
                          {/* Subtle Warm Studio Rim Glow */}
                          <span
                            className="pointer-events-none absolute inset-2 rounded-full"
                            style={{
                              background:
                                'radial-gradient(circle at 50% 60%, rgba(255,248,242,0.14) 0%, rgba(255,176,32,0.06) 45%, transparent 74%)',
                            }}
                          />
                          {/* Ground Contact Shadow (shrinks & softens on Pick-Up) */}
                          <span className="pointer-events-none absolute bottom-1 left-1/2 h-3.5 w-[68%] -translate-x-1/2 rounded-full bg-black/65 blur-[6px] transition-all duration-300 ease-out group-hover:scale-x-75 group-hover:opacity-40 group-active:scale-x-70 group-active:opacity-30" />

                          {vis.isCutout ? (
                            <img
                              src={vis.src}
                              alt={item.nameAr}
                              loading="lazy"
                              className="stage-cutout-shadow pointer-events-none relative z-10 h-[130px] w-[130px] select-none object-contain object-bottom transition-transform duration-300 ease-out group-hover:-translate-y-2 group-hover:scale-[1.06] group-active:-translate-y-2.5 group-active:scale-[1.07] sm:h-[144px] sm:w-[144px]"
                            />
                          ) : (
                            <div className="relative z-10 mb-1 h-[108px] w-[108px] overflow-hidden rounded-2xl shadow-[0_16px_22px_rgba(0,0,0,0.48)] ring-1 ring-[var(--stage-text)]/15 transition-transform duration-300 ease-out group-hover:-translate-y-2 group-hover:scale-[1.04]">
                              <img
                                src={vis.src}
                                alt={item.nameAr}
                                loading="lazy"
                                className="h-full w-full object-cover"
                              />
                            </div>
                          )}
                        </div>

                        {/* Ultra-Clean 2-Line Body: Dish Title + Price & Big + Button */}
                        <div className="min-w-0">
                          <h3 className="m-0 line-clamp-2 min-h-[2.45rem] text-[14px] font-extrabold leading-snug text-[var(--stage-text)]">
                            {item.nameAr}
                          </h3>
                        </div>

                        <div className="mt-2.5 flex items-center justify-between gap-1.5">
                          <div className="min-w-0">
                            <div className="tabular truncate text-[13.5px] font-extrabold text-[var(--stage-text)]">
                              {formatIQD(item.price)}
                            </div>
                            {item.originalPrice && (
                              <div className="tabular text-[10.5px] text-[var(--stage-text)]/50 line-through">
                                {formatIQD(item.originalPrice)}
                              </div>
                            )}
                          </div>

                          {!item.available ? (
                            <span className="rounded-full bg-black/35 px-2.5 py-1 text-[10.5px] font-extrabold text-[var(--stage-text)]/85">
                              نفذ حالياً
                            </span>
                          ) : !isSuspendedOrExpired ? (
                            <button
                              type="button"
                              aria-label={`إضافة ${item.nameAr}`}
                              onClick={(e) => triggerQuickAdd(e, item)}
                              className={cn(
                                'grid h-9 min-w-[38px] shrink-0 place-items-center rounded-full px-2 shadow-sm transition-transform active:scale-90',
                                qty > 0
                                  ? 'bg-[var(--stage-text)] font-mono text-xs font-extrabold text-[var(--stage-bg)]'
                                  : 'bg-[var(--stage-cta-bg)] text-[var(--stage-cta-fg)]'
                              )}
                            >
                              {qty > 0 ? qty : <Plus size={18} weight="bold" />}
                            </button>
                          ) : null}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>

          {/* Stage Contact & Location Footer Card */}
          <footer id="store-footer" className="mt-9 rounded-[26px] border border-[var(--stage-text)]/14 bg-[var(--stage-deep)] p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-sm font-bold text-[var(--stage-text)]">{storeInfo.addressAr}</div>
                <div className="mt-1 flex items-center gap-2 text-xs text-[var(--stage-text)]/70">
                  <Clock size={14} />
                  <span>يومياً {storeInfo.hoursText}</span>
                  <span>·</span>
                  <span className="ltr-num font-mono">{storeInfo.phonePrimary}</span>
                </div>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--stage-card)] px-2.5 py-1 text-[11px] font-bold text-[var(--stage-text)]">
                <Star size={12} weight="fill" className="text-[var(--brand-accent)]" />
                {storeInfo.rating}
              </span>
            </div>

            <div className="mt-3.5 grid grid-cols-3 gap-2">
              <a
                href={storeInfo.mapsUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[var(--stage-text)] text-xs font-bold text-[var(--stage-bg)]"
              >
                <NavigationArrow size={14} weight="fill" />
                <span>الخريطة</span>
              </a>
              <a
                href={`tel:${storeInfo.phonePrimary}`}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-[var(--stage-text)]/18 bg-[var(--stage-card)] text-xs font-bold text-[var(--stage-text)]"
              >
                <Phone size={14} weight="bold" />
                <span>اتصال</span>
              </a>
              <a
                href={toWhatsappLink(storeInfo.whatsappIntl || storeInfo.phonePrimary)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[#25B864] text-xs font-bold text-white"
              >
                <WhatsappLogo size={15} weight="fill" />
                <span>واتساب</span>
              </a>
            </div>
          </footer>
          {renderViralBadge()}
        </div>

        {/* Floating Frosted-Glass Pill Bottom Cart Bar */}
        {!cartOpen && totalItemCount > 0 && (
          <div className="fixed inset-x-0 bottom-3.5 z-40 mx-auto max-w-[448px] px-4 pb-[env(safe-area-inset-bottom)]">
            <div className="flex items-center gap-2 rounded-full border border-[var(--stage-text)]/18 bg-[var(--stage-deep)]/88 p-1.5 shadow-[0_14px_32px_rgba(0,0,0,0.48)] backdrop-blur-lg">
              <button
                type="button"
                aria-label="أعلى الصفحة"
                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[var(--stage-card)] text-[var(--stage-text)] transition-colors hover:bg-[var(--stage-card-hover)]"
              >
                <House size={20} weight="bold" />
              </button>

              <button
                type="button"
                onClick={openCartModal}
                className="flex h-12 flex-1 items-center justify-between rounded-full bg-[var(--stage-cta-bg)] px-4 text-[var(--stage-cta-fg)] transition-opacity active:opacity-90"
              >
                <div className="flex items-center gap-2">
                  <ShoppingBag size={18} weight="bold" />
                  <span className="text-sm font-extrabold">السلة</span>
                  <span className="ltr-num inline-flex h-6 min-w-[24px] items-center justify-center rounded-full bg-[var(--stage-deep)] px-1.5 font-mono text-xs font-extrabold text-[var(--stage-text)]">
                    {totalItemCount}
                  </span>
                </div>
                <span className="tabular text-sm font-black">{formatIQD(subtotal)}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  const isStageUpgradedSize = useMemo(() => {
    if (!customizingItem) return false;
    return customizeModGroups.some((grp) => {
      if (grp.id === 'meal-upgrade') return false;
      const chosenId = selectedModifiers[grp.id];
      const opt = (grp.options || []).find((o) => o.id === chosenId);
      return Boolean(opt && Number(opt.price || 0) > 0);
    });
  }, [customizingItem, customizeModGroups, selectedModifiers]);

  const isStageComboMeal = selectedModifiers['meal-upgrade'] === 'combo-meal';

  return (
    <>
      {isStage
        ? renderStageTheme()
        : isTwoGuys
        ? renderTwoGuysTheme()
        : isJoe
        ? renderJoeBurgerTheme()
        : renderCleanTheme()}

      {/* ==================== VAUL ITEM CUSTOMIZATION BOTTOM SHEET ==================== */}
      <BottomSheet
        open={Boolean(customizingItem)}
        onOpenChange={(open) => !open && setCustomizingItem(null)}
        title={customizingItem?.nameAr || ''}
        hideHeader
        tone={sheetTone}
        accentColor={themeAccent}
        styleVars={stageStyleVars}
        footer={
          customizingItem && (
            <div className="flex items-center gap-3">
              <div
                className={cn(
                  'inline-flex h-12 items-center gap-2 rounded-full border px-2',
                  isTwoGuys
                    ? 'border-[var(--stage-text,#F6EFE4)]/18 bg-[var(--stage-card,#22503F)]'
                    : isJoe
                    ? 'border-[#EAE3DE] bg-[#FAF0E8]'
                    : 'rounded-xl border-[#E7E4DE] bg-[#FAF9F7]'
                )}
              >
                <button
                  type="button"
                  aria-label="نقص"
                  onClick={() => setModalQty((q) => Math.max(1, q - 1))}
                  className={cn(
                    'grid h-8 w-8 place-items-center rounded-full',
                    isTwoGuys
                      ? 'text-[var(--stage-text,#F6EFE4)] hover:bg-[var(--stage-deep,#10291F)]'
                      : 'text-[#141413] hover:bg-black/5'
                  )}
                >
                  <Minus size={16} weight="bold" />
                </button>
                <span
                  className={cn(
                    'ltr-num min-w-[22px] text-center text-sm font-bold',
                    isTwoGuys ? 'text-[var(--stage-text,#F6EFE4)]' : 'text-[#141413]'
                  )}
                >
                  {modalQty}
                </span>
                <button
                  type="button"
                  aria-label="زيادة"
                  onClick={() => setModalQty((q) => Math.min(20, q + 1))}
                  className={cn(
                    'grid h-8 w-8 place-items-center rounded-full',
                    isTwoGuys
                      ? 'text-[var(--stage-text,#F6EFE4)] hover:bg-[var(--stage-deep,#10291F)]'
                      : 'text-[#141413] hover:bg-black/5'
                  )}
                >
                  <Plus size={16} weight="bold" />
                </button>
              </div>

              <Button
                variant="brand"
                size="lg"
                className={cn('flex-1', (isJoe || isTwoGuys) && 'rounded-full')}
                onClick={() => {
                  addToCart(
                    customizingItem,
                    selectedAddonIds,
                    modalQty,
                    selectedModifiers,
                    selectedRemovals,
                    editingCartKey
                  );
                  const wasEdit = Boolean(editingCartKey);
                  setCustomizingItem(null);
                  setEditingCartKey(null);
                  toast.success(wasEdit ? `تم تحديث ${customizingItem.nameAr}` : `تمت إضافة ${customizingItem.nameAr}`);
                }}
              >
                <span>{editingCartKey ? 'حفظ التعديل' : isTwoGuys ? 'ضيف للسلة' : 'إضافة للسلة'}</span>
                <span className="tabular">· {formatIQD(customizeTotal)}</span>
              </Button>
            </div>
          )
        }
      >
        {customizingItem && (
          <div className="-mx-4 -mt-4">
            {isStage ? (
              /* Interactive Live 3D Cutout Stage Customizer (Scales on Triple + Pops in Fries & Drink on Combo Meal) */
              (() => {
                const custVis = getStageVisual(customizingItem);
                return (
                  <div
                    style={{
                      background: `linear-gradient(to bottom, var(--stage-deep), var(--stage-bg))`,
                    }}
                    className="relative overflow-hidden px-4 pt-5 pb-4"
                  >
                    <button
                      type="button"
                      aria-label="إغلاق"
                      onClick={() => setCustomizingItem(null)}
                      className="absolute top-3 left-3 z-20 grid h-9 w-9 place-items-center rounded-full bg-[var(--stage-deep)]/90 text-[var(--stage-text)] ring-1 ring-[var(--stage-text)]/18"
                    >
                      <X size={18} weight="bold" />
                    </button>

                    <div className="flex min-h-[26px] items-center justify-center gap-1.5 pb-1">
                      {isStageUpgradedSize && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--stage-badge-bg)] px-2.5 py-0.5 text-[10.5px] font-extrabold text-[var(--stage-badge-fg)] shadow-xs">
                          <Flame size={12} weight="fill" />
                          <span>حجم مضاعف</span>
                        </span>
                      )}
                      {isStageComboMeal && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--stage-text)] px-2.5 py-0.5 text-[10.5px] font-extrabold text-[var(--stage-bg)] shadow-xs">
                          <span>+ فنكر ومشروب بارد</span>
                        </span>
                      )}
                    </div>

                    <div className="relative mx-auto flex h-[186px] max-w-[330px] items-end justify-center">
                      {/* Stage Warm Backlight */}
                      <span
                        className="pointer-events-none absolute inset-x-0 bottom-4 mx-auto h-40 w-40 rounded-full"
                        style={{
                          background:
                            'radial-gradient(circle, rgba(246,239,228,0.16) 0%, rgba(230,98,77,0.08) 45%, transparent 74%)',
                        }}
                      />

                      {/* Combo Sidekick 1: Crispy Fries Cutout (Right side behind burger) */}
                      <div
                        data-stage-sidekick="fries"
                        className={cn(
                          'pointer-events-none absolute right-2 bottom-2 z-0 flex h-[112px] w-[112px] items-end justify-center transition-all duration-300 ease-out',
                          isStageComboMeal
                            ? 'translate-x-0 scale-100 opacity-100'
                            : 'translate-x-6 scale-75 opacity-0'
                        )}
                      >
                        <span className="absolute bottom-0.5 h-3 w-[68%] rounded-full bg-black/55 blur-[6px]" />
                        <img
                          src={stageFriesCutout}
                          alt="فنكر الوجبة"
                          className="stage-cutout-shadow relative z-10 h-[108px] w-[108px] object-contain object-bottom"
                        />
                      </div>

                      {/* Combo Sidekick 2: Chilled Drink Cutout (Left side behind burger) */}
                      <div
                        data-stage-sidekick="drink"
                        className={cn(
                          'pointer-events-none absolute left-3 bottom-2 z-0 flex h-[126px] w-[104px] items-end justify-center transition-all duration-300 ease-out',
                          isStageComboMeal
                            ? 'translate-x-0 scale-100 opacity-100'
                            : '-translate-x-6 scale-75 opacity-0'
                        )}
                      >
                        <span className="absolute bottom-0.5 h-3 w-[60%] rounded-full bg-black/55 blur-[6px]" />
                        <img
                          src={stageDrinkCutout}
                          alt="مشروب الوجبة"
                          className="stage-cutout-shadow relative z-10 h-[122px] w-[100px] object-contain object-bottom"
                        />
                      </div>

                      {/* Main Dish Cutout (Scales up smoothly when Triple / Double Fillet selected) */}
                      <div className="relative z-10 flex h-[168px] w-[168px] items-end justify-center">
                        <span
                          className={cn(
                            'pointer-events-none absolute bottom-1 left-1/2 h-4 -translate-x-1/2 rounded-full bg-black/70 blur-[7px] transition-all duration-300',
                            isStageUpgradedSize ? 'w-[78%]' : 'w-[66%]'
                          )}
                        />
                        {custVis.isCutout ? (
                          <img
                            src={custVis.src}
                            alt={customizingItem.nameAr}
                            className={cn(
                              'stage-cutout-shadow pointer-events-none relative z-10 h-[162px] w-[162px] select-none object-contain object-bottom transition-transform duration-300 ease-out',
                              isStageUpgradedSize ? '-translate-y-1.5 scale-[1.10]' : 'scale-100'
                            )}
                          />
                        ) : (
                          <div className="relative z-10 h-[142px] w-[142px] overflow-hidden rounded-2xl shadow-xl ring-1 ring-[#F6EFE4]/15">
                            <img
                              src={custVis.src}
                              alt={customizingItem.nameAr}
                              className="h-full w-full object-cover"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })()
            ) : (
              <div
                className={cn(
                  'relative h-52 w-full',
                  isTwoGuys ? 'bg-[#10291F]' : 'bg-[#F1EFEA]'
                )}
              >
                <img
                  src={customizingItem.image}
                  alt={customizingItem.nameAr}
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  aria-label="إغلاق"
                  onClick={() => setCustomizingItem(null)}
                  className={cn(
                    'absolute top-3 left-3 grid h-9 w-9 place-items-center rounded-full shadow-sm',
                    isTwoGuys
                      ? 'bg-[#10291F]/90 text-[#F6EFE4]'
                      : 'bg-white/95 text-[#141413]'
                  )}
                >
                  <X size={18} weight="bold" />
                </button>
              </div>
            )}

            <div className="px-4 pt-4 pb-2 space-y-5">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3
                      className={cn(
                        'm-0 text-lg font-extrabold',
                        isTwoGuys ? 'text-[#F6EFE4]' : isJoe ? 'text-[#1A0E0C]' : 'text-[#141413]'
                      )}
                    >
                      {customizingItem.nameAr}
                    </h3>
                    {customizingItem.nameEn && (
                      <div
                        className={cn(
                          'mt-0.5 text-[11px] font-semibold tracking-wider uppercase',
                          isTwoGuys ? 'text-[#F6EFE4]/55' : 'text-[#8E8980]'
                        )}
                      >
                        {customizingItem.nameEn}
                      </div>
                    )}
                  </div>
                  <span
                    className={cn(
                      'tabular shrink-0 text-base font-extrabold',
                      isJoe
                        ? 'text-[var(--brand-accent)]'
                        : isTwoGuys
                        ? 'text-[#F6EFE4]'
                        : 'text-[#141413]'
                    )}
                  >
                    {formatIQD(customizingItem.price)}
                  </span>
                </div>
                <p
                  className={cn(
                    'mt-1.5 text-[13px] leading-relaxed',
                    isTwoGuys ? 'text-[#F6EFE4]/70' : isJoe ? 'text-[#6E605B]' : 'text-[#625E58]'
                  )}
                >
                  {customizingItem.description}
                </p>
              </div>

              {/* Structured Radio Modifier Groups (Size / Meal Upgrade) */}
              {customizeModGroups.map((grp) => (
                <div key={grp.id}>
                  <div className="mb-2 flex items-center justify-between">
                    <span
                      className={cn(
                        'text-xs font-extrabold',
                        isTwoGuys ? 'text-[#F6EFE4]/85' : 'text-[#141413]'
                      )}
                    >
                      {grp.nameAr}
                    </span>
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 text-[10px] font-bold',
                        isTwoGuys
                          ? 'bg-[var(--stage-card,#22503F)] text-[var(--stage-text,#F6EFE4)]/85'
                          : isJoe
                          ? 'bg-[#FFE6D2] text-[var(--brand-accent)]'
                          : 'bg-[#F1EFEA] text-[#625E58]'
                      )}
                    >
                      اختر واحد
                    </span>
                  </div>
                  <div
                    className={cn(
                      'divide-y rounded-2xl border',
                      isTwoGuys
                        ? 'divide-[var(--stage-text,#F6EFE4)]/12 border-[var(--stage-text,#F6EFE4)]/14 bg-[var(--stage-card,#22503F)]'
                        : isJoe
                        ? 'divide-[#EAE3DE] border-[#EAE3DE] bg-white'
                        : 'divide-[#ECEAE4] border-[#ECEAE4] bg-white'
                    )}
                  >
                    {(grp.options || []).map((opt) => {
                      const active = selectedModifiers[grp.id] === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            setSelectedModifiers((prev) => ({ ...prev, [grp.id]: opt.id }))
                          }
                          className="flex w-full items-center justify-between gap-3 px-3.5 py-3 text-right"
                        >
                          <div className="flex items-center gap-3">
                            <span
                              className={cn(
                                'grid h-5 w-5 place-items-center rounded-full border-2 transition-colors',
                                active
                                  ? 'border-[var(--brand-accent)]'
                                  : isTwoGuys
                                  ? 'border-[#F6EFE4]/35'
                                  : 'border-[#CFCBC3]'
                              )}
                            >
                              {active && (
                                <span className="h-2.5 w-2.5 rounded-full bg-[var(--brand-accent)]" />
                              )}
                            </span>
                            <span
                              className={cn(
                                'text-[13.5px] font-semibold',
                                isTwoGuys ? 'text-[#F6EFE4]' : 'text-[#141413]'
                              )}
                            >
                              {opt.nameAr}
                            </span>
                          </div>
                          <span
                            className={cn(
                              'tabular text-xs font-bold',
                              opt.price > 0
                                ? isTwoGuys
                                  ? 'text-[#F6EFE4]'
                                  : 'text-[var(--brand-accent)]'
                                : isTwoGuys
                                ? 'text-[#F6EFE4]/55'
                                : 'text-[#8E8980]'
                            )}
                          >
                            {opt.price > 0 ? `+${formatIQD(opt.price)}` : 'مشمول'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}

              {/* Free Ingredient Removal Chips */}
              {customizeRemovalsList.length > 0 && (
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <span
                      className={cn(
                        'text-xs font-extrabold',
                        isTwoGuys ? 'text-[#F6EFE4]/85' : 'text-[#141413]'
                      )}
                    >
                      إزالة مكونات
                    </span>
                    <span
                      className={cn(
                        'text-[11px] font-semibold',
                        isTwoGuys ? 'text-[#F6EFE4]/60' : 'text-[#8E8980]'
                      )}
                    >
                      اختياري · مجاناً
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {customizeRemovalsList.map((rem) => {
                      const active = selectedRemovals.includes(rem);
                      return (
                        <button
                          key={rem}
                          type="button"
                          onClick={() => toggleRemoval(rem)}
                          className={cn(
                            'inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-bold transition-colors',
                            active
                              ? 'border-[var(--stage-cta-bg,var(--brand-accent))] bg-[var(--stage-cta-bg,var(--brand-accent))] text-[var(--stage-cta-fg,#FFFFFF)]'
                              : isTwoGuys
                              ? 'border-[var(--stage-text,#F6EFE4)]/20 bg-[var(--stage-card,#22503F)] text-[var(--stage-text,#F6EFE4)]/90'
                              : isJoe
                              ? 'border-[#EAE3DE] bg-white text-[#6E605B]'
                              : 'border-[#E7E4DE] bg-[#FAF9F7] text-[#625E58]'
                          )}
                        >
                          {active && <X size={12} weight="bold" />}
                          <span>{rem}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Optional Extras & Sauces */}
              {customizeAddonsList.length > 0 && (
                <div>
                  <div
                    className={cn(
                      'mb-2 text-xs font-extrabold',
                      isTwoGuys ? 'text-[#F6EFE4]/85' : 'text-[#141413]'
                    )}
                  >
                    إضافات وصوصات
                  </div>
                  <div
                    className={cn(
                      'divide-y rounded-2xl border',
                      isTwoGuys
                        ? 'divide-[var(--stage-text,#F6EFE4)]/12 border-[var(--stage-text,#F6EFE4)]/14 bg-[var(--stage-card,#22503F)]'
                        : isJoe
                        ? 'divide-[#EAE3DE] border-[#EAE3DE] bg-white'
                        : 'divide-[#ECEAE4] border-[#ECEAE4] bg-white'
                    )}
                  >
                    {customizeAddonsList.map((addon) => {
                      const checked = selectedAddonIds.includes(addon.id);
                      return (
                        <button
                          key={addon.id}
                          type="button"
                          onClick={() => toggleAddon(addon.id)}
                          className={cn(
                            'flex w-full items-center justify-between gap-3 px-3.5 py-3 text-right transition-colors',
                            isTwoGuys ? 'active:bg-[var(--stage-card-hover,#285A48)]' : 'active:bg-[#FAF9F7]'
                          )}
                        >
                          <div className="flex items-center gap-3">
                            <span
                              className={cn(
                                'grid h-5 w-5 place-items-center rounded-md border transition-colors',
                                checked
                                  ? 'border-[var(--stage-cta-bg,var(--brand-accent))] bg-[var(--stage-cta-bg,var(--brand-accent))] text-[var(--stage-cta-fg,#FFFFFF)]'
                                  : isTwoGuys
                                  ? 'border-[var(--stage-text,#F6EFE4)]/30 bg-[var(--stage-deep,#10291F)]'
                                  : 'border-[#CFCBC3] bg-white'
                              )}
                            >
                              {checked && <Check size={13} weight="bold" />}
                            </span>
                            <span
                              className={cn(
                                'text-[13.5px] font-medium',
                                isTwoGuys ? 'text-[#F6EFE4]' : 'text-[#141413]'
                              )}
                            >
                              {addon.nameAr}
                            </span>
                          </div>
                          <span
                            className={cn(
                              'tabular text-xs font-semibold',
                              isTwoGuys ? 'text-[#F6EFE4]/75' : 'text-[#625E58]'
                            )}
                          >
                            +{formatIQD(addon.price)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </BottomSheet>

      {/* ==================== VAUL CHECKOUT BOTTOM SHEET ==================== */}
      <BottomSheet
        open={cartOpen}
        onOpenChange={setCartOpen}
        title={isTwoGuys ? 'سلتك والطلب' : 'سلة الطلبات'}
        tone={sheetTone}
        accentColor={themeAccent}
        styleVars={stageStyleVars}
        footer={
          cartItemsEnriched.length > 0 && (
            <Button
              type="submit"
              form="maazab-checkout"
              variant="brand"
              size="lg"
              className={cn('w-full', (isJoe || isTwoGuys) && 'rounded-full')}
              disabled={submitting || !settings.isOpen || isSuspendedOrExpired}
            >
              {submitting ? 'جاري إرسال الطلب...' : `تأكيد الطلب · ${formatIQD(grandTotal)}`}
            </Button>
          )
        }
      >
        <form id="maazab-checkout" onSubmit={handleSubmitOrder} className="space-y-4">
          {/* Free Delivery Progress Bar */}
          {effectiveFulfillment === 'delivery' && settings.freeDeliveryThreshold > 0 && (
            <div
              className={cn(
                'rounded-2xl px-3.5 py-2.5 text-xs font-bold',
                freeDeliveryRemaining === 0
                  ? isTwoGuys
                    ? 'bg-[#25B864]/20 text-[#86EFAC]'
                    : 'bg-[#EEFBF3] text-[#15803D]'
                  : isTwoGuys
                  ? 'bg-[var(--stage-card,#22503F)] text-[var(--stage-text,#F6EFE4)]'
                  : isJoe
                  ? 'bg-[#FFE6D2] text-[#1A0E0C]'
                  : 'bg-[#FAF9F7] border border-[#ECEAE4] text-[#141413]'
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span>
                  {loyaltyFreeDelivery
                    ? '🎁 توصيلك مجاني بمكافأة الولاء!'
                    : promoFreeDelivery
                    ? '🎉 توصيلك مجاني بكود الخصم!'
                    : freeDeliveryRemaining === 0
                    ? '🎉 مبروك! حصلت على توصيل مجاني'
                    : `باقي ${formatIQD(freeDeliveryRemaining)} للتوصيل المجاني`}
                </span>
                <span className="tabular opacity-75">{freeDeliveryPct}%</span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-black/10">
                <div
                  className="h-full rounded-full bg-[var(--brand-accent)] transition-all duration-300"
                  style={{ width: `${freeDeliveryPct}%` }}
                />
              </div>
            </div>
          )}

          {/* Cart Items */}
          <div
            className={cn(
              'divide-y',
              panelCls,
              isTwoGuys
                ? 'divide-[#F6EFE4]/10'
                : isJoe
                ? 'divide-[#EAE3DE]'
                : 'divide-[#ECEAE4]'
            )}
          >
            {cartItemsEnriched.map((entry) => (
              <div key={entry.key} className="flex items-center justify-between gap-3 px-3.5 py-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={cn(
                        'text-[13.5px] font-bold',
                        isTwoGuys ? 'text-[#F6EFE4]' : 'text-[#141413]',
                        !entry.item.available && 'line-through opacity-60'
                      )}
                    >
                      {entry.item.nameAr}
                    </span>
                    {!entry.item.available && (
                      <span
                        className={cn(
                          'rounded-md px-1.5 py-0.5 text-[10px] font-extrabold',
                          isTwoGuys ? 'bg-black/30 text-[#FCA5A5]' : 'bg-[#FDF2F1] text-[#C8281D]'
                        )}
                      >
                        نفذ حالياً
                      </span>
                    )}
                  </div>
                  {entry.chosenModifiers.length > 0 && (
                    <div
                      className={cn(
                        'mt-0.5 text-[11px] font-semibold',
                        isTwoGuys ? 'text-[#F6EFE4]/80' : 'text-[#141413]/75'
                      )}
                    >
                      {entry.chosenModifiers.map((m) => m.nameAr).join(' · ')}
                    </div>
                  )}
                  {entry.chosenAddons.length > 0 && (
                    <div
                      className={cn(
                        'mt-0.5 text-[11px]',
                        isTwoGuys ? 'text-[#F6EFE4]/65' : 'text-[#625E58]'
                      )}
                    >
                      + {entry.chosenAddons.map((a) => a.nameAr).join('، ')}
                    </div>
                  )}
                  {entry.removals.length > 0 && (
                    <div
                      className={cn(
                        'mt-0.5 text-[11px] font-semibold',
                        isTwoGuys ? 'text-[#FCA5A5]' : 'text-[#C8281D]'
                      )}
                    >
                      {entry.removals.join(' · ')}
                    </div>
                  )}
                  <div className="mt-1 flex items-center gap-2.5">
                    <span className="tabular text-xs font-bold text-[var(--brand-accent)]">
                      {formatIQD(entry.lineTotal)}
                    </span>
                    {entry.isCustomBurger ? (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingBuilderEntry(entry);
                          setBuilderOpen(true);
                        }}
                        className={cn(
                          'inline-flex items-center gap-1 text-[11px] font-bold underline underline-offset-2 opacity-85 hover:opacity-100',
                          isTwoGuys ? 'text-[#FFB020]' : 'text-[#C8281D]'
                        )}
                      >
                        <PencilSimple size={12} weight="bold" />
                        <span>تعديل التصميم</span>
                      </button>
                    ) : entry.isCustomPizza ? (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingPizzaEntry(entry);
                          setPizzaBuilderOpen(true);
                        }}
                        className={cn(
                          'inline-flex items-center gap-1 text-[11px] font-bold underline underline-offset-2 opacity-85 hover:opacity-100',
                          isTwoGuys ? 'text-[#FFB020]' : 'text-[#C8281D]'
                        )}
                      >
                        <PencilSimple size={12} weight="bold" />
                        <span>تعديل التصميم</span>
                      </button>
                    ) : entry.isCustomTray ? (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTrayEntry(entry);
                          setTrayBuilderOpen(true);
                        }}
                        className={cn(
                          'inline-flex items-center gap-1 text-[11px] font-bold underline underline-offset-2 opacity-85 hover:opacity-100',
                          isTwoGuys ? 'text-[#FFB020]' : 'text-[#D41B2C]'
                        )}
                      >
                        <PencilSimple size={12} weight="bold" />
                        <span>تعديل الصينية</span>
                      </button>
                    ) : entry.item.available &&
                      (getModifierGroupsForItem(entry.item).length > 0 ||
                        getAddonsForItem(entry.item).length > 0 ||
                        entry.item.removableIngredients?.length > 0) ? (
                      <button
                        type="button"
                        onClick={() => openCustomizeSheet(entry.item, entry)}
                        className={cn(
                          'inline-flex items-center gap-1 text-[11px] font-bold underline underline-offset-2 opacity-80 hover:opacity-100',
                          isTwoGuys ? 'text-[var(--stage-text,#F6EFE4)]' : 'text-[#625E58]'
                        )}
                      >
                        <PencilSimple size={12} weight="bold" />
                        <span>تعديل</span>
                      </button>
                    ) : null}
                  </div>
                </div>

                <div
                  className={cn(
                    'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-1',
                    isTwoGuys
                      ? 'border-[var(--stage-text,#F6EFE4)]/18 bg-[var(--stage-card,#22503F)]'
                      : 'rounded-xl border-[#E7E4DE] bg-white'
                  )}
                >
                  <button
                    type="button"
                    onClick={() => updateCartQty(entry.key, -1)}
                    className={cn(
                      'grid h-6 w-6 place-items-center rounded-full',
                      isTwoGuys
                        ? 'text-[var(--stage-text,#F6EFE4)] hover:bg-[var(--stage-deep,#10291F)]'
                        : 'text-[#141413] hover:bg-[#F1EFEA]'
                    )}
                  >
                    <Minus size={13} weight="bold" />
                  </button>
                  <span className="ltr-num min-w-[16px] text-center text-xs font-bold">
                    {entry.quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => updateCartQty(entry.key, 1)}
                    className={cn(
                      'grid h-6 w-6 place-items-center rounded-full',
                      isTwoGuys
                        ? 'text-[var(--stage-text,#F6EFE4)] hover:bg-[var(--stage-deep,#10291F)]'
                        : 'text-[#141413] hover:bg-[#F1EFEA]'
                    )}
                  >
                    <Plus size={13} weight="bold" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Cart Cross-Sell Shelf ("كمّل وجبتك") */}
          {crossSellItems.length > 0 && (
            <div>
              <div className={labelCls}>كمّل وجبتك بمشروب أو صوص</div>
              <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
                {crossSellItems.map((cs) => (
                  <div
                    key={`cs-${cs.id}`}
                    className={cn(
                      'flex w-[148px] shrink-0 items-center gap-2 rounded-2xl border p-2',
                      isTwoGuys
                        ? 'border-[var(--stage-text,#F6EFE4)]/18 bg-[var(--stage-card,#22503F)]'
                        : isJoe
                        ? 'border-[#EAE3DE] bg-white'
                        : 'border-[#E7E4DE] bg-white'
                    )}
                  >
                    <img
                      src={cs.image}
                      alt={cs.nameAr}
                      className="h-11 w-11 shrink-0 rounded-xl object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <div
                        className={cn(
                          'truncate text-[11.5px] font-bold',
                          isTwoGuys ? 'text-[var(--stage-text,#F6EFE4)]' : 'text-[#141413]'
                        )}
                      >
                        {cs.nameAr}
                      </div>
                      <div className="mt-1 flex items-center justify-between gap-1">
                        <span className="tabular text-[11px] font-bold text-[var(--brand-accent)]">
                          {formatIQD(cs.price)}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            addToCart(cs, [], 1);
                            toast.success(`أضيف ${cs.nameAr}`);
                          }}
                          className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[var(--stage-cta-bg,var(--brand-accent))] text-[var(--stage-cta-fg,#FFFFFF)]"
                          aria-label={`إضافة ${cs.nameAr}`}
                        >
                          <Plus size={12} weight="bold" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Fulfillment Mode */}
          <Tabs value={effectiveFulfillment} onValueChange={setFulfillmentType}>
            <TabsList tone={sheetTone}>
              <TabsTrigger value="delivery" tone={sheetTone} disabled={!settings.deliveryEnabled}>
                <Moped size={15} weight="bold" />
                <span>توصيل</span>
              </TabsTrigger>
              <TabsTrigger value="pickup" tone={sheetTone} disabled={!settings.pickupEnabled}>
                <Storefront size={15} weight="bold" />
                <span>استلام من الفرع</span>
              </TabsTrigger>
            </TabsList>
          </Tabs>

          {/* Name & Phone */}
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className={labelCls}>الاسم *</label>
                <input
                  required
                  placeholder="اسمك الكامل"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>رقم الموبايل *</label>
                <input
                  required
                  inputMode="tel"
                  placeholder="077..."
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className={cn('ltr-num font-mono', inputCls)}
                />
              </div>
            </div>

            {/* Visual Zero-Password Loyalty Stamp Card */}
            {features.loyalty && (
              <LoyaltyStampCard
                loyaltyStatus={loyaltyStatus}
                settings={settings}
                storeInfo={storeInfo}
                menu={menu}
                tone={sheetTone}
                compact
              />
            )}
          </div>

          {/* Delivery Location vs Pickup */}
          {effectiveFulfillment === 'delivery' ? (
            <div className={cn('space-y-2.5 p-3.5', panelCls)}>
              <label className={labelCls}>
                {isJoe ? 'وين نوصل طلبك؟ (بغداد)' : 'عنوان التوصيل (بغداد)'}
              </label>

              {features.mapPicker ? (
                <Suspense
                  fallback={
                    <div className="py-3 text-center text-xs opacity-70">
                      جاري تجهيز خريطة بغداد...
                    </div>
                  }
                >
                  <BaghdadLocationPicker
                    tenantSlug={tenantSlug}
                    deliveryArea={deliveryArea}
                    onChangeArea={setDeliveryArea}
                    gpsLocation={gpsLocation}
                    onChangeGps={setGpsLocation}
                    onSuggestLandmark={(street) => {
                      if (street) setDeliveryLandmark((prev) => (prev.trim() ? prev : street));
                    }}
                    baghdadAreas={baghdadAreas}
                    deliveryEstimate={deliveryEstimate}
                    tone={sheetTone}
                    accentColor={isStage ? stagePalette.bg : themeAccent}
                  />
                </Suspense>
              ) : (
                <>
                  <div className="grid grid-cols-3 gap-1.5">
                    {FALLBACK_AREAS.map((area) => (
                      <button
                        key={area}
                        type="button"
                        onClick={() => setDeliveryArea(area)}
                        className={chipBtnCls(deliveryArea === area)}
                      >
                        {area}
                      </button>
                    ))}
                  </div>
                  <input
                    required
                    placeholder="أو اكتب اسم المنطقة..."
                    value={deliveryArea}
                    onChange={(e) => setDeliveryArea(e.target.value)}
                    className={inputCls}
                  />
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <Button
                      type="button"
                      variant={isTwoGuys ? 'forestOutline' : 'outline'}
                      size="sm"
                      onClick={handleSimpleGps}
                    >
                      <NavigationArrow
                        size={14}
                        weight="fill"
                        className="text-[var(--brand-accent)]"
                      />
                      <span>{gpsLocation ? 'تحديث موقع GPS' : 'إرفاق موقعي GPS'}</span>
                    </Button>
                    {gpsStatus && (
                      <span className="text-xs font-semibold text-[#15803D]">{gpsStatus}</span>
                    )}
                  </div>
                  {gpsError && (
                    <div className="text-[11px] font-semibold text-[#C8281D]">{gpsError}</div>
                  )}
                </>
              )}

              <input
                placeholder="أقرب نقطة دالة / زقاق ودار"
                value={deliveryLandmark}
                onChange={(e) => setDeliveryLandmark(e.target.value)}
                className={inputCls}
              />

              {branches.length > 1 && deliveryEstimate?.branch && (
                <div className="text-[11px] font-semibold opacity-75">
                  سيُجهّز الطلب من أقرب فرع: <strong>{deliveryEstimate.branch.nameAr}</strong>
                </div>
              )}
            </div>
          ) : (
            <div className={cn('space-y-3 p-3.5', panelCls)}>
              {activeBranches.length > 1 && (
                <div>
                  <label className={labelCls}>اختر فرع الاستلام *</label>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {activeBranches.map((br) => {
                      const active = pickupBranchId === br.id;
                      return (
                        <button
                          key={br.id}
                          type="button"
                          onClick={() => setPickupBranchId(br.id)}
                          className={cn(
                            'flex items-start justify-between gap-2 rounded-xl border p-2.5 text-right transition-colors',
                            isTwoGuys
                              ? active
                                ? 'border-[var(--stage-text,#F6EFE4)] bg-[var(--stage-text,#F6EFE4)] text-[var(--stage-bg,#193F32)]'
                                : 'border-[var(--stage-text,#F6EFE4)]/20 bg-[var(--stage-card,#22503F)] text-[var(--stage-text,#F6EFE4)]'
                              : isJoe
                              ? active
                                ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)] text-white'
                                : 'border-[#EAE3DE] bg-white text-[#1A0E0C]'
                              : active
                              ? 'border-[#141413] bg-[#141413] text-white'
                              : 'border-[#E7E4DE] bg-white text-[#141413]'
                          )}
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold">{br.nameAr}</div>
                            {br.addressAr && (
                              <div className="mt-0.5 truncate text-[10.5px] opacity-75">
                                {br.addressAr}
                              </div>
                            )}
                          </div>
                          {active && <Check size={15} weight="bold" className="mt-0.5 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <label className={labelCls}>وقت الاستلام</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {PICKUP_SLOTS.map((slot) => (
                    <button
                      key={slot.id}
                      type="button"
                      onClick={() => setPickupSlot(slot.id)}
                      className={chipBtnCls(pickupSlot === slot.id)}
                    >
                      {slot.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPickupStyle('counter')}
                  className={cn(
                    'flex h-10 items-center justify-center gap-1.5',
                    chipBtnCls(pickupStyle === 'counter')
                  )}
                >
                  <Storefront size={15} weight="bold" />
                  <span>من الفرع</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPickupStyle('curbside')}
                  className={cn(
                    'flex h-10 items-center justify-center gap-1.5',
                    chipBtnCls(pickupStyle === 'curbside')
                  )}
                >
                  <Car size={15} weight="bold" />
                  <span>توصيل للسيارة</span>
                </button>
              </div>

              {pickupStyle === 'curbside' && (
                <input
                  placeholder="نوع ولون السيارة"
                  value={carDetails}
                  onChange={(e) => setCarDetails(e.target.value)}
                  className={inputCls}
                />
              )}
            </div>
          )}

          {/* Promo Code Box */}
          {features.promoCodes && (
            <div className={cn('p-3', panelCls)}>
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Tag
                    size={15}
                    className={cn(
                      'pointer-events-none absolute top-1/2 right-3 -translate-y-1/2',
                      isTwoGuys ? 'text-[#F6EFE4]/50' : 'text-[#8E8980]'
                    )}
                  />
                  <input
                    placeholder="عندك كود خصم؟ (مثلاً JAMR15)"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                    className={cn(inputCls, 'h-10 pr-9 font-mono text-xs uppercase')}
                  />
                </div>
                {appliedPromo ? (
                  <Button
                    type="button"
                    variant={isTwoGuys ? 'forestOutline' : 'outline'}
                    size="sm"
                    onClick={() => {
                      setAppliedPromo(null);
                      setPromoInput('');
                      setPromoError('');
                    }}
                  >
                    إزالة
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant={isTwoGuys ? 'forestPrimary' : 'primary'}
                    size="sm"
                    disabled={applyingPromo || !promoInput.trim()}
                    onClick={handleApplyPromo}
                  >
                    {applyingPromo ? '...' : 'تطبيق'}
                  </Button>
                )}
              </div>
              {appliedPromo && (
                <div
                  className={cn(
                    'mt-1.5 text-[11.5px] font-bold',
                    isTwoGuys ? 'text-[#86EFAC]' : 'text-[#15803D]'
                  )}
                >
                  ✓ {appliedPromo.promo?.labelAr || appliedPromo.messageAr}
                </div>
              )}
              {promoError && (
                <div
                  className={cn(
                    'mt-1.5 text-[11.5px] font-semibold',
                    isTwoGuys ? 'text-[#FCA5A5]' : 'text-[#C8281D]'
                  )}
                >
                  {promoError}
                </div>
              )}
            </div>
          )}

          {/* Payment */}
          <div>
            <label className={labelCls}>طريقة الدفع</label>
            <div className="grid grid-cols-3 gap-2">
              {PAYMENT_OPTIONS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPaymentMethod(p.id)}
                  className={cn('h-10', chipBtnCls(paymentMethod === p.id))}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <input
            placeholder="ملاحظة للمطبخ (اختياري)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className={inputCls}
          />

          {/* Totals */}
          <div className={cn('space-y-1.5 p-3.5 text-xs', panelCls)}>
            <div
              className={cn(
                'flex justify-between',
                isTwoGuys ? 'text-[#F6EFE4]/70' : 'text-[#625E58]'
              )}
            >
              <span>المجموع الفرعي</span>
              <span className="tabular font-semibold">{formatIQD(subtotal)}</span>
            </div>
            {effectiveDiscount > 0 && (
              <div
                className={cn(
                  'flex justify-between font-semibold',
                  isTwoGuys ? 'text-[#86EFAC]' : 'text-[#15803D]'
                )}
              >
                <span>خصم ({appliedPromo?.promo?.code})</span>
                <span className="tabular">-{formatIQD(effectiveDiscount)}</span>
              </div>
            )}
            {loyaltyFixedDiscount > 0 && (
              <div
                className={cn(
                  'flex justify-between font-bold',
                  isTwoGuys ? 'text-[#86EFAC]' : 'text-[#15803D]'
                )}
              >
                <span>🎁 خصم بطاقة الولاء</span>
                <span className="tabular">-{formatIQD(loyaltyFixedDiscount)}</span>
              </div>
            )}
            {loyaltyFreeItem && (
              <div
                className={cn(
                  'flex justify-between font-bold',
                  isTwoGuys ? 'text-[#86EFAC]' : 'text-[#15803D]'
                )}
              >
                <span>🎁 هدية الولاء: 1× {loyaltyFreeItem.nameAr}</span>
                <span>مجاناً</span>
              </div>
            )}
            <div
              className={cn(
                'flex justify-between',
                isTwoGuys ? 'text-[#F6EFE4]/70' : 'text-[#625E58]'
              )}
            >
              <span>
                التوصيل
                {deliveryEstimate?.distanceKm !== null && effectiveFulfillment === 'delivery'
                  ? ` (${deliveryEstimate.distanceKm} كم)`
                  : ''}
              </span>
              <span
                className={cn(
                  'tabular font-semibold',
                  deliveryFee === 0 && (isTwoGuys ? 'text-[#86EFAC]' : 'text-[#15803D]')
                )}
              >
                {deliveryFee === 0 ? 'مجاني' : formatIQD(deliveryFee)}
              </span>
            </div>
            <div
              className={cn(
                'flex justify-between border-t pt-2 text-sm font-extrabold',
                isTwoGuys
                  ? 'border-[#F6EFE4]/15 text-[#F6EFE4]'
                  : 'border-[#E7E4DE] text-[#141413]'
              )}
            >
              <span>الإجمالي</span>
              <span className="tabular">{formatIQD(grandTotal)}</span>
            </div>
          </div>

          {formError && (
            <div
              ref={formErrorRef}
              className="rounded-xl border border-[#FECACA] bg-[#FDF2F1] px-3 py-2.5 text-xs font-semibold text-[#C8281D]"
            >
              {formError}
            </div>
          )}
        </form>
      </BottomSheet>

      {/* ==================== VAUL LIVE ORDER TRACKER SHEET ==================== */}
      <BottomSheet
        open={trackerOpen}
        onOpenChange={setTrackerOpen}
        title="تتبع الطلب"
        tone={sheetTone}
        accentColor={themeAccent}
        styleVars={stageStyleVars}
      >
        {trackedOrder ? (
          <div className="space-y-4">
            <div className={cn('flex items-center justify-between p-3.5', panelCls)}>
              <div>
                <div
                  className={cn(
                    'text-[11px]',
                    isTwoGuys ? 'text-[#F6EFE4]/60' : 'text-[#8E8980]'
                  )}
                >
                  رقم الطلب
                </div>
                <div
                  className={cn(
                    'ltr-num font-mono text-xl font-bold',
                    isTwoGuys ? 'text-[#F6EFE4]' : 'text-[#141413]'
                  )}
                >
                  #{trackedOrder.code}
                </div>
                {trackedOrder.branchNameAr && (
                  <div className="mt-0.5 text-[11px] opacity-75">{trackedOrder.branchNameAr}</div>
                )}
              </div>
              <span
                className={cn(
                  'rounded-full border px-3 py-1 text-xs font-bold',
                  ORDER_STATUS_META[trackedOrder.status]?.badgeClass
                )}
              >
                {ORDER_STATUS_META[trackedOrder.status]?.label}
              </span>
            </div>

            {trackedOrder.status !== 'cancelled' && (
              <div className="grid grid-cols-4 gap-1.5">
                {[
                  { key: 'new', label: 'تم الاستلام' },
                  { key: 'preparing', label: 'التحضير' },
                  {
                    key: 'ready',
                    label: trackedOrder.fulfillmentType === 'delivery' ? 'بالطريق' : 'جاهز',
                  },
                  { key: 'completed', label: 'مكتمل' },
                ].map((step, idx) => {
                  const activeIdx = ORDER_STATUS_META[trackedOrder.status]?.stepIndex ?? 0;
                  const reached = idx <= activeIdx;
                  return (
                    <div key={step.key} className="space-y-1.5 text-center">
                      <div
                        className={cn(
                          'h-1.5 rounded-full transition-colors',
                          reached
                            ? 'bg-[var(--brand-accent)]'
                            : isTwoGuys
                            ? 'bg-[var(--stage-card,#22503F)]'
                            : 'bg-[#E7E4DE]'
                        )}
                      />
                      <div
                        className={cn(
                          'text-[11px] font-semibold',
                          reached
                            ? isTwoGuys
                              ? 'text-[#F6EFE4]'
                              : 'text-[#141413]'
                            : isTwoGuys
                            ? 'text-[#F6EFE4]/45'
                            : 'text-[#8E8980]'
                        )}
                      >
                        {step.label}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div
              className={cn(
                'divide-y rounded-2xl border px-3.5',
                isTwoGuys
                  ? 'divide-[var(--stage-text,#F6EFE4)]/12 border-[var(--stage-text,#F6EFE4)]/14 bg-[var(--stage-card,#22503F)]'
                  : 'divide-[#ECEAE4] border-[#ECEAE4] bg-white'
              )}
            >
              {(trackedOrder.items || []).map((it, i) => (
                <div key={i} className="flex justify-between gap-2 py-2.5 text-xs">
                  <div>
                    <span
                      className={cn('font-medium', isTwoGuys ? 'text-[#F6EFE4]' : 'text-[#141413]')}
                    >
                      <strong className="ltr-num ml-1">{it.quantity}×</strong>
                      {it.nameAr}
                    </span>
                    {it.modifiers?.length > 0 && (
                      <div
                        className={cn(
                          'mt-0.5 text-[11px]',
                          isTwoGuys ? 'text-[#F6EFE4]/75' : 'text-[#625E58]'
                        )}
                      >
                        {it.modifiers.map((m) => m.nameAr).join(' · ')}
                      </div>
                    )}
                    {it.addons?.length > 0 && (
                      <div
                        className={cn(
                          'mt-0.5 text-[11px]',
                          isTwoGuys ? 'text-[#F6EFE4]/65' : 'text-[#625E58]'
                        )}
                      >
                        + {it.addons.map((a) => a.nameAr).join('، ')}
                      </div>
                    )}
                    {it.removals?.length > 0 && (
                      <div
                        className={cn(
                          'mt-0.5 text-[11px] font-semibold',
                          isTwoGuys ? 'text-[#FCA5A5]' : 'text-[#C8281D]'
                        )}
                      >
                        {it.removals.join(' · ')}
                      </div>
                    )}
                  </div>
                  <span
                    className={cn('tabular font-bold', isTwoGuys ? 'text-[#F6EFE4]' : 'text-[#141413]')}
                  >
                    {formatIQD(it.lineTotal)}
                  </span>
                </div>
              ))}
              {trackedOrder.discountAmount > 0 && (
                <div
                  className={cn(
                    'flex justify-between py-2 text-xs font-semibold',
                    isTwoGuys ? 'text-[#86EFAC]' : 'text-[#15803D]'
                  )}
                >
                  <span>خصم ({trackedOrder.promoCode})</span>
                  <span className="tabular">-{formatIQD(trackedOrder.discountAmount)}</span>
                </div>
              )}
              {trackedOrder.loyaltyDiscountAmount > 0 && (
                <div
                  className={cn(
                    'flex justify-between py-2 text-xs font-semibold',
                    isTwoGuys ? 'text-[#86EFAC]' : 'text-[#15803D]'
                  )}
                >
                  <span>🎁 خصم بطاقة الولاء</span>
                  <span className="tabular">-{formatIQD(trackedOrder.loyaltyDiscountAmount)}</span>
                </div>
              )}
              {trackedOrder.fulfillmentType === 'delivery' && (
                <div
                  className={cn(
                    'flex justify-between py-2 text-xs font-semibold',
                    isTwoGuys ? 'text-[#F6EFE4]/75' : 'text-[#625E58]'
                  )}
                >
                  <span>التوصيل</span>
                  <span
                    className={cn(
                      'tabular',
                      Number(trackedOrder.deliveryFee || 0) === 0 &&
                        (isTwoGuys ? 'text-[#86EFAC]' : 'text-[#15803D]')
                    )}
                  >
                    {Number(trackedOrder.deliveryFee || 0) === 0
                      ? 'مجاني'
                      : formatIQD(trackedOrder.deliveryFee)}
                  </span>
                </div>
              )}
              <div className="flex justify-between py-3 text-sm font-extrabold">
                <span className={isTwoGuys ? 'text-[#F6EFE4]/70' : 'text-[#625E58]'}>
                  {PAYMENT_LABELS[trackedOrder.paymentMethod]}
                </span>
                <span className={cn('tabular', isTwoGuys ? 'text-[#F6EFE4]' : 'text-[#141413]')}>
                  {formatIQD(trackedOrder.total)}
                </span>
              </div>
            </div>

            {trackedOrder.fulfillmentType === 'pickup' &&
              features.qrPager &&
              !['completed', 'cancelled'].includes(trackedOrder.status) && (
                <a
                  href={`/s/${tenantSlug}/pager/${trackedOrder.code}`}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#141413] text-xs font-extrabold text-white"
                >
                  <BellRinging size={17} weight="fill" className="text-[#F5A623]" />
                  <span>فتح شاشة البيجر والتنبيه الصوتي الحي 🔔</span>
                </a>
              )}

            {trackedOrder?.status === 'new' && (
              <div
                className={cn(
                  'flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs',
                  isTwoGuys
                    ? 'border-[#F6EFE4]/15 bg-[#10291F] text-[#F6EFE4]/85'
                    : 'border-[#F3D2D5] bg-[#FFF5F5] text-[#6E4A4D]'
                )}
              >
                <span className="font-semibold leading-snug">
                  إلغاء مجاني متاح فقط قبل ما يبدأ المطبخ بالتحضير
                </span>
                <button
                  type="button"
                  disabled={cancellingOrder}
                  onClick={handleCustomerCancelOrder}
                  className="shrink-0 rounded-lg bg-[#D41B2C]/12 px-2.5 py-1.5 text-[11px] font-extrabold text-[#B81624] hover:bg-[#D41B2C]/20 disabled:opacity-50"
                >
                  {cancellingOrder ? 'جاري الإلغاء...' : 'إلغاء الطلب'}
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <a
                href={toWhatsappLink(
                  trackedOrder.branchWhatsappIntl || storeInfo.whatsappIntl || storeInfo.phonePrimary,
                  buildWhatsappOrderText(trackedOrder, storeInfo)
                )}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#15803D] text-xs font-bold text-white"
              >
                <WhatsappLogo size={17} weight="fill" />
                <span>نسخة واتساب</span>
              </a>
              <a
                href={`tel:${trackedOrder.branchPhone || storeInfo.phonePrimary}`}
                className={cn(
                  'inline-flex h-11 items-center justify-center gap-2 rounded-xl border text-xs font-bold',
                  isTwoGuys
                    ? 'border-[var(--stage-text,#F6EFE4)]/18 bg-[var(--stage-card,#22503F)] text-[var(--stage-text,#F6EFE4)]'
                    : 'border-[#E7E4DE] bg-white text-[#141413]'
                )}
              >
                <Phone size={16} weight="bold" />
                <span>اتصال بالمطعم</span>
              </a>
            </div>

            <div className="text-center">
              <button
                type="button"
                onClick={onClearTrackedOrder}
                className={cn(
                  'text-xs font-medium underline underline-offset-4',
                  isTwoGuys ? 'text-[#F6EFE4]/65' : 'text-[#8E8980]'
                )}
              >
                تتبع رقم طلب آخر
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleLookupSubmit} className="space-y-3">
            <div className="flex gap-2">
              <input
                placeholder="أدخل رقم الطلب (مثلاً JM-102)"
                value={lookupCodeInput}
                onChange={(e) => setLookupCodeInput(e.target.value)}
                className={cn('ltr-num flex-1 font-mono', inputCls)}
              />
              <Button type="submit" variant={isTwoGuys ? 'forestPrimary' : 'primary'}>
                بحث
              </Button>
            </div>
            {lookupError && <p className="text-xs font-semibold text-[#C8281D]">{lookupError}</p>}
          </form>
        )}
      </BottomSheet>

      {/* ==================== LAZY 360° INTERACTIVE 3D BURGER BUILDER ==================== */}
      {canUseBurgerBuilder && builderOpen && (
        <Suspense fallback={null}>
          <BurgerBuilderSheet
            open={builderOpen}
            onOpenChange={(nextOpen) => {
              setBuilderOpen(nextOpen);
              if (!nextOpen) setEditingBuilderEntry(null);
            }}
            builderConfig={burgerBuilder}
            storeInfo={storeInfo}
            tone={sheetTone}
            styleVars={stageStyleVars}
            initialSpec={editingBuilderEntry?.customBurger || null}
            initialQty={editingBuilderEntry?.quantity || 1}
            isEditing={Boolean(editingBuilderEntry)}
            onConfirm={(spec, qty) => {
              addCustomBurgerToCart(spec, qty, editingBuilderEntry?.key || null);
              setEditingBuilderEntry(null);
            }}
          />
        </Suspense>
      )}

      {/* ==================== LAZY INTERACTIVE PIZZA BUILDER ==================== */}
      {canUsePizzaBuilder && pizzaBuilderOpen && (
        <Suspense fallback={null}>
          <PizzaBuilderSheet
            open={pizzaBuilderOpen}
            onOpenChange={(nextOpen) => {
              setPizzaBuilderOpen(nextOpen);
              if (!nextOpen) setEditingPizzaEntry(null);
            }}
            pizzaConfig={pizzaBuilder}
            storeInfo={storeInfo}
            styleVars={stageStyleVars}
            initialSpec={editingPizzaEntry?.customPizza || null}
            initialQty={editingPizzaEntry?.quantity || 1}
            isEditing={Boolean(editingPizzaEntry)}
            onConfirm={(spec, qty) => {
              addCustomPizzaToCart(spec, qty, editingPizzaEntry?.key || null);
              setEditingPizzaEntry(null);
            }}
          />
        </Suspense>
      )}

      {/* ==================== LAZY INTERACTIVE CRISPY & RIZO TRAY BUILDER ==================== */}
      {canUseTrayBuilder && trayBuilderOpen && (
        <Suspense fallback={null}>
          <TrayBuilderSheet
            open={trayBuilderOpen}
            onOpenChange={(nextOpen) => {
              setTrayBuilderOpen(nextOpen);
              if (!nextOpen) setEditingTrayEntry(null);
            }}
            trayConfig={trayBuilder}
            storeInfo={storeInfo}
            styleVars={stageStyleVars}
            initialSpec={editingTrayEntry?.customTray || null}
            initialQty={editingTrayEntry?.quantity || 1}
            isEditing={Boolean(editingTrayEntry)}
            onConfirm={(spec, qty) => {
              addCustomTrayToCart(spec, qty, editingTrayEntry?.key || null);
              setEditingTrayEntry(null);
            }}
          />
        </Suspense>
      )}

      {/* ==================== FLOATING ACTIVE TRACKED ORDER PILL ==================== */}
      {trackedOrder &&
        !['completed', 'cancelled'].includes(trackedOrder.status) &&
        !trackerOpen &&
        !cartOpen && (
          <div
            className={cn(
              'fixed inset-x-0 z-30 mx-auto max-w-[448px] px-4',
              totalItemCount > 0 ? 'bottom-[78px]' : 'bottom-4 pb-[env(safe-area-inset-bottom)]'
            )}
          >
            <button
              type="button"
              onClick={() => setTrackerOpen(true)}
              className="flex w-full items-center justify-between gap-2 rounded-full border border-white/15 bg-[#141413]/95 px-4 py-2.5 text-xs font-bold text-white shadow-xl backdrop-blur-md active:scale-[0.99]"
            >
              <span className="inline-flex min-w-0 items-center gap-2">
                <span className="h-2.5 w-2.5 shrink-0 animate-pulse rounded-full bg-[#25B864]" />
                <span className="truncate">
                  طلبك <span className="ltr-num font-mono">#{trackedOrder.code}</span> ·{' '}
                  {ORDER_STATUS_META[trackedOrder.status]?.label || 'قيد المتابعة'}
                </span>
              </span>
              <span className="shrink-0 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-extrabold text-[#FFB020]">
                تتبّع الآن ←
              </span>
            </button>
          </div>
        )}
    </>
  );
}
