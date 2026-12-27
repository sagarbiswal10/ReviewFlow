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
    canvas: isDark ? 'text-[#EFF7F3]' : 'text-[#16251F]',
    card: isDark
      ? 'rf-warm-glass-panel-dark rf-warm-glass-gloss'
      : 'rf-warm-glass-panel-light rf-warm-glass-gloss',
    subtleSurface: isDark
      ? 'rf-warm-glass-inset-dark border'
      : 'rf-warm-glass-inset-light border',
    border: isDark ? 'border-[#E2F6EC]/[0.13]' : 'border-white/82',
    divide: isDark ? 'divide-[#E2F6EC]/[0.10]' : 'divide-[#C9DCCF]/65',
    textPrimary: isDark ? 'text-[#EFF7F3]' : 'text-[#16251F]',
    textSecondary: isDark ? 'text-[#A9BEB4]' : 'text-[#4C5F56]',
    navActive: isDark
      ? 'bg-gradient-to-r from-[#74CCA2]/26 to-[#9AB2E0]/14 text-[#EFFAF4] font-medium border border-[#C4F0DA]/25 shadow-[inset_0_1px_0_rgba(232,252,242,0.22),0_6px_18px_-8px_rgba(0,0,0,0.40)]'
      : 'bg-gradient-to-r from-[#D9F0E1]/85 to-white/85 text-[#134230] font-medium border border-white shadow-[inset_0_1px_0_rgba(255,255,255,1),0_6px_16px_-6px_rgba(36,92,66,0.16)]',
    navIdle: isDark
      ? 'text-[#A9BEB4] hover:text-[#EFF7F3] hover:bg-[#D8F4E6]/[0.07]'
      : 'text-[#4C5F56] hover:text-[#16251F] hover:bg-white/60',
    input: isDark
      ? 'bg-[#121B18]/65 backdrop-blur-md border-[#E2F6EC]/[0.14] text-[#EFF7F3] placeholder:text-[#86A094] focus:border-[#74CCA2]/70 shadow-[inset_0_1px_2px_rgba(0,0,0,0.24)]'
      : 'bg-white/74 backdrop-blur-md border-white/85 text-[#16251F] placeholder:text-[#687D72] focus:border-[#4EA87E]/65 shadow-[inset_0_1px_2px_rgba(28,56,42,0.05)]',
    tableHeader: isDark
      ? 'border-[#E2F6EC]/[0.10] bg-[#1F2D29]/65 text-[#A9BEB4]'
      : 'border-[#CEE0D4]/70 bg-[#EAF3EC]/65 text-[#4C5F56]',
    tableRowHover: isDark ? 'hover:bg-[#D8F4E6]/[0.05]' : 'hover:bg-white/55',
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
    <div className={`rounded-[22px] ${baseClass} ${padClass} ${className}`.trim()} {...rest}>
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
    ? 'rf-warm-glass-panel-dark rf-warm-glass-gloss hover:border-[#C4F0DA]/28'
    : 'rf-warm-glass-panel-light rf-warm-glass-gloss hover:border-white';
  const labelClass = isDark ? 'text-[#A9BEB4]' : 'text-[#4C5F56]';
  const valueClass = isDark ? 'text-[#EFF7F3]' : 'text-[#16251F]';

  const dotColor =
    statusTone === 'positive'
      ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]'
      : statusTone === 'warning'
        ? 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.5)]'
        : statusTone === 'accent'
          ? 'bg-[#4EA87E] shadow-[0_0_8px_rgba(78,168,126,0.5)]'
          : '';

  const content = (
    <div className="relative z-10">
      <div className="flex items-center justify-between gap-2">
        <span className={`text-[12px] sm:text-[13px] font-medium leading-5 ${labelClass}`}>{label}</span>
        {dotColor && <span className={`w-2 h-2 rounded-full shrink-0 ${dotColor}`} />}
      </div>
      <div className={`mt-2 text-[26px] sm:text-[29px] leading-8 font-semibold tracking-tight tabular-nums ${valueClass}`}>
        {value}
      </div>
      {meta !== undefined && (
        <div className={`mt-1.5 text-[11px] sm:text-xs leading-4 tabular-nums ${labelClass}`}>{meta}</div>
      )}
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`w-full text-left rounded-[22px] p-4 sm:p-5 transition-all duration-200 hover:-translate-y-0.5 cursor-pointer ${surfaceClass}`}
      >
        {content}
      </button>
    );
  }

  return <div className={`rounded-[22px] p-4 sm:p-5 ${surfaceClass}`}>{content}</div>;
}

interface SaasStatusDotProps {
  tone: 'active' | 'paused' | 'warning' | 'neutral' | 'primary';
  label: string;
  isDark?: boolean;
}

export function SaasStatusDot({ tone, label, isDark = false }: SaasStatusDotProps) {
  const dotClass =
    tone === 'active'
      ? 'bg-emerald-500 shadow-[0_0_7px_rgba(16,185,129,0.55)]'
      : tone === 'paused' || tone === 'warning'
        ? 'bg-amber-400 shadow-[0_0_7px_rgba(251,191,36,0.55)]'
        : tone === 'primary'
          ? 'bg-[#4EA87E]'
          : isDark
            ? 'bg-[#7F988C]'
            : 'bg-[#94ABA0]';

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
          ? 'text-[#D6E6DE]'
          : 'text-[#4C5F56]';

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
            isDark ? 'text-[#EFF7F3]' : 'text-[#16251F]'
          }`}
        >
          {title}
        </h2>
        {subtitle && (
          <p className={`text-xs mt-0.5 ${isDark ? 'text-[#A9BEB4]' : 'text-[#4C5F56]'}`}>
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
      ? 'rf-green-glass-btn-primary'
      : variant === 'danger'
        ? isDark
          ? 'bg-red-500/14 hover:bg-red-500/22 text-red-200 border border-red-300/25 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]'
          : 'bg-white/70 hover:bg-red-50/90 text-red-700 border border-red-200/80 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.92)]'
        : variant === 'ghost'
          ? isDark
            ? 'text-[#A9BEB4] hover:text-[#EFF7F3] hover:bg-[#D8F4E6]/[0.08] border border-transparent'
            : 'text-[#4C5F56] hover:text-[#16251F] hover:bg-white/60 border border-transparent'
          : 'rf-green-glass-btn-secondary';

  return (
    <button
      className={`inline-flex items-center justify-center font-medium whitespace-nowrap transition-all duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.98] ${sizeClass} ${variantClass} ${className}`.trim()}
      {...rest}
    >
      {children}
    </button>
  );
}
