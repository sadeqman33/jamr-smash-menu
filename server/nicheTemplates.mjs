import { CRISPY_INITIAL_STORE, INITIAL_STORE } from './seed.mjs';
import { BAGHDAD_NEIGHBORHOODS } from './core.mjs';

export const NICHE_TEMPLATE_CATALOG = [
  {
    id: 'burger',
    labelAr: '🍔 برجر وسماش',
    descAr: 'منيو سماش برجر ودجاج مقرمش كامل + ميزة «اصنع برجرك بنفسك»',
    defaultTheme: 'stage',
  },
  {
    id: 'shawarma',
    labelAr: '🌯 شاورما ومشاوي عراقية',
    descAr: 'صاج شاورما، بوكسات عربي، مشاوي عالفحم، مقبلات ومشروبات',
    defaultTheme: 'joeburger',
  },
  {
    id: 'cafe',
    labelAr: '☕ كافيه وقهوة وحلويات',
    descAr: 'قهوة مختصة باردة وحارة، موهيتو، كوكيز، وبوكسات جمعات',
    defaultTheme: 'twoguys',
  },
  {
    id: 'pizza',
    labelAr: '🍕 بيتزا ومعجنات',
    descAr: 'بيتزا حطب نابولي، أصابع موزاريلا، بوكسات عائلية ومشروبات',
    defaultTheme: 'clean',
  },
  {
    id: 'crispy',
    labelAr: '🍗 كرسبي وريزو وبروستد',
    descAr: 'بروستد مقرمش، ريزو عراقي، زنجر + ميزة «صمّم صينية الكرسبي والريزو»',
    defaultTheme: 'joeburger',
  },
  {
    id: 'empty',
    labelAr: '📋 منيو فارغ جاهز للإدخال',
    descAr: 'تصنيفان مبدئيان وصنف نموذجي واحد للبدء من الصفر بسرعة',
    defaultTheme: 'clean',
  },
];

function findAreaCoords(addressShort) {
  const txt = String(addressShort || '').trim();
  if (txt) {
    const match = BAGHDAD_NEIGHBORHOODS.find(
      (n) => n.nameAr === txt || txt.includes(n.nameAr) || n.nameAr.includes(txt)
    );
    if (match) return { lat: match.lat, lng: match.lng };
  }
  return { lat: 33.3152, lng: 44.3468 };
}

