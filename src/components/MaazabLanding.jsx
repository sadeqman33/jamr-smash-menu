import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BellRinging,
  Car,
  CheckCircle,
  Coffee,
  Crown,
  DeviceMobile,
  DeviceTabletSpeaker,
  Flame,
  Gift,
  Lightning,
  MapTrifold,
  Megaphone,
  ShieldCheck,
  Sparkle,
  Storefront,
  WhatsappLogo,
  X,
} from '@phosphor-icons/react';
import { toast } from 'sonner';
import { cn } from '../lib/cn';
import { apiRequest, formatIQD, toWhatsappLink } from '../lib/api';
import { PizzaPhotoStage } from './PizzaPhotoStage';
import { BurgerPhotoStack } from './BurgerPhotoStack';
import { TrayPhotoStage } from './TrayPhotoStage';
import { evaluateCustomPizzaClient } from '../lib/pizzaBuilder';
import { evaluateCustomBurgerClient } from '../lib/burgerBuilder';
import { evaluateCustomTrayClient } from '../lib/trayBuilder';

const VALID_LANDING_DISHES = ['crispy', 'pizza', 'burger', 'shawarma', 'cafe'];

const HERO_TRAY_MINI_CFG = {
  comboDiscount: 1000,
  maxMains: 4,
  maxRizos: 2,
  maxFries: 2,
  maxSides: 4,
  maxDips: 6,
  maxDrinks: 4,
  chickenItems: [
    { id: 'broasted-3pc', nameAr: '٣ قطع بروستد مقرمش', price: 6500, calories: 680, hasFlavor: true, available: true },
    { id: 'tenders-3pc', nameAr: '٣ قطع ستربس كرسبي', price: 5500, calories: 460, hasFlavor: true, available: true },
    { id: 'wings-5pc', nameAr: '٥ أجنحة مقرمشة', price: 5000, calories: 440, hasFlavor: true, available: true },
    { id: 'zinger-sand', nameAr: 'ساندويتش زنجر كرسبي', price: 5500, calories: 540, hasFlavor: false, available: true },
  ],
  flavors: [
    { id: 'classic', nameAr: 'خلطة القرمشة الذهبية', shortAr: 'أصلي ذهبي', price: 0, calories: 0, available: true },
    { id: 'nashville', nameAr: 'ناشفيل حار أحمر', shortAr: 'ناشفيل حار', price: 1000, calories: 65, available: true },
    { id: 'honey-bbq', nameAr: 'باربيكيو عسل مدخن', shortAr: 'باربيكيو عسل', price: 1000, calories: 80, available: true },
  ],
  heatLevels: [
    { id: 'mild', nameAr: 'عادي بدون حرارة', shortAr: 'عادي', price: 0, available: true },
    { id: 'hot', nameAr: 'حار ناري 🔥', shortAr: 'حار ناري', price: 250, available: true },
  ],
  rizoItems: [
    { id: 'rizo-classic', nameAr: 'ريزو عراقي باربيكيو', price: 5500, calories: 620, available: true },
    { id: 'rizo-spicy', nameAr: 'ريزو ناري داينمايت', price: 6000, calories: 650, available: true },
    { id: 'rizo-cheese', nameAr: 'ريزو غرقان شيدر ذائب', price: 6250, calories: 710, available: true },
  ],
  friesItems: [
    { id: 'curly', nameAr: 'فنجر كيرلي مبهر', shortAr: 'كيرلي', price: 3000, calories: 360, available: true },
    { id: 'crinkle', nameAr: 'فنجر كرنكل ذهبي', shortAr: 'كرنكل', price: 2500, calories: 330, available: true },
  ],
  loadedToppings: [
    { id: 'cheese-melt', nameAr: 'تغريق شيدر ذائب', shortAr: 'شيدر ذائب', price: 1250, calories: 120, available: true },
    { id: 'jalapeno-bits', nameAr: 'هالبينو حار مفروم', shortAr: 'هالبينو', price: 500, calories: 15, available: true },
  ],
  sides: [
    { id: 'coleslaw', nameAr: 'علبة كول سلو كريمي', price: 1500, calories: 160, available: true },
    { id: 'garlic-toum', nameAr: 'علبة ثومية مخفوقة', price: 1000, calories: 180, available: true },
  ],
  dips: [
    { id: 'bbq-dip', nameAr: 'باربيكيو مدخن', price: 500, calories: 60, color: '#4A170D', available: true },
    { id: 'dynamite-dip', nameAr: 'داينمايت حار', price: 750, calories: 85, color: '#F26A24', available: true },
  ],
  drinks: [
    { id: 'pepsi', nameAr: 'بيبسي مثلج', price: 1250, calories: 150, available: true },
  ],
};

const HERO_PIZZA_MINI_CFG = {
  maxToppings: 8,
  extraCheesePrice: 1500,
  extraCheeseCalories: 160,
  comboPrice: 2500,
  sizes: [
    { id: 'small', code: 'S', shortAr: 'صغير S', nameAr: 'صغير S', basePrice: 8000, toppingMultiplier: 0.8, calories: 540, available: true },
    { id: 'medium', code: 'M', shortAr: 'وسط M', nameAr: 'وسط M', basePrice: 11000, toppingMultiplier: 1, calories: 760, available: true },
    { id: 'large', code: 'L', shortAr: 'كبير L', nameAr: 'كبير L', basePrice: 14000, toppingMultiplier: 1.25, calories: 1020, available: true },
  ],
  crusts: [
    { id: 'neapolitan', nameAr: 'نابوليتانا عالحطب', price: 0, calories: 0, available: true },
    { id: 'stuffed', nameAr: 'أطراف محشية جبن', price: 2000, calories: 190, available: true },
  ],
  baseSauces: [
    { id: 'marinara', nameAr: 'طماطم سان مارزانو', price: 0, calories: 45, available: true },
  ],
  toppings: [
    { id: 'pepperoni', nameAr: 'بيبروني', price: 2000, calories: 145, available: true },
    { id: 'chicken-bbq', nameAr: 'دجاج مشوي', price: 2500, calories: 165, available: true },
    { id: 'mushroom', nameAr: 'فطر', price: 1250, calories: 35, available: true },
    { id: 'olives', nameAr: 'زيتون', price: 1000, calories: 45, available: true },
    { id: 'basil', nameAr: 'ريحان', price: 500, calories: 5, available: true },
  ],
  drizzles: [
    { id: 'hot-honey', nameAr: 'عسل حار', price: 1000, calories: 85, color: '#E58E1A', available: true },
    { id: 'ranch-swirl', nameAr: 'رانش', price: 750, calories: 95, color: '#F6F4EC', available: true },
  ],
};

const HERO_BURGER_MINI_CFG = {
  basePrice: 3000,
  baseCalories: 210,
  minProteins: 1,
  maxProteins: 5,
  maxCheeses: 4,
  maxSauces: 4,
  buns: [
    { id: 'brioche', nameAr: 'بريوش بالسمسم', price: 0, calories: 210, available: true },
    { id: 'charcoal', nameAr: 'بريوش فحمي أسود', price: 750, calories: 215, available: true },
  ],
  proteins: [
    { id: 'smash-beef', nameAr: 'سماش لحم عراقي', price: 3500, calories: 280, available: true },
    { id: 'crispy-chicken', nameAr: 'دجاج كرسبي', price: 3500, calories: 290, available: true },
  ],
  cheeses: [
    { id: 'cheddar', nameAr: 'شيدر ذائب', price: 1000, calories: 85, available: true },
  ],
  toppings: [
    { id: 'lettuce', nameAr: 'خس', price: 0, calories: 10, available: true },
    { id: 'pickles', nameAr: 'مخلل', price: 0, calories: 10, available: true },
    { id: 'onion-rings', nameAr: 'حلقات بصل', price: 1000, calories: 140, available: true },
  ],
  sauces: [
    { id: 'jamr-secret', nameAr: 'صوص جَمْر', price: 750, calories: 110, color: '#E05A2B', available: true },
  ],
};

