import { useMemo } from 'react';
import { motion, useReducedMotion } from 'motion/react';

export type BusinessBackdropDomain = 'cafe' | 'restaurant' | 'salon' | 'fashion' | 'general';

export function resolveBackdropDomain(
  category?: string,
  subcategoryName?: string,
  businessName?: string
): BusinessBackdropDomain {
  const haystack = `${category || ''} ${subcategoryName || ''} ${businessName || ''}`.toLowerCase();
  if (/\b(cafe|café|coffee|espresso|cappuccino|latte|tea|chai|bistro|roast)\b/.test(haystack)) {
    return 'cafe';
  }
  if (
    /\b(restaurant|fast food|street food|bakery|dessert|dhaba|kitchen|eatery|dining|food|pizza|burger|shawarma|biryani|sweet|ice cream)\b/.test(
      haystack
    )
  ) {
    return 'restaurant';
  }
  if (/\b(salon|parlour|parlor|beauty|hair|spa|makeup|skin|grooming|barber|nail)\b/.test(haystack)) {
    return 'salon';
  }
  if (/\b(clothing|apparel|fashion|boutique|ethnic|menswear|womenswear|kidswear|tailor|garment|saree|shoes|footwear)\b/.test(haystack)) {
    return 'fashion';
  }
  return 'general';
}

const DOMAIN_FLOATING_WORDS: Record<BusinessBackdropDomain, [string, string, string]> = {
  cafe: ['ESPRESSO', 'CAPPUCCINO', 'FRESH BREW'],
  restaurant: ['FLAVOURS', 'FRESHLY SERVED', 'HOSPITALITY'],
  salon: ['STYLING', 'HAIRCARE', 'RADIANCE'],
  fashion: ['TAILORING', 'STYLE', 'COLLECTION'],
  general: ['QUALITY', 'EXPERIENCE', 'TRUST'],
};

interface CategoryBackdropProps {
  businessName: string;
  category?: string;
  subcategoryName?: string;
  isDark?: boolean;
  orbA?: string;
  orbB?: string;
}