function buildShawarmaPack() {
  return {
    subtitleAr: 'شاورما صاج ومشاوي عالفحم',
    tagline: 'صاج ساخن ومشاوي عراقية أصلية — اطلب مباشرة بدون عمولة',
    categories: [
      { id: 'shawarma', nameAr: 'شاورما وصاج', sort: 1 },
      { id: 'boxes', nameAr: 'بوكسات وعربي', sort: 2 },
      { id: 'grills', nameAr: 'مشاوي عراقية', sort: 3 },
      { id: 'sides', nameAr: 'مقبلات ومشروبات', sort: 4 },
    ],
    modifierGroups: [
      {
        id: 'bread-choice',
        nameAr: 'نوع الخبز',
        type: 'radio',
        required: true,
        defaultOptionId: 'saj',
        categories: ['shawarma'],
        options: [
          { id: 'saj', nameAr: 'خبز صاج محمّص', price: 0 },
          { id: 'samoon', nameAr: 'صمون عراقي حجري', price: 0 },
          { id: 'double-saj', nameAr: 'دبل لحم/دجاج صاج', price: 2000 },
        ],
      },
      {
        id: 'sauce-pref',
        nameAr: 'الصوص المفضّل',
        type: 'radio',
        required: true,
        defaultOptionId: 'garlic',
        categories: ['shawarma', 'boxes'],
        options: [
          { id: 'garlic', nameAr: 'ثومية كريمية', price: 0 },
          { id: 'pomegranate', nameAr: 'دبس رمان أصلي', price: 0 },
          { id: 'spicy-garlic', nameAr: 'ثومية حارة', price: 500 },
        ],
      },
    ],
    addons: [
      { id: 'extra-garlic', nameAr: 'علبة ثومية إضافية', price: 750, categories: ['shawarma', 'boxes', 'grills'] },
      { id: 'extra-cheese', nameAr: 'شيدر ذائب إضافي', price: 1000, categories: ['shawarma', 'boxes'] },
      { id: 'extra-fries', nameAr: 'فنكر مقرمش جانبي', price: 2000, categories: ['shawarma', 'boxes', 'grills'] },
    ],
    menu: [
      {
        id: 'saj-chicken',
        categoryId: 'shawarma',
        nameAr: 'صاج شاورما دجاج عالفحم',
        nameEn: 'CHARCOAL CHICKEN SAJ',
        description: 'شاورما دجاج متبلة بتوابلنا الخاصة مع ثومية ومخلل وبطاطا مقرمشة بخبز صاج ساخن.',
        price: 4500,
        badge: 'الأكثر طلباً',
        spicy: false,
        available: true,
        featured: true,
        image: '/images/jamr-twister.jpg',
        removableIngredients: ['بدون ثومية', 'بدون مخلل', 'بدون بطاطا'],
      },
      {
        id: 'saj-beef',
        categoryId: 'shawarma',
        nameAr: 'صاج شاورما لحم عراقي باللية',
        nameEn: 'IRAQI BEEF SHAWARMA',
        description: 'شرائح لحم عجل عراقي طازج مع طحينية وبصل بالسماق وطماطم مشوية.',
        price: 5500,
        badge: 'شيف',
        spicy: false,
        available: true,
        featured: true,
        image: '/images/jamr-classic.jpg',
        removableIngredients: ['بدون بصل', 'بدون طماطم', 'بدون طحينية'],
      },
      {
        id: 'arabi-double-box',
        categoryId: 'boxes',
        nameAr: 'بوكس شاورما عربي دبل',
        nameEn: 'DOUBLE ARABI BOX',
        description: '١٢ قطعة صاج مقطّع مع فنكر مقرمش، ثومية، كول سلو، ومخلل طازج.',
        price: 8500,
        badge: 'عرض العائلة',
        spicy: false,
        available: true,
        featured: true,
        image: '/images/jamr-duo-box.jpg',
        removableIngredients: ['بدون مخلل', 'بدون كول سلو'],
      },
      {
        id: 'family-shawarma-box',
        categoryId: 'boxes',
        nameAr: 'بوكس الجمعات (مكس دجاج ولحم)',
        nameEn: 'FAMILY SHAWARMA BOX',
        description: '٢٤ قطعة صاج مكس مع فنكر عائلي، ٤ صوصات متنوعة ومشروبات باردة.',
        price: 18500,
        badge: 'توفير',
        spicy: false,
        available: true,
        featured: false,
        image: '/images/jamr-family-box.jpg',
        removableIngredients: ['بدون بصل'],
      },
      {
        id: 'mixed-grill-platter',
        categoryId: 'grills',
        nameAr: 'معون مشاوي مشكل عراقي',
        nameEn: 'IRAQI MIXED GRILL',
        description: 'شيشين كباب عراقي، تكة لحم، وتكة دجاج مع خبز تنور وطماطم مشوية.',
        price: 16000,
        badge: 'عالفحم',
        spicy: false,
        available: true,
        featured: true,
        image: '/images/jamr-monster.jpg',
        removableIngredients: ['بدون بصل مشوي'],
      },
      {
        id: 'crispy-fries-shawarma',
        categoryId: 'sides',
        nameAr: 'فنكر مقرمش بالبهارات',
        nameEn: 'CRISPY FRIES',
        description: 'بطاطا مقلية ذهبية مع بهارات البابريكا المدخنة.',
        price: 2500,
        badge: '',
        spicy: false,
        available: true,
        crossSell: true,
        image: '/images/jamr-fries.jpg',
        removableIngredients: [],
      },
      {
        id: 'pomegranate-drink',
        categoryId: 'sides',
        nameAr: 'موهيتو رمان وليمون منعش',
        nameEn: 'POMEGRANATE MOJITO',
        description: 'بارد ومنعش بقطع النعناع الطازج والثلج المجروش.',
        price: 3500,
        badge: 'بارد',
        spicy: false,
        available: true,
        crossSell: true,
        image: '/images/jamr-mojito.jpg',
        removableIngredients: [],
      },
      {
        id: 'chilled-cola',
        categoryId: 'sides',
        nameAr: 'كولا مثلجة',
        nameEn: 'CHILLED COLA',
        description: 'مشروب غازي بارد جداً.',
        price: 1500,
        badge: '',
        spicy: false,
        available: true,
        crossSell: true,
        image: '/images/jamr-cola-ice.jpg',
        removableIngredients: [],
      },
    ],
  };
}

