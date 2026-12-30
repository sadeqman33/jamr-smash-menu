import React, { forwardRef, useImperativeHandle, useMemo } from 'react';
import {
  PIZZA_BASE_ASSET_MAP,
  PIZZA_CHEESE_ASSET,
  PIZZA_COMBO_ASSETS,
  computeToppingPlacements,
} from '../lib/pizzaBuilder';
import { formatIQD } from '../lib/api';
import { cn } from '../lib/cn';

/**
 * Glossy organic pizzeria squeeze-bottle drizzle overlay (Ranch, Hot Honey, Olive Oil, Smoky BBQ)
 */
function PizzaDrizzleSvg({ color = '#F6F4EC', seed = 0 }) {
  const rot = ((seed - 1) * 47 - 18) % 360;
  return (
    <svg
      viewBox="0 0 200 200"
      className="pointer-events-none absolute inset-0 h-full w-full select-none drop-shadow-[0_1.5px_2px_rgba(32,12,4,0.26)]"
      style={{ transform: `rotate(${rot}deg)` }}
      aria-hidden="true"
    >
      <path
        d="M 46,66 C 68,52 128,44 148,58 C 164,70 42,84 44,100 C 46,116 160,98 156,118 C 152,136 52,124 62,142 C 70,154 128,144 142,136"
        fill="none"
        stroke={color}
        strokeWidth="2.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeOpacity="0.84"
      />
      <path
        d="M 50,65 C 72,52 124,46 144,58 C 158,68 48,84 49,99 C 50,113 154,99 151,117 C 148,132 58,124 67,140"
        fill="none"
        stroke="rgba(255,255,255,0.48)"
        strokeWidth="1.05"
        strokeLinecap="round"
      />
    </svg>
  );
}