const NICHE_LANDING_PROFILES = {
  crispy: {
    id: 'crispy',
    tabLabel: '🍗 الكرسبي والريزو',
    nicheNameAr: 'مطاعم الكرسبي والبروستد والريزو',
    badge: 'مخصص لمطاعم الكرسبي والكنتاكي والريزو في العراق 🍗',
    headlineStart: 'خلّي زبائنك يصمّمون صينية الكرسبي والريزو لايف..',
    headlineAccent: 'بدون ٢٥٪ عمولة',
    headlineEnd: 'تطبيقات التوصيل.',
    lead: 'مع مَعزَب تحصل على «صمّم صينيتك» التفاعلي بصور حقيقية على صينية كرافت: بروستد، تندرز، ناشفيل حار، ريزو عراقي، فنجر غرقان شيدر، وخصم كومبو تلقائي يرفع قيمة الفاتورة فوراً.',
    demoCta: '🍗 جرّب صينية ومختبر «قرمشة وريزو» لايف',
    avgOrderIQD: 16500,
    defaultDailyOrders: 40,
  },
  pizza: {
    id: 'pizza',
    tabLabel: '🍕 مطاعم البيتزا',
    nicheNameAr: 'مطاعم البيتزا والفطائر',
    badge: 'مخصص لمطاعم البيتزا والفطائر في العراق 🍕',
    headlineStart: 'خلّي زبائنك يصمّمون بيتزتهم ويطلبوها مباشرة..',
    headlineAccent: 'بدون ٢٥٪ عمولة',
    headlineEnd: 'تطبيقات التوصيل.',
    lead: 'مع مَعزَب تحصل على منيو إلكتروني بميزة «اصنع بيتزتك عالحطب» (صغير / وسط / كبير + نص بنص) بصور حقيقية ترفع قيمة الفاتورة تلقائياً، مع خريطة بغداد، ربط إعلانات Meta/TikTok، وجهاز كاشير POS.',
    demoCta: '🍕 جرّب منيو ومختبر «فُورنو بيتزا» لايف',
    avgOrderIQD: 18000,
    defaultDailyOrders: 35,
  },
  burger: {
    id: 'burger',
    tabLabel: '🍔 مطاعم البرجر',
    nicheNameAr: 'مطاعم البرجر والسماش',
    badge: 'مخصص لمطاعم البرجر والسماش في العراق 🍔',
    headlineStart: 'خلّي زبائنك يبنون برجرهم طبقة بطبقة ويطلبوه مباشرة..',
    headlineAccent: 'بدون ٢٥٪ عمولة',
    headlineEnd: 'تطبيقات التوصيل.',
    lead: 'مع نظام مَعزَب تحصل على منيو بمستوى أقوى براندات بغداد، باني البرجر التفاعلي بالصور الحقيقية، خريطة تحديد الموقع وحساب التوصيل تلقائياً، بكسلات الإعلانات، وجهاز استلام الطلبات الذكي POS.',
    demoCta: '🍔 جرّب منيو ومختبر «جَمْر سماش» لايف',
    avgOrderIQD: 14000,
    defaultDailyOrders: 35,
  },
  shawarma: {
    id: 'shawarma',
    tabLabel: '🌯 الشاورما والمشاوي',
    nicheNameAr: 'مطاعم الشاورما والمشاوي',
    badge: 'مخصص لمطاعم الشاورما والمشاوي العراقية 🌯',
    headlineStart: 'استلم طلبات الشاورما والبوكسات العائلية مباشرة..',
    headlineAccent: 'بدون ٢٥٪ عمولة',
    headlineEnd: 'تطبيقات التوصيل.',
    lead: 'مصمم لسرعة ساعات الذروة بالمطاعم العراقية: اختيار الخبز والصوص والبوكسات بلمسة واحدة، فك روابط موقع الزبون وحساب أجرة التوصيل بالمسافة، وطباعة تذكرة المطبخ الحرارية فوراً.',
    demoCta: '🌯 جرّب نموذج المنيو السريع لايف',
    avgOrderIQD: 15000,
    defaultDailyOrders: 50,
  },
  cafe: {
    id: 'cafe',
    tabLabel: '☕ الكافيهات والحلويات',
    nicheNameAr: 'الكافيهات والقهوة المختصة',
    badge: 'مخصص للكافيهات والقهوة المختصة والحلويات ☕',
    headlineStart: 'منيو QR للطاولات، استلام السيارة، وأختام ولاء القهوة..',
    headlineAccent: 'بـ 0% عمولة',
    headlineEnd: 'مدى الحياة.',
    lead: 'حوّل زوار الكافيه لزبائن دائمين: باركود للطاولات، رادار «وصلت بالسيارة» للكاشير، وبطاقة أختام ولاء برقم الموبايل (القهوة الخامسة هدية) بدون ما يحمل الزبون أي تطبيق.',
    demoCta: '☕ جرّب ستايل الكافيه الفاخر لايف',
    avgOrderIQD: 10000,
    defaultDailyOrders: 45,
  },
};

const THEME_SHOWCASE = [
  {
    id: 'stage',
    title: 'المجسّم الحي (3D Stage)',
    subtitle: 'بركر مفرّغ بدون إطار + ميزة «اصنع برجرك بنفسك» بصور طبقات حقيقية شهية بأي لون',
    tag: 'الأقوى بصرياً ✨',
    bgClass: 'bg-gradient-to-b from-[#B52020] via-[#8E1616] to-[#5C0C0C] border-[#C73232] text-[#FFF8F2]',
    accentDot: '#FFB020',
  },
  {
    id: 'clean',
    title: 'العصري النظيف',
    subtitle: 'واجهة نهارية واضحة وسريعة بتصنيفات ذكية للطلب اليومي المباشر',
    tag: 'الأكثر مرونة',
    bgClass: 'bg-[#F6F5F3] border-[#E7E4DE] text-[#141413]',
    accentDot: '#C8281D',
  },
  {
    id: 'warm',
    title: 'الكريمي الدافئ',
    subtitle: 'كريمي دافئ + شريط عروض + كاروسيل الأكثر طلباً وأعلى تحويل إعلاني',
    tag: 'للإعلانات الممولة',
    bgClass: 'bg-[#FEFBF8] border-[#EAE3DE] text-[#1A0E0C]',
    accentDot: '#FF562A',
  },
  {
    id: 'boutique',
    title: 'البوتيك الزمردي',
    subtitle: 'أخضر غابات داكن + بطاقات دائرية بارزة + شريط سلة زجاجي فاخر',
    tag: 'بوتيك فاخر',
    bgClass: 'bg-[#193F32] border-[#22503F] text-[#F6EFE4]',
    accentDot: '#E6624D',
  },
];

