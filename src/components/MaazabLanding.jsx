import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BellRinging,
  CheckCircle,
  Crown,
  DeviceMobile,
  DeviceTabletSpeaker,
  Flame,
  Gift,
  Lightning,
  MapTrifold,
  Megaphone,
  Printer,
  QrCode,
  ShieldCheck,
  Sparkle,
  Storefront,
  WhatsappLogo,
} from '@phosphor-icons/react';
import { cn } from '../lib/cn';
import { formatIQD, toWhatsappLink } from '../lib/api';

const THEME_SHOWCASE = [
  {
    id: 'stage',
    title: 'المجسّم الحي (3D Stage)',
    subtitle: 'بركر مفرّغ بدون إطار + مختبر تصميم البرجر 3D التفاعلي (فرّ البرجر 360° وفكّك طبقاته) بأي لون',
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
  onOpenDemo,
  onOpenSuperAdmin,
}) {
  const [billing, setBilling] = useState('annual'); // 'monthly' | 'annual'
  const [dailyOrders, setDailyOrders] = useState(35);

  const avgOrderIQD = 14000;
  const savings = useMemo(() => {
    const monthlyGmv = dailyOrders * avgOrderIQD * 30;
    const commissionSavedMonth = Math.round(monthlyGmv * 0.25);
    return {
      monthlyGmv,
      commissionSavedMonth,
      commissionSavedYear: commissionSavedMonth * 12,
    };
  }, [dailyOrders]);

  const subscriptionPlans = useMemo(() => plans.filter((p) => !p.oneTime), [plans]);
  const signaturePlan = useMemo(() => plans.find((p) => p.oneTime), [plans]);

  const salesWa = platform?.salesWhatsapp || '9647704008822';
  const posPrice = Number(platform?.posHardwarePrice || 250000);

  function planWhatsappUrl(plan) {
    if (plan.oneTime) {
      return toWhatsappLink(
        salesWa,
        `مرحباً فريق ${platform?.nameAr || 'مَعزَب'} (${platform?.parentBrand || 'MS Group'})، أرغب بطلب باقة "${plan.nameAr}" (بناء وتملّك نظام خاص لمطعمي لمرة واحدة).`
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
      `مرحباً فريق ${platform?.nameAr || 'مَعزَب'} (${platform?.parentBrand || 'MS Group'})، أرغب بالاشتراك في باقة "${plan.nameAr}" — ${cycleText} (${formatIQD(priceVal)})${giftNote}.`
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
              onClick={() => onOpenDemo(demoSlug)}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#141413] px-3.5 text-xs font-bold text-white transition-opacity hover:opacity-90"
            >
              <Flame size={15} weight="fill" className="text-[#FF562A]" />
              <span>جرّب المنيو الحي</span>
            </button>
          </div>
        </div>
      </header>

      {/* ==================== HERO + COMMISSION SAVINGS CALCULATOR ==================== */}
      <section className="mx-auto max-w-[1120px] px-4 pt-10 pb-12 sm:pt-14 sm:pb-16">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#E7E4DE] bg-white px-3.5 py-1.5 text-xs font-bold text-[#141413] shadow-2xs">
              <span className="h-2 w-2 rounded-full bg-[#15803D]" />
              <span>
                {platform?.parentBrand || 'MS Group'} · مصمم خصيصاً لمطاعم وكافيهات العراق
              </span>
            </div>

            <h1 className="m-0 text-[34px] font-black leading-[1.14] tracking-tight text-[#141413] sm:text-[48px]">
              خلّي طلبات مطعمك تجيك مباشرة..{' '}
              <span className="text-[#C8281D]">بدون ٢٥٪ عمولة</span> تطبيقات التوصيل.
            </h1>

            <p className="m-0 max-w-[580px] text-[15px] leading-relaxed text-[#625E58] sm:text-base">
              مع نظام <strong>{platform?.nameAr || 'مَعزَب'}</strong> تحصل على منيو إلكتروني بمستوى
              أقوى براندات بغداد، خريطة تحديد الموقع وحساب التوصيل تلقائياً، ربط بكسلات إعلانات
              إنستغرام وتيك توك، وجهاز استلام الطلبات الذكي على كاونتر الكاشير — إما{' '}
              <strong>باشتراك يبدأ من 25,000 د.ع</strong> أو <strong>بتملّك خاص لمرة واحدة</strong>.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="#pricing"
                className="inline-flex h-12 items-center gap-2 rounded-2xl bg-[#C8281D] px-6 text-sm font-extrabold text-white shadow-[0_10px_24px_rgba(200,40,29,0.28)] transition-transform active:scale-98"
              >
                <span>شوف الباقات (تبدأ بـ 25 ألف)</span>
                <ArrowLeft size={16} weight="bold" />
              </a>

              <button
                type="button"
                onClick={() => onOpenDemo(demoSlug)}
                className="inline-flex h-12 items-center gap-2 rounded-2xl border border-[#D8D4CC] bg-white px-5 text-sm font-extrabold text-[#141413] hover:bg-[#FAF9F7]"
              >
                <DeviceMobile size={18} weight="bold" className="text-[#C8281D]" />
                <span>تجربة نموذج «جَمْر» لايف</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs font-bold text-[#625E58]">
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

          {/* Interactive Iraqi Commission Savings Calculator */}
          <div className="lg:col-span-5">
            <div className="rounded-[28px] border border-[#E7E4DE] bg-white p-6 shadow-[0_16px_40px_rgba(20,20,19,0.06)]">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-[#C8281D]">حاسبة التوفير الفوري</div>
                  <h2 className="mt-0.5 m-0 text-lg font-extrabold text-[#141413]">
                    شكد تروح عليك عمولات بالشهر؟
                  </h2>
                </div>
                <span className="grid h-10 w-10 place-items-center rounded-2xl bg-[#FDF2F1] text-[#C8281D]">
                  <Lightning size={20} weight="fill" />
                </span>
              </div>

              <div className="mt-5 rounded-2xl bg-[#FAF9F7] p-4 ring-1 ring-[#ECEAE4]">
                <div className="flex items-baseline justify-between text-xs font-bold">
                  <span className="text-[#625E58]">عدد طلبات مطعمك المباشرة يومياً</span>
                  <span className="ltr-num font-mono text-lg font-black text-[#141413]">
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
                  className="mt-3 w-full accent-[#C8281D]"
                />
                <div className="mt-1 flex justify-between text-[10.5px] font-semibold text-[#8E8980]">
                  <span>10 طلبات</span>
                  <span>متوسط السلة 14,000 د.ع</span>
                  <span>150 طلب</span>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2.5">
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

              <div className="mt-4 rounded-xl bg-[#FAF9F7] px-3.5 py-2.5 text-center text-xs font-semibold text-[#625E58]">
                يعني اشتراك باقة <strong>مَعزَب ضيافة (25,000 د.ع)</strong> يطلع سعره من{' '}
                <strong className="text-[#141413]">أول يوم شغل فقط!</strong>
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
    </div>
  );
}
