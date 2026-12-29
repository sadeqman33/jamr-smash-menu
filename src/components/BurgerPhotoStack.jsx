import React, { forwardRef, useImperativeHandle, useMemo } from 'react';
import {
  BUILDER_COMBO_ASSETS,
  buildAnatomicalLayers,
  getLayerAsset,
} from '../lib/burgerBuilder';
import { formatIQD } from '../lib/api';
import { cn } from '../lib/cn';

/**
 * Glossy realistic culinary sauce ribbon SVG with wet specular highlight,
 * natural front drips, and optional herb/truffle flecks.
 */
function SauceRibbonLayer({ color = '#E05A2B', flecks = null, seed = 0 }) {
  const gradId = `sauce-grad-${seed}-${String(color).replace('#', '')}`;
  const mirror = seed % 2 === 1;
  return (
    <svg
      viewBox="0 0 220 44"
      className="h-auto w-full select-none overflow-visible drop-shadow-[0_3px_3px_rgba(32,12,4,0.22)]"
      style={{ transform: mirror ? 'scaleX(-1)' : undefined }}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.34" />
          <stop offset="28%" stopColor={color} stopOpacity="1" />
          <stop offset="85%" stopColor={color} stopOpacity="1" />
          <stop offset="100%" stopColor="#1B0A04" stopOpacity="0.38" />
        </linearGradient>
      </defs>
      {/* Base solid sauce body */}
      <path
        d="M14,14 C34,6 68,5 110,6 C152,5 186,6 206,14 C214,17 212,24 202,25 C191,26 186,21 178,24 C170,27 167,38 159,37 C152,36 151,25 142,24 C131,23 125,30 116,30 C106,30 100,23 90,25 C80,27 77,41 68,40 C60,39 59,26 49,25 C38,24 31,29 22,26 C11,23 6,17 14,14 Z"
        fill={color}
      />
      {/* Specular volume shading overlay */}
      <path
        d="M14,14 C34,6 68,5 110,6 C152,5 186,6 206,14 C214,17 212,24 202,25 C191,26 186,21 178,24 C170,27 167,38 159,37 C152,36 151,25 142,24 C131,23 125,30 116,30 C106,30 100,23 90,25 C80,27 77,41 68,40 C60,39 59,26 49,25 C38,24 31,29 22,26 C11,23 6,17 14,14 Z"
        fill={`url(#${gradId})`}
        style={{ mixBlendMode: 'soft-light' }}
      />
      {/* Wet light catch reflections */}
      <path
        d="M36,12 C62,9 92,9 124,10"
        fill="none"
        stroke="rgba(255,255,255,0.52)"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M148,12 C168,12 182,14 192,16"
        fill="none"
        stroke="rgba(255,255,255,0.42)"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <ellipse cx="69" cy="34" rx="2.3" ry="3.5" fill="rgba(255,255,255,0.45)" />
      <ellipse cx="160" cy="31" rx="2" ry="3" fill="rgba(255,255,255,0.42)" />
      {/* Optional truffle / herb flecks */}
      {flecks && (
        <g fill={flecks} opacity="0.82">
          <circle cx="48" cy="17" r="1.8" />
          <circle cx="74" cy="21" r="1.5" />
          <circle cx="98" cy="15" r="1.9" />
          <circle cx="122" cy="22" r="1.6" />
          <circle cx="144" cy="16" r="1.8" />
          <circle cx="166" cy="23" r="1.5" />
          <circle cx="184" cy="18" r="1.7" />
          <circle cx="67" cy="31" r="1.3" />
          <circle cx="158" cy="29" r="1.3" />
        </g>
      )}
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
 * Photorealistic stacked food-photography burger stage.
 * Renders real macro studio .webp cutouts anatomically stacked over a warm
 * appetizing cream culinary pedestal with soft depth shadows, floating crown bun,
 * combo fries/cola cutouts, tap-to-spread view, and 1080x1350 Story Card export.
 */
export const BurgerPhotoStack = forwardRef(function BurgerPhotoStack(
  { spec, builderConfig, spread = false, onToggleSpread },
  ref
) {
  const bottomToTopLayers = useMemo(
    () => buildAnatomicalLayers(spec, builderConfig),
    [spec, builderConfig]
  );

  // Top-to-bottom display order (index 0 = top bun with highest z-index)
  const topToBottomLayers = useMemo(
    () =>
      bottomToTopLayers
        .map((layer, idx) => ({ ...layer, zIndex: idx + 10, bottomIdx: idx }))
        .reverse(),
    [bottomToTopLayers]
  );

  // Smart auto-scaling so tall 4-5 patty towers stay framed cleanly inside mobile pedestal
  const solidLayerCount = useMemo(
    () => bottomToTopLayers.filter((l) => l.kind !== 'sauce').length,
    [bottomToTopLayers]
  );

  const stackScale = useMemo(() => {
    let base = 1;
    if (solidLayerCount >= 11) base = 0.62;
    else if (solidLayerCount >= 9) base = 0.71;
    else if (solidLayerCount >= 7) base = 0.82;
    else if (solidLayerCount >= 6) base = 0.91;
    return spread ? Number((base * 0.82).toFixed(2)) : base;
  }, [solidLayerCount, spread]);

  useImperativeHandle(
    ref,
    () => ({
      async exportStoryCardPng(evalRes, storeInfo) {
        const out = document.createElement('canvas');
        out.width = 1080;
        out.height = 1350;
        const ctx = out.getContext('2d');
        if (!ctx) return false;

        // Warm crimson frame + cream studio spotlight stage
        const bgGrad = ctx.createLinearGradient(0, 0, 0, out.height);
        bgGrad.addColorStop(0, '#7D1212');
        bgGrad.addColorStop(0.5, '#5C0C0C');
        bgGrad.addColorStop(1, '#310606');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, out.width, out.height);

        // Cream culinary spotlight card in center
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(72, 224, 936, 756, 56);
        const stageGrad = ctx.createRadialGradient(540, 560, 40, 540, 590, 520);
        stageGrad.addColorStop(0, '#FFFDF9');
        stageGrad.addColorStop(0.62, '#FBF2E6');
        stageGrad.addColorStop(1, '#EFE0CC');
        ctx.fillStyle = stageGrad;
        ctx.fill();
        ctx.restore();

        // Top Branding
        ctx.textAlign = 'center';
        ctx.fillStyle = '#FFB020';
        ctx.font = '900 40px sans-serif';
        ctx.fillText(storeInfo?.nameAr || 'جَمْر | JAMR', 540, 102);

        ctx.fillStyle = '#FFF8F2';
        ctx.font = '800 54px sans-serif';
        ctx.fillText(
          evalRes?.customName ? `«${evalRes.customName}»` : 'برجري الخاص',
          540,
          178
        );

        // Optional combo fries & cola behind burger
        if (spec?.isComboMeal) {
          const [friesImg, drinkImg] = await Promise.all([
            loadImg(BUILDER_COMBO_ASSETS.fries),
            loadImg(BUILDER_COMBO_ASSETS.drink),
          ]);
          if (friesImg) {
            ctx.save();
            ctx.shadowColor = 'rgba(38,18,8,0.22)';
            ctx.shadowBlur = 24;
            ctx.shadowOffsetY = 14;
            ctx.drawImage(friesImg, 96, 480, 290, 290);
            ctx.restore();
          }
          if (drinkImg) {
            ctx.save();
            ctx.shadowColor = 'rgba(38,18,8,0.22)';
            ctx.shadowBlur = 24;
            ctx.shadowOffsetY = 14;
            ctx.drawImage(drinkImg, 694, 460, 290, 290);
            ctx.restore();
          }
        }

        // Load all active real photo layers in bottom-to-top order
        const loaded = await Promise.all(
          bottomToTopLayers.map(async (layer) => {
            if (layer.kind === 'sauce') return { layer, img: null };
            const asset = getLayerAsset(layer);
            const img = asset ? await loadImg(asset.src) : null;
            return { layer, asset, img };
          })
        );

        // Ground shadow under burger
        ctx.save();
        ctx.fillStyle = 'rgba(54, 24, 10, 0.22)';
        ctx.beginPath();
        ctx.ellipse(540, 886, 240, 32, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Measure & scale stack to fit cleanly inside [290..875]
        const baseW = 470;
        let totalH = 0;
        const measured = loaded.map((entry, idx) => {
          if (entry.layer.kind === 'sauce') {
            const h = 34;
            totalH += idx === 0 ? h : h - 18;
            return { ...entry, w: baseW * 0.86, h, overlap: 18 };
          }
          if (!entry.img) return { ...entry, w: 0, h: 0, overlap: 0 };
          const w = baseW * ((entry.asset?.widthPct || 92) / 100);
          const h = (entry.img.height / Math.max(1, entry.img.width)) * w;
          const overlap = (entry.asset?.overlapBottomPx || 16) * 2.15;
          totalH += idx === 0 ? h : Math.max(14, h - overlap);
          return { ...entry, w, h, overlap };
        });

        const fitScale = Math.min(1, 560 / Math.max(1, totalH));
        let cursorY = 878;

        for (let i = 0; i < measured.length; i += 1) {
          const item = measured[i];
          if (item.layer.kind === 'sauce') {
            const w = item.w * fitScale;
            const h = item.h * fitScale;
            const y = cursorY - h;
            ctx.save();
            ctx.fillStyle = item.layer.color || '#E05A2B';
            ctx.beginPath();
            ctx.roundRect(540 - w / 2, y + h * 0.2, w, h * 0.55, 18);
            ctx.fill();
            ctx.restore();
            cursorY -= Math.max(8, (item.h - item.overlap) * fitScale);
            continue;
          }
          if (!item.img) continue;
          const w = item.w * fitScale;
          const h = item.h * fitScale;
          const isTopBun = item.layer.kind === 'bun-top';
          const y = cursorY - h - (isTopBun ? 10 * fitScale : 0);

          ctx.save();
          ctx.shadowColor = 'rgba(38,18,8,0.28)';
          ctx.shadowBlur = 16;
          ctx.shadowOffsetY = 8;
          if (item.asset?.flipY) {
            ctx.translate(540, y + h / 2);
            ctx.scale(1, -1);
            ctx.drawImage(item.img, -w / 2, -h / 2, w, h);
          } else {
            ctx.drawImage(item.img, 540 - w / 2, y, w, h);
          }
          ctx.restore();

          const stepUp = i === 0 ? h * 0.72 : Math.max(18 * fitScale, (item.h - item.overlap) * fitScale);
          cursorY -= stepUp;
        }

        // Bottom info card
        ctx.fillStyle = 'rgba(0,0,0,0.42)';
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
        ctx.font = '600 29px sans-serif';
        const recipeLine = (evalRes?.summaryParts || []).slice(0, 6).join(' · ');
        ctx.fillText(recipeLine.slice(0, 64), 540, 1188);

        const a = document.createElement('a');
        a.href = out.toDataURL('image/png');
        a.download = `maazab-custom-burger-${Date.now().toString(36)}.png`;
        a.click();
        return true;
      },
    }),
    [bottomToTopLayers, spec?.isComboMeal]
  );

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={spread ? 'ضمّ طبقات البرجر' : 'تفصيل طبقات البرجر'}
      onClick={() => onToggleSpread?.()}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onToggleSpread?.();
        }
      }}
      className="relative flex h-full w-full cursor-pointer select-none flex-col items-center justify-center overflow-hidden px-2 py-4 outline-none"
    >
      {/* Subtle warm studio radial highlight behind the burger */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-3 top-1/2 h-[220px] -translate-y-1/2 rounded-full opacity-90 blur-2xl"
        style={{
          background:
            'radial-gradient(circle, rgba(255, 224, 178, 0.55) 0%, rgba(255, 245, 232, 0) 72%)',
        }}
      />

      {/* Real Food-Photography Combo Sidekicks (Fries + Chilled Cola) when Combo Meal is ON */}
      {spec?.isComboMeal && (
        <>
          <img
            src={BUILDER_COMBO_ASSETS.fries}
            alt="بطاطا مقرمشة"
            className="burger-layer-enter pointer-events-none absolute bottom-14 left-1 z-[4] w-[42%] max-w-[116px] -rotate-6 object-contain drop-shadow-[0_10px_10px_rgba(48,22,8,0.22)] transition-all duration-300"
          />
          <img
            src={BUILDER_COMBO_ASSETS.drink}
            alt="مشروب بارد"
            className="burger-layer-enter pointer-events-none absolute bottom-14 right-1 z-[4] w-[40%] max-w-[110px] rotate-6 object-contain drop-shadow-[0_10px_10px_rgba(48,22,8,0.22)] transition-all duration-300"
          />
        </>
      )}

      {/* Main Centered Real-Photo Burger Layer Stack */}
      <div
        className="relative z-10 flex w-full max-w-[168px] flex-col items-center justify-center transition-transform duration-300 ease-out sm:max-w-[235px]"
        style={{ transform: `scale(${stackScale})`, transformOrigin: 'center center' }}
      >
        {topToBottomLayers.map((layer, dispIdx) => {
          const isTopBun = layer.kind === 'bun-top';
          const isBottomBun = layer.kind === 'bun-bottom';
          const isLast = dispIdx === topToBottomLayers.length - 1;
          const nextLayerBelow = topToBottomLayers[dispIdx + 1];

          if (layer.kind === 'sauce') {
            const overBottomBun = nextLayerBelow?.kind === 'bun-bottom';
            const sauceMarginBottom = spread ? 3 : overBottomBun ? -24 : -14;
            return (
              <div
                key={layer.key}
                style={{
                  zIndex: layer.zIndex,
                  width: '84%',
                  marginBottom: isLast ? 0 : `${sauceMarginBottom}px`,
                }}
                className="burger-layer-enter relative transition-all duration-300 ease-out"
              >
                <SauceRibbonLayer
                  color={layer.color}
                  flecks={layer.flecks}
                  seed={layer.seed || dispIdx}
                />
              </div>
            );
          }

          const asset = getLayerAsset(layer);
          if (!asset) return null;

          // Compute anatomical vertical overlap with the layer immediately below
          let overlapPx = asset.overlapBottomPx ?? 16;

          // Extra cozy melt when a cheese slice sits directly on top of a hot patty
          if (layer.kind === 'cheese' && nextLayerBelow?.kind === 'protein') {
            overlapPx = layer.variant === 'cheese-sauce' ? 24 : 28;
          }
          // Snugger nestling onto the angled toasted cut face of the bottom bun
          if (nextLayerBelow?.kind === 'bun-bottom') {
            overlapPx += 12;
          }
          // Keep top bun slightly lifted (floating appetizing preview like gourmet food ads!)
          let marginBottomPx = isLast ? 0 : spread ? 5 : -overlapPx;
          if (isTopBun && !isLast) {
            marginBottomPx = spread ? 14 : -8;
          }

          return (
            <div
              key={layer.key}
              style={{
                zIndex: layer.zIndex,
                width: `${asset.widthPct || 92}%`,
                marginBottom: `${marginBottomPx}px`,
              }}
              className={cn(
                'burger-layer-enter relative flex items-center justify-center transition-all duration-300 ease-out',
                isTopBun && !spread && 'burger-crown-float'
              )}
            >
              <img
                src={asset.src}
                alt={layer.variant}
                draggable={false}
                className={cn(
                  'block h-auto w-full object-contain select-none',
                  isBottomBun
                    ? 'drop-shadow-[0_10px_10px_rgba(48,22,8,0.24)]'
                    : 'drop-shadow-[0_5px_4px_rgba(38,18,8,0.25)]'
                )}
                style={asset.flipY ? { transform: 'scaleY(-1)' } : undefined}
              />
            </div>
          );
        })}

        {/* Grounded Studio Contact Shadow beneath the bottom bun */}
        <div
          aria-hidden="true"
          className="pointer-events-none relative z-[1] -mt-2 h-4 w-[82%] rounded-full"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(64, 28, 10, 0.34) 0%, rgba(64, 28, 10, 0.12) 52%, rgba(64, 28, 10, 0) 78%)',
          }}
        />
      </div>
    </div>
  );
});
