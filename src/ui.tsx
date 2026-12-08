import React, { useEffect, useState } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import {
  BookOpen,
  Calculator,
  ChevronRight,
  Download,
  FolderKanban,
  FolderOpen,
  Globe,
  Grid3x3,
  LayoutTemplate,
  Minus,
  Moon,
  Plus,
  Sun,
  WifiOff,
} from 'lucide-react';
import type { Lang, TabId } from './core';
import { tFor } from './core';

/* ==========================================================================
   Knit Workshop — Linear & Discord Surface-Depth UI Primitives
   Zero Borders · 3-Tier Surface Depth · Top Edge Light · Calm Function Accents
   ========================================================================== */

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/* --------------------------------------------------------------------------
   Online & PWA Install Hooks
   -------------------------------------------------------------------------- */

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return {
    isInstallable: !!deferredPrompt,
    isInstalled,
    isIOS,
    install,
  };
}

/* --------------------------------------------------------------------------
   Typed Studio UI Primitives (Calm Neutral Resting -> Intentional Function Color)
   -------------------------------------------------------------------------- */

export type UiFn = 'draw' | 'canvas' | 'knit' | 'file' | 'danger' | 'neutral';

export const FN_PRIMARY_CLASS: Record<UiFn, string> = {
  draw: 'bg-fn-draw text-fn-draw-fg hover:bg-fn-draw-hover shadow-[var(--kw-btn-shadow-primary)]',
  canvas: 'bg-fn-canvas text-fn-canvas-fg hover:bg-fn-canvas-hover shadow-[var(--kw-btn-shadow-primary)]',
  knit: 'bg-fn-knit text-fn-knit-fg hover:bg-fn-knit-hover shadow-[var(--kw-btn-shadow-primary)]',
  file: 'bg-fn-file text-fn-file-fg hover:bg-fn-file-hover shadow-[var(--kw-btn-shadow-primary)]',
  danger: 'bg-fn-danger text-fn-danger-fg hover:bg-fn-danger-hover shadow-[var(--kw-btn-shadow-danger)]',
  neutral: 'bg-surface-hover text-ink hover:bg-surface-hover shadow-[var(--kw-btn-shadow)]',
};

/* Resting secondary buttons stay calm graphite/neutral; icons subtly carry function color */
export const FN_SOFT_CLASS: Record<UiFn, string> = {
  draw: 'border-0 bg-surface-subtle text-ink shadow-[var(--kw-btn-shadow)] hover:bg-surface-hover [&_svg]:text-fn-draw-ink',
  canvas: 'border-0 bg-surface-subtle text-ink shadow-[var(--kw-btn-shadow)] hover:bg-surface-hover [&_svg]:text-ink-secondary',
  knit: 'border-0 bg-surface-subtle text-ink shadow-[var(--kw-btn-shadow)] hover:bg-surface-hover [&_svg]:text-fn-knit-ink',
  file: 'border-0 bg-surface-subtle text-ink shadow-[var(--kw-btn-shadow)] hover:bg-surface-hover [&_svg]:text-fn-file-ink',
  danger: 'border-0 bg-fn-danger-soft text-fn-danger-ink shadow-[var(--kw-btn-shadow)] hover:bg-fn-danger/25 [&_svg]:text-fn-danger-ink',
  neutral: '',
};

