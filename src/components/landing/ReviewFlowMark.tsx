import type { CSSProperties } from 'react';
import { Check } from 'lucide-react';

interface ReviewFlowMarkProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function ReviewFlowMark({ size = 'md', className = '' }: ReviewFlowMarkProps) {
  const dims =
    size === 'sm'
      ? 'w-7 h-7 rounded-lg'
      : size === 'lg'
        ? 'w-10 h-10 rounded-xl'
        : 'w-8 h-8 rounded-xl';

  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 overflow-hidden shadow-xs bg-[#0E0A26] ${dims} ${className}`}
      aria-hidden="true"
    >
      <img
        src="/reviewflow-logo.png"
        alt="ReviewFlow logo"
        className="w-full h-full object-cover"
      />
    </span>
  );
}

// Deterministic 11x11 stylized QR matrix (excluding 3x3 finder corners) for crisp vector rendering
const QR_MODULES: Array<[number, number]> = [
  [4, 0], [6, 0], [4, 1], [5, 1], [7, 1], [4, 2], [7, 2],
  [0, 4], [2, 4], [4, 4], [7, 4], [9, 4], [11, 4],
  [1, 5], [3, 5], [8, 5], [10, 5],
  [0, 6], [2, 6], [4, 6], [7, 6], [9, 6], [11, 6],
  [1, 7], [3, 7], [5, 7], [6, 7], [8, 7], [10, 7],
  [4, 8], [6, 8], [8, 8], [9, 8], [11, 8],
  [4, 9], [5, 9], [7, 9], [10, 9],
  [4, 10], [6, 10], [8, 10], [9, 10], [11, 10],
  [5, 11], [7, 11], [10, 11], [11, 11],
];

interface BrandedQrCardProps {
  label?: string;
  tone?: 'muted' | 'bright' | 'tilt';
  verified?: boolean;
  className?: string;
  style?: CSSProperties;
}

export function BrandedQrCard({
  label = 'ReviewFlow',
  tone = 'bright',
  verified = false,
  className = '',
  style,
}: BrandedQrCardProps) {
  const surfaceClass =
    tone === 'muted'
      ? 'rf-mono-glass text-[#161618]'
      : tone === 'tilt'
      ? 'rf-mono-glass-strong text-[#161618]'
      : 'rf-mono-glass-strong text-[#161618]';

  return (
    <div
      style={style}
      className={`relative rounded-[26px] p-5 sm:p-6 select-none ${surfaceClass} ${className}`}
    >
      {verified && (
        <div className="absolute -top-3 -right-3 z-10 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#161618] text-[#F8F7F4] text-[10px] font-medium tracking-wide shadow-[0_8px_20px_-8px_rgba(22,22,24,0.45)] border border-white/25 whitespace-nowrap">
          <Check className="w-3 h-3 stroke-[2.5] text-[#9CC4AE]" />
          <span>Verified QR</span>
        </div>
      )}

      <p className="text-center font-mono text-[9px] sm:text-[10px] font-medium tracking-[0.22em] uppercase text-[#6E6E74] mb-3">
        SCAN TO REVIEW
      </p>

      <div className="relative mx-auto w-[124px] h-[124px] sm:w-[144px] sm:h-[144px] p-2 rounded-2xl bg-white/70 border border-white/90 shadow-[inset_0_1px_2px_rgba(22,22,24,0.04)]">
        <svg viewBox="0 0 120 120" className="w-full h-full" aria-label={`QR Code for ${label}`}>
          {/* Top-left finder */}
          <rect x="4" y="4" width="30" height="30" rx="4" fill="none" stroke="#161618" strokeWidth="5" />
          <rect x="12" y="12" width="14" height="14" rx="2" fill="#7C6A5C" />

          {/* Top-right finder */}
          <rect x="86" y="4" width="30" height="30" rx="4" fill="none" stroke="#161618" strokeWidth="5" />
          <rect x="94" y="12" width="14" height="14" rx="2" fill="#7C6A5C" />

          {/* Bottom-left finder */}
          <rect x="4" y="86" width="30" height="30" rx="4" fill="none" stroke="#161618" strokeWidth="5" />
          <rect x="12" y="94" width="14" height="14" rx="2" fill="#7C6A5C" />

          {/* Data modules */}
          {QR_MODULES.map(([cx, cy]) => (
            <rect
              key={`${cx}-${cy}`}
              x={4 + cx * 9.3}
              y={4 + cy * 9.3}
              width="7.2"
              height="7.2"
              rx="1.5"
              fill="#1E1E22"
            />
          ))}
        </svg>

        {/* Center ReviewFlow Emblem */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-9 h-9 rounded-xl bg-white/95 shadow-[0_4px_12px_-4px_rgba(22,22,24,0.2)] border border-white flex items-center justify-center">
            <ReviewFlowMark size="sm" />
          </div>
        </div>
      </div>

      <p className="mt-3 text-center text-xs sm:text-sm font-semibold tracking-tight text-[#161618]">
        {label}
      </p>
    </div>
  );
}
