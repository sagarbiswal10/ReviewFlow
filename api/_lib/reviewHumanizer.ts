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
  short: 'detailed',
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
  [/\bnice\b/i, 'niice'],
  [/\bsuper\b/i, 'superr'],
  [/\bloved\b/i, 'loveed'],
  [/\bso\b/i, 'sooo'],
];

/** Adds one subtle casual phone-typing stretch ("reallyy") or "..." pause when none exists yet. */
export function applyPhoneStretchOrPause(text: string, seed: number): string {
  if (!text) return text;
  if (/(?:\.\.\.|sooo|reallyy|goood|niice|niiiice|superr|loveed|loveedd|masttt|bhottt|खूपप|मस्तत)/i.test(text)) {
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
 * Applies light human typing touches. Chance gates (deterministic from seed):
 *  - comma quirk ("sagar , biswal"): ~26% of casual reviews
 *  - casual stretch / "..." pause: ~30% of positive casual reviews
 *  - positive emoji (single or repeated): ~28% of positive casual reviews
 */
export function applyHumanTouches(text: string, options: HumanTouchOptions): string {
  let out = text;
  const seed = options.seed >>> 0;
  if (!options.disableCommaQuirk && seed % 100 < 26) {
    out = applySpaceBeforeCommaQuirk(out, seed >>> 2);
  }
  if (!options.disableCommaQuirk && isPositive(options.sentiment) && (seed >>> 5) % 100 < 30) {
    out = applyPhoneStretchOrPause(out, seed >>> 6);
  }
  if (!options.disableEmoji && isPositive(options.sentiment) && (seed >>> 7) % 100 < 28) {
    out = appendPositiveEmoji(out, seed >>> 4, options.category);
  }
  return out;
}

/* ------------------------------------------------------------------ *
 * Persona engine: decides WHEN to use which human imperfection, keeps a
 * per-business cooldown so one typo/stretch/emoji never repeats back-to-back.
 * ------------------------------------------------------------------ */

export type ReviewPersona =
  | 'clean_professional'
  | 'casual_tuta_futa'
  | 'casual_typo'
  | 'crisp_emoji'
  | 'clean_natural';

const CASUAL_PERSONAS: ReviewPersona[] = [
  'crisp_emoji',
  'casual_typo',
  'casual_tuta_futa',
  'clean_natural',
];

interface BusinessHumanMemory {
  personas: ReviewPersona[];
  errorIds: string[];
  emojis: string[];
  openings: string[];
}

const humanMemory = new Map<string, BusinessHumanMemory>();
const MEMORY_LIMITS = { personas: 2, errorIds: 14, emojis: 4, openings: 8 };

function memoryFor(businessId: string): BusinessHumanMemory {
  const key = businessId || '__anonymous__';
  let mem = humanMemory.get(key);
  if (mem) {
    humanMemory.delete(key);
  } else {
    mem = { personas: [], errorIds: [], emojis: [], openings: [] };
  }
  humanMemory.set(key, mem);
  if (humanMemory.size > MAX_TRACKED_BUSINESSES) {
    const oldest = humanMemory.keys().next().value;
    if (oldest !== undefined) humanMemory.delete(oldest);
  }
  return mem;
}

function pushBounded<T>(list: T[], item: T, max: number): void {
  list.push(item);
  if (list.length > max) list.splice(0, list.length - max);
}

export function resetHumanMemoryForTesting(): void {
  humanMemory.clear();
}

/** Picks a persona for a draft, avoiding the last personas used and any excluded one. */
export function pickPersona(
  businessId: string,
  style: RotationStyle,
  seed: number,
  exclude?: ReviewPersona,
): ReviewPersona {
  if (style === 'professional') return 'clean_professional';
  const mem = memoryFor(businessId);
  const recent = mem.personas.slice(-2);
  const ordered = CASUAL_PERSONAS.map((_, i) => CASUAL_PERSONAS[(seed + i) % CASUAL_PERSONAS.length]);
  const choice =
    ordered.find((p) => p !== exclude && !recent.includes(p)) ||
    ordered.find((p) => p !== exclude) ||
    ordered[0];
  pushBounded(mem.personas, choice, MEMORY_LIMITS.personas);
  return choice;
}

/** Short instruction for the AI describing exactly how this draft should sound. */
export function personaDirective(persona: ReviewPersona): string {
  switch (persona) {
    case 'casual_tuta_futa':
      return 'Voice: everyday Indian customer speaking simple casual English (light tuta-futa rhythm). Simple words, short direct clauses, at most 1 gentle natural grammar slip (e.g. "taste really good", "staff also polite and helpful"). Keep it cool, clear, and readable — NO Hindi/Hinglish words, NO messy broken gibberish.';
    case 'casual_typo':
      return 'Voice: cool, natural customer typing on a phone with genuine emotion. Relaxed contractions, conversational rhythm, zero corporate polish. Do NOT add typos or stretched letters yourself (the app adds 1 subtle phone-typing touch automatically).';
    case 'crisp_emoji':
      return 'Voice: cool, upbeat everyday customer sharing what they genuinely loved, quick and magnetic like a friend recommending a spot. Emojis will be added later, so do not include any yourself.';
    case 'clean_professional':
      return 'Voice: a normal customer writing neatly, warmly, and politely, NOT corporate or advertising. Plain everyday words that say what actually happened (e.g. "haircut came out neat", "they explained the options clearly"). NEVER use: professionalism, highly experienced, premium, efficient, exceptional, top-notch, seamless, impeccable, hospitality, maintains, state-of-the-art. ZERO typos, ZERO emojis.';
    default:
      return 'Voice: cool, relaxed, emotionally genuine customer writing smoothly in natural everyday language. No deliberate typos, no emojis.';
  }
}

export function getRecentOpenings(businessId: string): string[] {
  return [...memoryFor(businessId).openings];
}

function openingOf(text: string): string {
  return text
    .replace(/\p{Extended_Pictographic}/gu, '')
    .trim()
    .split(/\s+/)
    .slice(0, 4)
    .join(' ');
}

export function recordRecentOutputs(businessId: string, texts: string[]): void {
  const mem = memoryFor(businessId);
  for (const t of texts) {
    const o = openingOf(t);
    if (o) pushBounded(mem.openings, o, MEMORY_LIMITS.openings);
  }
}

const KNOWN_STRETCH_BASES = [
  'really', 'good', 'nice', 'so', 'super', 'very', 'loved', 'love', 'tasty', 'great',
  'too', 'yummy', 'best', 'amazing', 'happy', 'soft', 'fresh', 'tasted', 'honestly', 'sure',
];

const IRREGULAR_STRETCH_MAP: Record<string, string> = {
  reallyy: 'really',
  reeally: 'really',
  realyyy: 'really',
  reallly: 'really',
  tastyy: 'tasty',
  taasty: 'tasty',
  happyy: 'happy',
  haappy: 'happy',
  freshh: 'fresh',
  freeesh: 'fresh',
  superr: 'super',
  suuper: 'super',
  greatt: 'great',
  greeat: 'great',
  loveed: 'loved',
  lovedd: 'loved',
  looved: 'loved',
  veryy: 'very',
  verry: 'very',
  veery: 'very',
  yummyy: 'yummy',
  yuummy: 'yummy',
  bestt: 'best',
  beest: 'best',
  niice: 'nice',
  nicee: 'nice',
  goodd: 'good',
  soo: 'so',
  amazingg: 'amazing',
  honestlyy: 'honestly',
  honestlly: 'honestly',
};

/** Collapses an over-used stretched word ("reallyyyy" -> "really") so it cools down. */
export function collapseStretchedWords(text: string, onlyTokens?: Set<string>): string {
  return text.replace(/\b[\p{L}]+\b/gu, (word) => {
    const lower = word.toLowerCase();
    if (onlyTokens && !onlyTokens.has(lower)) return word;
    if (IRREGULAR_STRETCH_MAP[lower]) {
      const base = IRREGULAR_STRETCH_MAP[lower];
      return word[0] === word[0].toUpperCase() ? base[0].toUpperCase() + base.slice(1) : base;
    }
    if (!/([\p{L}])\1{2,}/u.test(lower)) return word;
    for (const keep of [1, 2]) {
      const candidate = lower.replace(/([a-z])\1{2,}/g, (_m, c: string) => c.repeat(keep));
      if (KNOWN_STRETCH_BASES.includes(candidate)) {
        return word[0] === word[0].toUpperCase() ? candidate[0].toUpperCase() + candidate.slice(1) : candidate;
      }
    }
    return word;
  });
}

function stretchTokens(text: string): string[] {
  const words = text.match(/\b[\p{L}]+\b/gu) || [];
  const found: string[] = [];
  for (const w of words) {
    const lower = w.toLowerCase();
    if (IRREGULAR_STRETCH_MAP[lower] || /([\p{L}])\1{2,}/u.test(lower)) {
      found.push(lower);
    }
  }
  return found;
}

interface ErrorRule {
  id: string;
  pattern: RegExp;
  replace: string | string[] | ((m: string) => string);
  group: 'stretch' | 'typo' | 'apostrophe' | 'case' | 'pause';
}

const ERROR_BANK: ErrorRule[] = [
  { id: 'str_really', pattern: /\breally\b/i, replace: ['reallyy', 'reallly', 'reeally'], group: 'stretch' },
  { id: 'str_good', pattern: /\bgood\b/i, replace: ['goood', 'goodd'], group: 'stretch' },
  { id: 'str_nice', pattern: /\bnice\b/i, replace: ['niice', 'niiice', 'nicee'], group: 'stretch' },
  { id: 'str_so', pattern: /\bso\b/i, replace: ['soo', 'sooo'], group: 'stretch' },
  { id: 'str_very', pattern: /\bvery\b/i, replace: ['veryy', 'verry', 'veery'], group: 'stretch' },
  { id: 'str_tasty', pattern: /\btasty\b/i, replace: ['tastyy', 'taasty'], group: 'stretch' },
  { id: 'str_great', pattern: /\bgreat\b/i, replace: ['greatt', 'greeat'], group: 'stretch' },
  { id: 'str_love', pattern: /\bloved\b/i, replace: ['loveed', 'looved', 'lovedd'], group: 'stretch' },
  { id: 'str_too', pattern: /\btoo\b/i, replace: ['tooo'], group: 'stretch' },
  { id: 'str_yummy', pattern: /\byummy\b/i, replace: ['yummyy', 'yuummy'], group: 'stretch' },
  { id: 'str_happy', pattern: /\bhappy\b/i, replace: ['happyy', 'haappy'], group: 'stretch' },
  { id: 'str_fresh', pattern: /\bfresh\b/i, replace: ['freshh', 'freeesh'], group: 'stretch' },
  { id: 'str_best', pattern: /\bbest\b/i, replace: ['bestt'], group: 'stretch' },
  { id: 'str_amazing', pattern: /\bamazing\b/i, replace: ['amazingg'], group: 'stretch' },
  { id: 'str_super', pattern: /\bsuper\b/i, replace: ['superr', 'suuper'], group: 'stretch' },
  { id: 'str_honestly', pattern: /\bhonestly\b/i, replace: ['honestlyy'], group: 'stretch' },
  {
    id: 'pause_dots',
    pattern: /^([^.!?]{12,}?)\.\s+(?=\S)/,
    replace: (m: string) => m.replace(/\.\s+$/, '... '),
    group: 'pause',
  },
  { id: 'ap_didnt', pattern: /\bdidn't\b/i, replace: 'didnt', group: 'apostrophe' },
  { id: 'ap_wasnt', pattern: /\bwasn't\b/i, replace: 'wasnt', group: 'apostrophe' },
  { id: 'ap_its', pattern: /\bit's\b/i, replace: 'its', group: 'apostrophe' },
  { id: 'ap_dont', pattern: /\bdon't\b/i, replace: 'dont', group: 'apostrophe' },
  { id: 'ap_im', pattern: /\bI'm\b/, replace: 'im', group: 'apostrophe' },
  { id: 'ty_definitely', pattern: /\bdefinitely\b/i, replace: 'definately', group: 'typo' },
  { id: 'ty_awesome', pattern: /\bawesome\b/i, replace: 'awsome', group: 'typo' },
  { id: 'ty_recommend', pattern: /\brecommend/i, replace: 'recomend', group: 'typo' },
  { id: 'ty_delicious', pattern: /\bdelicious\b/i, replace: 'delicous', group: 'typo' },
  { id: 'ty_experience', pattern: /\bexperience\b/i, replace: 'experiance', group: 'typo' },
  { id: 'ty_because', pattern: /\bbecause\b/i, replace: 'becuase', group: 'typo' },
  { id: 'ty_really', pattern: /\breally\b/i, replace: 'realy', group: 'typo' },
  {
    id: 'case_i',
    pattern: /\bI\b(?=\s+(?:was|had|tried|ordered|loved|liked|will|would|got|went|came))/,
    replace: 'i',
    group: 'case',
  },
];

function pickRuleVariant(rule: ErrorRule, match: string, mem: BusinessHumanMemory, seed: number): { value: string; variantKey: string } {
  if (typeof rule.replace === 'function') {
    const val = rule.replace(match);
    return { value: val, variantKey: rule.id };
  }
  if (Array.isArray(rule.replace)) {
    const freshVariants = rule.replace.filter((v) => !mem.errorIds.includes(`tok:${v.toLowerCase()}`));
    const source = freshVariants.length > 0 ? freshVariants : rule.replace;
    const chosen = source[seed % source.length];
    const shaped =
      match[0] === match[0].toUpperCase() && rule.group !== 'case'
        ? chosen[0].toUpperCase() + chosen.slice(1)
        : chosen;
    return { value: shaped, variantKey: `tok:${chosen.toLowerCase()}` };
  }
  const shaped =
    match[0] === match[0].toUpperCase() && rule.group !== 'case'
      ? rule.replace[0].toUpperCase() + rule.replace.slice(1)
      : rule.replace;
  return { value: shaped, variantKey: rule.id };
}

/** Applies 1 subtle human error the business has NOT used in its last few reviews. */
export function applyCooledHumanErrors(
  text: string,
  businessId: string,
  seed: number,
  count: number,
  groups?: Array<ErrorRule['group']>,
): string {
  const mem = memoryFor(businessId);
  const available = ERROR_BANK.filter(
    (r) =>
      !mem.errorIds.includes(r.id) &&
      (!groups || groups.includes(r.group)) &&
      r.pattern.test(text),
  );
  if (available.length === 0) return text;
  let out = text;
  const usedGroups = new Set<string>();
  let applied = 0;
  for (let i = 0; i < available.length && applied < count; i += 1) {
    const rule = available[(seed + i * 3) % available.length];
    if (usedGroups.has(rule.group)) continue;
    let appliedVariantKey = rule.id;
    const next = out.replace(rule.pattern, (m) => {
      const picked = pickRuleVariant(rule, m, mem, seed + i * 5);
      appliedVariantKey = picked.variantKey;
      return picked.value;
    });
    if (next === out) continue;
    out = next;
    usedGroups.add(rule.group);
    pushBounded(mem.errorIds, rule.id, MEMORY_LIMITS.errorIds);
    if (appliedVariantKey !== rule.id) {
      pushBounded(mem.errorIds, appliedVariantKey, MEMORY_LIMITS.errorIds);
    }
    applied += 1;
  }
  return out;
}

/**
 * Ensures pooled instant reviews do not repeat the same stretched word spelling
 * across users for a business, capping at max 1 subtle human touch on ~half of
 * casual positive drafts while keeping the rest crisp and clean.
 */
export function diversifyPooledDraftHumanErrors(
  text: string,
  businessId: string,
  seed: number,
  isCleanSlot = false,
): string {
  if (!text) return text;
  const mem = memoryFor(businessId);
  const recentStretches = new Set<string>();
  for (const id of mem.errorIds) {
    if (id.startsWith('tok:')) recentStretches.add(id.slice(4));
  }

  let out = text;
  if (isCleanSlot) {
    return collapseStretchedWords(out);
  }

  let incomingStretches = stretchTokens(out);
  // Cap at max 1 stretched word per review so drafts never look over-stretched
  if (incomingStretches.length > 1) {
    out = collapseStretchedWords(out, new Set(incomingStretches.slice(1)));
    incomingStretches = stretchTokens(out);
  }

  const hSeed = hashString(`${businessId}:pool:${seed}`);
  const hasRepeatedStretch = incomingStretches.some((tok) => recentStretches.has(tok));
  if (hasRepeatedStretch) {
    out = collapseStretchedWords(out, recentStretches);
    if (hSeed % 100 < 60) {
      out = applyCooledHumanErrors(out, businessId, hSeed, 1, ['stretch', 'apostrophe', 'pause']);
    }
  } else if (incomingStretches.length === 0 && hSeed % 100 < 52) {
    out = applyCooledHumanErrors(out, businessId, hSeed, 1, ['stretch', 'apostrophe', 'pause']);
  }

  for (const tok of stretchTokens(out)) {
    pushBounded(mem.errorIds, `tok:${tok}`, MEMORY_LIMITS.errorIds);
  }
  return out.replace(/\s{2,}/g, ' ').trim();
}

const EMOJI_POOL = ['🔥', '👌', '😍', '🙌', '❤️', '👍', '✨', '💯', '😊', '🥰', '👏', '🤩'];
const FOOD_EMOJI_POOL = ['😋', '🔥', '👌', '😍', '🤤', '🙌', '❤️', '👍', '💯', '🍽️'];

/** Builds a cool, natural emoji tail (mostly 1-2x or a 2-emoji pair, rarely 3-4x). Avoids recent emojis. */
export function buildEmojiTail(businessId: string, seed: number, category?: string): string {
  const mem = memoryFor(businessId);
  const pool = category && FOOD_CATEGORY_PATTERN.test(category) ? FOOD_EMOJI_POOL : EMOJI_POOL;
  const fresh = pool.filter((e) => !mem.emojis.includes(e));
  const source = fresh.length >= 3 ? fresh : pool;
  const h = hashString(`${businessId}:emoji:${seed}`);
  const pick = (i: number) => source[(h + i * 5) % source.length];
  const mode = (h >>> 3) % 8;
  let tail: string;
  let used: string[];
  if (mode <= 1) {
    // Clean single emoji (25%)
    tail = pick(0);
    used = [pick(0)];
  } else if (mode <= 4) {
    // Classic authentic double repeat like "😋😋" or "🔥🔥" (37.5%)
    tail = pick(0).repeat(2);
    used = [pick(0)];
  } else if (mode === 5) {
    // Cool 2-emoji combo like "🔥👌" (12.5%)
    const first = pick(0);
    let second = pick(1);
    if (second === first) second = source[(h + 1) % source.length];
    tail = `${first}${second}`;
    used = [first, second];
  } else if (mode === 6) {
    // Occasional 3x repeat (12.5%)
    tail = pick(0).repeat(3);
    used = [pick(0)];
  } else {
    // Rare excited 4x burst (12.5%)
    tail = pick(0).repeat(4);
    used = [pick(0)];
  }
  for (const e of used) pushBounded(mem.emojis, e, MEMORY_LIMITS.emojis);
  return tail;
}

/**
 * Adds authentic single/repeated/combo emojis to positive cards in a 5-card Instant AI Drafts pack
 * ([0]=Excellent, [1]=Very Good, [2]=Good), while keeping Average ([3]) and Poor ([4]) strictly emoji-free.
 */
export function applyInstantDraftEmojis(
  drafts: string[],
  businessId: string,
  seed: number,
  category?: string,
): string[] {
  const positiveSecondSlot = Math.abs(seed) % 2 === 0 ? 1 : 2;
  return drafts.map((raw, idx) => {
    const cleaned = String(raw || '')
      .replace(/\p{Extended_Pictographic}\uFE0F?/gu, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
    if (!cleaned) return cleaned;
    if (idx === 0 || idx === positiveSecondSlot) {
      const tail = buildEmojiTail(businessId || 'default', Math.abs(seed) + idx * 17, category);
      return `${cleaned} ${tail}`.trim();
    }
    return cleaned;
  });
}

export interface PersonaTouchOptions {
  persona: ReviewPersona;
  businessId: string;
  seed: number;
  sentiment?: string;
  category?: string;
}

/**
 * Applies light human touches strictly according to the persona (max 1 subtle error on
 * casual personas so drafts stay cool and readable). Clean personas get nothing artificial.
 */
export function applyPersonaTouches(text: string, options: PersonaTouchOptions): string {
  const { persona, businessId, sentiment, category } = options;
  const seed = options.seed >>> 0;
  const hSeed = hashString(`${businessId}:persona:${seed}`);
  const mem = memoryFor(businessId);
  let out = text;

  // Retire stretched words that were used recently (or by the AI) so they don't repeat.
  const recentStretches = new Set<string>();
  for (const id of mem.errorIds) {
    if (id.startsWith('tok:')) recentStretches.add(id.slice(4));
  }
  if (recentStretches.size > 0) out = collapseStretchedWords(out, recentStretches);

  if (persona === 'clean_professional' || persona === 'clean_natural') {
    out = collapseStretchedWords(out);
    return out.replace(/\p{Extended_Pictographic}\uFE0F?/gu, '').replace(/\s{2,}/g, ' ').trim();
  }

  const positive = isPositive(sentiment);
  const neutralOrNegative = !positive && sentiment !== undefined;

  if (persona === 'casual_typo') {
    // 1 subtle cooled human touch (never 2-3 stacked typos!) + rare comma quirk
    out = applyCooledHumanErrors(out, businessId, seed, 1);
    if ((hSeed >>> 8) % 100 < 18) out = applySpaceBeforeCommaQuirk(out, seed >>> 2);
  } else if (persona === 'casual_tuta_futa') {
    if ((hSeed >>> 6) % 100 < 32) {
      out = applyCooledHumanErrors(out, businessId, seed, 1, ['stretch', 'pause', 'apostrophe']);
    }
    if ((hSeed >>> 8) % 100 < 16) out = applySpaceBeforeCommaQuirk(out, seed >>> 2);
  } else if (persona === 'crisp_emoji') {
    if ((hSeed >>> 6) % 100 < 30) {
      out = applyCooledHumanErrors(out, businessId, seed, 1, ['stretch', 'pause']);
    }
    if ((hSeed >>> 8) % 100 < 12) out = applySpaceBeforeCommaQuirk(out, seed >>> 2);
  }

  const wantsEmoji =
    persona === 'crisp_emoji' || (persona === 'casual_tuta_futa' && (hSeed >>> 10) % 100 < 40);
  if (wantsEmoji && !neutralOrNegative) {
    out = out.replace(/\p{Extended_Pictographic}\uFE0F?/gu, '').trimEnd();
    out = `${out} ${buildEmojiTail(businessId, seed >>> 3, category)}`;
  } else {
    out = out.replace(/\p{Extended_Pictographic}\uFE0F?/gu, '').trimEnd();
  }

  for (const tok of stretchTokens(out)) {
    pushBounded(mem.errorIds, `tok:${tok}`, MEMORY_LIMITS.errorIds + 3);
  }
  return out.replace(/\s{2,}/g, ' ').trim();
}

const CORPORATE_SWAPS: Array<[RegExp, string]> = [
  [/\b(?:was|were) handled with (?:great |utmost |real )?professionalism\b/gi, 'went really well'],
  [/\bwith (?:great |utmost |real )?professionalism\b/gi, 'with care'],
  [/\bprofessionalism\b/gi, 'care'],
  [/\bhighly (?:experienced|skilled|trained)\b/gi, 'good at their job'],
  [/\buses premium products\b/gi, 'used good products'],
  [/\bpremium[- ]quality\b/gi, 'good quality'],
  [/\bpremium\b/gi, 'good'],
  [/\bmaintains? a (?:very |highly )?efficient service\b/gi, 'everything moved quickly'],
  [/\b(?:very |highly )?efficient(?:ly)?\b/gi, 'quick'],
  [/\bexceptional(?:ly)?\b/gi, 'really good'],
  [/\boutstanding\b/gi, 'really good'],
  [/\bimpeccable\b/gi, 'spot on'],
  [/\btop[- ]notch\b/gi, 'really good'],
  [/\bseamless(?:ly)?\b/gi, 'smooth'],
  [/\bwell[- ]organi[sz]ed\b/gi, 'well sorted'],
  [/\bhospitality\b/gi, 'the way they treated me'],
  [/\bstate[- ]of[- ]the[- ]art\b/gi, 'modern'],
  [/\bmeticulous(?:ly)?\b/gi, 'careful'],
  [/\bcommendable\b/gi, 'nice'],
  [/\bhighly recommended\b/gi, 'worth trying'],
  [/\bhighly recommend\b/gi, 'would suggest'],
];

/** Swaps corporate / advertising words for plain customer words (English drafts only). */
export function deCorporatizeReview(text: string): string {
  let out = text;
  for (const [re, plain] of CORPORATE_SWAPS) {
    out = out.replace(re, (m, offset: number, full: string) => {
      const before = full.slice(0, offset);
      const sentenceStart = before.trim() === '' || /[.!?]\s*$/.test(before);
      return sentenceStart || m[0] !== m[0].toLowerCase()
        ? plain[0].toUpperCase() + plain.slice(1)
        : plain;
    });
  }
  return out.replace(/\bThe staff is good at their job\b/g, 'The staff knew what they were doing');
}

function wordCount(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

/** Trims a draft meant to be short down to its first 1-2 sentences (max ~30 words). */
export function trimToShort(text: string, maxWords = 30): string {
  if (wordCount(text) <= maxWords) return text;
  const sentences = text.match(/[^.!?]+[.!?]+(?:\s*\p{Extended_Pictographic}+)?|[^.!?]+$/gu) || [text];
  let out = '';
  for (const s of sentences) {
    const next = `${out} ${s.trim()}`.trim();
    if (out && wordCount(next) > maxWords) break;
    out = next;
  }
  if (wordCount(out) > maxWords + 6) {
    out = `${out.split(/\s+/).slice(0, maxWords).join(' ').replace(/[,;:]$/, '')}.`;
  }
  return out;
}