function loadImg(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/**
 * Photorealistic Top-Down Overhead Wood-Fired Pizza Stage.
 * Renders real 90-degree overhead macro .webp cutouts for crust, bubbly mozzarella,
 * deterministic polar-ring Full / Right Half / Left Half / Double toppings,
 * base sauce swirl overlays, finish drizzles, combo sidekicks, and 1080x1350 Story Card PNG export.
 */
export const PizzaPhotoStage = forwardRef(function PizzaPhotoStage(
  { spec, builderConfig, compact = false, showHalfLabels = true },
  ref
) {
  const sizeScale = useMemo(() => {
    if (spec?.sizeId === 'small') return 0.84;
    if (spec?.sizeId === 'large') return 1.03;
    return 0.94;
  }, [spec?.sizeId]);

  const baseSrc = PIZZA_BASE_ASSET_MAP[spec?.crustId] || PIZZA_BASE_ASSET_MAP.neapolitan;

  const pieces = useMemo(() => computeToppingPlacements(spec), [spec]);

  const hasHalfAndHalf = useMemo(
    () => Object.values(spec?.toppings || {}).some((p) => p === 'right' || p === 'left'),
    [spec?.toppings]
  );

  const activeDrizzles = useMemo(() => {
    const meta = builderConfig?.drizzles || [];
    return (spec?.drizzles || []).map((id, idx) => {
      const found = meta.find((d) => d.id === id);
      return {
        id,
        color:
          found?.color ||
          (id === 'hot-honey'
            ? '#E58E1A'
            : id === 'garlic-olive'
            ? '#C9A227'
            : id === 'bbq-drizzle'
            ? '#4A180D'
            : '#F6F4EC'),
        seed: idx + 1,
      };
    });
  }, [spec?.drizzles, builderConfig?.drizzles]);

  useImperativeHandle(
    ref,
    () => ({
      async exportStoryCardPng(evalRes, storeInfo) {
        const out = document.createElement('canvas');
        out.width = 1080;
        out.height = 1350;
        const ctx = out.getContext('2d');
        if (!ctx) return false;

        // Warm Neapolitan oven crimson gradient
        const bgGrad = ctx.createLinearGradient(0, 0, 0, out.height);
        bgGrad.addColorStop(0, '#9E1F14');
        bgGrad.addColorStop(0.55, '#6B120B');
        bgGrad.addColorStop(1, '#320704');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, out.width, out.height);

        // Warm cream culinary card
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(72, 224, 936, 756, 56);
        const stageGrad = ctx.createRadialGradient(540, 600, 40, 540, 600, 500);
        stageGrad.addColorStop(0, '#FFFDF9');
        stageGrad.addColorStop(0.62, '#FBF1E3');
        stageGrad.addColorStop(1, '#EFE0CA');
        ctx.fillStyle = stageGrad;
        ctx.fill();
        ctx.restore();

        // Top Brand & Title
        ctx.textAlign = 'center';
        ctx.fillStyle = '#FFB020';
        ctx.font = '900 40px sans-serif';
        ctx.fillText(storeInfo?.nameAr || 'فُورنو | FORNO', 540, 102);

        ctx.fillStyle = '#FFF8F2';
        ctx.font = '800 52px sans-serif';
        ctx.fillText(
          evalRes?.customName ? `«${evalRes.customName}»` : 'بيتزتي الخاصة عالحطب',
          540,
          178
        );

        // Draw pizza centered at (540, 602), diameter 620px
        const cx = 540;
        const cy = 602;
        const dia = 620;
        const x0 = cx - dia / 2;
        const y0 = cy - dia / 2;

        const [baseImg, mozzImg] = await Promise.all([
          loadImg(baseSrc),
          spec?.hasMozzarella !== false ? loadImg(PIZZA_CHEESE_ASSET) : Promise.resolve(null),
        ]);

        if (baseImg) {
          ctx.save();
          ctx.shadowColor = 'rgba(48, 22, 8, 0.30)';
          ctx.shadowBlur = 32;
          ctx.shadowOffsetY = 16;
          ctx.drawImage(baseImg, x0, y0, dia, dia);
          ctx.restore();
        }

        // Base sauce tint for alfredo / smoky-bbq
        if (spec?.baseSauceId === 'alfredo' || spec?.baseSauceId === 'smoky-bbq') {
          ctx.save();
          ctx.beginPath();
          ctx.arc(cx, cy, dia * 0.38, 0, Math.PI * 2);
          ctx.fillStyle =
            spec.baseSauceId === 'alfredo'
              ? 'rgba(246, 238, 218, 0.90)'
              : 'rgba(92, 31, 14, 0.85)';
          ctx.fill();
          ctx.restore();
        }

        // Bubbly mozzarella blanket
        if (mozzImg) {
          const mw = dia * 0.74;
          ctx.save();
          ctx.globalAlpha = 0.94;
          ctx.drawImage(mozzImg, cx - mw / 2, cy - mw / 2, mw, mw);
          if (spec?.extraCheese) {
            ctx.translate(cx, cy);
            ctx.rotate(0.75);
            const mw2 = dia * 0.68;
            ctx.drawImage(mozzImg, -mw2 / 2, -mw2 / 2, mw2, mw2);
          }
          ctx.restore();
        }

        // Load unique topping images & draw every piece
        const uniqueSrcs = [...new Set(pieces.map((p) => p.src))];
        const imgEntries = await Promise.all(uniqueSrcs.map(async (s) => [s, await loadImg(s)]));
        const imgMap = Object.fromEntries(imgEntries);

        for (const p of pieces) {
          const im = imgMap[p.src];
          if (!im) continue;
          const pw = (p.sizePct / 100) * dia;
          const ph = (im.height / Math.max(1, im.width)) * pw;
          const px = x0 + (p.xPct / 100) * dia;
          const py = y0 + (p.yPct / 100) * dia;
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate((p.rotDeg * Math.PI) / 180);
          ctx.shadowColor = 'rgba(38, 16, 6, 0.34)';
          ctx.shadowBlur = 10;
          ctx.shadowOffsetY = 5;
          ctx.drawImage(im, -pw / 2, -ph / 2, pw, ph);
          ctx.restore();
        }

        // Bottom spec footer
        ctx.fillStyle = 'rgba(0,0,0,0.44)';
        ctx.beginPath();
        ctx.roundRect(88, 1020, 904, 240, 38);
        ctx.fill();

        ctx.fillStyle = '#FFB020';
        ctx.font = '900 54px sans-serif';
        ctx.fillText(
          `${formatIQD(evalRes?.unitPrice || 0)}  ·  ~${evalRes?.totalCalories || 0} سعرة`,
          540,
          1112
        );

        ctx.fillStyle = '#FFF8F2';
        ctx.font = '600 28px sans-serif';
        const recipeLine = (evalRes?.summaryParts || []).slice(0, 6).join(' · ');
        ctx.fillText(recipeLine.slice(0, 66), 540, 1188);

        const a = document.createElement('a');
        a.href = out.toDataURL('image/png');
        a.download = `maazab-custom-pizza-${Date.now().toString(36)}.png`;
        a.click();
        return true;
      },
    }),
    [baseSrc, pieces, spec?.baseSauceId, spec?.extraCheese, spec?.hasMozzarella]
  );

  return (
    <div
      className={cn(
        'relative flex h-full w-full select-none items-center justify-center overflow-hidden',
        compact ? 'p-1' : 'p-2.5'
      )}
    >
      {/* Subtle warm wood-fired oven glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-4 rounded-full opacity-90 blur-2xl"
        style={{
          background:
            'radial-gradient(circle, rgba(255, 206, 148, 0.50) 0%, rgba(255, 245, 232, 0) 70%)',
        }}
      />

      {/* Combo sidekicks tucked cleanly behind corners when Combo Meal is ON */}
      {spec?.isComboMeal && !compact && (
        <>
          <img
            src={PIZZA_COMBO_ASSETS.fries}
            alt="بطاطا مقرمشة"
            className="burger-layer-enter pointer-events-none absolute bottom-2 left-2 z-[4] w-[72px] -rotate-6 object-contain drop-shadow-[0_8px_8px_rgba(48,22,8,0.22)] sm:w-[96px]"
          />
          <img
            src={PIZZA_COMBO_ASSETS.drink}
            alt="مشروب بارد"
            className="burger-layer-enter pointer-events-none absolute bottom-2 right-2 z-[4] w-[66px] rotate-6 object-contain drop-shadow-[0_8px_8px_rgba(48,22,8,0.22)] sm:w-[88px]"
          />
        </>
      )}

      {/* Main Round Top-Down Overhead Wood-Fired Pizza Canvas */}
      <div
        className={cn(
          'relative z-10 aspect-square transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
          compact ? 'w-[186px] sm:w-[216px]' : 'w-[198px] sm:w-[280px]'
        )}
        style={{ transform: `scale(${sizeScale})` }}
      >
        {/* 1. Wood-Fired Pizza Crust & San Marzano Base */}
        <img
          src={baseSrc}
          alt={spec?.crustId || 'neapolitan'}
          draggable={false}
          className="block h-full w-full object-contain drop-shadow-[0_14px_16px_rgba(52,22,8,0.28)]"
        />

        {/* 2. Alternate Base Sauce Swirl (White Alfredo Garlic / Smoky BBQ) */}
        {spec?.baseSauceId === 'alfredo' && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-[12%] z-[11] rounded-full transition-opacity duration-300"
            style={{
              background:
                'radial-gradient(circle at 46% 44%, #FCF7EA 0%, #F4E9CE 55%, #E7D6B0 84%, rgba(231,214,176,0) 100%)',
              boxShadow: 'inset 0 0 18px rgba(176, 146, 92, 0.25)',
            }}
          />
        )}
        {spec?.baseSauceId === 'smoky-bbq' && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-[12%] z-[11] rounded-full transition-opacity duration-300"
            style={{
              background:
                'radial-gradient(circle at 44% 44%, #7A2B14 0%, #5B1E0E 58%, #3F1207 86%, rgba(63,18,7,0) 100%)',
              boxShadow: 'inset 0 0 18px rgba(255, 178, 108, 0.18)',
            }}
          />
        )}

        {/* 3. Bubbly Melted Fior Di Latte Mozzarella Blanket */}
        {spec?.hasMozzarella !== false && (
          <>
            <div className="pointer-events-none absolute inset-0 z-[14] flex items-center justify-center">
              <img
                src={PIZZA_CHEESE_ASSET}
                alt=""
                aria-hidden="true"
                draggable={false}
                className="w-[74%] object-contain opacity-[0.93] drop-shadow-[0_2px_4px_rgba(64,26,8,0.18)] transition-all duration-300"
              />
            </div>
            {spec?.extraCheese && (
              <div
                className="pointer-events-none absolute inset-0 z-[15] flex items-center justify-center"
                style={{ transform: 'rotate(42deg)' }}
              >
                <img
                  src={PIZZA_CHEESE_ASSET}
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  className="burger-layer-enter w-[68%] object-contain opacity-[0.88] drop-shadow-[0_3px_5px_rgba(64,26,8,0.18)]"
                />
              </div>
            )}
          </>
        )}

        {/* 4. Subtle Dashed Half & Half Divider Guide when right/left toppings exist */}
        {hasHalfAndHalf && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-[10%] left-1/2 z-[35] w-0 -translate-x-1/2 border-l-2 border-dashed border-white/80 drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)]"
          >
            {showHalfLabels && !compact && (
              <>
                <span className="absolute -top-1 left-2 rounded-full bg-black/68 px-2 py-0.5 text-[9px] font-black whitespace-nowrap text-white shadow-sm backdrop-blur-xs">
                  نص يمين
                </span>
                <span className="absolute -top-1 right-2 rounded-full bg-black/68 px-2 py-0.5 text-[9px] font-black whitespace-nowrap text-white shadow-sm backdrop-blur-xs">
                  نص يسار
                </span>
              </>
            )}
          </div>
        )}

        {/* 5. Real Overhead Macro Topping Cutouts Scattered Deterministically */}
        {pieces.map((p) => (
          <div
            key={p.key}
            style={{
              left: `${p.xPct}%`,
              top: `${p.yPct}%`,
              width: `${p.sizePct}%`,
              zIndex: p.zIndex,
              transform: `translate(-50%, -50%) rotate(${p.rotDeg}deg)`,
            }}
            className="pointer-events-none absolute"
          >
            <img
              src={p.src}
              alt=""
              aria-hidden="true"
              draggable={false}
              style={{
                animationDelay: `${p.delayMs}ms`,
              }}
              className="burger-layer-enter block h-auto w-full object-contain drop-shadow-[0_3px_3px_rgba(32,12,4,0.34)]"
            />
          </div>
        ))}

        {/* 6. Artisan Finish Drizzles Swirled Across Top */}
        {activeDrizzles.map((d) => (
          <div key={d.id} className="pointer-events-none absolute inset-[6%] z-[32]">
            <PizzaDrizzleSvg color={d.color} seed={d.seed} />
          </div>
        ))}
      </div>
    </div>
  );
});
