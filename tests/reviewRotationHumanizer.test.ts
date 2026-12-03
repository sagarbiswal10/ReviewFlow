import assert from 'node:assert/strict';
import test from 'node:test';
import {
  appendPositiveEmoji,
  applyHumanTouches,
  applySpaceBeforeCommaQuirk,
  hashString,
  lengthTierForRotationStyle,
  nextRotationSlot,
  resetRotationForTesting,
} from '../api/_lib/reviewHumanizer';
import { composeGroundedFallbackReview } from '../src/utils/reviewQuality';
import { getDraftSkin } from '../src/utils/draftSkin';

test('TC-RF-ROT-01: round-robin cycles short -> detailed -> professional per business', () => {
  resetRotationForTesting();
  const styles = Array.from({ length: 6 }, () => nextRotationSlot('biz-a').style);
  for (let i = 0; i < 3; i += 1) {
    assert.equal(styles[i], styles[i + 3], 'cycle repeats every 3');
  }
  assert.equal(new Set(styles.slice(0, 3)).size, 3, 'all three styles appear in one cycle');
});

test('TC-RF-ROT-02: alternate style always differs from the main style', () => {
  resetRotationForTesting();
  for (let i = 0; i < 12; i += 1) {
    const slot = nextRotationSlot('biz-b');
    assert.notEqual(slot.alternateStyle, slot.style);
  }
});

test('TC-RF-ROT-03: SEO keyword density rotates 1,2,1,0 and never exceeds 2', () => {
  resetRotationForTesting();
  const limits = Array.from({ length: 8 }, () => nextRotationSlot('biz-c').seoKeywordLimit);
  assert.ok(limits.every((n) => n >= 0 && n <= 2));
  assert.ok(limits.includes(0), 'some reviews use no SEO keyword');
  assert.ok(limits.includes(2), 'some reviews use two SEO keywords');
});

test('TC-RF-ROT-04: rotation is independent per business', () => {
  resetRotationForTesting();
  const a1 = nextRotationSlot('biz-x').index;
  nextRotationSlot('biz-y');
  nextRotationSlot('biz-y');
  const a2 = nextRotationSlot('biz-x').index;
  assert.equal(a2, a1 + 1);
});

test('TC-RF-ROT-05: length tier mapping', () => {
  assert.equal(lengthTierForRotationStyle('short'), 'short');
  assert.equal(lengthTierForRotationStyle('professional'), 'medium');
  assert.equal(lengthTierForRotationStyle('detailed'), 'detailed');
});

test('TC-RF-HUM-01: space-before-comma quirk turns "sagar, biswal" into "sagar , biswal"', () => {
  const out = applySpaceBeforeCommaQuirk('Thanks sagar, biswal for the help.', 0);
  assert.equal(out, 'Thanks sagar , biswal for the help.');
});

test('TC-RF-HUM-02: quirk touches exactly one comma and is a no-op without commas', () => {
  const out = applySpaceBeforeCommaQuirk('One, two, three and four, five.', 1);
  assert.equal((out.match(/ ,/g) || []).length, 1);
  assert.equal(applySpaceBeforeCommaQuirk('No commas here.', 3), 'No commas here.');
});

test('TC-RF-HUM-03: touches are deterministic and applied to only some reviews', () => {
  const text = 'Loved the wraps, staff was kind, will visit again.';
  let withQuirk = 0;
  let withEmoji = 0;
  for (let i = 0; i < 200; i += 1) {
    const seed = hashString(`seed-${i}`);
    const a = applyHumanTouches(text, { seed, sentiment: 'very_positive' });
    const b = applyHumanTouches(text, { seed, sentiment: 'very_positive' });
    assert.equal(a, b, 'deterministic');
    if (/ ,/.test(a)) withQuirk += 1;
    if (/\p{Extended_Pictographic}/u.test(a)) withEmoji += 1;
  }
  assert.ok(withQuirk > 40 && withQuirk < 140, `quirk rate sane, got ${withQuirk}/200`);
  assert.ok(withEmoji > 20 && withEmoji < 110, `emoji rate sane, got ${withEmoji}/200`);
});

test('TC-RF-HUM-04: never adds emojis to neutral or negative reviews', () => {
  for (let i = 0; i < 100; i += 1) {
    const seed = hashString(`neg-${i}`);
    for (const sentiment of ['neutral', 'mixed', 'negative', 'very_negative']) {
      const out = applyHumanTouches('Service was slow today, hope it improves.', { seed, sentiment });
      assert.ok(!/\p{Extended_Pictographic}/u.test(out), `${sentiment} stays emoji-free`);
    }
  }
});

test('TC-RF-HUM-05: food categories use food-friendly emojis and no duplicate emoji is appended', () => {
  const out = appendPositiveEmoji('Great shawarma.', 5, 'Fast Food & Quick Service');
  assert.match(out, /\p{Extended_Pictographic}/u);
  assert.equal(appendPositiveEmoji(out, 9, 'Fast Food'), out);
});

test('TC-RF-COMP-01: fallback composer no longer repeats the same SEO/closing across seeds', () => {
  const base = {
    businessName: 'Lets Shawarma',
    category: 'Food & Restaurants',
    responses: [
      { question: 'How was the taste?', answers: ['Excellent'] },
      { question: 'Which items?', answers: ['BBQ Shawarma', 'Peri Peri Shawarma'] },
      { question: 'What stood out?', answers: ['Fresh ingredients', 'Quick service'] },
    ],
    additionalComments: '',
    language: 'en' as const,
    productsOffered: ['BBQ Shawarma'],
    servicesOffered: [] as string[],
    seoKeywords: ['fusion wraps'],
    selectedOptionCount: 5,
  };
  const texts = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(
    (variationSeed) =>
      composeGroundedFallbackReview({ ...base, style: 'detailed', variationSeed }).reviewText,
  );
  const stale = texts.filter((t) => /Glad I found such a dependable spot/.test(t));
  assert.equal(stale.length, 0, 'stock SEO closer removed');
  const withKeyword = texts.filter((t) => /fusion wraps/i.test(t)).length;
  assert.ok(withKeyword < texts.length, 'SEO keyword is not forced into every review');
  const closers = new Set(
    texts.map((t) => t.split(/(?<=[.!?])\s+/).pop()),
  );
  assert.ok(closers.size >= 4, `endings vary, got ${closers.size}`);
});

test('TC-RF-SKIN-01: draft skin follows the template (neo-brutal keeps thick borders)', () => {
  assert.match(getDraftSkin('neo_brutal_3d').card, /border-2 border-slate-900/);
  assert.match(getDraftSkin('neo_brutal_3d').card, /shadow-\[6px_6px_0px_#0F172A\]/);
  assert.match(getDraftSkin('obsidian_cyber_3d').card, /cyan/);
  assert.match(getDraftSkin('emoji_checklist_dark').card, /#131C31/);
  assert.match(getDraftSkin(undefined).card, /bg-white/);
});
