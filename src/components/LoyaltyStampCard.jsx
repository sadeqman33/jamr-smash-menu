import React from 'react';
import { Check, Flame, Gift, Sparkle } from '@phosphor-icons/react';
import { cn } from '../lib/cn';
import { formatIQD } from '../lib/api';

function resolveRewardText(loyaltyStatus, settings, menu = []) {
  if (loyaltyStatus?.rewardLabelAr) return loyaltyStatus.rewardLabelAr;
  const type = settings?.loyaltyRewardType || 'free_delivery';
  if (type === 'fixed_discount') {
    return `خصم فوري ${formatIQD(settings?.loyaltyDiscountAmount || 3000)}`;
  }
  if (type === 'free_item') {
    const found = (menu || []).find((m) => m.id === settings?.loyaltyFreeItemId && m.available !== false);
    return found ? `هدية مجانية: ${found.nameAr}` : 'صنف هدية مجاني';
  }
  return 'توصيل مجاني';
}

export function LoyaltyStampCard({
  loyaltyStatus,
  settings,
  storeInfo,
  menu = [],
  tone = 'light',
  compact = false,
  className = '',
}) {
  const isForest = tone === 'forest';
  const isCream = tone === 'cream';
  const isDark = tone === 'dark';

  const nth = Math.max(2, Math.min(20, Number(loyaltyStatus?.everyNth || settings?.loyaltyEveryNthOrder || 5)));
  const stampsTarget = Math.max(1, nth - 1);
  const validPhone = Boolean(loyaltyStatus?.validPhone);
  const stampsEarned = validPhone ? Math.min(stampsTarget, Number(loyaltyStatus?.stampsEarned || 0)) : 0;
  const isRewardOrder = Boolean(validPhone && loyaltyStatus?.isRewardOrder);
  const ordersUntilReward = validPhone
    ? Number(loyaltyStatus?.ordersUntilReward ?? Math.max(0, stampsTarget - stampsEarned))
    : stampsTarget;
  const rewardText = resolveRewardText(loyaltyStatus, settings, menu);

  // Build N slots: 1..(N-1) are order stamps, Nth is the Gift slot
  const slots = Array.from({ length: nth }, (_, idx) => {
    const slotNum = idx + 1;
    const isGiftSlot = slotNum === nth;
    const isCompletedStamp = !isGiftSlot && slotNum <= stampsEarned;
    const isCurrentSlot =
      validPhone &&
      ((isRewardOrder && isGiftSlot) || (!isRewardOrder && slotNum === stampsEarned + 1));
    return { slotNum, isGiftSlot, isCompletedStamp, isCurrentSlot };
  });

  const containerCls = isRewardOrder
    ? isForest || isDark
      ? 'border-[#25B864]/45 bg-[#15803D]/20 text-[#ECFDF5]'
      : 'border-[#86EFAC] bg-[#EEFBF3] text-[#14532D]'
    : isForest
    ? 'border-[var(--stage-text,#F6EFE4)]/18 bg-[var(--stage-card,#22503F)] text-[var(--stage-text,#F6EFE4)]'
    : isDark
    ? 'border-white/12 bg-white/8 text-white'
    : isCream
    ? 'border-[#F2D5BE] bg-[#FFF4EB] text-[#1A0E0C]'
    : 'border-[#E7E4DE] bg-[#FAF9F7] text-[#141413]';

  const mutedCls = isRewardOrder
    ? isForest || isDark
      ? 'text-[#BBF7D0]'
      : 'text-[#15803D]'
    : isForest || isDark
    ? 'text-white/70'
    : 'text-[#625E58]';

  return (
    <div
      className={cn(
        'rounded-2xl border transition-colors',
        compact ? 'p-3' : 'p-3.5',
        containerCls,
        className
      )}
    >
      {/* Top Row: Brand Stamp Title + Reward Pill */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-extrabold">
          {isRewardOrder ? (
            <Sparkle size={16} weight="fill" className="shrink-0 text-[#15803D]" />
          ) : (
            <Flame size={16} weight="fill" className="shrink-0 text-[var(--brand-accent)]" />
          )}
          <span>بطاقة ولاء {storeInfo?.nameAr || 'المطعم'}</span>
        </div>

        <span
          className={cn(
            'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-extrabold',
            isRewardOrder
              ? 'bg-[#15803D] text-white'
              : isForest || isDark
              ? 'bg-black/25 text-[#F6EFE4]'
              : 'bg-white text-[#141413] ring-1 ring-black/8'
          )}
        >
          <Gift size={12} weight="fill" className={isRewardOrder ? 'text-white' : 'text-[var(--brand-accent)]'} />
          <span>{rewardText}</span>
        </span>
      </div>

      {/* Visual Stamp Circles (wraps cleanly in rows of 5 on 390px mobile) */}
      <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
        {slots.map(({ slotNum, isGiftSlot, isCompletedStamp, isCurrentSlot }) => (
          <div
            key={slotNum}
            className={cn(
              'relative grid h-10 w-10 place-items-center rounded-full border-2 text-xs font-extrabold transition-all',
              isGiftSlot
                ? isRewardOrder
                  ? 'scale-105 border-[#15803D] bg-[#15803D] text-white shadow-[0_0_0_4px_rgba(21,128,61,0.2)]'
                  : isForest || isDark
                  ? 'border-dashed border-[#F5A623]/70 bg-[#F5A623]/15 text-[#F5A623]'
                  : 'border-dashed border-[#D97706] bg-[#FEF7EC] text-[#B45309]'
                : isCompletedStamp
                ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)] text-[var(--stage-badge-fg,#FFFFFF)] shadow-xs'
                : isCurrentSlot
                ? isForest || isDark
                  ? 'border-[#F6EFE4]/70 bg-white/10 text-white'
                  : 'border-[#141413] bg-white text-[#141413]'
                : isForest || isDark
                ? 'border-white/15 bg-black/15 text-white/45'
                : 'border-[#DDD9D0] bg-white/75 text-[#9B968D]'
            )}
            aria-label={isGiftSlot ? 'هدية الولاء' : `ختم ${slotNum}`}
          >
            {isGiftSlot ? (
              <Gift size={18} weight={isRewardOrder ? 'fill' : 'bold'} />
            ) : isCompletedStamp ? (
              <Check size={17} weight="bold" />
            ) : (
              <span className="ltr-num font-mono text-[11px]">{slotNum}</span>
            )}
          </div>
        ))}
      </div>

      {/* Status Copy */}
      <div className="mt-2.5 text-center">
        {isRewardOrder ? (
          <div className="text-xs font-extrabold">
            🎉 مبروك! اكتملت أختامك — هديتك ({rewardText}) مفعّلة تلقائياً على هذا الطلب!
          </div>
        ) : validPhone ? (
          <div className="text-xs font-bold">
            لديك{' '}
            <span className="ltr-num font-mono font-black text-[var(--brand-accent)]">
              {stampsEarned}
            </span>{' '}
            من{' '}
            <span className="ltr-num font-mono font-black">{stampsTarget}</span>{' '}
            أختام{' '}
            {loyaltyStatus?.hasPendingRewardClaim
              ? '— لديك طلب هدية قيد التنفيذ حالياً'
              : ordersUntilReward === 1
              ? '🔥 — أكمل هذا الطلب وتتفعل هديتك بالطلب القادم!'
              : `🔥 — باقي ${ordersUntilReward} أختام لهديتك (${rewardText})`}
          </div>
        ) : (
          <div className={cn('text-[11.5px] font-semibold', mutedCls)}>
            أدخل رقم موبايلك (07...) لحساب أختامك — كل {nth} طلبات تحصل على{' '}
            <strong>{rewardText}</strong>
          </div>
        )}
        <div className={cn('mt-1 text-[10.5px]', mutedCls)}>
          تُحتسب الأختام تلقائياً بعد تأكيد استلام الطلب (صالة أو توصيل)
        </div>
      </div>
    </div>
  );
}