export const FN_GHOST_CLASS: Record<UiFn, string> = {
  draw: 'text-ink-secondary hover:text-ink hover:bg-surface-hover [&_svg]:text-fn-draw-ink',
  canvas: 'text-ink-secondary hover:text-ink hover:bg-surface-hover',
  knit: 'text-ink-secondary hover:text-ink hover:bg-surface-hover [&_svg]:text-fn-knit-ink',
  file: 'text-ink-secondary hover:text-ink hover:bg-surface-hover [&_svg]:text-fn-file-ink',
  danger: 'text-fn-danger-ink hover:bg-fn-danger-soft hover:text-fn-danger-ink',
  neutral: '',
};

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-1.5 rounded-kw-sm border-0 font-medium whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed active:scale-[0.98]',
  {
    variants: {
      variant: {
        primary: 'bg-accent text-accent-fg shadow-[var(--kw-btn-shadow-primary)] hover:bg-accent-hover',
        secondary: 'bg-surface-subtle text-ink shadow-[var(--kw-btn-shadow)] hover:bg-surface-hover',
        soft: 'bg-surface-subtle text-ink shadow-[var(--kw-btn-shadow)] hover:bg-surface-hover',
        rail: 'bg-transparent text-ink-secondary hover:text-ink hover:bg-surface-hover',
        danger: 'bg-danger-surface text-danger-fg shadow-[var(--kw-btn-shadow-danger)] hover:bg-danger-surface-hover',
        icon: 'bg-transparent text-ink-secondary hover:text-ink hover:bg-surface-hover',
        ghost: 'bg-transparent text-ink-muted hover:text-ink hover:bg-surface-hover',
      },
      size: {
        sm: 'min-h-[var(--kw-control-sm)] px-2.5 py-1 text-xs',
        md: 'min-h-[var(--kw-control-md)] px-3.5 py-1.5 text-[13px]',
        lg: 'min-h-[52px] px-6 py-3 text-[15px] rounded-kw-md font-semibold',
        rail: 'min-h-[var(--kw-control-xs)] min-w-[var(--kw-control-xs)] p-0',
        icon: 'min-h-[34px] min-w-[34px] p-0',
        iconSm: 'min-h-[30px] min-w-[30px] p-0',
        touchIcon: 'min-h-[var(--kw-control-touch)] min-w-[var(--kw-control-touch)] p-0',
      },
    },
    defaultVariants: {
      variant: 'secondary',
      size: 'md',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  fn?: UiFn;
}

export const Button: React.FC<ButtonProps> = ({ variant = 'secondary', size, fn, className, type = 'button', ...props }) => {
  const fnClass =
    fn && fn !== 'neutral'
      ? variant === 'primary'
        ? FN_PRIMARY_CLASS[fn]
        : variant === 'ghost' || variant === 'icon' || variant === 'rail'
        ? FN_GHOST_CLASS[fn]
        : variant === 'danger'
        ? ''
        : FN_SOFT_CLASS[fn]
      : '';

  return <button type={type} className={cn(buttonVariants({ variant, size }), fnClass, className)} {...props} />;
};

const listRowButtonVariants = cva(
  'group w-full flex items-center gap-2 rounded-kw-sm border-0 text-left text-xs cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed active:scale-[0.99]',
  {
    variants: {
      tone: {
        surface: 'bg-surface-subtle text-ink hover:bg-surface-hover shadow-[var(--kw-btn-shadow)]',
        subtle: 'bg-transparent text-ink-secondary hover:text-ink hover:bg-surface-hover',
      },
      density: {
        sm: 'min-h-[36px] px-2.5 py-1.5',
        md: 'min-h-[42px] px-2.5 py-2',
        touch: 'min-h-[var(--kw-control-touch)] px-3 py-2',
      },
      active: {
        true: 'bg-surface-hover font-semibold text-ink shadow-[var(--kw-btn-shadow)]',
        false: '',
      },
      danger: {
        true: 'text-fn-danger-ink hover:bg-fn-danger-soft',
        false: '',
      },
    },
    defaultVariants: {
      tone: 'surface',
      density: 'sm',
      active: false,
      danger: false,
    },
  }
);

export interface ListRowButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof listRowButtonVariants> {
  fn?: UiFn;
}

export const ListRowButton: React.FC<ListRowButtonProps> = ({
  tone,
  density,
  active,
  danger,
  fn,
  className,
  type = 'button',
  ...props
}) => {
  const fnRowClass =
    !danger && fn && fn !== 'neutral'
      ? active
        ? FN_PRIMARY_CLASS[fn]
        : cn(
            'hover:bg-surface-hover',
            fn === 'draw'
              ? '[&_svg]:text-fn-draw-ink'
              : fn === 'canvas'
              ? '[&_svg]:text-ink-secondary'
              : fn === 'knit'
              ? '[&_svg]:text-fn-knit-ink'
              : fn === 'file'
              ? '[&_svg]:text-fn-file-ink'
              : '[&_svg]:text-fn-danger-ink'
          )
      : '';

  return (
    <button
      type={type}
      className={cn(listRowButtonVariants({ tone, density, active, danger }), fnRowClass, className)}
      {...props}
    />
  );
};

export interface StepperProps {
  orientation?: 'horizontal' | 'vertical';
  layout?: 'inline' | 'split';
  size?: 'xs' | 'sm' | 'lg';
  order?: 'dec-inc' | 'inc-dec';
  incrementVariant?: 'surface' | 'primary';
  fn?: UiFn;
  label?: string;
  value?: React.ReactNode;
  onDecrement: () => void;
  onIncrement: () => void;
  decrementDisabled?: boolean;
  incrementDisabled?: boolean;
  decrementLabel: string;
  incrementLabel: string;
  decrementTitle?: string;
  incrementTitle?: string;
  decrementContent?: React.ReactNode;
  incrementContent?: React.ReactNode;
  valueClassName?: string;
  className?: string;
}

export const Stepper: React.FC<StepperProps> = ({
  orientation = 'horizontal',
  layout = 'inline',
  size = 'sm',
  order = 'dec-inc',
  incrementVariant = 'surface',
  fn,
  label,
  value,
  onDecrement,
  onIncrement,
  decrementDisabled,
  incrementDisabled,
  decrementLabel,
  incrementLabel,
  decrementTitle,
  incrementTitle,
  decrementContent,
  incrementContent,
  valueClassName,
  className,
}) => {
  const isLg = size === 'lg';
  const stepBtnBase =
    'rounded-[4px] border-0 flex items-center justify-center cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed active:scale-[0.96]';
  const sizeBtnClass =
    size === 'xs'
      ? 'min-h-[26px] min-w-[26px] px-1'
      : size === 'sm'
      ? 'min-h-[28px] min-w-[28px] px-1.5'
      : 'min-h-[44px] min-w-[44px] rounded-kw-sm';
  const surfaceBtnClass = 'bg-surface-subtle text-ink hover:bg-surface-hover shadow-[var(--kw-btn-shadow)]';
  const primaryBtnClass = cn(
    'min-w-[54px]',
    fn && fn !== 'neutral'
      ? FN_PRIMARY_CLASS[fn]
      : 'bg-accent text-accent-fg hover:bg-accent-hover shadow-[var(--kw-btn-shadow-primary)]'
  );

  const decBtn = (
    <button
      type="button"
      disabled={decrementDisabled}
      onClick={onDecrement}
      aria-label={decrementLabel}
      title={decrementTitle ?? decrementLabel}
      className={cn(stepBtnBase, sizeBtnClass, surfaceBtnClass)}
    >
      {decrementContent ?? <Minus className={isLg ? 'w-4 h-4' : 'w-3.5 h-3.5'} />}
    </button>
  );

  const incBtn = (
    <button
      type="button"
      disabled={incrementDisabled}
      onClick={onIncrement}
      aria-label={incrementLabel}
      title={incrementTitle ?? incrementLabel}
      className={cn(
        stepBtnBase,
        sizeBtnClass,
        incrementVariant === 'primary' ? primaryBtnClass : surfaceBtnClass
      )}
    >
      {incrementContent ?? <Plus className={isLg ? 'w-5 h-5' : 'w-3.5 h-3.5'} />}
    </button>
  );

  if (layout === 'split') {
    return (
      <div
        role="group"
        aria-label={label}
        className={cn('flex items-center justify-between gap-1 rounded-kw-sm bg-surface-recessed px-2 py-1', className)}
      >
        {value !== undefined && (
          <span className={cn('text-[11px] font-medium text-ink-secondary truncate', valueClassName)}>{value}</span>
        )}
        <div className="flex items-center gap-1 shrink-0">
          {decBtn}
          {incBtn}
        </div>
      </div>
    );
  }

  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        'inline-flex items-center rounded-kw-sm shrink-0',
        isLg ? 'gap-2 bg-transparent p-0' : 'gap-0.5 bg-surface-recessed p-0.5',
        orientation === 'vertical' && 'flex-col gap-1',
        className
      )}
    >
      {order === 'dec-inc' ? decBtn : incBtn}
      {value !== undefined && (
        <span
          className={cn(
            'font-mono font-semibold text-ink tabular-nums whitespace-nowrap select-none',
            isLg ? 'min-w-[60px] text-center text-2xl' : 'px-1 text-[11px]',
            valueClassName
          )}
        >
          {value}
        </span>
      )}
      {order === 'dec-inc' ? incBtn : decBtn}
    </div>
  );
};