function buildCafePack() {
  return {
    subtitleAr: 'قهوة مختصة وحلويات طازجة',
    tagline: 'قهوة مختصة محمّصة يومياً وحلويات ساخنة — توصيل سريع لبابك',
    categories: [
      { id: 'coffee', nameAr: 'قهوة مختصة', sort: 1 },
      { id: 'refreshers', nameAr: 'موهيتو ومنعشات', sort: 2 },
      { id: 'desserts', nameAr: 'كوكيز وحلويات', sort: 3 },
      { id: 'boxes', nameAr: 'بوكسات الجمعات', sort: 4 },
    ],
    modifierGroups: [
      {
        id: 'milk-type',
        nameAr: 'نوع الحليب',
        type: 'radio',
        required: true,
        defaultOptionId: 'full-milk',
        categories: ['coffee'],
        options: [
          { id: 'full-milk', nameAr: 'حليب كامل الدسم', price: 0 },
          { id: 'oat-milk', nameAr: 'حليب شوفان نباتي', price: 1250 },
          { id: 'skim-milk', nameAr: 'حليب خالي الدسم', price: 500 },
        ],
      },
      {
        id: 'sweetness',
        nameAr: 'مستوى الحلاوة',
        type: 'radio',
        required: true,
        defaultOptionId: 'regular',
        categories: ['coffee', 'refreshers'],
        options: [
          { id: 'regular', nameAr: 'حلاوة متوازنة', price: 0 },
          { id: 'less-sugar', nameAr: 'سكر قليل', price: 0 },
          { id: 'no-sugar', nameAr: 'بدون سكر', price: 0 },
        ],
      },
    ],
    addons: [
      { id: 'extra-shot', nameAr: 'شوت إسبريسو إضافي', price: 1000, categories: ['coffee'] },
      { id: 'caramel-drizzle', nameAr: 'صوص كراميل مملح', price: 750, categories: ['coffee', 'desserts'] },
    ],
    menu: [
      {
        id: 'iced-spanish-latte',
        categoryId: 'coffee',
        nameAr: 'سبانش لاتيه بارد',
        nameEn: 'ICED SPANISH LATTE',
        description: 'إسبريسو محمّص طازج مع حليب مكثف كريمي وثلج صافي.',
        price: 5000,
        badge: 'الأكثر طلباً',
        spicy: false,
        available: true,
        featured: true,
        image: '/images/jamr-cola-ice.jpg',
        removableIngredients: ['بدون ثلج'],
      },
      {
        id: 'v60-ethiopian',
        categoryId: 'coffee',
        nameAr: 'قهوة مقطرة V60 إثيوبي',
        nameEn: 'ETHIOPIAN V60',
        description: 'تقطير يدوي بإيحاءات فاكهية ناعمة وعطرية.',
        price: 5500,
        badge: 'مختصة',
        spicy: false,
        available: true,
        featured: true,
        image: '/images/jamr-signature-dip.jpg',
        removableIngredients: [],
      },
      {
        id: 'blue-mojito-cafe',
        categoryId: 'refreshers',
        nameAr: 'موهيتو بلو كوراساو',
        nameEn: 'BLUE CURACAO MOJITO',
        description: 'نكهة حمضيات منعشة مع أوراق نعناع طازجة وصودا مثلجة.',
        price: 4500,
        badge: 'منعش',
        spicy: false,
        available: true,
        featured: true,
        crossSell: true,
        image: '/images/jamr-blue-mojito.jpg',
        removableIngredients: ['بدون نعناع'],
      },
      {
        id: 'pomegranate-mojito-cafe',
        categoryId: 'refreshers',
        nameAr: 'موهيتو رمان وباشن فروت',
        nameEn: 'PASSION MOJITO',
        description: 'مزيج فاكهي بارد مثالي لأجواء بغداد.',
        price: 4500,
        badge: '',
        spicy: false,
        available: true,
        crossSell: true,
        image: '/images/jamr-mojito.jpg',
        removableIngredients: [],
      },
      {
        id: 'belgian-cookie',
        categoryId: 'desserts',
        nameAr: 'كوكيز شوكولاتة بلجيكية ساخنة',
        nameEn: 'WARM BELGIAN COOKIE',
        description: 'مخبوزة طازجاً بحشوة شوكولاتة ذائبة وقرمشة خفيفة من الخارج.',
        price: 4500,
        badge: 'ساخنة',
        spicy: false,
        available: true,
        featured: true,
        crossSell: true,
        image: '/images/jamr-choco-cookie.jpg',
        removableIngredients: [],
      },
      {
        id: 'cookie-coffee-box',
        categoryId: 'boxes',
        nameAr: 'بوكس الجمعات (4 مشروبات + 4 كوكيز)',
        nameEn: 'GATHERING CAFE BOX',
        description: 'بوكس فاخر للمكتب أو الأصدقاء يجمع أشهى الكوكيز مع ٤ مشروبات باردة.',
        price: 22000,
        badge: 'توفير',
        spicy: false,
        available: true,
        featured: true,
        image: '/images/jamr-box.jpg',
        removableIngredients: [],
      },
    ],
  };
}

