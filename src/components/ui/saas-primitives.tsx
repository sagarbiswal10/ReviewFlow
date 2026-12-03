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
    canvas: isDark ? 'bg-[#0D0F14] text-[#F3F4F6]' : 'bg-[#F8F9FB] text-[#171923]',
    card: isDark
      ? 'bg-[#14171F] border border-[#232735]'
      : 'bg-[#FFFFFF] border border-[#E9EBF0] shadow-[0_1px_2px_rgba(23,25,35,0.03)]',
    subtleSurface: isDark
      ? 'bg-[#1A1E29] border border-[#232735]'
      : 'bg-[#F8F9FB] border border-[#E9EBF0]',
    border: isDark ? 'border-[#232735]' : 'border-[#E9EBF0]',
    divide: isDark ? 'divide-[#232735]' : 'divide-[#E9EBF0]',
    textPrimary: isDark ? 'text-[#F3F4F6]' : 'text-[#171923]',
    textSecondary: isDark ? 'text-[#8B92A5]' : 'text-[#737887]',
    navActive: isDark
      ? 'bg-[#635BFF]/15 text-[#F3F4F6] font-medium'
      : 'bg-[#5146E5]/[0.08] text-[#5146E5] font-medium',
    navIdle: isDark
      ? 'text-[#8B92A5] hover:text-[#F3F4F6] hover:bg-white/[0.04]'
      : 'text-[#737887] hover:text-[#171923] hover:bg-[#F3F5F8]',
    input: isDark
      ? 'bg-[#0F1219] border-[#232735] text-[#F3F4F6] placeholder:text-[#6E7588] focus:border-[#635BFF]'
      : 'bg-[#FFFFFF] border-[#E9EBF0] text-[#171923] placeholder:text-[#737887] focus:border-[#5146E5]',
    tableHeader: isDark
      ? 'border-[#232735] bg-[#161923] text-[#8B92A5]'
      : 'border-[#E9EBF0] bg-[#F8F9FB] text-[#737887]',
    tableRowHover: isDark ? 'hover:bg-[#1A1E29]/70' : 'hover:bg-[#F8F9FB]',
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
    ? 'bg-[#14171F] border border-[#232735]'
    : 'bg-[#FFFFFF] border border-[#E9EBF0] shadow-[0_1px_2px_rgba(23,25,35,0.03)]';

  return (
    <div className={`rounded-[14px] ${baseClass} ${padClass} ${className}`.trim()} {...rest}>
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
    ? 'bg-[#14171F] border-[#232735] hover:border-[#32384D]'
    : 'bg-[#FFFFFF] border-[#E9EBF0] shadow-[0_1px_2px_rgba(23,25,35,0.03)] hover:border-[#D5D9E2]';
  const labelClass = isDark ? 'text-[#8B92A5]' : 'text-[#737887]';
  const valueClass = isDark ? 'text-[#F3F4F6]' : 'text-[#171923]';

  const dotColor =
    statusTone === 'positive'
      ? 'bg-emerald-500'
      : statusTone === 'warning'
        ? 'bg-amber-500'
        : statusTone === 'accent'
          ? 'bg-[#5146E5]'
          : '';

  const content = (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className={`text-[13px] font-medium leading-5 ${labelClass}`}>{label}</span>
        {dotColor && <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColor}`} />}
      </div>
      <div className={`mt-2 text-[28px] leading-8 font-semibold tracking-tight tabular-nums ${valueClass}`}>
        {value}
      </div>
      {meta !== undefined && (
        <div className={`mt-1.5 text-xs leading-4 tabular-nums ${labelClass}`}>{meta}</div>
      )}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`w-full text-left rounded-[14px] border p-5 transition-colors cursor-pointer ${surfaceClass}`}
      >
        {content}
      </button>
    );
  }

  return <div className={`rounded-[14px] border p-5 ${surfaceClass}`}>{content}</div>;
}

interface SaasStatusDotProps {
  tone: 'active' | 'paused' | 'warning' | 'neutral' | 'primary';
  label: string;
  isDark?: boolean;
}

export function SaasStatusDot({ tone, label, isDark = false }: SaasStatusDotProps) {
  const dotClass =
    tone === 'active'
      ? 'bg-emerald-500'
      : tone === 'paused' || tone === 'warning'
        ? 'bg-amber-500'
        : tone === 'primary'
          ? 'bg-[#5146E5]'
          : isDark
            ? 'bg-[#6E7588]'
            : 'bg-[#9CA3AF]';

  const textClass =
    tone === 'active'
      ? isDark
        ? 'text-emerald-300'
        : 'text-[#171923]'
      : tone === 'paused' || tone === 'warning'
        ? isDark
          ? 'text-amber-300'
          : 'text-amber-800'
        : isDark
          ? 'text-[#CBD5E1]'
          : 'text-[#737887]';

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
            isDark ? 'text-[#F3F4F6]' : 'text-[#171923]'
          }`}
        >
          {title}
        </h2>
        {subtitle && (
          <p className={`text-xs mt-0.5 ${isDark ? 'text-[#8B92A5]' : 'text-[#737887]'}`}>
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
      ? 'h-10 px-4 text-[13px] rounded-xl gap-2'
      : 'h-8 px-3 text-xs rounded-[10px] gap-1.5';

  const variantClass =
    variant === 'primary'
      ? 'bg-[#5146E5] hover:bg-[#4338CA] text-white border border-transparent shadow-[0_1px_2px_rgba(81,70,229,0.2)]'
      : variant === 'danger'
        ? isDark
          ? 'bg-red-500/10 hover:bg-red-500/20 text-red-300 border border-red-500/25'
          : 'bg-white hover:bg-red-50 text-red-700 border border-red-200'
        : variant === 'ghost'
          ? isDark
            ? 'text-[#8B92A5] hover:text-[#F3F4F6] hover:bg-white/[0.05] border border-transparent'
            : 'text-[#737887] hover:text-[#171923] hover:bg-[#F3F5F8] border border-transparent'
          : isDark
            ? 'bg-[#1A1E29] hover:bg-[#222736] text-[#F3F4F6] border border-[#2B3042]'
            : 'bg-[#FFFFFF] hover:bg-[#F8F9FB] text-[#171923] border border-[#E9EBF0]';

  return (
    <button
      className={`inline-flex items-center justify-center font-medium whitespace-nowrap transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${sizeClass} ${variantClass} ${className}`.trim()}
      {...rest}
    >
      {children}
    </button>
  );
}