const toggleButtonVariants = cva(
  'inline-flex items-center justify-center cursor-pointer whitespace-nowrap border-0 disabled:opacity-35 disabled:cursor-not-allowed active:scale-[0.98]',
  {
    variants: {
      layout: {
        tile: 'flex-col gap-1 rounded-kw-sm bg-transparent px-1.5 py-2 min-h-[42px] text-[11px] font-medium text-ink-secondary hover:text-ink hover:bg-surface-hover',
        inline: 'gap-1.5 rounded-kw-sm bg-surface-subtle px-2.5 py-1.5 min-h-[34px] text-xs font-medium text-ink-secondary hover:text-ink hover:bg-surface-hover shadow-[var(--kw-btn-shadow)]',
        panel: 'min-h-[34px] min-w-[34px] rounded-kw-sm bg-surface-subtle px-2.5 py-1.5 text-xs font-medium text-ink-secondary hover:text-ink hover:bg-surface-hover shadow-[var(--kw-btn-shadow)]',
        row: 'w-full justify-start gap-2.5 rounded-kw-sm bg-transparent px-2.5 py-1.5 min-h-[36px] text-left text-[13px] font-medium text-ink-secondary hover:text-ink hover:bg-surface-hover',
        seg: 'px-2.5 py-1 min-h-[26px] rounded-[4px] text-xs font-medium text-ink-muted hover:text-ink',
      },
      tone: {
        accent: '',
        symmetry: '',
        success: '',
        neutral: '',
      },
      pressed: {
        true: '',
        false: '',
      },
    },
    compoundVariants: [
      {
        tone: 'accent',
        pressed: true,
        layout: 'tile',
        className: 'bg-surface-hover text-ink font-semibold shadow-[var(--kw-btn-shadow)]',
      },
      {
        tone: 'accent',
        pressed: true,
        layout: 'row',
        className: 'bg-surface-hover text-ink font-semibold shadow-[var(--kw-btn-shadow)]',
      },
      {
        tone: 'accent',
        pressed: true,
        layout: 'panel',
        className: 'bg-surface-hover text-ink font-semibold shadow-[var(--kw-btn-shadow)]',
      },
      {
        tone: 'accent',
        pressed: true,
        layout: 'inline',
        className: 'bg-surface-hover text-ink font-semibold shadow-[var(--kw-btn-shadow)]',
      },
      {
        tone: 'symmetry',
        pressed: true,
        className: 'bg-fn-draw text-fn-draw-fg font-semibold shadow-[var(--kw-btn-shadow-primary)]',
      },
      {
        tone: 'success',
        pressed: true,
        className: 'bg-fn-knit text-fn-knit-fg font-semibold shadow-[var(--kw-btn-shadow-primary)]',
      },
      {
        tone: 'neutral',
        pressed: true,
        layout: 'seg',
        className: 'bg-surface-hover text-ink font-semibold shadow-[var(--kw-btn-shadow)]',
      },
    ],
    defaultVariants: {
      layout: 'inline',
      tone: 'accent',
      pressed: false,
    },
  }
);

