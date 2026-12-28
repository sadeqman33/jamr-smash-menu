import React from 'react';
import { cva } from 'class-variance-authority';
import * as SwitchPrimitive from '@radix-ui/react-switch';
import * as TabsPrimitive from '@radix-ui/react-tabs';
import { Drawer } from 'vaul';
import { X } from '@phosphor-icons/react';
import { cn } from '../../lib/cn';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413]/20 disabled:pointer-events-none disabled:opacity-45 select-none active:opacity-85',
  {
    variants: {
      variant: {
        primary: 'bg-[#141413] text-white hover:bg-[#292826]',
        brand:
          'bg-[var(--stage-cta-bg,var(--brand-accent,#C8281D))] text-[var(--stage-cta-fg,#FFFFFF)] hover:brightness-95',
        secondary: 'bg-[#F1EFEA] text-[#141413] hover:bg-[#E7E4DE]',
        outline: 'border border-[#E7E4DE] bg-white text-[#141413] hover:bg-[#F6F5F3]',
        forestOutline:
          'border border-[var(--stage-text,#F6EFE4)]/18 bg-[var(--stage-card,#22503F)] text-[var(--stage-text,#F6EFE4)] hover:bg-[var(--stage-card-hover,#285A48)]',
        forestPrimary:
          'bg-[var(--stage-text,#F6EFE4)] text-[var(--stage-bg,#193F32)] hover:opacity-92',
        ghost: 'text-[#625E58] hover:bg-[#F1EFEA] hover:text-[#141413]',
        success: 'bg-[#15803D] text-white hover:bg-[#166534]',
        dangerOutline: 'border border-[#FECACA] bg-white text-[#C8281D] hover:bg-[#FDF2F1]',
      },
      size: {
        sm: 'h-9 px-3 text-xs rounded-lg',
        md: 'h-11 px-4 text-sm',
        lg: 'h-12 px-5 text-[15px]',
        icon: 'h-10 w-10 p-0',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  }
);

export function Button({ className, variant, size, ...props }) {
  return <button className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}

export function Switch({ checked, onCheckedChange, disabled, 'aria-label': ariaLabel }) {
  return (
    <SwitchPrimitive.Root
      dir="ltr"
      checked={checked}
      onCheckedChange={onCheckedChange}
      disabled={disabled}
      aria-label={ariaLabel}
      className={cn(
        'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413]/25',
        checked ? 'bg-[#15803D]' : 'bg-[#D6D3CD]'
      )}
    >
      <SwitchPrimitive.Thumb
        className={cn(
          'pointer-events-none block h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-150',
          checked ? 'translate-x-[22px]' : 'translate-x-[2px]'
        )}
      />
    </SwitchPrimitive.Root>
  );
}

export const Tabs = TabsPrimitive.Root;

export function TabsList({ className, tone = 'light', ...props }) {
  return (
    <TabsPrimitive.List
      className={cn(
        'inline-flex w-full items-center p-1',
        tone === 'forest'
          ? 'rounded-2xl bg-[var(--stage-deep,#10291F)] text-[var(--stage-text,#F6EFE4)]/70'
          : tone === 'cream'
          ? 'rounded-full bg-[#FAF0E8] text-[#6E605B]'
          : 'rounded-xl bg-[#F1EFEA] text-[#625E58]',
        className
      )}
      {...props}
    />
  );
}

export function TabsTrigger({ className, tone = 'light', ...props }) {
  return (
    <TabsPrimitive.Trigger
      className={cn(
        'inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap px-3 py-2 text-[13px] font-semibold transition-all duration-150',
        tone === 'forest'
          ? 'rounded-xl data-[state=active]:bg-[var(--stage-text,#F6EFE4)] data-[state=active]:text-[var(--stage-bg,#193F32)] data-[state=active]:shadow-sm'
          : tone === 'cream'
          ? 'rounded-full data-[state=active]:bg-white data-[state=active]:text-[#1A0E0C] data-[state=active]:shadow-[0_1px_3px_rgba(26,14,12,0.08)]'
          : 'rounded-lg data-[state=active]:bg-white data-[state=active]:text-[#141413] data-[state=active]:shadow-[0_1px_2px_rgba(0,0,0,0.08)]',
        className
      )}
      {...props}
    />
  );
}

export function BottomSheet({
  open,
  onOpenChange,
  title,
  hideHeader = false,
  tone = 'light',
  accentColor,
  styleVars,
  footer,
  children,
}) {
  const isForest = tone === 'forest';
  const isCream = tone === 'cream';
  const mergedStyle = {
    ...(accentColor ? { '--brand-accent': accentColor } : {}),
    ...(styleVars || {}),
  };

  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange}>
      <Drawer.Portal>
        <Drawer.Overlay
          style={
            isForest && styleVars?.['--stage-overlay']
              ? { backgroundColor: styleVars['--stage-overlay'] }
              : undefined
          }
          className={cn(
            'fixed inset-0 z-50 backdrop-blur-[2px]',
            isForest ? 'bg-[#081711]/70' : 'bg-black/45'
          )}
        />
        <Drawer.Content
          style={Object.keys(mergedStyle).length ? mergedStyle : undefined}
          className={cn(
            'fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[92dvh] w-full max-w-[540px] flex-col rounded-t-[26px] shadow-2xl outline-none',
            isForest
              ? 'theme-twoguys border-t border-[var(--stage-text,#F6EFE4)]/15 bg-[var(--stage-bg,#193F32)] text-[var(--stage-text,#F6EFE4)]'
              : isCream
              ? 'theme-joeburger bg-[#FEFBF8] text-[#1A0E0C]'
              : 'bg-white text-[#141413]'
          )}
        >
          <div
            className={cn(
              'mx-auto mt-2.5 mb-1 h-1 w-10 shrink-0 rounded-full',
              isForest ? 'bg-[var(--stage-text,#F6EFE4)]/25' : 'bg-[#D8D5CE]'
            )}
          />

          {!hideHeader ? (
            <div
              className={cn(
                'flex items-center justify-between border-b px-4 py-3',
                isForest
                  ? 'border-[var(--stage-text,#F6EFE4)]/14'
                  : isCream
                  ? 'border-[#EAE3DE]'
                  : 'border-[#ECEAE4]'
              )}
            >
              <Drawer.Title
                className={cn(
                  'text-base font-bold',
                  isForest
                    ? 'text-[var(--stage-text,#F6EFE4)]'
                    : isCream
                    ? 'text-[#1A0E0C]'
                    : 'text-[#141413]'
                )}
              >
                {title}
              </Drawer.Title>
              <Drawer.Close asChild>
                <button
                  type="button"
                  aria-label="إغلاق"
                  className={cn(
                    'grid h-9 w-9 place-items-center rounded-full transition-colors',
                    isForest
                      ? 'bg-[var(--stage-card,#22503F)] text-[var(--stage-text,#F6EFE4)] hover:bg-[var(--stage-card-hover,#285A48)]'
                      : isCream
                      ? 'bg-[#FAF0E8] text-[#6E605B] hover:bg-[#FFE6D2]'
                      : 'bg-[#F6F5F3] text-[#625E58] hover:bg-[#ECEAE4]'
                  )}
                >
                  <X size={18} weight="bold" />
                </button>
              </Drawer.Close>
            </div>
          ) : (
            <Drawer.Title className="sr-only">{title}</Drawer.Title>
          )}

          <div className="flex-1 overflow-y-auto px-4 py-4">{children}</div>

          {footer && (
            <div
              className={cn(
                'border-t px-4 pt-3 pb-safe',
                isForest
                  ? 'border-[var(--stage-text,#F6EFE4)]/14 bg-[var(--stage-deep,#10291F)]'
                  : isCream
                  ? 'border-[#EAE3DE] bg-[#FEFBF8]'
                  : 'border-[#ECEAE4] bg-white'
              )}
            >
              {footer}
            </div>
          )}
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
