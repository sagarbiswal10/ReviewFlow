import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from 'react';

export const RF_SAAS_TOKENS = {
  light: {
    background: '#F8F9FB',
    card: '#FFFFFF',
    primary: '#5146E5',
    primaryHover: '#4338CA',
    text: '#171923',
    secondaryText: '#737887',
    border: '#E9EBF0',
  },
  dark: {
    background: '#0D0F14',
    card: '#14171F',
    primary: '#635BFF',
    primaryHover: '#5146E5',
    text: '#F3F4F6',
    secondaryText: '#8B92A5',
    border: '#232735',
  },
} as const;

export function getSaasSurfaceClasses(isDark = false) {
  return {
    canvas: isDark ? 'text-[#F7F3EE]' : 'text-[#1B1917]',
    card: isDark
      ? 'rf-warm-glass-panel-dark rf-warm-glass-gloss'
      : 'rf-warm-glass-panel-light rf-warm-glass-gloss',
    subtleSurface: isDark
      ? 'rf-warm-glass-inset-dark border'
      : 'rf-warm-glass-inset-light border',
    border: isDark ? 'border-[#FFF6EE]/[0.13]' : 'border-white/86',
    divide: isDark ? 'divide-[#FFF6EE]/[0.10]' : 'divide-[#DDD2C6]/65',
    textPrimary: isDark ? 'text-[#F7F3EE]' : 'text-[#1B1917]',
    textSecondary: isDark ? 'text-[#C2B8AE]' : 'text-[#5C554E]',
    navActive: isDark
      ? 'bg-gradient-to-r from-[#EBCBB5]/24 via-[#D8C2E8]/16 to-[#B8CEE8]/14 text-[#FAF6F2] font-medium border border-[#FFF4EE]/26 shadow-[inset_0_1px_1px_rgba(255,250,246,0.24),0_6px_18px_-8px_rgba(10,6,8,0.42)]'
      : 'bg-gradient-to-r from-[#FFF8F2]/92 via-[#F7E5DB]/82 to-[#EAE2F4]/78 text-[#1F1A18] font-medium border border-white shadow-[inset_0_1px_1px_rgba(255,255,255,1),0_6px_18px_-6px_rgba(108,84,72,0.16)]',
    navIdle: isDark
      ? 'text-[#C2B8AE] hover:text-[#F7F3EE] hover:bg-[#FFF6EE]/[0.07]'
      : 'text-[#5C554E] hover:text-[#1B1917] hover:bg-white/62',
    input: isDark
      ? 'bg-[#181513]/65 backdrop-blur-md border-[#FFF6EE]/[0.14] text-[#F7F3EE] placeholder:text-[#9A8F84] focus:border-[#DFBDA6]/70 shadow-[inset_0_1px_2px_rgba(0,0,0,0.24)]'
      : 'bg-white/76 backdrop-blur-md border-white/88 text-[#1B1917] placeholder:text-[#7D7369] focus:border-[#C9A48E]/75 shadow-[inset_0_1px_2px_rgba(68,54,42,0.05)]',
    tableHeader: isDark
      ? 'border-[#FFF6EE]/[0.10] bg-[#2C2623]/65 text-[#C2B8AE]'
      : 'border-[#DDD2C6]/70 bg-[#F4EEE6]/68 text-[#5C554E]',
    tableRowHover: isDark ? 'hover:bg-[#FFF6EE]/[0.05]' : 'hover:bg-white/58',
  };
}

interface SaasCardProps extends HTMLAttributes<HTMLDivElement> {
  isDark?: boolean;
  padding?: 'none' | 'sm' | 'md' | 'lg';
  children: ReactNode;
}

export function SaasCard({
  isDark = false,
  padding = 'md',
  className = '',
  children,
  ...rest
}: SaasCardProps) {
  const padClass =
    padding === 'none'
      ? ''
      : padding === 'sm'
        ? 'p-4'
        : padding === 'lg'
          ? 'p-6 sm:p-8'
          : 'p-5 sm:p-6';
  const baseClass = isDark
    ? 'rf-warm-glass-panel-dark rf-warm-glass-gloss'
    : 'rf-warm-glass-panel-light rf-warm-glass-gloss';

  return (
    <div className={`min-w-0 max-w-full rounded-[20px] sm:rounded-[24px] ${baseClass} ${padClass} ${className}`.trim()} {...rest}>
      {children}
    </div>
  );
}

interface SaasKpiCardProps {
  label: string;
  value: ReactNode;
  meta?: ReactNode;
  statusTone?: 'neutral' | 'positive' | 'warning' | 'accent';
  isDark?: boolean;
  onClick?: () => void;
}

