import type { ReactNode } from 'react';
import { motion } from 'motion/react';

/**
 * Chamfered scrib3-style corner-bracket frame using ultra-crisp 1px SVG corners.
 * GPU-cheap (zero blur/backdrop-filter) so it stays buttery on phones.
 */
export function ScribCornerBox({
  children,
  className = '',
  stroke = 'rgba(236,236,236,0.52)',
  chamfer = true,
  onClick,
  onMouseEnter,
  onMouseLeave,
}: {
  children: ReactNode;
  className?: string;
  stroke?: string;
  chamfer?: boolean;
  onClick?: () => void;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
}) {
  const pathTL = chamfer ? 'M1 16V7L7 1H16' : 'M1 16V1H16';
  const pathTR = chamfer ? 'M0 1H9L15 7V16' : 'M0 1H15V16';
  const pathBL = chamfer ? 'M1 0V9L7 15H16' : 'M1 0V15H16';
  const pathBR = chamfer ? 'M0 15H9L15 9V0' : 'M0 15H15V0';

  return (
    <div
      className={`sl-corner-frame relative ${className}`}
      onClick={onClick}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 16 16"
        className="sl-corner-svg top-0 left-0"
        fill="none"
      >
        <path d={pathTL} stroke={stroke} strokeWidth="1.2" />
      </svg>
      <svg
        aria-hidden="true"
        viewBox="0 0 16 16"
        className="sl-corner-svg top-0 right-0"
        fill="none"
      >
        <path d={pathTR} stroke={stroke} strokeWidth="1.2" />
      </svg>
      <svg
        aria-hidden="true"
        viewBox="0 0 16 16"
        className="sl-corner-svg bottom-0 left-0"
        fill="none"
      >
        <path d={pathBL} stroke={stroke} strokeWidth="1.2" />
      </svg>
      <svg
        aria-hidden="true"
        viewBox="0 0 16 16"
        className="sl-corner-svg bottom-0 right-0"
        fill="none"
      >
        <path d={pathBR} stroke={stroke} strokeWidth="1.2" />
      </svg>
      {children}
    </div>
  );
}

/** Three vertical stacked tiny squares motif seen across scrib3 cards & form inputs. */
export function ScribTriDots({
  color = 'currentColor',
  className = '',
}: {
  color?: string;
  className?: string;
}) {
  return (
    <span aria-hidden="true" className={`inline-flex flex-col gap-[3px] shrink-0 ${className}`}>
      <span className="block w-[4px] h-[4px] border" style={{ borderColor: color }} />
      <span className="block w-[4px] h-[4px] border" style={{ borderColor: color }} />
      <span className="block w-[4px] h-[4px] border" style={{ borderColor: color }} />
    </span>
  );
}

/** Crisp pixelated dotted arrow (matches scrib3's directional icons). */
export function ScribPixelArrow({
  direction = 'right',
  color = 'currentColor',
  size = 22,
  className = '',
}: {
  direction?: 'right' | 'left' | 'down' | 'up-right';
  color?: string;
  size?: number;
  className?: string;
}) {
  if (direction === 'up-right') {
    return (
      <svg
        aria-hidden="true"
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill={color}
        className={className}
      >
        <rect x="6" y="3" width="15" height="3" />
        <rect x="18" y="3" width="3" height="15" />
        <rect x="15" y="6" width="3" height="3" />
        <rect x="12" y="9" width="3" height="3" />
        <rect x="9" y="12" width="3" height="3" />
        <rect x="6" y="15" width="3" height="3" />
        <rect x="3" y="18" width="3" height="3" />
      </svg>
    );
  }

  if (direction === 'down') {
    return (
      <svg
        aria-hidden="true"
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill={color}
        className={className}
      >
        <rect x="10.5" y="2" width="3" height="3" />
        <rect x="10.5" y="6.5" width="3" height="3" />
        <rect x="10.5" y="11" width="3" height="3" />
        <rect x="10.5" y="15.5" width="3" height="3" />
        <rect x="10.5" y="19" width="3" height="3" />
        <rect x="7" y="15.5" width="3" height="3" />
        <rect x="14" y="15.5" width="3" height="3" />
        <rect x="4" y="12.5" width="3" height="3" />
        <rect x="17" y="12.5" width="3" height="3" />
      </svg>
    );
  }

  const rotate = direction === 'left' ? 'rotate(180 12 12)' : undefined;
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={color}
      className={className}
    >
      <g transform={rotate}>
        <rect x="1" y="10.5" width="3" height="3" />
        <rect x="5.5" y="10.5" width="3" height="3" />
        <rect x="10" y="10.5" width="3" height="3" />
        <rect x="14.5" y="10.5" width="3" height="3" />
        <rect x="19" y="10.5" width="3" height="3" />
        <rect x="15.5" y="7" width="3" height="3" />
        <rect x="15.5" y="14" width="3" height="3" />
        <rect x="12" y="3.5" width="3" height="3" />
        <rect x="12" y="17.5" width="3" height="3" />
      </g>
    </svg>
  );
}

