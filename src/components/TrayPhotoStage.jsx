import React, { forwardRef, useImperativeHandle, useMemo } from 'react';
import {
  TRAY_LOADED_OVERLAY_ASSET,
  TRAY_PAN_ASSET,
  computeTrayLayout,
} from '../lib/trayBuilder';
import { formatIQD } from '../lib/api';
import { cn } from '../lib/cn';

/**
 * Realistic 35-degree tabletop ceramic/deli sauce ramekin cup SVG
 * with glossy liquid sauce sheen, rim thickness, shadow, and optional herb flecks.
 */
function SauceRamekinSvg({ color = '#F26A24', flecks = null, uid = '0' }) {
  const gradId = `ram-sauce-${uid}`;
  return (
    <svg
      viewBox="0 0 80 64"
      className="h-auto w-full select-none drop-shadow-[0_4px_4px_rgba(38,18,8,0.3)]"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={gradId} cx="38%" cy="32%" r="65%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.45" />
          <stop offset="35%" stopColor={color} stopOpacity="1" />
          <stop offset="100%" stopColor={color} stopOpacity="1" />
        </radialGradient>
      </defs>
      {/* Outer white/ivory ramekin body */}
      <path
        d="M10,24 L16,50 C18,57 62,57 64,50 L70,24 Z"
        fill="#F8F4EE"
        stroke="#DFD5C8"
        strokeWidth="1.5"
      />
      {/* Subtle lower curvature shadow */}
      <path
        d="M14,40 C22,49 58,49 66,40 L64,50 C62,57 18,57 16,50 Z"
        fill="rgba(72,44,20,0.08)"
      />
      {/* Outer rim */}
      <ellipse cx="40" cy="24" rx="31" ry="13" fill="#FFFDF9" stroke="#DDD2C4" strokeWidth="1.6" />
      {/* Sauce pool */}
      <ellipse cx="40" cy="24" rx="26.5" ry="10.2" fill={color} />
      <ellipse cx="40" cy="24" rx="26.5" ry="10.2" fill={`url(#${gradId})`} />
      {/* Specular wet gloss arc */}
      <path
        d="M22,22 C28,17 44,16 53,19"
        fill="none"
        stroke="rgba(255,255,255,0.58)"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      {flecks && (
        <g fill={flecks} opacity="0.82">
          <circle cx="30" cy="25" r="1.4" />
          <circle cx="42" cy="22" r="1.2" />
          <circle cx="51" cy="26" r="1.4" />
          <circle cx="37" cy="28" r="1.1" />
          <circle cx="47" cy="21" r="1.1" />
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
 * Interactive Photorealistic 35° Kraft-Lined Sheet Pan Tray Stage.
 * Renders every tapped chicken batch (with live flavor swap!), Iraqi Rizo bowl,
 * Zinger/Twister, loaded fries with transparent cheese/jalapeno overlays,
 * sides, front-rim sauce ramekins, and back-right standing drinks.
 */
export const TrayPhotoStage = forwardRef(function TrayPhotoStage(
  {
    spec,
    trayConfig,
    selectedBatchUid = null,
    onSelectTrayItem = null,
    compact = false,
  },
  ref
) {
  const placedItems = useMemo(
    () => computeTrayLayout(spec, trayConfig),
    [spec, trayConfig]
  );

  useImperativeHandle(
    ref,
    () => ({
      async exportStoryCardPng(evalRes, storeInfo) {
        const out = document.createElement('canvas');
        out.width = 1080;
        out.height = 1350;
        const ctx = out.getContext('2d');
        if (!ctx) return false;

        // KFC Crimson + Warm Cream editorial background
        const bgGrad = ctx.createLinearGradient(0, 0, 0, out.height);
        bgGrad.addColorStop(0, '#B91422');
        bgGrad.addColorStop(0.5, '#8A0F1A');
        bgGrad.addColorStop(1, '#43060B');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, out.width, out.height);

        // Cream culinary stage card
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(64, 224, 952, 740, 52);
        const stageGrad = ctx.createRadialGradient(540, 580, 40, 540, 594, 520);
        stageGrad.addColorStop(0, '#FFFDF9');
        stageGrad.addColorStop(0.65, '#FAF0E2');
        stageGrad.addColorStop(1, '#EEDBC3');
        ctx.fillStyle = stageGrad;
        ctx.fill();
        ctx.restore();

        // Top branding
        ctx.textAlign = 'center';
        ctx.fillStyle = '#FFB020';
        ctx.font = '900 40px sans-serif';
        ctx.fillText(storeInfo?.nameAr || 'قرمشة وريزو | QARMASHA', 540, 102);

        ctx.fillStyle = '#FFF8F2';
        ctx.font = '800 52px sans-serif';
        ctx.fillText(
          evalRes?.customName ? `«${evalRes.customName}»` : 'صينية الكرسبي والريزو الخاصة بي',
          540,
          176
        );

        // Draw sheet pan
        const trayBoxX = 100;
        const trayBoxY = 305;
        const trayBoxW = 880;
        const trayBoxH = 560;
        const panImg = await loadImg(TRAY_PAN_ASSET);
        if (panImg) {
          ctx.save();
          ctx.shadowColor = 'rgba(42,18,8,0.22)';
          ctx.shadowBlur = 30;
          ctx.shadowOffsetY = 18;
          const aspect = panImg.width / Math.max(1, panImg.height);
          const drawW = trayBoxW;
          const drawH = drawW / aspect;
          ctx.drawImage(panImg, trayBoxX, trayBoxY + (trayBoxH - drawH) / 2, drawW, drawH);
          ctx.restore();
        }

        // Draw placed items strictly in zIndex order
        const sorted = [...placedItems].sort((a, b) => a.zIndex - b.zIndex);
        const loadedOverlayImg = await loadImg(TRAY_LOADED_OVERLAY_ASSET);
        for (const item of sorted) {
          const cx = trayBoxX + (item.xPct / 100) * trayBoxW;
          const cy = trayBoxY + (item.yPct / 100) * trayBoxH;
          if (item.targetKind === 'dip') {
            ctx.save();
            ctx.fillStyle = '#F8F4EE';
            ctx.beginPath();
            ctx.ellipse(cx, cy + 12, 32, 16, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = item.color || '#F26A24';
            ctx.beginPath();
            ctx.ellipse(cx, cy + 6, 26, 11, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
            continue;
          }
          const img = await loadImg(item.src);
          if (!img) continue;
          const w = (item.widthPct / 100) * trayBoxW;
          const h = (img.height / Math.max(1, img.width)) * w;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(((item.rotDeg || 0) * Math.PI) / 180);
          ctx.shadowColor = 'rgba(42,18,8,0.28)';
          ctx.shadowBlur = 16;
          ctx.shadowOffsetY = 8;
          ctx.drawImage(img, -w / 2, -h / 2, w, h);
          if (item.targetKind === 'fries' && item.toppings?.length && loadedOverlayImg) {
            const ow = w * 0.84;
            const oh = (loadedOverlayImg.height / Math.max(1, loadedOverlayImg.width)) * ow;
            ctx.drawImage(loadedOverlayImg, -ow / 2, -oh * 0.62, ow, oh);
          }
          ctx.restore();
        }

        // Bottom summary card
        ctx.fillStyle = 'rgba(0,0,0,0.44)';
        ctx.beginPath();
        ctx.roundRect(80, 1012, 920, 248, 38);
        ctx.fill();

        ctx.fillStyle = '#FFB020';
        ctx.font = '900 54px sans-serif';
        ctx.fillText(
          `${formatIQD(evalRes?.unitPrice || 0)}  ·  ${evalRes?.itemCount || 0} أصناف`,
          540,
          1104
        );

        ctx.fillStyle = '#FFF8F2';
        ctx.font = '600 28px sans-serif';
        const recipeLine = (evalRes?.summaryParts || []).slice(0, 5).join(' · ');
        ctx.fillText(recipeLine.slice(0, 66), 540, 1180);

        const a = document.createElement('a');
        a.href = out.toDataURL('image/png');
        a.download = `qarmasha-tray-${Date.now().toString(36)}.png`;
        a.click();
        return true;
      },
    }),
    [placedItems]
  );

  return (
    <div
      className={cn(
        'relative flex h-full w-full select-none items-center justify-center overflow-hidden',
        compact ? 'px-2 py-1' : 'px-3 py-2'
      )}
    >
      {/* Subtle warm tabletop glow behind the sheet pan */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-4 top-1/2 h-[82%] -translate-y-1/2 rounded-full opacity-85 blur-2xl"
        style={{
          background:
            'radial-gradient(ellipse, rgba(255, 224, 178, 0.55) 0%, rgba(255, 245, 232, 0) 74%)',
        }}
      />

      {/* Aspect-locked 16:10 Sheet Pan Spatial Stage */}
      <div className="relative aspect-[16/10] w-full max-w-[368px] sm:max-w-[440px]">
        {/* Contact ground shadow below the aluminum pan */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-[7%] bottom-[7%] h-[16%] rounded-[50%]"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(58, 28, 10, 0.34) 0%, rgba(58, 28, 10, 0.12) 55%, rgba(58, 28, 10, 0) 80%)',
          }}
        />

        {/* Real Brushed-Aluminum Sheet Pan with Kraft Butcher Paper */}
        <img
          src={TRAY_PAN_ASSET}
          alt="صينية الكرسبي والريزو"
          draggable={false}
          className="pointer-events-none absolute inset-0 z-[5] h-full w-full object-contain drop-shadow-[0_10px_14px_rgba(48,22,8,0.18)]"
        />

        {/* Empty Tray Gentle Hint */}
        {placedItems.length === 0 && (
          <div className="pointer-events-none absolute inset-0 z-[10] flex items-center justify-center px-8 text-center">
            <div className="rounded-2xl border border-[#DFC7A7]/80 bg-[#FFFDF9]/88 px-3.5 py-2 text-[11.5px] font-extrabold text-[#6E492A] shadow-xs backdrop-blur-xs">
              اضغط على الدجاج أو الريزو بالأسفل حتى تتعبّى صينيتك قدّامك 🍗🍚
            </div>
          </div>
        )}

        {/* Placed Food Items in Perspective Back-to-Front Z-Order */}
        {placedItems.map((item) => {
          const isInteractive =
            Boolean(onSelectTrayItem) &&
            (item.targetKind === 'chicken' || item.targetKind === 'fries');
          const isSelected = Boolean(selectedBatchUid && item.uid === selectedBatchUid);

          return (
            <div
              key={item.key}
              role={isInteractive ? 'button' : undefined}
              tabIndex={isInteractive ? 0 : undefined}
              onClick={
                isInteractive
                  ? (e) => {
                      e.stopPropagation();
                      onSelectTrayItem(item.targetKind, item.uid);
                    }
                  : undefined
              }
              onKeyDown={
                isInteractive
                  ? (e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectTrayItem(item.targetKind, item.uid);
                      }
                    }
                  : undefined
              }
              style={{
                left: `${item.xPct}%`,
                top: `${item.yPct}%`,
                width: `${item.widthPct}%`,
                zIndex: item.zIndex,
              }}
              className={cn(
                'tray-item-drop absolute transition-[left,top,width] duration-300 ease-out',
                isInteractive && 'cursor-pointer',
                isSelected && 'drop-shadow-[0_0_8px_rgba(212,27,44,0.72)]'
              )}
            >
              <div
                style={{
                  transform: item.rotDeg ? `rotate(${item.rotDeg}deg)` : undefined,
                }}
                className="relative w-full transition-transform duration-300"
              >
                {item.targetKind === 'dip' ? (
                  <SauceRamekinSvg
                    color={item.color}
                    flecks={item.flecks}
                    uid={item.key.replace(/[^a-z0-9]/gi, '')}
                  />
                ) : (
                  <>
                    <img
                      src={item.src}
                      alt={item.itemId}
                      draggable={false}
                      style={item.filter ? { filter: item.filter } : undefined}
                      className="block h-auto w-full object-contain drop-shadow-[0_6px_6px_rgba(44,20,8,0.3)] transition-all duration-300"
                    />

                    {/* Loaded Fries Visual Overlays (Rendered Directly On Top of That Specific Fries Batch!) */}
                    {item.targetKind === 'fries' && Array.isArray(item.toppings) && item.toppings.length > 0 && (
                      <>
                        {item.toppings.includes('cheese-melt') && (
                          <img
                            src={TRAY_LOADED_OVERLAY_ASSET}
                            alt="صوص شيدر محمّل"
                            draggable={false}
                            className="pointer-events-none absolute top-[6%] left-[8%] z-10 w-[84%] object-contain drop-shadow-[0_3px_3px_rgba(44,20,8,0.22)]"
                          />
                        )}
                        {item.toppings.includes('crispy-bits') && (
                          <img
                            src="/images/builder/top-beef-bacon.webp"
                            alt="فتات كرسبي وبيكون"
                            draggable={false}
                            className="pointer-events-none absolute top-[18%] left-[18%] z-20 w-[62%] rotate-6 object-contain drop-shadow-[0_2px_2px_rgba(44,20,8,0.25)]"
                          />
                        )}
                        {item.toppings.includes('jalapeno-bits') && (
                          <img
                            src="/images/builder/top-jalapeno.webp"
                            alt="هالبينو حار"
                            draggable={false}
                            className="pointer-events-none absolute top-[22%] left-[22%] z-30 w-[56%] -rotate-6 object-contain drop-shadow-[0_2px_2px_rgba(20,40,12,0.25)]"
                          />
                        )}
                      </>
                    )}

                    {/* Subtle heat flame badge for Extra Hot batches */}
                    {item.isExtraHot && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute -top-1 -right-1 z-30 grid h-4 w-4 place-items-center rounded-full bg-[#D41B2C] text-[9px] text-white shadow-sm ring-1 ring-white"
                      >
                        🔥
                      </span>
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
});
