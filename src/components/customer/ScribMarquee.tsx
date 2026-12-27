import type { SectionThemeDefinition } from '../../data/sectionTemplates';

interface ScribMarqueeProps {
  text: string;
  theme: SectionThemeDefinition;
  /** Visual height of the strip, e.g. 'text-[34px]' */
  sizeClass?: string;
  className?: string;
}

/**
 * Scrib-style infinite marquee: blocky display word alternating between solid and
 * hollow-outline. Pure CSS transform animation (compositor only) so it stays smooth on phones.
 */
export function ScribMarquee({
  text,
  theme,
  sizeClass = 'text-[34px] sm:text-[52px]',
  className = '',
}: ScribMarqueeProps) {
  const word = text.toUpperCase();
  const items = Array.from({ length: 8 }, (_, idx) => idx);
  const solid = theme.accent;

  return (
    <div
      aria-hidden="true"
      className={`rf-scrib-marquee select-none ${className}`}
      style={{ color: solid }}
    >
      <div>
        {items.map((idx) => (
          <span
            key={idx}
            className={`${sizeClass} px-3 leading-[1.05] ${idx % 2 === 1 ? 'rf-scrib-outline' : ''}`}
            style={{
              fontFamily: 'var(--scrib-display)',
              color: idx % 2 === 1 ? 'transparent' : solid,
              WebkitTextStrokeColor: solid,
            }}
          >
            {word}
          </span>
        ))}
      </div>
    </div>
  );
}