/** Tiny pixel ReviewFlow QR-star emblem (header mascot & preloader icon). */
export function ScribPixelEmblem({
  size = 28,
  color = '#DFB0CA',
  className = '',
}: {
  size?: number;
  color?: string;
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 12 12"
      fill={color}
      className={className}
    >
      {/* Top-left QR finder */}
      <rect x="0" y="0" width="4" height="1" />
      <rect x="0" y="3" width="4" height="1" />
      <rect x="0" y="0" width="1" height="4" />
      <rect x="3" y="0" width="1" height="4" />
      <rect x="1.5" y="1.5" width="1" height="1" />
      {/* Top-right QR finder */}
      <rect x="8" y="0" width="4" height="1" />
      <rect x="8" y="3" width="4" height="1" />
      <rect x="8" y="0" width="1" height="4" />
      <rect x="11" y="0" width="1" height="4" />
      <rect x="9.5" y="1.5" width="1" height="1" />
      {/* Bottom-left QR finder */}
      <rect x="0" y="8" width="4" height="1" />
      <rect x="0" y="11" width="4" height="1" />
      <rect x="0" y="8" width="1" height="4" />
      <rect x="3" y="8" width="1" height="4" />
      <rect x="1.5" y="9.5" width="1" height="1" />
      {/* Center 5-star spark */}
      <rect x="5.5" y="4" width="1" height="4" />
      <rect x="4" y="5.5" width="4" height="1" />
      <rect x="8" y="8" width="1.5" height="1.5" />
      <rect x="10.5" y="8" width="1.5" height="1.5" />
      <rect x="9" y="10" width="1.5" height="1.5" />
    </svg>
  );
}

/** 1px top hairline section header row (Scrib signature layout rhythm). */
export function ScribSectionRule({
  title,
  tag,
  subtitle,
  onArrowClick,
}: {
  title: ReactNode;
  tag?: string;
  subtitle?: string;
  onArrowClick?: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.55, ease: [0.19, 1, 0.22, 1] }}
      className="w-full border-t border-[rgba(236,236,236,0.45)] pt-4 pb-6 sm:pt-5 sm:pb-8"
    >
      <div className="grid grid-cols-12 gap-3 items-start">
        <div className="col-span-10 sm:col-span-5">
          <div className="sl-wide text-[17px] sm:text-[26px] lg:text-[32px] text-[#ECECEC] leading-[1.06]">
            {title}
          </div>
        </div>
        <div className="hidden sm:flex sm:col-span-5 justify-center text-center pt-1">
          {tag ? (
            <span className="sl-mono text-[11px] text-[#A3A3A3] tracking-[0.14em]">{tag}</span>
          ) : subtitle ? (
            <p className="sl-mono text-[10px] sm:text-[11px] text-[#A3A3A3] max-w-[360px] leading-[1.45]">
              {subtitle}
            </p>
          ) : null}
        </div>
        <div className="col-span-2 flex justify-end pt-0.5">
          {onArrowClick ? (
            <button
              type="button"
              onClick={onArrowClick}
              aria-label="Scroll down"
              className="text-[#ECECEC] hover:text-[#DFB0CA] transition-colors cursor-pointer"
            >
              <ScribPixelArrow direction="down" size={20} />
            </button>
          ) : (
            <ScribPixelArrow direction="down" size={20} className="text-[#ECECEC]" />
          )}
        </div>
      </div>
      {subtitle && (
        <p className="sm:hidden sl-mono text-[10px] text-[#A3A3A3] mt-4 leading-[1.45] max-w-xs">
          {subtitle}
        </p>
      )}
    </motion.div>
  );
}

/** Infinite alternating solid-pink & hollow-outline-pink giant display marquee. */
export function ScribMarqueeBanner({
  text,
  reverse = false,
  durationSeconds = 26,
  className = '',
}: {
  text: string;
  reverse?: boolean;
  durationSeconds?: number;
  className?: string;
}) {
  const repeated = Array.from({ length: 8 }, (_, idx) => idx);
  return (
    <div
      aria-hidden="true"
      className={`sl-marquee select-none py-3 sm:py-5 border-y border-[rgba(236,236,236,0.12)] ${className}`}
    >
      <div
        className={`sl-marquee-track ${reverse ? 'sl-reverse' : ''}`}
        style={{ ['--sl-marquee-dur' as string]: `${durationSeconds}s` }}
      >
        {repeated.map((idx) => (
          <span
            key={`a-${idx}`}
            className={`sl-display text-[48px] sm:text-[86px] lg:text-[124px] px-5 sm:px-8 ${
              idx % 2 === 1 ? 'sl-outline-pink' : 'text-[#DFB0CA]'
            }`}
          >
            {text}
          </span>
        ))}
        {repeated.map((idx) => (
          <span
            key={`b-${idx}`}
            className={`sl-display text-[48px] sm:text-[86px] lg:text-[124px] px-5 sm:px-8 ${
              idx % 2 === 1 ? 'sl-outline-pink' : 'text-[#DFB0CA]'
            }`}
          >
            {text}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Schematic Y-fork divider used inside the off-white WE WORK WITH marquee strip. */
export function ScribYDivider() {
  return (
    <div
      aria-hidden="true"
      className="flex flex-col items-center justify-between h-[110px] sm:h-[136px] px-6 sm:px-8 shrink-0 text-[#1A1A1A]"
    >
      <div className="relative flex items-start gap-3">
        <ScribTriDots color="#1A1A1A" className="mt-1" />
        <svg width="36" height="22" viewBox="0 0 36 22" fill="none">
          <path d="M0 1H12L18 9V22M36 1H24L18 9" stroke="#1A1A1A" strokeWidth="1" />
        </svg>
        <span className="sl-mono text-[12px] font-bold leading-none mt-1">+</span>
      </div>
      <svg width="36" height="22" viewBox="0 0 36 22" fill="none">
        <path d="M0 21H12L18 13V0M36 21H24L18 13" stroke="#1A1A1A" strokeWidth="1" />
      </svg>
    </div>
  );
}
