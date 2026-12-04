/**
 * Review rotation + human phone-typing touches (pure, no I/O).
 *
 * 1. Round-robin: every new customer of a business gets a different review shape
 *    (short -> detailed -> professional) and a different SEO density (1, 2, 1, 0 keywords),
 *    so consecutive reviews never look templated.
 * 2. Human touches: occasionally a typing quirk with a space before a comma ("sagar , biswal")
 *    and, on positive reviews only, a small emoji. Both are deterministic from a seed so tests
 *    stay stable, and neither is applied to every review.
 */

export type RotationStyle = 'short' | 'detailed' | 'professional';

export interface RotationSlot {
  index: number;
  style: RotationStyle;
  /** Style the alternate (2nd option) should use so the customer sees two different lengths. */
  alternateStyle: RotationStyle;
  /** How many SEO keywords this review may use (0 means none). */
  seoKeywordLimit: number;
  /** Seed for deterministic human touches. */
  touchSeed: number;
}

const STYLE_ROTATION: RotationStyle[] = ['short', 'professional', 'detailed'];
const ALTERNATE_FOR_STYLE: Record<RotationStyle, RotationStyle> = {
  short: 'professional',
  professional: 'short',
  detailed: 'short',
};
const SEO_DENSITY_ROTATION = [1, 0, 2, 0];
const MAX_TRACKED_BUSINESSES = 2000;

const rotationCounters = new Map<string, number>();

export function hashString(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** Advances and returns the next rotation slot for this business. */
export function nextRotationSlot(businessId: string): RotationSlot {
  const key = businessId || '__anonymous__';
  const previous = rotationCounters.get(key);
  const index = previous === undefined ? hashString(key) % 12 : previous + 1;
  rotationCounters.delete(key);
  rotationCounters.set(key, index);
  if (rotationCounters.size > MAX_TRACKED_BUSINESSES) {
    const oldest = rotationCounters.keys().next().value;
    if (oldest !== undefined) rotationCounters.delete(oldest);
  }
  const style = STYLE_ROTATION[index % STYLE_ROTATION.length];
  const alternateStyle = ALTERNATE_FOR_STYLE[style];
  return {
    index,
    style,
    alternateStyle,
    seoKeywordLimit: SEO_DENSITY_ROTATION[index % SEO_DENSITY_ROTATION.length],
    touchSeed: hashString(`${key}:${index}`),
  };
}

export function resetRotationForTesting(): void {
  rotationCounters.clear();
}

export function lengthTierForRotationStyle(
  style: RotationStyle,
): 'short' | 'medium' | 'detailed' {
  if (style === 'detailed') return 'detailed';
  if (style === 'professional') return 'medium';
  return 'short';
}

const POSITIVE_EMOJIS = ['😊', '🙌', '👌', '👍', '✨', '❤️', '🔥', '😍'];
const FOOD_EMOJIS = ['😋', '🍽️', '🔥', '👌', '😍'];
const FOOD_CATEGORY_PATTERN =
  /food|restaurant|cafe|café|bakery|sweet|shawarma|pizza|burger|biryani|dhaba|juice|tea|coffee|ice cream|dessert|kitchen|snack|momo|roll|wrap/i;

export interface HumanTouchOptions {
  seed: number;
  sentiment?: string;
  category?: string;
  /** Force-disable (e.g. professional register or instant pools). */
  disableEmoji?: boolean;
  disableCommaQuirk?: boolean;
}

function isPositive(sentiment?: string): boolean {
  return sentiment === 'very_positive' || sentiment === 'positive';
}

/** Adds the "space before comma" typing quirk to exactly one comma, e.g. "sagar, biswal" -> "sagar , biswal". */
export function applySpaceBeforeCommaQuirk(text: string, seed: number): string {
  const matches: number[] = [];
  const pattern = /([\p{L}\p{M}\p{N}]),\s+(?=[\p{L}\p{M}\p{N}])/gu;
  let m: RegExpExecArray | null;
  while ((m = pattern.exec(text)) !== null) {
    matches.push(m.index + m[1].length);
  }
  if (matches.length === 0) return text;
  const commaIdx = matches[seed % matches.length];
  return `${text.slice(0, commaIdx)} ${text.slice(commaIdx)}`;
}

const STRETCH_WORDS: Array<[RegExp, string]> = [
  [/\breally\b/i, 'reallyy'],
  [/\bgood\b/i, 'goood'],
  [/\bnice\b/i, 'niiiice'],
  [/\bsuper\b/i, 'superr'],
  [/\bloved\b/i, 'loveedd'],
  [/\bso\b/i, 'sooo'],
];

/** Adds one subtle casual phone-typing stretch ("reallyy") or "..." pause when none exists yet. */
export function applyPhoneStretchOrPause(text: string, seed: number): string {
  if (!text) return text;
  if (/(?:\.\.\.|sooo|reallyy|goood|niiiice|superr|loveedd|masttt|bhottt|खूपप|मस्तत)/i.test(text)) {
    return text;
  }
  const offset = seed % STRETCH_WORDS.length;
  for (let i = 0; i < STRETCH_WORDS.length; i += 1) {
    const [regex, replacement] = STRETCH_WORDS[(offset + i) % STRETCH_WORDS.length];
    if (regex.test(text)) {
      return text.replace(regex, (m) =>
        m[0] === m[0].toUpperCase()
          ? replacement[0].toUpperCase() + replacement.slice(1)
          : replacement,
      );
    }
  }
  // Fall back to a light "..." pause after the first sentence
  return text.replace(/^([^.!?]{12,}?)\.\s+/, '$1... ');
}

export function appendPositiveEmoji(text: string, seed: number, category?: string): string {
  if (/\p{Extended_Pictographic}/u.test(text)) return text;
  const pool = category && FOOD_CATEGORY_PATTERN.test(category) ? FOOD_EMOJIS : POSITIVE_EMOJIS;
  const first = pool[seed % pool.length];
  // Often repeat one emoji (e.g. "😋😋" or "🔥🔥") to look authentic on mobile
  const repeatMode = (seed >>> 3) % 3;
  const emojis = repeatMode === 0 ? `${first}${first}` : first;
  return `${text.trimEnd()} ${emojis}`;
}

/**
 * Applies human typing touches. Chance gates (deterministic from seed):
 *  - comma quirk ("sagar , biswal"): ~40% of casual reviews
 *  - casual stretch / "..." pause: ~45% of positive casual reviews
 *  - positive emoji (single or repeated): ~35% of positive casual reviews
 */
export function applyHumanTouches(text: string, options: HumanTouchOptions): string {
  let out = text;
  const seed = options.seed >>> 0;
  if (!options.disableCommaQuirk && seed % 100 < 40) {
    out = applySpaceBeforeCommaQuirk(out, seed >>> 2);
  }
  if (!options.disableCommaQuirk && isPositive(options.sentiment) && (seed >>> 5) % 100 < 45) {
    out = applyPhoneStretchOrPause(out, seed >>> 6);
  }
  if (!options.disableEmoji && isPositive(options.sentiment) && (seed >>> 7) % 100 < 35) {
    out = appendPositiveEmoji(out, seed >>> 4, options.category);
  }
  return out;
}