export interface ToggleButtonProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'aria-pressed'>,
    VariantProps<typeof toggleButtonVariants> {
  pressed: boolean;
  fn?: UiFn;
}

export const ToggleButton: React.FC<ToggleButtonProps> = ({
  layout = 'inline',
  tone,
  fn,
  pressed,
  className,
  type = 'button',
  ...props
}) => {
  const resolvedFn: UiFn | undefined =
    fn ?? (tone === 'symmetry' ? 'draw' : tone === 'success' ? 'knit' : undefined);

  const fnToggleClass =
    resolvedFn && resolvedFn !== 'neutral'
      ? pressed
        ? FN_PRIMARY_CLASS[resolvedFn]
        : FN_GHOST_CLASS[resolvedFn]
      : '';

  return (
    <button
      type={type}
      aria-pressed={pressed}
      className={cn(toggleButtonVariants({ layout, tone, pressed }), fnToggleClass, className)}
      {...props}
    />
  );
};

/* Recessed Segmented Control Track (Level 3a inside Level 2 islands) */
export const SegmentedControl: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({ className, ...props }) => (
  <div
    className={cn('inline-flex p-0.5 gap-0.5 rounded-kw-sm bg-surface-recessed', className)}
    {...props}
  />
);

/* Borderless Islands & Cards (Level 2 surface + top edge highlight) */
export const Card: React.FC<React.HTMLAttributes<HTMLElement>> = ({ className, ...props }) => (
  <section
    className={cn('rounded-kw-lg border-0 bg-surface p-6 shadow-kw-sm', className)}
    {...props}
  />
);