function buildPizzaPack() {
  return {
    subtitleAr: 'بيتزا نابولي عالحطب ومعجنات',
    tagline: 'عجينة مخمّرة ٤٨ ساعة ومخبوزة عالحطب — توصل حارة لبيتك',
    categories: [
      { id: 'pizza', nameAr: 'بيتزا عالحطب', sort: 1 },
      { id: 'appetizers', nameAr: 'مقبلات وأصابع جبن', sort: 2 },
      { id: 'boxes', nameAr: 'بوكسات العائلة', sort: 3 },
      { id: 'drinks', nameAr: 'مشروبات باردة', sort: 4 },
    ],
    modifierGroups: [
      {
        id: 'pizza-size',
        nameAr: 'حجم البيتزا',
        type: 'radio',
        required: true,
        defaultOptionId: 'medium',
        categories: ['pizza'],
        options: [
          { id: 'medium', nameAr: 'وسط (8 قطع)', price: 0 },
          { id: 'large', nameAr: 'كبير عائلي (12 قطعة)', price: 3500 },
        ],
      },
    ],
    addons: [
      { id: 'stuffed-crust', nameAr: 'أطراف محشوة جبن موزاريلا', price: 2000, categories: ['pizza'] },
      { id: 'ranch-dip', nameAr: 'صوص رانش غمس', price: 1000, categories: ['pizza', 'appetizers'] },
    ],
    menu: [
      {
        id: 'smoked-pepperoni',
        categoryId: 'pizza',
        nameAr: 'بيتزا بيبروني مدخن حلال',
        nameEn: 'SMOKED PEPPERONI PIZZA',
        description: 'صلصة طماطم سان مارزانو، جبن موزاريلا طازج، وبيبروني بقري مقرمش.',
        price: 11000,
        badge: 'الأكثر طلباً',
        spicy: false,
        available: true,
        featured: true,
        image: '/images/jamr-fire.jpg',
        removableIngredients: ['بدون أوريغانو'],
      },
      {
        id: 'truffle-mushroom-pizza',
        categoryId: 'pizza',
        nameAr: 'بيتزا ترفل ومشروم بري',
        nameEn: 'TRUFFLE MUSHROOM PIZZA',
        description: 'كريمة الترفل الأسود مع مشروم مشوي وجبن بارميزان معتّق.',
        price: 13000,
        badge: 'فاخر',
        spicy: false,
        available: true,
        featured: true,
        image: '/images/jamr-truffle.jpg',
        removableIngredients: [],
      },
      {
        id: 'bbq-chicken-pizza',
        categoryId: 'pizza',
        nameAr: 'بيتزا دجاج باربيكيو مدخن',
        nameEn: 'SMOKY BBQ CHICKEN',
        description: 'قطع دجاج مشوي مع صوص باربيكيو مدخن وبصل أحمر وجبن موزاريلا.',
        price: 12000,
        badge: '',
        spicy: false,
        available: true,
        featured: true,
        image: '/images/jamr-bbq.jpg',
        removableIngredients: ['بدون بصل'],
      },
      {
        id: 'mozzarella-sticks-pz',
        categoryId: 'appetizers',
        nameAr: 'أصابع موزاريلا مقرمشة (6 قطع)',
        nameEn: 'MOZZARELLA STICKS',
        description: 'مقلية ذهبية مع صوص مارينارا دافئ.',
        price: 5000,
        badge: 'مقرمش',
        spicy: false,
        available: true,
        crossSell: true,
        image: '/images/jamr-mozzarella.jpg',
        removableIngredients: [],
      },
      {
        id: 'family-pizza-box',
        categoryId: 'boxes',
        nameAr: 'بوكس العائلة (2 بيتزا وسط + مقبلات + كولا)',
        nameEn: 'FAMILY PIZZA COMBO',
        description: 'عرض متكامل للجمعات يكفي ٤ أشخاص بسعر موفّر.',
        price: 24000,
        badge: 'أقوى عرض',
        spicy: false,
        available: true,
        featured: true,
        image: '/images/jamr-family-box.jpg',
        removableIngredients: [],
      },
      {
        id: 'cola-pizza',
        categoryId: 'drinks',
        nameAr: 'كولا مثلجة',
        nameEn: 'CHILLED COLA',
        description: 'مشروب غازي بارد جداً.',
        price: 1500,
        badge: '',
        spicy: false,
        available: true,
        crossSell: true,
        image: '/images/jamr-cola-ice.jpg',
        removableIngredients: [],
      },
    ],
  };
}