export function CategoryBackdrop({
  businessName,
  category,
  subcategoryName,
  isDark = true,
  orbA,
  orbB,
}: CategoryBackdropProps) {
  const shouldReduceMotion = useReducedMotion();

  const domain = useMemo(
    () => resolveBackdropDomain(category, subcategoryName, businessName),
    [businessName, category, subcategoryName]
  );

  const floatingWords = DOMAIN_FLOATING_WORDS[domain];

  const glowColors =
    domain === 'cafe'
      ? {
          primary: 'bg-amber-500/[0.12]',
          secondary: 'bg-orange-400/[0.08]',
          accentStroke: isDark ? 'rgba(251, 191, 36, 0.14)' : 'rgba(140, 98, 68, 0.14)',
        }
      : domain === 'restaurant'
        ? {
            primary: 'bg-orange-500/[0.11]',
            secondary: 'bg-rose-400/[0.08]',
            accentStroke: isDark ? 'rgba(251, 146, 60, 0.14)' : 'rgba(154, 90, 58, 0.14)',
          }
        : domain === 'salon'
          ? {
              primary: 'bg-rose-400/[0.11]',
              secondary: 'bg-sky-400/[0.10]',
              accentStroke: isDark ? 'rgba(244, 114, 182, 0.14)' : 'rgba(157, 23, 77, 0.12)',
            }
          : domain === 'fashion'
            ? {
                primary: 'bg-indigo-400/[0.12]',
                secondary: 'bg-amber-300/[0.08]',
                accentStroke: isDark ? 'rgba(165, 180, 252, 0.14)' : 'rgba(71, 85, 105, 0.14)',
              }
            : {
                primary: 'bg-sky-500/[0.12]',
                secondary: 'bg-blue-500/[0.10]',
                accentStroke: isDark ? 'rgba(56, 189, 248, 0.14)' : 'rgba(15, 23, 42, 0.11)',
              };

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden select-none z-0"
    >
      {/* Dynamic category ambient lighting (pure CSS radial gradients for fast mobile rendering) */}
      <div
        className={`absolute -top-24 left-1/2 -translate-x-1/2 w-[540px] h-[360px] rounded-full ${orbA ? '' : `blur-[96px] ${glowColors.primary}`}`}
        style={
          orbA
            ? { background: `radial-gradient(circle, ${orbA} 0%, transparent 70%)` }
            : undefined
        }
      />
      <div
        className={`absolute bottom-10 -right-24 w-[340px] h-[340px] rounded-full ${orbB ? '' : `blur-[88px] ${glowColors.secondary}`}`}
        style={
          orbB
            ? { background: `radial-gradient(circle, ${orbB} 0%, transparent 70%)` }
            : undefined
        }
      />

      {/* Giant subtle background watermark of business name */}
      <div className="absolute inset-x-0 top-12 sm:top-10 px-4 text-center">
        <span
          className={`block font-manrope font-extrabold uppercase tracking-[-0.05em] leading-[0.88] text-[clamp(3rem,14vw,7rem)] break-words ${
            isDark ? 'text-white/[0.04]' : 'text-slate-900/[0.045]'
          }`}
        >
          {businessName}
        </span>
      </div>

      {/* Subtle floating category keywords */}
      <div className="absolute inset-x-0 top-44 sm:top-36 flex justify-between px-5 sm:px-14 opacity-45">
        <motion.span
          animate={shouldReduceMotion ? undefined : { y: [0, -8, 0] }}
          transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
          className={`text-[10px] sm:text-xs font-mono tracking-[0.28em] uppercase ${
            isDark ? 'text-white/15' : 'text-slate-900/20'
          }`}
        >
          {floatingWords[0]}
        </motion.span>
        <motion.span
          animate={shouldReduceMotion ? undefined : { y: [0, 8, 0] }}
          transition={{ duration: 8.5, repeat: Infinity, ease: 'easeInOut', delay: 0.6 }}
          className={`text-[10px] sm:text-xs font-mono tracking-[0.28em] uppercase ${
            isDark ? 'text-white/15' : 'text-slate-900/20'
          }`}
        >
          {floatingWords[1]}
        </motion.span>
      </div>
      <div className="hidden sm:flex absolute inset-x-0 bottom-16 justify-center opacity-35">
        <span
          className={`text-xs font-mono tracking-[0.34em] uppercase ${
            isDark ? 'text-white/15' : 'text-slate-900/20'
          }`}
        >
          {floatingWords[2]}
        </span>
      </div>

      {/* Minimalist abstract category illustrations */}
      {domain === 'cafe' && (
        <motion.svg
          viewBox="0 0 240 240"
          fill="none"
          animate={shouldReduceMotion ? undefined : { y: [0, -6, 0] }}
          transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -bottom-8 -left-10 w-60 h-60 opacity-70"
        >
          {/* Minimalist cappuccino cup & rising aroma lines + coffee beans */}
          <path
            d="M52 126C52 162 76 184 112 184C148 184 172 162 172 126H52Z"
            stroke={glowColors.accentStroke}
            strokeWidth="1.5"
          />
          <path
            d="M172 134H184C194 134 200 140 200 149C200 158 193 164 183 164H166"
            stroke={glowColors.accentStroke}
            strokeWidth="1.5"
          />
          <path d="M40 194H184" stroke={glowColors.accentStroke} strokeWidth="1.5" strokeLinecap="round" />
          <path
            d="M92 108C86 94 98 82 92 68"
            stroke={glowColors.accentStroke}
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="M118 104C112 90 124 76 118 60"
            stroke={glowColors.accentStroke}
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <ellipse
            cx="198"
            cy="78"
            rx="10"
            ry="15"
            transform="rotate(28 198 78)"
            stroke={glowColors.accentStroke}
            strokeWidth="1.3"
          />
          <path
            d="M194 66C198 75 198 82 202 90"
            stroke={glowColors.accentStroke}
            strokeWidth="1.2"
          />
        </motion.svg>
      )}

      {domain === 'restaurant' && (
        <motion.svg
          viewBox="0 0 240 240"
          fill="none"
          animate={shouldReduceMotion ? undefined : { y: [0, -6, 0] }}
          transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -bottom-8 -left-10 w-60 h-60 opacity-70"
        >
          {/* Abstract cloche & plate contours */}
          <circle cx="116" cy="146" r="56" stroke={glowColors.accentStroke} strokeWidth="1.4" />
          <circle cx="116" cy="146" r="38" stroke={glowColors.accentStroke} strokeWidth="1.1" strokeDasharray="5 6" />
          <path d="M74 118C84 96 148 96 158 118" stroke={glowColors.accentStroke} strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="116" cy="92" r="5" stroke={glowColors.accentStroke} strokeWidth="1.4" />
        </motion.svg>
      )}

      {domain === 'salon' && (
        <motion.svg
          viewBox="0 0 240 240"
          fill="none"
          animate={shouldReduceMotion ? undefined : { y: [0, -6, 0] }}
          transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -bottom-6 -left-8 w-60 h-60 opacity-75"
        >
          {/* Flowing silk hair / mirror geometric curves */}
          <path
            d="M36 184C68 122 108 168 148 106C174 66 202 74 220 52"
            stroke={glowColors.accentStroke}
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M28 202C72 146 114 188 158 128C184 92 208 98 226 80"
            stroke={glowColors.accentStroke}
            strokeWidth="1.2"
            strokeLinecap="round"
          />
          <ellipse cx="164" cy="158" rx="28" ry="38" stroke={glowColors.accentStroke} strokeWidth="1.4" />
        </motion.svg>
      )}

      {domain === 'fashion' && (
        <motion.svg
          viewBox="0 0 240 240"
          fill="none"
          animate={shouldReduceMotion ? undefined : { y: [0, -6, 0] }}
          transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -bottom-6 -left-8 w-60 h-60 opacity-75"
        >
          {/* Minimalist hanger & tailoring stitch curves */}
          <path
            d="M116 86C116 74 128 70 132 78C136 86 124 94 120 100L56 144C48 149 52 158 62 158H178C188 158 192 149 184 144L120 100"
            stroke={glowColors.accentStroke}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M44 186H196"
            stroke={glowColors.accentStroke}
            strokeWidth="1.2"
            strokeDasharray="6 6"
          />
        </motion.svg>
      )}

      {domain === 'general' && (
        <motion.svg
          viewBox="0 0 240 240"
          fill="none"
          animate={shouldReduceMotion ? undefined : { rotate: 360 }}
          transition={{ duration: 60, repeat: Infinity, ease: 'linear' }}
          className="absolute -bottom-16 -left-16 w-72 h-72 opacity-60"
        >
          <circle cx="120" cy="120" r="82" stroke={glowColors.accentStroke} strokeWidth="1.2" strokeDasharray="6 10" />
          <circle cx="120" cy="120" r="54" stroke={glowColors.accentStroke} strokeWidth="1.2" />
        </motion.svg>
      )}
    </div>
  );
}
