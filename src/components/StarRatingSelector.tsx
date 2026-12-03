import { useState } from 'react';
import { Star } from 'lucide-react';
import type { FormTemplateId, ReviewLanguage, StarRatingValue } from '../types';
import {
  getStarRatingLabel,
  STAR_RATING_OPTIONS,
  STAR_SELECTOR_HEADER,
} from '../utils/starRatingPersonalizer';

interface StarRatingSelectorProps {
  value: StarRatingValue | null;
  onChange: (stars: StarRatingValue) => void;
  language: ReviewLanguage;
  activeTemplate: FormTemplateId;
  accentColor: string;
}

export function StarRatingSelector({
  value,
  onChange,
  language,
  activeTemplate,
  accentColor,
}: StarRatingSelectorProps) {
  const [hoverStar, setHoverStar] = useState<StarRatingValue | null>(null);
  const effectiveStar = hoverStar ?? value ?? 0;

  const isDark =
    activeTemplate === 'emoji_checklist_dark' || activeTemplate === 'obsidian_cyber_3d';
  const isBrutal = activeTemplate === 'neo_brutal_3d';
  const isGlass = activeTemplate === 'spatial_glass_3d';
  const isClay = activeTemplate === 'clay_soft_3d';
  const isWarm = activeTemplate === 'warm_editorial';

  const headerCopy = STAR_SELECTOR_HEADER[language] || STAR_SELECTOR_HEADER.en;

  const cardClass = isBrutal
    ? 'bg-white rounded-2xl border-2 border-slate-900 shadow-[6px_6px_0px_#0F172A] p-4 sm:p-6'
    : activeTemplate === 'obsidian_cyber_3d'
      ? 'bg-[#0B1022]/90 rounded-2xl border border-cyan-500/30 shadow-[0_0_24px_rgba(34,211,238,0.12)] p-4 sm:p-6'
      : isDark
        ? 'bg-[#131C31] rounded-2xl border border-slate-800/90 p-4 sm:p-6'
        : isGlass
          ? 'bg-white/75 backdrop-blur-xl rounded-3xl border border-white/80 shadow-[0_14px_34px_rgba(79,70,229,0.08)] p-4 sm:p-6'
          : isClay
            ? 'bg-white rounded-[24px] border border-rose-100 shadow-[10px_10px_20px_rgba(244,63,94,0.08),-6px_-6px_14px_rgba(255,255,255,0.95)] p-4 sm:p-6'
            : isWarm
              ? 'bg-[#FFFDF9] rounded-2xl border border-stone-200/90 shadow-xs p-4 sm:p-6'
              : 'bg-white rounded-2xl border border-slate-200/90 shadow-xs p-4 sm:p-6';

  return (
    <div className={`${cardClass} space-y-3.5`}>
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-1">
          <h2
            lang={language}
            className={`text-base sm:text-lg font-semibold leading-snug review-text-multilingual ${
              isDark ? 'text-white' : isBrutal ? 'text-slate-950 font-black' : 'text-slate-900'
            }`}
          >
            {headerCopy.heading}
          </h2>
          <p
            lang={language}
            className={`text-xs leading-relaxed review-text-multilingual ${
              isDark ? 'text-slate-400' : 'text-slate-500'
            }`}
          >
            {headerCopy.helper}
          </p>
        </div>
        <span
          className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full shrink-0 ${
            isBrutal
              ? 'bg-[#FDE047] border-2 border-slate-900 text-slate-950'
              : isDark
                ? 'bg-amber-500/20 text-amber-300 border border-amber-400/30'
                : 'bg-amber-50 text-amber-800 border border-amber-200'
          }`}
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
            <button
              key={opt.stars}
              type="button"
              role="radio"
              aria-checked={isSelected}
              aria-label={opt.label[language] || opt.label.en}
              onMouseEnter={() => setHoverStar(opt.stars)}
              onClick={() => onChange(opt.stars)}
              className={`min-h-[60px] px-1.5 py-2 rounded-xl flex flex-col items-center justify-center gap-1 transition-all cursor-pointer active:scale-95 ${
                isBrutal
                  ? isSelected
                    ? 'border-2 border-slate-900 bg-[#FDE047] text-slate-950 shadow-[2px_2px_0px_#0F172A]'
                    : isLit
                      ? 'border-2 border-slate-900 bg-[#FFF7CC] text-slate-950 shadow-[3px_3px_0px_#0F172A]'
                      : 'border-2 border-slate-900 bg-white text-slate-700 shadow-[3px_3px_0px_#0F172A]'
                  : isSelected
                    ? isDark
                      ? 'border-2 border-amber-400 bg-amber-500/20 text-amber-200'
                      : 'border-2 border-amber-400 bg-amber-50 text-amber-950 shadow-xs'
                    : isDark
                      ? 'border border-slate-700 bg-[#0F172A] text-slate-300 hover:border-amber-400/60'
                      : 'border border-slate-200 bg-slate-50/70 text-slate-700 hover:border-amber-300 hover:bg-amber-50/40'
              }`}
            >
              <Star
                className={`w-6 h-6 sm:w-7 sm:h-7 transition-colors ${
                  isLit
                    ? 'fill-amber-400 text-amber-500'
                    : isDark
                      ? 'text-slate-600'
                      : 'text-slate-300'
                }`}
              />
              <span className="text-[11px] font-bold tabular-nums">{opt.stars}</span>
            </button>
          );
        })}
      </div>

      {/* Selected or active star meaning pill */}
      {value !== null ? (
        <div
          className={`rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold flex items-center justify-between gap-2 review-text-multilingual ${
            isBrutal
              ? 'border-2 border-slate-900 bg-[#FEF08A] text-slate-950'
              : isDark
                ? 'bg-amber-500/15 border border-amber-400/30 text-amber-200'
                : 'bg-amber-50 border border-amber-200 text-amber-950'
          }`}
        >
          <span lang={language}>{getStarRatingLabel(value, language)}</span>
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: accentColor || '#F59E0B' }}
          />
        </div>
      ) : (
        <p
          lang={language}
          className={`text-xs font-medium text-center py-1 review-text-multilingual ${
            isDark ? 'text-amber-300/90' : 'text-amber-800'
          }`}
        >
          {headerCopy.unlockHint}
        </p>
      )}
    </div>
  );
}

export default StarRatingSelector;