export function SaasKpiCard({
  label,
  value,
  meta,
  statusTone,
  isDark = false,
  onClick,
}: SaasKpiCardProps) {
  const surfaceClass = isDark
    ? 'rf-warm-glass-panel-dark rf-warm-glass-gloss hover:border-[#FFF0E6]/28'
    : 'rf-warm-glass-panel-light rf-warm-glass-gloss hover:border-white';
  const labelClass = isDark ? 'text-[#C2B8AE]' : 'text-[#5C554E]';
  const valueClass = isDark ? 'text-[#F7F3EE]' : 'text-[#1B1917]';

  const dotColor =
    statusTone === 'positive'
      ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.45)]'
      : statusTone === 'warning'
        ? 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.48)]'
        : statusTone === 'accent'
          ? 'bg-[#C99B88] shadow-[0_0_8px_rgba(201,155,136,0.55)]'
          : '';

  const content = (
    <div className="relative z-10 min-w-0">
      <div className="flex items-start justify-between gap-1.5 min-w-0">
        <span className={`text-[11px] sm:text-[13px] font-medium leading-4 sm:leading-5 min-w-0 break-words ${labelClass}`}>{label}</span>
        {dotColor && <span className={`w-2 h-2 mt-1 rounded-full shrink-0 ${dotColor}`} />}
      </div>
      <div className={`mt-1.5 sm:mt-2 text-[22px] sm:text-[29px] leading-7 sm:leading-8 font-semibold tracking-tight tabular-nums truncate ${valueClass}`}>
        {value}
      </div>
      {meta !== undefined && (
        <div className={`mt-1 sm:mt-1.5 text-[10.5px] sm:text-xs leading-3.5 sm:leading-4 tabular-nums break-words ${labelClass}`}>{meta}</div>
      )}
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`w-full min-w-0 overflow-hidden text-left rounded-[20px] sm:rounded-[24px] p-3.5 sm:p-5 transition-all duration-200 hover:-translate-y-0.5 cursor-pointer ${surfaceClass}`}
      >
        {content}
      </button>
    );
  }

  return <div className={`w-full min-w-0 overflow-hidden rounded-[20px] sm:rounded-[24px] p-3.5 sm:p-5 ${surfaceClass}`}>{content}</div>;
}

interface SaasStatusDotProps {
  tone: 'active' | 'paused' | 'warning' | 'neutral' | 'primary';
  label: string;
  isDark?: boolean;
}

export function SaasStatusDot({ tone, label, isDark = false }: SaasStatusDotProps) {
  const dotClass =
    tone === 'active'
      ? 'bg-emerald-500 shadow-[0_0_7px_rgba(16,185,129,0.50)]'
      : tone === 'paused' || tone === 'warning'
        ? 'bg-amber-400 shadow-[0_0_7px_rgba(251,191,36,0.52)]'
        : tone === 'primary'
          ? 'bg-[#C99B88]'
          : isDark
            ? 'bg-[#9E9388]'
            : 'bg-[#A69C91]';

  const textClass =
    tone === 'active'
      ? isDark
        ? 'text-emerald-200'
        : 'text-emerald-900'
      : tone === 'paused' || tone === 'warning'
        ? isDark
          ? 'text-amber-200'
          : 'text-amber-900'
        : isDark
          ? 'text-[#E2D9D0]'
          : 'text-[#5C554E]';

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${textClass}`}>
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotClass}`} />
      <span>{label}</span>
    </span>
  );
}

interface SaasSectionHeaderProps {
  title: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
  isDark?: boolean;
}

export function SaasSectionHeader({
  title,
  subtitle,
  action,
  isDark = false,
}: SaasSectionHeaderProps) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="min-w-0">
        <h2
          className={`text-[15px] font-semibold tracking-tight ${
            isDark ? 'text-[#F7F3EE]' : 'text-[#1B1917]'
          }`}
        >
          {title}
        </h2>
        {subtitle && (
          <p className={`text-xs mt-0.5 ${isDark ? 'text-[#C2B8AE]' : 'text-[#5C554E]'}`}>
            {subtitle}
          </p>
        )}
      </div>
      {action && <div className="flex flex-wrap items-center gap-2 shrink-0">{action}</div>}
    </div>
  );
}

interface SaasButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md';
  isDark?: boolean;
}

export function SaasButton({
  variant = 'secondary',
  size = 'sm',
  isDark = false,
  className = '',
  children,
  ...rest
}: SaasButtonProps) {
  const sizeClass =
    size === 'md'
      ? 'h-10 px-4 text-[13px] rounded-2xl gap-2'
      : 'h-8.5 px-3.5 text-xs rounded-2xl gap-1.5';

  const variantClass =
    variant === 'primary'
      ? 'rf-pearl-glass-btn-primary'
      : variant === 'danger'
        ? isDark
          ? 'bg-red-500/14 hover:bg-red-500/22 text-red-200 border border-red-300/25 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]'
          : 'bg-white/74 hover:bg-red-50/90 text-red-700 border border-red-200/80 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.92)]'
        : variant === 'ghost'
          ? isDark
            ? 'text-[#C2B8AE] hover:text-[#F7F3EE] hover:bg-[#FFF6EE]/[0.08] border border-transparent'
            : 'text-[#5C554E] hover:text-[#1B1917] hover:bg-white/64 border border-transparent'
          : 'rf-pearl-glass-btn-secondary';

  const hasCustomDisplay = /\bhidden\b/.test(className);
  const displayClass = hasCustomDisplay ? '' : 'inline-flex';

  return (
    <button
      className={`${displayClass} items-center justify-center font-medium whitespace-nowrap transition-all duration-200 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${sizeClass} ${variantClass} ${className}`.trim()}
      {...rest}
    >
      {children}
    </button>
  );
}