export const Panel: React.FC<React.HTMLAttributes<HTMLElement>> = ({ className, ...props }) => (
  <section
    className={cn('rounded-kw-md border-0 bg-surface p-3.5 shadow-kw-sm', className)}
    {...props}
  />
);

export const CollapsiblePanel: React.FC<{
  title: React.ReactNode;
  defaultOpen?: boolean;
  className?: string;
  children: React.ReactNode;
}> = ({ title, defaultOpen = false, className, children }) => (
  <details
    open={defaultOpen}
    className={cn('group rounded-kw-md border-0 bg-surface-subtle/60 p-3.5 transition-colors', className)}
  >
    <summary className="list-none [&::-webkit-details-marker]:hidden font-display text-sm font-semibold text-ink cursor-pointer select-none min-h-[38px] flex items-center justify-between gap-2 rounded-kw-sm px-2 -mx-1.5 hover:bg-surface-hover transition-colors">
      <span>{title}</span>
      <ChevronRight className="w-4 h-4 text-ink-muted shrink-0 transition-transform duration-150 group-open:rotate-90" />
    </summary>
    {children}
  </details>
);

export const SectionTitle: React.FC<React.HTMLAttributes<HTMLHeadingElement>> = ({ className, ...props }) => (
  <h2
    className={cn('font-display text-lg font-semibold tracking-tight text-ink pb-1', className)}
    {...props}
  />
);

export const FieldLabel: React.FC<React.HTMLAttributes<HTMLSpanElement>> = ({ className, ...props }) => (
  <span className={cn('block text-xs font-medium text-ink-secondary mb-1.5', className)} {...props} />
);

/* Recessed Controls (Level 3a inside islands, zero borders) */
const controlBase =
  'w-full rounded-kw-sm border-0 bg-surface-recessed text-ink shadow-[var(--kw-btn-shadow)] focus:bg-surface-hover focus:outline-none focus:ring-1 focus:ring-ink-muted/35 transition-colors';

