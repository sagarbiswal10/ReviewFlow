import test from 'node:test';
import assert from 'node:assert/strict';
import { draftReview, questions } from '../src/components/landing/reviewStory';

test('The café demo waits for four answers and preserves the recommendation on regeneration', () => {
  for (const incomplete of [[], [0, 0], [2, 1, 0], [0, 0, 0, 3]])
    assert.equal(draftReview(incomplete, false), '');
  for (let n = 0; n < 81; n++) {
    const answers = questions.map((_, i) => Math.floor(n / 3 ** i) % 3);
    const draft = draftReview(answers, false);
    assert.ok(draft);
    assert.notEqual(draft, draftReview(answers, true));
    for (const alternative of [false, true]) {
      const text = draftReview(answers, alternative);
      if (answers[3] === 2) assert.match(text, /wouldn’t recommend/);
      if (answers[3] === 1) assert.match(text, /unsure/);
      if (answers[0] === 2) assert.match(text, /disappointed/);
      if (answers[1] === 2) assert.match(text, /noisy/);
      if (answers[2] === 2) assert.match(text, /more attentive/);
    }
  }
});
test('Sample voice drafts use the supplied dining experience', () => {
  assert.match(draftReview(null, false), /food was fresh/);
  assert.match(draftReview(null, true), /staff was very friendly/);
});
