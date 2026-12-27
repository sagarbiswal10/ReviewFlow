import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Star } from 'lucide-react';
import type { FormTemplateId, ReviewLanguage, StarRatingValue } from '../types';
import {
  QUESTIONS_SECTION_THEMES,
  type SectionThemeDefinition,
} from '../data/sectionTemplates';
import {
  getStarRatingLabel,
  STAR_RATING_OPTIONS,
  STAR_SELECTOR_HEADER,
} from '../utils/starRatingPersonalizer';

interface StarRatingSelectorProps {
  value: StarRatingValue | null;
  onChange: (stars: StarRatingValue) => void;
  language: ReviewLanguage;
  activeTemplate?: FormTemplateId;
  accentColor?: string;
  theme?: SectionThemeDefinition;
}

export function StarRatingSelector({
  value,
  onChange,
  language,
  accentColor,
  theme,
}: StarRatingSelectorProps) {
  const shouldReduceMotion = useReducedMotion();
  const [hoverStar, setHoverStar] = useState<StarRatingValue | null>(null);
  const effectiveStar = hoverStar ?? value ?? 0;

  const activeTheme = theme ?? QUESTIONS_SECTION_THEMES[0];
  const headerCopy = STAR_SELECTOR_HEADER[language] || STAR_SELECTOR_HEADER.en;
  const starHighlight = activeTheme.isDark ? '#FBBF24' : '#D97706';

  return (
    <div
      className="rounded-2xl p-4 sm:p-5 space-y-3.5 transition-colors"
      style={{
        backgroundColor: activeTheme.subtleBg,
        border: `1px solid ${activeTheme.subtleBorder}`,
      }}
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="space-y-1 min-w-0">
          <h2
            lang={language}
            className="text-base sm:text-[17px] font-semibold leading-snug review-text-multilingual"
            style={{ color: activeTheme.text }}
          >
            {headerCopy.heading}
          </h2>
          <p
            lang={language}
            className="text-xs leading-relaxed review-text-multilingual"
            style={{ color: activeTheme.textMuted }}
          >
            {headerCopy.helper}
          </p>
        </div>
        <span
          className="text-[10px] font-semibold uppercase tracking-[0.12em] px-2.5 py-1 rounded-full shrink-0"
          style={{
            backgroundColor: activeTheme.accentSoft,
            border: `1px solid ${activeTheme.accentBorder}`,
            color: activeTheme.accentText,
          }}
        >
          {headerCopy.requiredBadge}
        </span>
      </div>

      <div
        role="radiogroup"
        aria-label={headerCopy.heading}
        className="grid grid-cols-5 gap-2"
        onMouseLeave={() => setHoverStar(null)}
      >
        {STAR_RATING_OPTIONS.map((opt) => {
          const isSelected = value === opt.stars;
          const isLit = effectiveStar >= opt.stars;
          return (
            <motion.button
              key={opt.stars}
              type="button"
              role="radio"
              aria-checked={isSelected}
              aria-label={opt.label[language] || opt.label.en}
              onMouseEnter={() => setHoverStar(opt.stars)}
              onClick={() => onChange(opt.stars)}
              whileHover={shouldReduceMotion ? undefined : { y: -2, scale: 1.03 }}
              whileTap={shouldReduceMotion ? undefined : { scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 420, damping: 24 }}
              className="min-h-[62px] px-1.5 py-2 rounded-2xl flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors"
              style={{
                backgroundColor: isSelected
                  ? activeTheme.isDark
                    ? 'rgba(251, 191, 36, 0.16)'
                    : 'rgba(251, 191, 36, 0.14)'
                  : isLit
                    ? activeTheme.isDark
                      ? 'rgba(255, 255, 255, 0.075)'
                      : 'rgba(255, 255, 255, 0.92)'
                    : activeTheme.isDark
                      ? 'rgba(255, 255, 255, 0.03)'
                      : 'rgba(255, 255, 255, 0.72)',
                border: isSelected
                  ? `1.5px solid ${starHighlight}`
                  : isLit
                    ? `1px solid ${activeTheme.isDark ? 'rgba(251,191,36,0.42)' : 'rgba(217,119,6,0.38)'}`
                    : `1px solid ${activeTheme.subtleBorder}`,
                boxShadow: isSelected
                  ? activeTheme.isDark
                    ? '0 8px 22px -10px rgba(251,191,36,0.42)'
                    : '0 8px 18px -10px rgba(217,119,6,0.32)'
                  : 'none',
                color: isSelected
                  ? activeTheme.isDark
                    ? '#FDE68A'
                    : '#92400E'
                  : activeTheme.textMuted,
              }}
            >
              <motion.span
                animate={
                  shouldReduceMotion
                    ? undefined
                    : isSelected
                      ? { scale: [1, 1.22, 1], rotate: [0, -8, 0] }
                      : { scale: isLit ? 1.08 : 1 }
                }
                transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
                className="inline-flex"
              >
                <Star
                  className="w-6 h-6 sm:w-7 sm:h-7 transition-colors"
                  style={{
                    fill: isLit ? '#FBBF24' : 'transparent',
                    color: isLit
                      ? '#F59E0B'
                      : activeTheme.isDark
                        ? 'rgba(148,163,184,0.45)'
                        : 'rgba(100,116,139,0.42)',
                  }}
                />
              </motion.span>
              <span className="text-[11px] font-bold tabular-nums">{opt.stars}</span>
            </motion.button>
          );
        })}
      </div>

      {/* Selected or active star meaning pill */}
      <AnimatePresence mode="wait">
        {value !== null ? (
          <motion.div
            key={`rating-pill-${value}`}
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 4, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-semibold flex items-center justify-between gap-2 review-text-multilingual"
            style={{
              backgroundColor: activeTheme.accentSoft,
              border: `1px solid ${activeTheme.accentBorder}`,
              color: activeTheme.text,
            }}
          >
            <span lang={language}>{getStarRatingLabel(value, language)}</span>
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: activeTheme.accent || accentColor || '#10B981' }}
            />
          </motion.div>
        ) : (
          <motion.p
            key="rating-hint"
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            lang={language}
            className="text-xs font-medium text-center py-0.5 review-text-multilingual"
            style={{ color: activeTheme.textMuted }}
          >
            {headerCopy.unlockHint}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}

export default StarRatingSelector;