export const Input: React.FC<React.InputHTMLAttributes<HTMLInputElement> & { compact?: boolean }> = ({
  compact,
  className,
  ...props
}) => (
  <input
    className={cn(controlBase, compact ? 'px-2.5 py-1.5 text-[13px] min-h-[34px]' : 'px-3 py-2 text-sm min-h-[40px]', className)}
    {...props}
  />
);

export const Select: React.FC<React.SelectHTMLAttributes<HTMLSelectElement> & { compact?: boolean }> = ({
  compact,
  className,
  ...props
}) => (
  <select
    className={cn(controlBase, compact ? 'px-2.5 py-1.5 text-[13px] min-h-[34px]' : 'px-3 py-2 text-sm min-h-[40px]', className)}
    {...props}
  />
);

export const Textarea: React.FC<React.TextareaHTMLAttributes<HTMLTextAreaElement>> = ({ className, ...props }) => (
  <textarea className={cn(controlBase, 'px-3 py-2 text-sm', className)} {...props} />
);

export const TableWrap: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({ className, children, ...props }) => (
  <div className={cn('overflow-x-auto rounded-kw-md border-0 bg-surface-recessed', className)} {...props}>
    {children}
  </div>
);

export const Alert: React.FC<React.HTMLAttributes<HTMLDivElement> & { tone?: 'warning' | 'danger' }> = ({
  tone = 'warning',
  className,
  ...props
}) => (
  <div
    className={cn(
      'rounded-kw-md px-3.5 py-2.5 text-[13px] font-medium leading-relaxed',
      tone === 'danger' ? 'bg-danger-surface text-danger-fg' : 'bg-warning-surface text-warning-fg',
      className
    )}
    {...props}
  />
);

export const Modal: React.FC<{
  open: boolean;
  onClose?: () => void;
  maxWidthClass?: string;
  children: React.ReactNode;
}> = ({ open, onClose, maxWidthClass = 'max-w-2xl', children }) => {
  if (!open) return null;
  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget && onClose) onClose();
      }}
      className="fixed inset-0 z-[var(--kw-z-modal)] flex items-center justify-center bg-black/55 backdrop-blur-md p-4"
      role="dialog"
      aria-modal="true"
    >
      <div
        className={cn(
          'w-full max-h-[90dvh] rounded-kw-lg border-0 bg-surface shadow-kw-lg overflow-hidden flex flex-col',
          maxWidthClass
        )}
      >
        {children}
      </div>
    </div>
  );
};

/* --------------------------------------------------------------------------
   App Shell Components: Discord Left Outer Rail + Single Linear Breadcrumb Header + Mobile Dock
   -------------------------------------------------------------------------- */

export const TAB_ITEMS: Array<{ id: TabId; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'draw', icon: Grid3x3 },
  { id: 'tpl', icon: LayoutTemplate },
  { id: 'proj', icon: FolderKanban },
  { id: 'calc', icon: Calculator },
  { id: 'ref', icon: BookOpen },
];

