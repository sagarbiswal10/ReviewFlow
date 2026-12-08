import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyPersonaTouches,
  collapseStretchedWords,
  pickPersona,
  recordRecentOutputs,
  getRecentOpenings,
  resetHumanMemoryForTesting,
  type ReviewPersona,
} from '../api/_lib/reviewHumanizer';

const BASE = 'Really good shawarma and the staff was nice, I would definitely come again.';

test('TC-PERSONA-01: clean personas never get typos or emojis', () => {
  resetHumanMemoryForTesting();
  for (const persona of ['clean_professional', 'clean_natural'] as ReviewPersona[]) {
    const out = applyPersonaTouches(`${BASE} 😋😋`, { persona, businessId: 'b1', seed: 7, sentiment: 'positive' });
    assert.equal(out.includes('😋'), false);
    assert.match(out, /Really good/);
  }
});

test('TC-PERSONA-02: same stretched word is not repeated back-to-back', () => {
  resetHumanMemoryForTesting();
  const seen: string[] = [];
  for (let i = 0; i < 12; i += 1) {
    const out = applyPersonaTouches(BASE, { persona: 'casual_typo', businessId: 'b2', seed: 1000 + i * 37, sentiment: 'positive' });
    seen.push(out);
  }
  for (let i = 1; i < seen.length; i += 1) {
    const a = seen[i - 1].match(/reallyy|goood|niiice|veryy|tastyy/i)?.[0];
    const b = seen[i].match(/reallyy|goood|niiice|veryy|tastyy/i)?.[0];
    if (a && b) assert.notEqual(a.toLowerCase(), b.toLowerCase());
  }
  assert.ok(new Set(seen).size > 4, 'outputs vary');
});

test('TC-PERSONA-03: emoji persona uses repeats and varied emojis, skips negative sentiment', () => {
  resetHumanMemoryForTesting();
  const tails = new Set<string>();
  for (let i = 0; i < 24; i += 1) {
    const out = applyPersonaTouches('Tasty wrap, quick service.', { persona: 'crisp_emoji', businessId: 'b3', seed: 55 + i * 101, sentiment: 'positive', category: 'Restaurant' });
    tails.add(out.replace('Tasty wrap, quick service.', '').trim());
  }
  assert.ok(tails.size >= 8, `varied tails: ${tails.size}`);
  assert.ok([...tails].some((t) => [...t].length >= 4), 'some tails repeat 4-5x');
  const neg = applyPersonaTouches('Service was slow.', { persona: 'crisp_emoji', businessId: 'b3', seed: 5, sentiment: 'negative' });
  assert.equal(/\p{Extended_Pictographic}/u.test(neg), false);
});

test('TC-PERSONA-04: persona picker avoids recent personas and professional style stays clean', () => {
  resetHumanMemoryForTesting();
  assert.equal(pickPersona('b4', 'professional', 1), 'clean_professional');
  const picks = Array.from({ length: 8 }, (_, i) => pickPersona('b4', 'short', i));
  assert.ok(new Set(picks).size >= 3);
  for (let i = 2; i < picks.length; i += 1) assert.notEqual(picks[i], picks[i - 1]);
});

test('TC-PERSONA-05: collapse retires stretched words and openings are remembered', () => {
  assert.equal(collapseStretchedWords('reallyyyy goood sooo nice'), 'really good so nice');
  resetHumanMemoryForTesting();
  recordRecentOutputs('b5', ['Crispy wrap and fast service 😋', 'Staff was polite today']);
  assert.deepEqual(getRecentOpenings('b5'), ['Crispy wrap and fast', 'Staff was polite today']);
});

import {
  deCorporatizeReview,
  diversifyPooledDraftHumanErrors,
  trimToShort,
  applyCooledHumanErrors,
} from '../api/_lib/reviewHumanizer';

test('TC-PERSONA-06: corporate wording is replaced with plain customer words', () => {
  const out = deCorporatizeReview(
    'My visit for a haircut was handled with great professionalism. The staff is highly experienced, uses premium products, and maintains a very efficient service.',
  );
  assert.doesNotMatch(out, /professionalism|highly experienced|premium|efficient/i);
});

test('TC-PERSONA-07: short drafts are trimmed, casual typo persona adds human errors', () => {
  const long = 'The shawarma was tasty and fresh. Staff was nice and quick. Price felt fair for the portion. Seating was clean and the music was chill. Will come back with friends next weekend for sure.';
  assert.ok(trimToShort(long).split(/\s+/).length <= 30);
  resetHumanMemoryForTesting();
  const out = applyPersonaTouches('I really liked it. The food was so good, staff was nice.', { persona: 'casual_typo', businessId: 'b7', seed: 12345, sentiment: 'positive' });
  assert.notEqual(out, 'I really liked it. The food was so good, staff was nice.');
  assert.ok(typeof applyCooledHumanErrors === 'function');
});

test('TC-PERSONA-08: diversifyPooledDraftHumanErrors varies creative human error shapes and collapses irregular stretches', () => {
  assert.equal(
    collapseStretchedWords('reallly reeally realyyy reallyyy taasty freeesh'),
    'really really really really tasty fresh',
  );
  resetHumanMemoryForTesting();
  const sample = 'Really loved how everything came together at Ilaaqa Cafe, tasty and fresh brew.';
  const variants: string[] = [];
  for (let i = 0; i < 10; i += 1) {
    variants.push(diversifyPooledDraftHumanErrors(sample, 'biz-ilaaqa', i + 1, false));
  }
  assert.ok(new Set(variants).size >= 4, `Expected creative varied error variants, got ${new Set(variants).size}`);
  // Same stretched variant must not repeat back-to-back on every consecutive card
  const extractStretch = (s: string) =>
    s.match(/\b(?:[a-z]*([a-z])\1{2,}[a-z]*|reeally|taasty|freeesh|yuummy|suuper|looved)\b/i)?.[0]?.toLowerCase();
  for (let i = 1; i < variants.length; i += 1) {
    const mA = extractStretch(variants[i - 1]);
    const mB = extractStretch(variants[i]);
    if (mA && mB) {
      assert.notEqual(mA, mB, `Repeated consecutive stretch shape ${mA} -> ${mB}`);
    }
  }
});
