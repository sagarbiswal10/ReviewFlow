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
    canvas: isDark ? 'text-[#F8F3EC]' : 'text-[#1F1914]',
    card: isDark
      ? 'rf-warm-glass-panel-dark rf-warm-glass-gloss'
      : 'rf-warm-glass-panel-light rf-warm-glass-gloss',
    subtleSurface: isDark
      ? 'rf-warm-glass-inset-dark border'
      : 'rf-warm-glass-inset-light border',
    border: isDark ? 'border-[#FFF4E8]/[0.12]' : 'border-white/75',
    divide: isDark ? 'divide-[#FFF4E8]/[0.09]' : 'divide-[#D8CBBC]/65',
    textPrimary: isDark ? 'text-[#F8F3EC]' : 'text-[#1F1914]',
    textSecondary: isDark ? 'text-[#B5A89B]' : 'text-[#62584E]',
    navActive: isDark
      ? 'bg-gradient-to-r from-[#8B80FF]/24 to-[#D99B72]/16 text-[#F8F3EC] font-medium border border-[#FFF4E8]/18 shadow-[inset_0_1px_0_rgba(255,246,236,0.16),0_6px_18px_-8px_rgba(0,0,0,0.45)]'
      : 'bg-gradient-to-r from-white/88 to-[#FFF8F0]/72 text-[#4338CA] font-medium border border-white/95 shadow-[inset_0_1px_0_rgba(255,255,255,1),0_6px_16px_-6px_rgba(68,48,28,0.14)]',
    navIdle: isDark
      ? 'text-[#B5A89B] hover:text-[#F8F3EC] hover:bg-[#FFF4E8]/[0.06]'
      : 'text-[#62584E] hover:text-[#1F1914] hover:bg-white/50',
    input: isDark
      ? 'bg-[#171310]/65 backdrop-blur-md border-[#FFF4E8]/[0.14] text-[#F8F3EC] placeholder:text-[#96897C] focus:border-[#D99B72]/70 shadow-[inset_0_1px_2px_rgba(0,0,0,0.28)]'
      : 'bg-[#FFFDFA]/72 backdrop-blur-md border-white/80 text-[#1F1914] placeholder:text-[#7F756B] focus:border-[#5146E5]/55 shadow-[inset_0_1px_2px_rgba(72,54,36,0.05)]',
    tableHeader: isDark
      ? 'border-[#FFF4E8]/[0.10] bg-[#26201B]/65 text-[#B5A89B]'
      : 'border-[#DDD1C3]/70 bg-[#F7EFE6]/62 text-[#62584E]',
    tableRowHover: isDark ? 'hover:bg-[#FFF4E8]/[0.045]' : 'hover:bg-white/48',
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
    <div className={`rounded-[20px] ${baseClass} ${padClass} ${className}`.trim()} {...rest}>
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
    ? 'rf-warm-glass-panel-dark rf-warm-glass-gloss hover:border-[#FFF4E8]/24'
    : 'rf-warm-glass-panel-light rf-warm-glass-gloss hover:border-white';
  const labelClass = isDark ? 'text-[#B5A89B]' : 'text-[#62584E]';
  const valueClass = isDark ? 'text-[#F8F3EC]' : 'text-[#1F1914]';

  const dotColor =
    statusTone === 'positive'
      ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.45)]'
      : statusTone === 'warning'
        ? 'bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.45)]'
        : statusTone === 'accent'
          ? 'bg-[#635BFF] shadow-[0_0_8px_rgba(99,91,255,0.45)]'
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
        className={`w-full text-left rounded-[20px] p-4 sm:p-5 transition-all duration-200 hover:-translate-y-0.5 cursor-pointer ${surfaceClass}`}
      >
        {content}
      </button>
    );
  }

  return <div className={`rounded-[20px] p-4 sm:p-5 ${surfaceClass}`}>{content}</div>;
}

interface SaasStatusDotProps {
  tone: 'active' | 'paused' | 'warning' | 'neutral' | 'primary';
  label: string;
  isDark?: boolean;
}

export function SaasStatusDot({ tone, label, isDark = false }: SaasStatusDotProps) {
  const dotClass =
    tone === 'active'
      ? 'bg-emerald-500 shadow-[0_0_7px_rgba(16,185,129,0.5)]'
      : tone === 'paused' || tone === 'warning'
        ? 'bg-amber-500 shadow-[0_0_7px_rgba(245,158,11,0.5)]'
        : tone === 'primary'
          ? 'bg-[#635BFF]'
          : isDark
            ? 'bg-[#8D8074]'
            : 'bg-[#A69B90]';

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
          ? 'text-[#DED3C7]'
          : 'text-[#62584E]';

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
            isDark ? 'text-[#F8F3EC]' : 'text-[#1F1914]'
          }`}
        >
          {title}
        </h2>
        {subtitle && (
          <p className={`text-xs mt-0.5 ${isDark ? 'text-[#B5A89B]' : 'text-[#62584E]'}`}>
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
      : 'h-8 px-3 text-xs rounded-[11px] gap-1.5';

  const variantClass =
    variant === 'primary'
      ? 'bg-gradient-to-b from-[#665BF0] to-[#4A3FD9] hover:from-[#5B50EC] hover:to-[#4136C8] text-white border border-white/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.34),0_8px_22px_-6px_rgba(74,63,217,0.42)]'
      : variant === 'danger'
        ? isDark
          ? 'bg-red-500/14 hover:bg-red-500/22 text-red-200 border border-red-400/25 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
          : 'bg-white/68 hover:bg-red-50/90 text-red-700 border border-red-200/80 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]'
        : variant === 'ghost'
          ? isDark
            ? 'text-[#B5A89B] hover:text-[#F8F3EC] hover:bg-[#FFF4E8]/[0.07] border border-transparent'
            : 'text-[#62584E] hover:text-[#1F1914] hover:bg-white/55 border border-transparent'
          : isDark
            ? 'bg-gradient-to-b from-[#3A322C]/72 to-[#28221D]/68 hover:from-[#443B34]/82 hover:to-[#302923]/78 text-[#F8F3EC] border border-[#FFF4E8]/[0.14] backdrop-blur-lg shadow-[inset_0_1px_0_rgba(255,246,236,0.14),0_4px_14px_-6px_rgba(0,0,0,0.4)]'
            : 'bg-gradient-to-b from-white/82 to-[#FAF3EB]/68 hover:from-white/95 hover:to-white/82 text-[#1F1914] border border-white/85 backdrop-blur-lg shadow-[inset_0_1px_0_rgba(255,255,255,1),0_4px_14px_-6px_rgba(58,42,26,0.14)]';

  return (
    <button
      className={`inline-flex items-center justify-center font-medium whitespace-nowrap transition-all duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.985] ${sizeClass} ${variantClass} ${className}`.trim()}
      {...rest}
    >
      {children}
    </button>
  );
}