export const AppOuterRail: React.FC<{
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  onOpenLibrary: () => void;
  lang: Lang;
  onToggleLang: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  middleSlot?: React.ReactNode;
}> = ({
  activeTab,
  onSelectTab,
  onOpenLibrary,
  lang,
  onToggleLang,
  theme,
  onToggleTheme,
  middleSlot,
}) => {
  const t = tFor(lang);

  return (
    <aside
      aria-label={lang === 'hu' ? 'Fő navigációs sáv' : 'Primary navigation rail'}
      className="hidden md:flex shrink-0 w-[52px] rounded-kw-lg bg-surface-recessed flex-col items-center justify-between py-2 px-1.5 gap-3 overflow-y-auto"
    >
      <div className="w-full flex flex-col items-center gap-1.5">
        {/* App Views */}
        <nav aria-label="Primary" className="w-full flex flex-col items-center gap-1">
          {TAB_ITEMS.map(({ id, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectTab(id)}
                aria-current={active ? 'page' : undefined}
                title={t.tabs[id]}
                aria-label={t.tabs[id]}
                className={cn(
                  'relative w-10 h-10 rounded-kw-md border-0 flex items-center justify-center cursor-pointer transition-colors',
                  active
                    ? 'bg-surface-hover text-ink shadow-[var(--kw-btn-shadow)]'
                    : 'bg-transparent text-ink-muted hover:text-ink hover:bg-surface'
                )}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute -left-1.5 top-2 bottom-2 w-[3px] rounded-r-full bg-fn-draw"
                  />
                )}
                <Icon className="w-[18px] h-[18px]" />
              </button>
            );
          })}
        </nav>

        {/* Contextual Designer Category Icons (inserted into the single outer Discord rail) */}
        {middleSlot && (
          <div className="w-full pt-2 mt-1 flex flex-col items-center gap-1">
            {middleSlot}
          </div>
        )}
      </div>

      {/* Bottom Utility Zone: My Patterns, Theme, Language */}
      <div className="w-full flex flex-col items-center gap-1 pt-2 shrink-0">
        <button
          type="button"
          onClick={onOpenLibrary}
          title={t.topbar.library}
          aria-label={t.topbar.library}
          className="w-10 h-10 rounded-kw-md border-0 flex items-center justify-center bg-transparent text-ink-muted hover:text-fn-file-ink hover:bg-surface cursor-pointer"
        >
          <FolderOpen className="w-[18px] h-[18px]" />
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-pressed={theme === 'dark'}
          title={theme === 'dark' ? t.toolbar.lightMode : t.toolbar.darkMode}
          aria-label={theme === 'dark' ? t.toolbar.lightMode : t.toolbar.darkMode}
          className="w-10 h-10 rounded-kw-md border-0 flex items-center justify-center bg-transparent text-ink-muted hover:text-ink hover:bg-surface cursor-pointer"
        >
          {theme === 'dark' ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
        </button>

        <button
          type="button"
          onClick={onToggleLang}
          title={t.toolbar.langTitle}
          aria-label={t.toolbar.langTitle}
          className="w-10 h-9 rounded-kw-md border-0 flex items-center justify-center bg-transparent font-mono text-[11px] font-bold text-ink-muted hover:text-ink hover:bg-surface cursor-pointer"
        >
          {lang === 'hu' ? 'HU' : 'EN'}
        </button>
      </div>
    </aside>
  );
};

export const LinearTopHeader: React.FC<{
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  onOpenLibrary: () => void;
  lang: Lang;
  onToggleLang: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}> = ({ activeTab, onSelectTab, onOpenLibrary, lang, onToggleLang, theme, onToggleTheme }) => {
  const t = tFor(lang);

  return (
    <header className="shrink-0 rounded-kw-lg bg-surface shadow-kw-sm">
      <div className="flex h-11 w-full items-center justify-between gap-2 sm:gap-4 px-3 sm:px-4">
        {/* Linear-style Breadcrumb */}
        <div className="flex items-center gap-1.5 min-w-0 text-xs sm:text-[13px]">
          <a
            href="#designer"
            onClick={(e) => {
              e.preventDefault();
              onSelectTab('draw');
            }}
            className="font-display font-semibold tracking-tight text-ink-muted hover:text-ink whitespace-nowrap shrink-0"
          >
            {t.brand}
          </a>
          <span className="text-ink-muted/60" aria-hidden="true">/</span>
          <span className="font-semibold text-ink truncate">{t.tabs[activeTab]}</span>
        </div>

        {/* Right Utility Actions */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="flex md:hidden items-center gap-1">
            <Button
              variant="icon"
              size="iconSm"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? t.toolbar.lightMode : t.toolbar.darkMode}
              title={theme === 'dark' ? t.toolbar.lightMode : t.toolbar.darkMode}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={onToggleLang}
              aria-label={t.toolbar.langTitle}
              title={t.toolbar.langTitle}
              className="min-h-[30px] px-2 font-mono text-[11px] font-bold"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{lang === 'hu' ? 'HU' : 'EN'}</span>
            </Button>
          </div>
          <Button variant="secondary" size="sm" fn="file" onClick={onOpenLibrary}>
            <FolderOpen className="w-3.5 h-3.5" />
            <span>{t.topbar.library}</span>
          </Button>
        </div>
      </div>
    </header>
  );
};