function buildEmptyPack() {
  return {
    subtitleAr: 'مطعم وطلبات مباشرة',
    tagline: 'اطلب مباشرة بدون عمولة — توصيل سريع أو استلام من الفرع',
    categories: [
      { id: 'main', nameAr: 'الأصناف الرئيسية', sort: 1 },
      { id: 'drinks', nameAr: 'المشروبات', sort: 2 },
    ],
    modifierGroups: [],
    addons: [],
    menu: [
      {
        id: 'sample-dish-1',
        categoryId: 'main',
        nameAr: 'وجبة تجريبية أولى (عدّلها من لوحة الإدارة)',
        nameEn: 'SIGNATURE DISH',
        description: 'يمكنك تعديل الاسم والسعر والصورة وإضافة أصنافك خلال ثوانٍ من لوحة الإدارة.',
        price: 7500,
        badge: 'مميز',
        spicy: false,
        available: true,
        featured: true,
        image: '/images/jamr-classic.jpg',
        removableIngredients: [],
      },
    ],
  };
}

export function buildTenantSeedFromTemplate({
  templateId = 'burger',
  slug,
  nameAr,
  nameEn = '',
  theme = 'clean',
  phonePrimary = '07700000000',
  addressShort = 'بغداد',
  sourceTenantData = null,
}) {
  const cleanDigits = String(phonePrimary || '').replace(/\D/g, '');
  const whatsappIntl = cleanDigits.startsWith('0')
    ? `964${cleanDigits.slice(1)}`
    : cleanDigits || '9647700000000';
  const branchCoords = findAreaCoords(addressShort);

  const base = structuredClone(INITIAL_STORE);
  let subtitleAr = 'مطعم وطلبات سريعة';
  let tagline = 'اطلب مباشرة بدون عمولة — توصيل سريع أو استلام من الفرع';

  if (String(templateId || '').startsWith('clone:') && sourceTenantData) {
    base.categories = structuredClone(sourceTenantData.categories || base.categories);
    base.menu = structuredClone(sourceTenantData.menu || base.menu);
    base.modifierGroups = structuredClone(sourceTenantData.modifierGroups || []);
    base.addons = structuredClone(sourceTenantData.addons || []);
    if (sourceTenantData.burgerBuilder) {
      base.burgerBuilder = structuredClone(sourceTenantData.burgerBuilder);
    }
    subtitleAr = sourceTenantData.storeInfo?.subtitleAr || subtitleAr;
    tagline = sourceTenantData.storeInfo?.tagline || tagline;
  } else if (templateId === 'shawarma') {
    const pack = buildShawarmaPack();
    subtitleAr = pack.subtitleAr;
    tagline = pack.tagline;
    base.categories = pack.categories;
    base.modifierGroups = pack.modifierGroups;
    base.addons = pack.addons;
    base.menu = pack.menu;
    base.burgerBuilder = { ...base.burgerBuilder, enabled: false };
  } else if (templateId === 'cafe') {
    const pack = buildCafePack();
    subtitleAr = pack.subtitleAr;
    tagline = pack.tagline;
    base.categories = pack.categories;
    base.modifierGroups = pack.modifierGroups;
    base.addons = pack.addons;
    base.menu = pack.menu;
    base.burgerBuilder = { ...base.burgerBuilder, enabled: false };
  } else if (templateId === 'pizza') {
    const pack = buildPizzaPack();
    subtitleAr = pack.subtitleAr;
    tagline = pack.tagline;
    base.categories = pack.categories;
    base.modifierGroups = pack.modifierGroups;
    base.addons = pack.addons;
    base.menu = pack.menu;
    base.burgerBuilder = { ...base.burgerBuilder, enabled: false };
    base.pizzaBuilder = { ...(base.pizzaBuilder || {}), enabled: true };
  } else if (templateId === 'crispy') {
    const pack = structuredClone(CRISPY_INITIAL_STORE);
    subtitleAr = pack.storeInfo.subtitleAr;
    tagline = pack.storeInfo.tagline;
    base.categories = pack.categories;
    base.modifierGroups = pack.modifierGroups;
    base.addons = pack.addons;
    base.menu = pack.menu;
    base.burgerBuilder = { ...base.burgerBuilder, enabled: false };
    base.pizzaBuilder = { ...(base.pizzaBuilder || {}), enabled: false };
    base.trayBuilder = { ...(pack.trayBuilder || {}), enabled: true };
  } else if (templateId === 'empty') {
    const pack = buildEmptyPack();
    subtitleAr = pack.subtitleAr;
    tagline = pack.tagline;
    base.categories = pack.categories;
    base.modifierGroups = pack.modifierGroups;
    base.addons = pack.addons;
    base.menu = pack.menu;
    base.burgerBuilder = { ...base.burgerBuilder, enabled: false };
  } else {
    // 'burger' — full smash burger template with Burger Builder enabled
    subtitleAr = 'برجر سماش ودجاج مقرمش';
    base.burgerBuilder = { ...base.burgerBuilder, enabled: true };
  }

  base.storeInfo = {
    ...base.storeInfo,
    nameAr: String(nameAr || slug).trim(),
    nameEn: String(nameEn || slug).trim().toUpperCase(),
    subtitleAr,
    handle: `@${slug}`,
    tagline,
    addressAr: `بغداد – ${addressShort}`,
    addressShort: addressShort || 'بغداد',
    coordinates: branchCoords,
    phonePrimary: phonePrimary || '07700000000',
    whatsappIntl,
    rating: 4.8,
    reviewCount: 24,
  };
  base.settings.theme = ['clean', 'joeburger', 'twoguys', 'stage'].includes(theme) ? theme : 'clean';
  base.branches = [
    {
      id: 'main',
      nameAr: `فرع ${nameAr || slug} الرئيسي`,
      addressAr: `بغداد – ${addressShort}`,
      coordinates: branchCoords,
      phone: phonePrimary || '07700000000',
      whatsappIntl,
      active: true,
    },
  ];
  base.promoCodes = [
    {
      code: 'WELCOME10',
      type: 'percent',
      value: 10,
      maxDiscount: 3000,
      minSubtotal: 8000,
      active: true,
      labelAr: 'خصم ترحيبي 10% (بحد أقصى 3,000 د.ع)',
    },
  ];
  base.nextOrderSeq = 101;
  base.orders = [];
  return base;
}