export function MaazabLanding({
  platform,
  plans = [],
  demoSlug = 'jamr',
  pizzaDemoSlug = 'forno',
  crispyDemoSlug = 'crispy',
  initialDish = '',
  onOpenDemo,
  onOpenSuperAdmin,
}) {
  const [activeDish, setActiveDish] = useState(() =>
    VALID_LANDING_DISHES.includes(initialDish) ? initialDish : 'burger'
  );
  const niche = NICHE_LANDING_PROFILES[activeDish] || NICHE_LANDING_PROFILES.burger;

  const [billing, setBilling] = useState('annual'); // 'monthly' | 'annual'
  const [dailyOrders, setDailyOrders] = useState(niche.defaultDailyOrders);
  const [leadModalOpen, setLeadModalOpen] = useState(false);
  const [leadSubmitting, setLeadSubmitting] = useState(false);
  const [leadSubmitted, setLeadSubmitted] = useState(null);
  const [leadForm, setLeadForm] = useState({
    restaurantName: '',
    ownerName: '',
    phone: '',
    cityArea: 'بغداد',
    niche: 'burger',
    desiredPlan: 'azeema',
    notes: '',
  });

  async function handleLeadSubmit(e) {
    e.preventDefault();
    setLeadSubmitting(true);
    try {
      const res = await apiRequest('/api/leads', {
        method: 'POST',
        body: JSON.stringify(leadForm),
      });
      setLeadSubmitted(res.lead);
      toast.success('تم استلام طلبك بنجاح! سيتواصل معك فريق MS Group فوراً 🔥');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLeadSubmitting(false);
    }
  }

  // Interactive Hero Phone states (visitors can play with real Crispy Tray, Pizza & Burger builders right on the landing page!)
  const [heroTray, setHeroTray] = useState({
    chickenBatches: [
      { uid: 'hc-1', itemId: 'broasted-3pc', flavorId: 'classic', heatId: 'mild' },
    ],
    rizoBatches: [{ uid: 'hr-1', itemId: 'rizo-classic' }],
    friesBatches: [{ uid: 'hf-1', itemId: 'curly', toppings: [] }],
    sides: { coleslaw: 1 },
    dips: { 'dynamite-dip': 1 },
    drinks: { pepsi: 1 },
    dineMode: 'dine_in',
    customName: '',
  });
  const [heroPizza, setHeroPizza] = useState({
    sizeId: 'medium',
    crustId: 'neapolitan',
    baseSauceId: 'marinara',
    hasMozzarella: true,
    extraCheese: true,
    toppings: { pepperoni: 'full', basil: 'full' },
    drizzles: [],
    isComboMeal: false,
    customName: '',
  });
  const [heroBurger, setHeroBurger] = useState({
    bunId: 'brioche',
    proteins: { 'smash-beef': 2 },
    cheeses: { cheddar: 2 },
    toppings: ['lettuce', 'pickles'],
    sauces: ['jamr-secret'],
    isComboMeal: false,
    customName: '',
  });
  const [heroShawarmaZone, setHeroShawarmaZone] = useState('mansour');

  useEffect(() => {
    if (VALID_LANDING_DISHES.includes(initialDish)) {
      setActiveDish(initialDish);
      setDailyOrders(NICHE_LANDING_PROFILES[initialDish].defaultDailyOrders);
    }
  }, [initialDish]);

  function selectNiche(dishId) {
    setActiveDish(dishId);
    setDailyOrders(NICHE_LANDING_PROFILES[dishId].defaultDailyOrders);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('dish', dishId);
      window.history.replaceState({}, '', `${url.pathname}${url.search}`);
    } catch {
      // ignore
    }
  }

  function openNicheDemo() {
    if (activeDish === 'crispy') {
      onOpenDemo(`/s/${crispyDemoSlug}?builder=1`);
    } else if (activeDish === 'pizza') {
      onOpenDemo(`/s/${pizzaDemoSlug}?builder=1`);
    } else if (activeDish === 'burger') {
      onOpenDemo(`/s/${demoSlug}?builder=1`);
    } else if (activeDish === 'shawarma') {
      onOpenDemo(demoSlug, 'warm');
    } else {
      onOpenDemo(demoSlug, 'boutique');
    }
  }

  const heroTrayEval = useMemo(
    () => evaluateCustomTrayClient(heroTray, HERO_TRAY_MINI_CFG),
    [heroTray]
  );
  const heroPizzaEval = useMemo(
    () => evaluateCustomPizzaClient(heroPizza, HERO_PIZZA_MINI_CFG),
    [heroPizza]
  );
  const heroBurgerEval = useMemo(
    () => evaluateCustomBurgerClient(heroBurger, HERO_BURGER_MINI_CFG),
    [heroBurger]
  );

  const avgOrderIQD = niche.avgOrderIQD;
  const savings = useMemo(() => {
    const monthlyGmv = dailyOrders * avgOrderIQD * 30;
    const commissionSavedMonth = Math.round(monthlyGmv * 0.25);
    return {
      monthlyGmv,
      commissionSavedMonth,
      commissionSavedYear: commissionSavedMonth * 12,
    };
  }, [dailyOrders, avgOrderIQD]);

  const subscriptionPlans = useMemo(() => plans.filter((p) => !p.oneTime), [plans]);
  const signaturePlan = useMemo(() => plans.find((p) => p.oneTime), [plans]);

  const salesWa = platform?.salesWhatsapp || '9647704008822';
  const posPrice = Number(platform?.posHardwarePrice || 250000);

  function planWhatsappUrl(plan) {
    const nicheNote = ` (تخصص المطعم: ${niche.nicheNameAr})`;
    if (plan.oneTime) {
      return toWhatsappLink(
        salesWa,
        `مرحباً فريق ${platform?.nameAr || 'مَعزَب'} (${platform?.parentBrand || 'MS Group'})، أرغب بطلب باقة "${plan.nameAr}" (بناء وتملّك نظام خاص لمطعمي لمرة واحدة)${nicheNote}.`
      );
    }
    const cycleText = billing === 'annual' ? 'اشتراك سنوي (شهرين مجاناً)' : 'اشتراك شهري';
    const priceVal = billing === 'annual' ? plan.annualPrice : plan.monthlyPrice;
    const giftNote =
      plan.includesPosOnAnnual && billing === 'annual'
        ? ' مع جهاز استلام الطلبات POS الهدية المجاني'
        : '';
    return toWhatsappLink(
      salesWa,
      `مرحباً فريق ${platform?.nameAr || 'مَعزَب'} (${platform?.parentBrand || 'MS Group'})، أرغب بالاشتراك في باقة "${plan.nameAr}" — ${cycleText} (${formatIQD(priceVal)})${giftNote}${nicheNote}.`
    );
  }

  return (
    <div className="min-h-dvh bg-[#F6F5F3] text-[#141413]">
      {/* Sticky Editorial Header */}
      <header className="sticky top-0 z-40 border-b border-[#E7E4DE] bg-[#F6F5F3]/92 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1120px] items-center justify-between gap-3 px-4">
          <div className="flex items-center gap-2.5">
            <div className="grid h-10 w-10 place-items-center rounded-2xl bg-[#141413] text-base font-black text-white shadow-xs">
              م
            </div>
            <div className="leading-tight">
              <div className="flex items-center gap-1.5">
                <span className="text-lg font-black tracking-tight text-[#141413]">
                  {platform?.nameAr || 'مَعزَب'}
                </span>
                <span className="font-mono text-xs font-bold tracking-wider text-[#C8281D] uppercase">
                  {platform?.nameEn || 'Maazab'}
                </span>
              </div>
              <div className="text-[11px] font-semibold text-[#625E58]">
                من منتجات {platform?.parentBrand || 'MS Group'}
              </div>
            </div>
          </div>

          <nav className="hidden items-center gap-6 text-xs font-bold text-[#625E58] md:flex">
            <a href="#features" className="hover:text-[#141413]">
              ليش مَعزَب؟
            </a>
            <a href="#themes" className="hover:text-[#141413]">
              الثيمات الحية
            </a>
            <a href="#pricing" className="hover:text-[#141413]">
              الباقات والأسعار
            </a>
            <a href="#pos-device" className="hover:text-[#141413]">
              جهاز الكاشير POS
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={openNicheDemo}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#141413] px-3.5 text-xs font-bold text-white transition-opacity hover:opacity-90"
            >
              <Flame size={15} weight="fill" className="text-[#FF562A]" />
              <span>جرّب المنيو الحي</span>
            </button>
          </div>
        </div>
      </header>

      {/* ==================== NICHE AD SWITCHER + HERO + INTERACTIVE LIVE PHONE STAGE ==================== */}
      <section className="mx-auto max-w-[1120px] px-4 pt-6 pb-10 sm:pt-10 sm:pb-14">
        {/* Specialized Ad-Campaign Niche Switcher Bar (Synced with ?dish=pizza|burger|shawarma|cafe) */}
        <div className="no-scrollbar mb-6 flex items-center gap-2 overflow-x-auto pb-1">
          {VALID_LANDING_DISHES.map((id) => {
            const p = NICHE_LANDING_PROFILES[id];
            const active = activeDish === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => selectNiche(id)}
                className={cn(
                  'h-9 shrink-0 rounded-full border px-3.5 text-xs font-extrabold transition-all',
                  active
                    ? 'border-[#141413] bg-[#141413] text-white shadow-sm'
                    : 'border-[#E2DDD5] bg-white text-[#57524C] hover:border-[#C8281D]/40 hover:text-[#141413]'
                )}
              >
                {p.tabLabel}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          {/* Right Column: Dynamic Niche Headline & CTAs */}
          <div className="space-y-5 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#E7E4DE] bg-white px-3.5 py-1.5 text-xs font-bold text-[#141413] shadow-2xs">
              <span className="h-2 w-2 rounded-full bg-[#15803D]" />
              <span>{niche.badge}</span>
            </div>

            <h1 className="m-0 text-[32px] font-black leading-[1.16] tracking-tight text-[#141413] sm:text-[46px]">
              {niche.headlineStart}{' '}
              <span className="text-[#C8281D]">{niche.headlineAccent}</span>{' '}
              {niche.headlineEnd}
            </h1>

            <p className="m-0 max-w-[590px] text-[14.5px] leading-relaxed text-[#625E58] sm:text-base">
              {niche.lead} — إما <strong>باشتراك يبدأ من 25,000 د.ع</strong> أو{' '}
              <strong>بتملّك خاص لمرة واحدة</strong>.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={openNicheDemo}
                className="inline-flex h-12 items-center gap-2 rounded-2xl bg-[#C8281D] px-6 text-sm font-extrabold text-white shadow-[0_10px_24px_rgba(200,40,29,0.28)] transition-transform active:scale-98"
              >
                <span>{niche.demoCta}</span>
                <ArrowLeft size={16} weight="bold" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setLeadSubmitted(null);
                  setLeadForm((p) => ({ ...p, niche: activeDish || 'burger' }));
                  setLeadModalOpen(true);
                }}
                className="inline-flex h-12 items-center gap-2 rounded-2xl bg-[#141413] px-5 text-sm font-extrabold text-[#F5A623] shadow-sm transition-transform active:scale-98"
              >
                <Sparkle size={16} weight="fill" />
                <span>اطلب تجربة مجانية لمطعمك</span>
              </button>

              <a
                href="#pricing"
                className="inline-flex h-12 items-center gap-2 rounded-2xl border border-[#D8D4CC] bg-white px-5 text-sm font-extrabold text-[#141413] hover:bg-[#FAF9F7]"
              >
                <DeviceMobile size={18} weight="bold" className="text-[#C8281D]" />
                <span>شوف الباقات (تبدأ بـ 25 ألف)</span>
              </a>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs font-bold text-[#625E58]">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle size={15} weight="fill" className="text-[#15803D]" />
                <span>0% عمولة على الطلبات</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle size={15} weight="fill" className="text-[#15803D]" />
                <span>يعمل فوراً بدون تحميل تطبيق</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle size={15} weight="fill" className="text-[#15803D]" />
                <span>تجهيز خلال ٢٤ ساعة</span>
              </span>
            </div>
          </div>

          {/* Left Column: Interactive Live Playable Phone Preview (Tailored to ?dish=...) */}
          <div className="lg:col-span-5">
            <div
              style={{
                background:
                  activeDish === 'cafe'
                    ? 'linear-gradient(155deg, #1E4D3B 0%, #112B21 100%)'
                    : 'linear-gradient(155deg, #C8281D 0%, #8E1616 58%, #4F0A0A 100%)',
              }}
              className="relative overflow-hidden rounded-[32px] p-4 shadow-[0_22px_50px_rgba(32,12,8,0.20)] sm:p-5"
            >
              {/* Floating Live Direct-Order Chip */}
              <div className="mb-3 flex items-center justify-between gap-2 text-[11px] font-extrabold text-white">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-black/30 px-3 py-1 backdrop-blur-xs ring-1 ring-white/15">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-[#4ADE80]" />
                  <span>جرّبها بيدك هنا مباشرة 👇</span>
                </span>
                <span className="rounded-full bg-[#FFB020] px-2.5 py-0.5 text-[10px] font-black text-[#1A0E0C]">
                  0% عمولة
                </span>
              </div>

              {/* iPhone Mockup Frame */}
              <div className="mx-auto overflow-hidden rounded-[26px] border-[5px] border-[#1A1412] bg-[#FAF6F0] text-[#1E1410] shadow-2xl">
                {/* === 0. LIVE INTERACTIVE CRISPY & RIZO TRAY BUILDER PHONE (?dish=crispy) === */}
                {activeDish === 'crispy' && (
                  <div className="p-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-black text-[#C8102E]">قرمشة وريزو · صمّم صينيتك</div>
                        <div className="text-[10px] font-semibold text-[#7A6B60]">
                          بروستد + ريزو + فنجر · جرّب النكهات
                        </div>
                      </div>
                      {heroTrayEval.comboDiscountApplied > 0 && (
                        <span className="rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-black text-[#15803D]">
                          وفر {formatIQD(heroTrayEval.comboDiscountApplied)}
                        </span>
                      )}
                    </div>

                    <div className="my-1.5 flex h-[194px] items-center justify-center rounded-2xl bg-[radial-gradient(circle,#FFFDF9_0%,#F6E8D5_100%)] px-1">
                      <TrayPhotoStage
                        spec={heroTray}
                        trayConfig={HERO_TRAY_MINI_CFG}
                        compact
                      />
                    </div>

                    {/* Playable 1-Tap Tray Interactive Chips */}
                    <div className="flex flex-wrap justify-center gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          setHeroTray((prev) => ({
                            ...prev,
                            chickenBatches: (prev.chickenBatches || []).map((b, i) =>
                              i === 0
                                ? {
                                    ...b,
                                    flavorId: b.flavorId === 'nashville' ? 'classic' : 'nashville',
                                    heatId: b.flavorId === 'nashville' ? 'mild' : 'hot',
                                  }
                                : b
                            ),
                          }))
                        }
                        className={cn(
                          'h-7 rounded-full border px-2.5 text-[10.5px] font-extrabold transition-all',
                          heroTray.chickenBatches?.[0]?.flavorId === 'nashville'
                            ? 'border-[#C8102E] bg-[#C8102E] text-white shadow-xs'
                            : 'border-[#E2D4C3] bg-white text-[#4A382D]'
                        )}
                      >
                        🌶️ ناشفيل أحمر
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setHeroTray((prev) => ({
                            ...prev,
                            friesBatches: (prev.friesBatches || []).map((f, i) =>
                              i === 0
                                ? {
                                    ...f,
                                    toppings: f.toppings?.includes('cheese-melt')
                                      ? []
                                      : ['cheese-melt'],
                                  }
                                : f
                            ),
                          }))
                        }
                        className={cn(
                          'h-7 rounded-full border px-2.5 text-[10.5px] font-extrabold transition-all',
                          heroTray.friesBatches?.[0]?.toppings?.includes('cheese-melt')
                            ? 'border-[#D97706] bg-[#D97706] text-white shadow-xs'
                            : 'border-[#E2D4C3] bg-white text-[#4A382D]'
                        )}
                      >
                        🧀 تغريق شيدر
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setHeroTray((prev) => {
                            const hasZinger = prev.chickenBatches.some((b) => b.itemId === 'zinger-sand');
                            return {
                              ...prev,
                              chickenBatches: hasZinger
                                ? prev.chickenBatches.filter((b) => b.itemId !== 'zinger-sand')
                                : [
                                    ...prev.chickenBatches,
                                    { uid: 'hc-z', itemId: 'zinger-sand', flavorId: 'classic', heatId: 'mild' },
                                  ],
                            };
                          })
                        }
                        className={cn(
                          'h-7 rounded-full border px-2.5 text-[10.5px] font-extrabold transition-all',
                          heroTray.chickenBatches.some((b) => b.itemId === 'zinger-sand')
                            ? 'border-[#C8102E] bg-[#C8102E] text-white shadow-xs'
                            : 'border-[#E2D4C3] bg-white text-[#4A382D]'
                        )}
                      >
                        🍔 +زنجر كرسبي
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setHeroTray((prev) => ({
                            ...prev,
                            rizoBatches: [
                              {
                                uid: 'hr-1',
                                itemId:
                                  prev.rizoBatches?.[0]?.itemId === 'rizo-cheese'
                                    ? 'rizo-classic'
                                    : 'rizo-cheese',
                              },
                            ],
                          }))
                        }
                        className={cn(
                          'h-7 rounded-full border px-2.5 text-[10.5px] font-extrabold transition-all',
                          heroTray.rizoBatches?.[0]?.itemId === 'rizo-cheese'
                            ? 'border-[#1E1410] bg-[#1E1410] text-[#FFB020]'
                            : 'border-[#E2D4C3] bg-white text-[#4A382D]'
                        )}
                      >
                        🍚 ريزو شيدر
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenDemo(`/s/${crispyDemoSlug}?builder=1`)}
                      className="mt-2.5 flex h-10 w-full items-center justify-between rounded-xl bg-[#C8102E] px-3 text-xs font-black text-white shadow-sm hover:bg-[#A60D25]"
                    >
                      <span>افتح مختبر صينية الكرسبي ←</span>
                      <span className="tabular text-[#FFB020]">{formatIQD(heroTrayEval.unitPrice)}</span>
                    </button>
                  </div>
                )}

                {/* === 1. LIVE INTERACTIVE PIZZA BUILDER PHONE (?dish=pizza) === */}
                {activeDish === 'pizza' && (
                  <div className="p-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-black text-[#8E1616]">فُورنو · اصنع بيتزتك</div>
                        <div className="text-[10px] font-semibold text-[#7A6B60]">
                          نابوليتانا عالحطب · اضغط المكونات
                        </div>
                      </div>
                      <div className="inline-flex items-center gap-0.5 rounded-full border border-[#E5D6C3] bg-white p-0.5">
                        {HERO_PIZZA_MINI_CFG.sizes.map((sz) => (
                          <button
                            key={sz.id}
                            type="button"
                            onClick={() => setHeroPizza((p) => ({ ...p, sizeId: sz.id }))}
                            className={cn(
                              'h-6 w-6 rounded-full font-mono text-[10px] font-black transition-colors',
                              heroPizza.sizeId === sz.id
                                ? 'bg-[#C8281D] text-white'
                                : 'text-[#5C493D]'
                            )}
                          >
                            {sz.code}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="my-1.5 h-[206px] rounded-2xl bg-[radial-gradient(circle,#FFFDF9_0%,#F6E8D5_100%)]">
                      <PizzaPhotoStage
                        spec={heroPizza}
                        builderConfig={HERO_PIZZA_MINI_CFG}
                        compact
                        showHalfLabels={false}
                      />
                    </div>

                    {/* Playable 1-Tap Topping Chips */}
                    <div className="flex flex-wrap justify-center gap-1.5 pt-1">
                      {[
                        { id: 'pepperoni', label: 'بيبروني' },
                        { id: 'mushroom', label: 'فطر' },
                        { id: 'olives', label: 'زيتون' },
                        { id: 'basil', label: 'ريحان' },
                      ].map((chip) => {
                        const on = Boolean(heroPizza.toppings?.[chip.id]);
                        return (
                          <button
                            key={chip.id}
                            type="button"
                            onClick={() =>
                              setHeroPizza((prev) => {
                                const next = { ...(prev.toppings || {}) };
                                if (next[chip.id]) delete next[chip.id];
                                else next[chip.id] = 'full';
                                return { ...prev, toppings: next };
                              })
                            }
                            className={cn(
                              'h-7 rounded-full border px-2.5 text-[10.5px] font-extrabold transition-all',
                              on
                                ? 'border-[#C8281D] bg-[#C8281D] text-white shadow-xs'
                                : 'border-[#E2D4C3] bg-white text-[#4A382D]'
                            )}
                          >
                            {on ? '✓ ' : '+ '}
                            {chip.label}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() =>
                          setHeroPizza((p) => ({
                            ...p,
                            crustId: 'stuffed',
                            toppings: { pepperoni: 'right', 'chicken-bbq': 'left', mushroom: 'left' },
                            drizzles: ['ranch-swirl'],
                          }))
                        }
                        className="h-7 rounded-full border border-[#1E1410] bg-[#1E1410] px-2.5 text-[10.5px] font-extrabold text-[#FFB020]"
                      >
                        🌓 نص بنص
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenDemo(`/s/${pizzaDemoSlug}?builder=1`)}
                      className="mt-2.5 flex h-10 w-full items-center justify-between rounded-xl bg-[#8E1616] px-3 text-xs font-black text-white shadow-sm hover:bg-[#741111]"
                    >
                      <span>افتح مختبر البيتزا الكامل ←</span>
                      <span className="tabular text-[#FFB020]">{formatIQD(heroPizzaEval.unitPrice)}</span>
                    </button>
                  </div>
                )}

                {/* === 2. LIVE INTERACTIVE BURGER BUILDER PHONE (?dish=burger) === */}
                {activeDish === 'burger' && (
                  <div className="p-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-black text-[#8E1616]">جَمْر · اصنع برجرك</div>
                        <div className="text-[10px] font-semibold text-[#7A6B60]">
                          كل طبقة حقيقية ترفع قيمة الفاتورة
                        </div>
                      </div>
                      <span className="rounded-full bg-[#FFF2E6] px-2 py-0.5 text-[10px] font-black text-[#B82015]">
                        {heroBurgerEval.layerCount} طبقات
                      </span>
                    </div>

                    <div className="my-1.5 h-[206px] rounded-2xl bg-[radial-gradient(circle,#FFFDF9_0%,#F6E8D5_100%)]">
                      <BurgerPhotoStack spec={heroBurger} builderConfig={HERO_BURGER_MINI_CFG} />
                    </div>

                    <div className="flex flex-wrap justify-center gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          setHeroBurger((p) => {
                            const curr = Number(p.proteins?.['smash-beef'] || 1);
                            const next = curr >= 3 ? 1 : curr + 1;
                            return { ...p, proteins: { ...p.proteins, 'smash-beef': next }, cheeses: { cheddar: next } };
                          })
                        }
                        className="h-7 rounded-full border border-[#C8281D] bg-[#C8281D] px-2.5 text-[10.5px] font-extrabold text-white"
                      >
                        + شريحة سماش ({heroBurger.proteins?.['smash-beef'] || 1}×)
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setHeroBurger((p) => {
                            const has = (p.toppings || []).includes('onion-rings');
                            return {
                              ...p,
                              toppings: has
                                ? p.toppings.filter((x) => x !== 'onion-rings')
                                : [...(p.toppings || []), 'onion-rings'],
                            };
                          })
                        }
                        className={cn(
                          'h-7 rounded-full border px-2.5 text-[10.5px] font-extrabold',
                          (heroBurger.toppings || []).includes('onion-rings')
                            ? 'border-[#C8281D] bg-[#FFF2EB] text-[#8E1616]'
                            : 'border-[#E2D4C3] bg-white text-[#4A382D]'
                        )}
                      >
                        + حلقات بصل
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setHeroBurger((p) => ({
                            ...p,
                            bunId: p.bunId === 'charcoal' ? 'brioche' : 'charcoal',
                          }))
                        }
                        className={cn(
                          'h-7 rounded-full border px-2.5 text-[10.5px] font-extrabold',
                          heroBurger.bunId === 'charcoal'
                            ? 'border-[#1E1410] bg-[#1E1410] text-[#FFB020]'
                            : 'border-[#E2D4C3] bg-white text-[#4A382D]'
                        )}
                      >
                        🖤 خبز فحمي
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenDemo(`/s/${demoSlug}?builder=1`)}
                      className="mt-2.5 flex h-10 w-full items-center justify-between rounded-xl bg-[#8E1616] px-3 text-xs font-black text-white shadow-sm hover:bg-[#741111]"
                    >
                      <span>افتح مختبر البرجر الكامل ←</span>
                      <span className="tabular text-[#FFB020]">{formatIQD(heroBurgerEval.unitPrice)}</span>
                    </button>
                  </div>
                )}

                {/* === 3. SHAWARMA & IRAQI GRILLS INTERACTIVE PREVIEW (?dish=shawarma) === */}
                {activeDish === 'shawarma' && (
                  <div className="space-y-2.5 p-3.5">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-xs font-black text-[#8E1616]">🌯 شاورما ومشاوي الذروة</div>
                        <div className="text-[10px] font-semibold text-[#7A6B60]">
                          حساب توصيل بغداد بالمسافة + كاشير POS
                        </div>
                      </div>
                      <span className="rounded-full bg-[#EEFBF3] px-2 py-0.5 text-[10px] font-black text-[#15803D]">
                        تذكرة مطبخ فورية
                      </span>
                    </div>

                    <div className="rounded-2xl border border-[#EAE0D3] bg-white p-3">
                      <div className="text-[11px] font-extrabold text-[#1E1410]">
                        بوكس الشاورما العائلي (١٢ صاج + ثومية + بطاطا)
                      </div>
                      <div className="mt-2 flex gap-1.5">
                        {[
                          { id: 'mansour', label: 'المنصور (2 كم)', fee: 2000 },
                          { id: 'karrada', label: 'الكرادة (6 كم)', fee: 3000 },
                        ].map((z) => (
                          <button
                            key={z.id}
                            type="button"
                            onClick={() => setHeroShawarmaZone(z.id)}
                            className={cn(
                              'flex-1 rounded-xl border px-2 py-1.5 text-[10.5px] font-extrabold',
                              heroShawarmaZone === z.id
                                ? 'border-[#C8281D] bg-[#FFF4EE] text-[#8E1616]'
                                : 'border-[#E5DACB] bg-[#FAF6F0] text-[#5B4D43]'
                            )}
                          >
                            {z.label}
                          </button>
                        ))}
                      </div>
                      <div className="mt-2.5 flex items-center justify-between border-t border-[#F0E7DC] pt-2 text-xs font-black">
                        <span className="text-[#6B5D54]">الإجمالي مع التوصيل (0% عمولة)</span>
                        <span className="tabular text-[#8E1616]">
                          {formatIQD(heroShawarmaZone === 'mansour' ? 24000 : 25000)}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenDemo(demoSlug, 'warm')}
                      className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-[#8E1616] text-xs font-black text-white"
                    >
                      <span>جرّب المنيو السريع للمشاوي والشاورما ←</span>
                    </button>
                  </div>
                )}

                {/* === 4. SPECIALTY CAFE & CURBSIDE RADAR PREVIEW (?dish=cafe) === */}
                {activeDish === 'cafe' && (
                  <div className="space-y-2.5 p-3.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 text-xs font-black text-[#193F32]">
                        <Coffee size={15} weight="fill" />
                        <span>كافيه مختص · ولاء واستلام سيارة</span>
                      </div>
                      <span className="rounded-full bg-[#EEFBF3] px-2 py-0.5 text-[10px] font-black text-[#15803D]">
                        بدون تطبيق
                      </span>
                    </div>

                    <div className="rounded-2xl bg-[#193F32] p-3 text-[#F6EFE4]">
                      <div className="flex items-center justify-between text-[11px] font-extrabold">
                        <span>بطاقة أختام القهوة</span>
                        <span className="text-[#FFB020]">٤ من ٥ أختام</span>
                      </div>
                      <div className="mt-2 grid grid-cols-5 gap-1.5">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <div
                            key={n}
                            className={cn(
                              'grid h-8 place-items-center rounded-xl text-xs font-black',
                              n <= 4 ? 'bg-[#FFB020] text-[#193F32]' : 'border border-dashed border-white/35 text-white/70'
                            )}
                          >
                            {n <= 4 ? '✓' : '🎁'}
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-between rounded-2xl border border-[#DCE8E2] bg-white px-3 py-2 text-[11px] font-extrabold text-[#193F32]">
                      <span className="inline-flex items-center gap-1.5">
                        <Car size={16} weight="fill" className="text-[#15803D]" />
                        <span>رادار وصول السيارة (200 متر)</span>
                      </span>
                      <span className="rounded-full bg-[#EEFBF3] px-2 py-0.5 text-[10px] text-[#15803D]">
                        نشط
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenDemo(demoSlug, 'boutique')}
                      className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-[#193F32] text-xs font-black text-white"
                    >
                      <span>جرّب ستايل الكافيه الزمردي لايف ←</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Interactive Iraqi Commission Savings Calculator Strip right below Hero */}
        <div className="mt-8 rounded-[28px] border border-[#E7E4DE] bg-white p-5 shadow-[0_12px_32px_rgba(20,20,19,0.05)] sm:p-6">
          <div className="grid grid-cols-1 items-center gap-5 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#C8281D]">
                <Lightning size={15} weight="fill" />
                <span>حاسبة التوفير ({niche.nicheNameAr})</span>
              </div>
              <h2 className="mt-1 m-0 text-lg font-extrabold text-[#141413]">
                شكد تروح عليك عمولات بالشهر؟
              </h2>
              <p className="mt-1 m-0 text-xs text-[#625E58]">
                اشتراك باقة <strong>مَعزَب ضيافة (25,000 د.ع)</strong> يطلع سعره من{' '}
                <strong className="text-[#141413]">أول يوم شغل!</strong>
              </p>
            </div>

            <div className="rounded-2xl bg-[#FAF9F7] p-4 ring-1 ring-[#ECEAE4] lg:col-span-4">
              <div className="flex items-baseline justify-between text-xs font-bold">
                <span className="text-[#625E58]">عدد طلباتك يومياً</span>
                <span className="ltr-num font-mono text-base font-black text-[#141413]">
                  {dailyOrders} طلب / يوم
                </span>
              </div>
              <input
                type="range"
                min={10}
                max={150}
                step={5}
                value={dailyOrders}
                onChange={(e) => setDailyOrders(Number(e.target.value))}
                className="mt-2.5 w-full accent-[#C8281D]"
              />
              <div className="mt-1 flex justify-between text-[10.5px] font-semibold text-[#8E8980]">
                <span>10 طلبات</span>
                <span>متوسط السلة {formatIQD(avgOrderIQD)}</span>
                <span>150 طلب</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 lg:col-span-4">
              <div className="rounded-2xl border border-[#BBE9CB] bg-[#EEFBF3] p-3.5">
                <div className="text-[11px] font-bold text-[#15803D]">توفّر شهرياً (بدل 25%)</div>
                <div className="tabular mt-1 text-lg font-black text-[#15803D]">
                  {formatIQD(savings.commissionSavedMonth)}
                </div>
              </div>
              <div className="rounded-2xl border border-[#E7E4DE] bg-[#141413] p-3.5 text-white">
                <div className="text-[11px] font-semibold text-white/70">توفّر خلال سنة كاملة</div>
                <div className="tabular mt-1 text-lg font-black text-[#F5A623]">
                  {formatIQD(savings.commissionSavedYear)}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ==================== CORE IRAQ ADVANTAGES ==================== */}
      <section id="features" className="border-y border-[#E7E4DE] bg-white py-12">
        <div className="mx-auto max-w-[1120px] px-4">
          <div className="mb-8 max-w-[560px]">
            <div className="text-xs font-extrabold text-[#C8281D]">مبني لواقع المطاعم بالعراق</div>
            <h2 className="mt-1 m-0 text-2xl font-black text-[#141413] sm:text-3xl">
              مو مجرد منيو QR.. ماكينة مبيعات كاملة لمطعمك
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: MapTrifold,
                title: 'خريطة بغداد وفك روابط Maps',
                desc: 'الزبون يحدد بيته بالـ GPS أو يحرّك الدبوس أو يلصق رابط Google Maps/Waze ونحسب أجرة التوصيل بالمسافة تلقائياً.',
              },
              {
                icon: Megaphone,
                title: 'تتبع إعلانات Meta & TikTok CAPI',
                desc: 'نربط البكسل والسيرفر حتى خوارزمية الإعلانات تتعلم من المشترين الفعليين وتقل كلفة الطلب عليك.',
              },
              {
                icon: BellRinging,
                title: 'البيجر الرقمي بالـ QR ورادار السيارة',
                desc: 'استغنِ عن الأجهزة الهزّازة المكلفة: الكاشير يصدر بيجر QR بضغطة زر فيرن موبايل الزبون عند الجاهزية وينبّهك عند وصول سيارته.',
              },
              {
                icon: Gift,
                title: 'بطاقة أختام الولاء ورادار الجيران',
                desc: 'أختام ولاء بصرية برقم الموبايل فقط (توصيل مجاني، خصم، أو هدية) + رادار استهداف الزبائن القريبين (١–٢ كم) عبر الواتساب.',
              },
            ].map((f) => (
              <div
                key={f.title}
                className="rounded-2xl border border-[#E7E4DE] bg-[#FAF9F7] p-5"
              >
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-white text-[#C8281D] shadow-2xs ring-1 ring-[#E7E4DE]">
                  <f.icon size={21} weight="fill" />
                </span>
                <h3 className="mt-3.5 m-0 text-[15px] font-extrabold text-[#141413]">{f.title}</h3>
                <p className="mt-1.5 m-0 text-xs leading-relaxed text-[#625E58]">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ==================== LIVE 3-THEME SHOWCASE ==================== */}
      <section id="themes" className="mx-auto max-w-[1120px] px-4 py-12 sm:py-14">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="text-xs font-extrabold text-[#C8281D]">تبديل فوري بضغطة زر</div>
            <h2 className="mt-1 m-0 text-2xl font-black text-[#141413] sm:text-3xl">
              ٤ ستايلات بمستوى أقوى براندات بغداد — جرّبها لايف
            </h2>
          </div>
          <span className="text-xs font-semibold text-[#625E58]">
            اضغط أي ستايل لتجربته فوراً على مطعم «جَمْر»
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          {THEME_SHOWCASE.map((th) => (
            <button
              key={th.id}
              type="button"
              onClick={() => onOpenDemo(demoSlug, th.id)}
              className={cn(
                'group flex flex-col justify-between rounded-[26px] border p-5 text-right transition-transform hover:-translate-y-0.5',
                th.bgClass
              )}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="h-3.5 w-3.5 rounded-full"
                    style={{ backgroundColor: th.accentDot }}
                  />
                  <span className="rounded-full bg-black/10 px-2.5 py-0.5 text-[11px] font-bold">
                    {th.tag}
                  </span>
                </div>
                <h3 className="mt-4 m-0 text-lg font-black">{th.title}</h3>
                <p className="mt-1.5 m-0 text-xs leading-relaxed opacity-75">{th.subtitle}</p>
              </div>

              <div className="mt-5 inline-flex items-center gap-1.5 text-xs font-extrabold">
                <span>معاينة حية للستايل</span>
                <ArrowLeft
                  size={15}
                  weight="bold"
                  className="transition-transform group-hover:-translate-x-1"
                />
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* ==================== PRICING PLANS (25k / 50k / 100k + ANNUAL + POS GIFT + VIP ONE-TIME) ==================== */}
      <section id="pricing" className="border-t border-[#E7E4DE] bg-white py-14">
        <div className="mx-auto max-w-[1120px] px-4">
          <div className="mx-auto max-w-[660px] text-center">
            <div className="text-xs font-extrabold text-[#C8281D]">باقات مَعزَب — بدون أي عمولة</div>
            <h2 className="mt-1.5 m-0 text-3xl font-black text-[#141413] sm:text-4xl">
              اختر اشتراكك المرن.. أو تملّك نظامك الخاص للأبد
            </h2>
            <p className="mt-2 m-0 text-sm text-[#625E58]">
              بالاشتراك السنوي تحصل على <strong>شهرين مجاناً</strong>، وفي سنوي{' '}
              <strong>دِيوان المَعزَب</strong> تستلم{' '}
              <strong className="text-[#15803D]">جهاز استلام الطلبات POS هدية مجانية بالكامل</strong>.
            </p>

            {/* Monthly / Annual Billing Toggle */}
            <div className="mt-6 inline-flex items-center rounded-2xl border border-[#E7E4DE] bg-[#F6F5F3] p-1">
              <button
                type="button"
                onClick={() => setBilling('monthly')}
                className={cn(
                  'h-10 rounded-xl px-5 text-xs font-extrabold transition-all',
                  billing === 'monthly'
                    ? 'bg-white text-[#141413] shadow-xs'
                    : 'text-[#625E58] hover:text-[#141413]'
                )}
              >
                اشتراك شهري
              </button>
              <button
                type="button"
                onClick={() => setBilling('annual')}
                className={cn(
                  'inline-flex h-10 items-center gap-1.5 rounded-xl px-5 text-xs font-extrabold transition-all',
                  billing === 'annual'
                    ? 'bg-[#141413] text-white shadow-xs'
                    : 'text-[#625E58] hover:text-[#141413]'
                )}
              >
                <span>اشتراك سنوي</span>
                <span className="rounded-full bg-[#15803D] px-2 py-0.5 text-[10px] font-bold text-white">
                  شهرين مجاناً
                </span>
              </button>
            </div>
          </div>

          {/* 3 Subscription Plan Cards */}
          <div className="mt-9 grid grid-cols-1 gap-5 lg:grid-cols-3">
            {subscriptionPlans.map((plan) => {
              const price = billing === 'annual' ? plan.annualPrice : plan.monthlyPrice;
              const isDiwan = plan.id === 'diwan';
              const isPopular = plan.popular;

              return (
                <article
                  key={plan.id}
                  className={cn(
                    'relative flex flex-col justify-between rounded-[28px] border p-6 transition-shadow',
                    isPopular
                      ? 'border-[#141413] bg-[#FAF9F7] ring-2 ring-[#141413] shadow-[0_18px_40px_rgba(20,20,19,0.08)]'
                      : isDiwan
                      ? 'border-[#E7E4DE] bg-white shadow-[0_12px_32px_rgba(20,20,19,0.05)]'
                      : 'border-[#E7E4DE] bg-white'
                  )}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h3 className="m-0 text-xl font-black text-[#141413]">{plan.nameAr}</h3>
                        <div className="mt-0.5 font-mono text-[11px] font-bold tracking-wider text-[#8E8980] uppercase">
                          {plan.nameEn}
                        </div>
                      </div>
                      <span
                        className={cn(
                          'rounded-full px-3 py-1 text-[11px] font-extrabold',
                          isPopular
                            ? 'bg-[#C8281D] text-white'
                            : isDiwan
                            ? 'bg-[#141413] text-[#F5A623]'
                            : 'bg-[#F1EFEA] text-[#625E58]'
                        )}
                      >
                        {plan.badgeAr}
                      </span>
                    </div>

                    <p className="mt-2.5 m-0 text-xs leading-relaxed text-[#625E58]">
                      {plan.taglineAr}
                    </p>

                    <div className="mt-5 border-y border-[#ECEAE4] py-4">
                      <div className="flex items-baseline gap-1.5">
                        <span className="tabular text-3xl font-black text-[#141413]">
                          {Number(price || 0).toLocaleString('en-US')}
                        </span>
                        <span className="text-sm font-bold text-[#625E58]">
                          د.ع / {billing === 'annual' ? 'سنوياً' : 'شهرياً'}
                        </span>
                      </div>

                      {billing === 'annual' ? (
                        <div className="mt-1 text-xs font-bold text-[#15803D]">
                          توفّر {formatIQD(plan.annualSavings)} (شهرين مجاناً)
                        </div>
                      ) : (
                        <div className="mt-1 text-xs text-[#8E8980]">
                          أو {formatIQD(plan.annualPrice)} سنوياً (شهرين مجاناً)
                        </div>
                      )}
                    </div>

                    {/* Exclusive POS Hardware Gift Callout for Diwan */}
                    {isDiwan && (
                      <div
                        className={cn(
                          'mt-4 rounded-2xl border p-3 text-xs leading-relaxed',
                          billing === 'annual'
                            ? 'border-[#86EFAC] bg-[#EEFBF3] text-[#14532D]'
                            : 'border-[#F6D6A4] bg-[#FEF7EC] text-[#92400E]'
                        )}
                      >
                        {billing === 'annual' ? (
                          <div className="flex items-start gap-2 font-extrabold">
                            <Gift size={18} weight="fill" className="mt-0.5 shrink-0 text-[#15803D]" />
                            <span>
                              هدية مجانية بالكامل (تملّك): جهاز استلام الطلبات الذكي POS (شبيه
                              توترز بطابعة حرارية مدمجة بقيمة {formatIQD(posPrice)})!
                            </span>
                          </div>
                        ) : (
                          <div className="flex items-start gap-2 font-bold">
                            <DeviceTabletSpeaker
                              size={18}
                              weight="fill"
                              className="mt-0.5 shrink-0 text-[#B45309]"
                            />
                            <span>
                              جهاز استلام الطلبات POS متاح للشراء خارج السنوي بـ{' '}
                              {formatIQD(posPrice)} — أو احصل عليه <strong>مجاناً</strong> مع
                              الاشتراك السنوي!
                            </span>
                          </div>
                        )}
                      </div>
                    )}

                    <ul className="mt-5 list-none space-y-2.5 p-0">
                      {(plan.highlightsAr || []).map((line) => (
                        <li key={line} className="flex items-start gap-2 text-xs leading-relaxed text-[#141413]">
                          <CheckCircle
                            size={16}
                            weight="fill"
                            className="mt-0.5 shrink-0 text-[#15803D]"
                          />
                          <span>{line}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <a
                    href={planWhatsappUrl(plan)}
                    target="_blank"
                    rel="noreferrer"
                    className={cn(
                      'mt-6 inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-sm font-extrabold transition-opacity hover:opacity-92',
                      isPopular
                        ? 'bg-[#C8281D] text-white'
                        : isDiwan
                        ? 'bg-[#141413] text-white'
                        : 'border border-[#141413] bg-white text-[#141413] hover:bg-[#FAF9F7]'
                    )}
                  >
                    <WhatsappLogo size={18} weight="fill" />
                    <span>اشترك بباقة {plan.nameAr}</span>
                  </a>
                </article>
              );
            })}
          </div>

          {/* Standalone POS Hardware Add-On Card */}
          <div
            id="pos-device"
            className="mt-6 flex flex-col items-start justify-between gap-4 rounded-[26px] border border-[#E7E4DE] bg-[#FAF9F7] p-5 sm:flex-row sm:items-center sm:p-6"
          >
            <div className="flex items-start gap-3.5">
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#141413] text-[#F5A623]">
                <DeviceTabletSpeaker size={26} weight="fill" />
              </div>
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FFE6D2] px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#C8281D]">
                  <span>شبيه جهاز توترز وطلبات · شاشة لمس + طابعة حرارية 58mm</span>
                </div>
                <h3 className="mt-1.5 m-0 text-lg font-black text-[#141413]">
                  جهاز استلام الطلبات الذكي (Maazab POS Terminal)
                </h3>
                <p className="mt-1 m-0 max-w-[600px] text-xs leading-relaxed text-[#625E58]">
                  يرن بصوت واضح بالمطبخ بمجرد وصول الطلب ويطبع الفاتورة الحرارية بضغطة زر.{' '}
                  <strong className="text-[#15803D]">
                    مجاناً هدية تملّك مع سنوي دِيوان المَعزَب فقط
                  </strong>
                  ، ومتاح للشراء المستقل خارج السنوي بسعر{' '}
                  <strong className="text-[#141413]">{formatIQD(posPrice)}</strong> لمرة واحدة
                  (مبرمج وجاهز للتشغيل).
                </p>
              </div>
            </div>

            <a
              href={toWhatsappLink(
                salesWa,
                `مرحباً فريق مَعزَب (MS Group)، أرغب بطلب جهاز استلام الطلبات الذكي POS (${formatIQD(posPrice)}).`
              )}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-11 shrink-0 items-center gap-2 rounded-xl bg-[#141413] px-5 text-xs font-extrabold text-white"
            >
              <WhatsappLogo size={16} weight="fill" className="text-[#25B864]" />
              <span>اطلب جهاز الكاشير</span>
            </a>
          </div>

          {/* VIP One-Time Ownership Card (مَعزَب خاص) */}
          {signaturePlan && (
            <div className="mt-6 overflow-hidden rounded-[30px] bg-[#141413] p-6 text-white shadow-[0_20px_50px_rgba(20,20,19,0.22)] sm:p-8">
              <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
                <div className="space-y-3 lg:col-span-8">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-[#F5A623]/18 px-3 py-1 text-xs font-extrabold text-[#F5A623]">
                    <Crown size={14} weight="fill" />
                    <span>تملّك خاص لمرة واحدة — بدون اشتراك شهري</span>
                  </div>
                  <h3 className="m-0 text-2xl font-black sm:text-3xl">
                    {signaturePlan.nameAr}{' '}
                    <span className="font-mono text-sm font-bold text-white/50">
                      ({signaturePlan.nameEn})
                    </span>
                  </h3>
                  <p className="m-0 max-w-[640px] text-sm leading-relaxed text-white/75">
                    {signaturePlan.taglineAr}. نبني لك نظاماً مستقلاً باسم مطعمك ودومينك الخاص مع
                    كامل ميزات دِيوان المَعزَب، إدخال المنيو والصور، ربط بكسلات الإعلانات، وأول سنة
                    استضافة ودومين وصيانة تقنية مجاناً.
                  </p>
                  <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
                    {(signaturePlan.highlightsAr || []).map((item) => (
                      <div key={item} className="flex items-start gap-2 text-xs text-white/85">
                        <Sparkle size={15} weight="fill" className="mt-0.5 shrink-0 text-[#F5A623]" />
                        <span>{item}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col gap-3 rounded-2xl border border-white/12 bg-white/5 p-5 lg:col-span-4">
                  <div className="text-xs font-semibold text-white/65">تسعير مخصّص حسب مطعمك</div>
                  <div className="text-xl font-black text-white">دفعة واحدة · تملّك دائم</div>
                  <div className="text-[11.5px] leading-relaxed text-white/65">
                    يُحدد السعر بدقة حسب عدد الفروع، التخصيص، وهل يشمل جهاز الكاشير POS وتصوير
                    المنيو.
                  </div>
                  <a
                    href={planWhatsappUrl(signaturePlan)}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#F5A623] text-sm font-black text-[#141413] transition-opacity hover:opacity-92"
                  >
                    <WhatsappLogo size={18} weight="fill" />
                    <span>اطلب نظامك الخاص الآن</span>
                  </a>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ==================== FOOTER ==================== */}
      <footer className="border-t border-[#E7E4DE] bg-[#F6F5F3] py-8">
        <div className="mx-auto flex max-w-[1120px] flex-col items-center justify-between gap-4 px-4 text-xs text-[#625E58] sm:flex-row">
          <div className="flex items-center gap-2 font-bold text-[#141413]">
            <Storefront size={16} weight="bold" className="text-[#C8281D]" />
            <span>
              {platform?.nameAr || 'مَعزَب'} ({platform?.nameEn || 'Maazab'}) — أحد منتجات{' '}
              {platform?.parentBrand || 'MS Group'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-4 font-semibold">
            <button
              type="button"
              onClick={() => onOpenDemo(demoSlug)}
              className="hover:text-[#141413]"
            >
              تجربة نموذج جَمْر
            </button>
            <a
              href={toWhatsappLink(salesWa)}
              target="_blank"
              rel="noreferrer"
              className="hover:text-[#141413]"
            >
              تواصل مبيعات واتساب
            </a>
            <button
              type="button"
              onClick={onOpenSuperAdmin}
              className="inline-flex items-center gap-1 text-[#8E8980] hover:text-[#141413]"
            >
              <ShieldCheck size={14} weight="bold" />
              <span>لوحة MS Group</span>
            </button>
          </div>
        </div>
      </footer>

      {/* ==================== FREE TRIAL / SALES LEAD CAPTURE MODAL ==================== */}
      {leadModalOpen && (
        <div
          dir="rtl"
          className="fixed inset-0 z-[80] grid place-items-center bg-black/65 p-4 backdrop-blur-[2px]"
          onClick={() => setLeadModalOpen(false)}
        >
          <div
            className="w-full max-w-[460px] overflow-hidden rounded-[26px] bg-white text-[#141413] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between bg-[#141413] px-5 py-3.5 text-white">
              <div>
                <div className="text-sm font-black">اطلب نسخة تجريبية مجانية لمطعمك</div>
                <div className="text-[11px] text-white/65">
                  نجهّز لك منيو حي باسم مطعمك خلال دقائق لتجرّبه بنفسك!
                </div>
              </div>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setLeadModalOpen(false)}
                className="grid h-8 w-8 place-items-center rounded-full bg-white/12 text-white"
              >
                <X size={16} weight="bold" />
              </button>
            </div>

            <div className="p-5">
              {leadSubmitted ? (
                <div className="space-y-4 text-center">
                  <CheckCircle size={42} weight="fill" className="mx-auto text-[#15803D]" />
                  <div>
                    <h3 className="m-0 text-base font-black text-[#141413]">
                      تم استلام طلب مطعم «{leadSubmitted.restaurantName}» بنجاح!
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#625E58]">
                      فريق {platform?.parentBrand || 'MS Group'} استلم بياناتك فوراً وسيتواصل معك على رقمك{' '}
                      <strong className="ltr-num font-mono">{leadSubmitted.phone}</strong>.
                    </p>
                  </div>
                  <div className="flex flex-col gap-2">
                    <a
                      href={toWhatsappLink(
                        salesWa,
                        `مرحباً فريق ${platform?.nameAr || 'مَعزَب'}، سجّلت طلب تجربة لمطعم "${leadSubmitted.restaurantName}" (${leadSubmitted.cityArea}) ورقمي ${leadSubmitted.phone}.`
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#15803D] text-xs font-extrabold text-white"
                    >
                      <WhatsappLogo size={17} weight="fill" />
                      <span>تسريع التجهيز عبر واتساب الآن</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => setLeadModalOpen(false)}
                      className="h-10 rounded-xl border border-[#E7E4DE] text-xs font-bold text-[#625E58]"
                    >
                      إغلاق
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleLeadSubmit} className="space-y-3">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#625E58]">اسم المطعم أو الكافيه *</label>
                    <input
                      required
                      placeholder="مثلاً: برجر المنصور أو شاورما الكرادة"
                      value={leadForm.restaurantName}
                      onChange={(e) => setLeadForm({ ...leadForm, restaurantName: e.target.value })}
                      className="h-10 w-full rounded-xl border border-[#E7E4DE] px-3 text-xs outline-none focus:border-[#141413]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="mb-1 block text-xs font-bold text-[#625E58]">اسمك الكريم</label>
                      <input
                        placeholder="مثلاً: كابتن علي"
                        value={leadForm.ownerName}
                        onChange={(e) => setLeadForm({ ...leadForm, ownerName: e.target.value })}
                        className="h-10 w-full rounded-xl border border-[#E7E4DE] px-3 text-xs outline-none focus:border-[#141413]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-bold text-[#625E58]">رقم الموبايل / واتساب *</label>
                      <input
                        required
                        inputMode="tel"
                        placeholder="077XXXXXXXX"
                        value={leadForm.phone}
                        onChange={(e) => setLeadForm({ ...leadForm, phone: e.target.value })}
                        className="ltr-num h-10 w-full rounded-xl border border-[#E7E4DE] px-3 font-mono text-xs outline-none focus:border-[#141413]"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="mb-1 block text-xs font-bold text-[#625E58]">المنطقة / المحافظة</label>
                      <input
                        placeholder="بغداد - المنصور"
                        value={leadForm.cityArea}
                        onChange={(e) => setLeadForm({ ...leadForm, cityArea: e.target.value })}
                        className="h-10 w-full rounded-xl border border-[#E7E4DE] px-3 text-xs outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-bold text-[#625E58]">نوع المطعم</label>
                      <select
                        value={leadForm.niche}
                        onChange={(e) => setLeadForm({ ...leadForm, niche: e.target.value })}
                        className="h-10 w-full rounded-xl border border-[#E7E4DE] bg-white px-2.5 text-xs font-bold"
                      >
                        <option value="crispy">🍗 كرسبي وبروستد وريزو</option>
                        <option value="burger">🍔 برجر وسماش</option>
                        <option value="shawarma">🌯 شاورما ومشاوي</option>
                        <option value="cafe">☕ كافيه وحلويات</option>
                        <option value="pizza">🍕 بيتزا ومعجنات</option>
                        <option value="general">🍽️ مطعم عام</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#625E58]">الباقة المهتم بها</label>
                    <select
                      value={leadForm.desiredPlan}
                      onChange={(e) => setLeadForm({ ...leadForm, desiredPlan: e.target.value })}
                      className="h-10 w-full rounded-xl border border-[#E7E4DE] bg-white px-2.5 text-xs font-bold"
                    >
                      <option value="dhiyafa">مَعزَب ضيافة (25,000 د.ع / شهرياً)</option>
                      <option value="azeema">مَعزَب عَزيمة (50,000 د.ع / شهرياً)</option>
                      <option value="diwan">دِيوان المَعزَب (100,000 د.ع — POS هدية بالسنوي)</option>
                      <option value="signature">مَعزَب خاص (تملّك دائم لمرة واحدة)</option>
                    </select>
                  </div>
                  <button
                    type="submit"
                    disabled={leadSubmitting}
                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#C8281D] text-sm font-extrabold text-white shadow-md disabled:opacity-50"
                  >
                    <Sparkle size={16} weight="fill" />
                    <span>{leadSubmitting ? 'جاري الإرسال...' : 'أرسل طلب التجربة المجانية الآن'}</span>
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