export const MobileBottomDock: React.FC<{
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  lang: Lang;
  hidden?: boolean;
}> = ({ activeTab, onSelectTab, lang, hidden }) => {
  const t = tFor(lang);
  if (hidden) return null;

  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-2 left-2 right-2 z-[var(--kw-z-header)] rounded-kw-lg bg-surface/95 backdrop-blur-md shadow-kw-md pb-safe"
    >
      <div className="grid grid-cols-5 h-13 px-1">
        {TAB_ITEMS.map(({ id, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectTab(id)}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex flex-col items-center justify-center gap-0.5 min-h-[42px] rounded-kw-sm px-0.5 cursor-pointer transition-colors',
                active
                  ? 'bg-surface-hover text-ink font-semibold shadow-[var(--kw-btn-shadow)]'
                  : 'text-ink-muted font-medium hover:text-ink'
              )}
            >
              <Icon className="w-4 h-4" />
              <span className="text-[10px] leading-tight whitespace-nowrap truncate max-w-full">
                {t.tabs[id]}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

export const PWAInstallButton: React.FC<{ lang: Lang }> = ({ lang }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <Button variant="secondary" size="sm" fn="file" onClick={install}>
        <Download className="w-3.5 h-3.5" />
        <span className="hidden xl:inline">{lang === 'hu' ? 'Telepítés' : 'Install'}</span>
      </Button>
    );
  }

  if (isIOS) {
    return (
      <>
        <Button variant="secondary" size="sm" fn="file" onClick={() => setShowIOSGuide(true)}>
          <Download className="w-3.5 h-3.5" />
          <span className="hidden xl:inline">{lang === 'hu' ? 'Telepítés' : 'Install'}</span>
        </Button>

        <Modal open={showIOSGuide} onClose={() => setShowIOSGuide(false)} maxWidthClass="max-w-sm p-6">
          <SectionTitle>
            {lang === 'hu' ? 'Telepítés iPhone / iPad készülékre' : 'Install on iPhone / iPad'}
          </SectionTitle>
          <p className="mt-3 text-sm text-ink-muted leading-relaxed">
            {lang === 'hu' ? (
              <>
                1. Koppints a Safari alsó sávjában a <strong>Megosztás</strong> gombra.<br />
                2. Görgess le és válaszd a <strong>Hozzáadás a főképernyőhöz</strong> menüpontot.
              </>
            ) : (
              <>
                1. Tap the <strong>Share</strong> button in Safari toolbar.<br />
                2. Scroll down and tap <strong>Add to Home Screen</strong>.
              </>
            )}
          </p>
          <Button variant="primary" onClick={() => setShowIOSGuide(false)} className="mt-5 w-full">
            {lang === 'hu' ? 'Bezárás' : 'Close'}
          </Button>
        </Modal>
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC<{ lang: Lang }> = ({ lang }) => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-18 md:bottom-4 left-3 right-3 sm:right-auto sm:left-4 z-[var(--kw-z-toast)] flex items-center gap-2 rounded-kw-md bg-danger-surface text-danger-fg px-3.5 py-2 text-xs font-semibold shadow-kw-md"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>{lang === 'hu' ? 'Offline mód — Helyben tárolt adatok aktívak' : 'Offline Mode — Running locally from cache'}</span>
    </div>
  );
};
