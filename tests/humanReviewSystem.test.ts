import assert from 'node:assert/strict';
import test from 'node:test';
import type { FeedbackQuestion } from '../src/types';
import {
  getStarRatingLabel,
  personalizeQuestionsForStarRating,
  STAR_RATING_OPTIONS,
} from '../src/utils/starRatingPersonalizer';
import {
  analyzeCustomerVoice,
  buildHumanReviewSystemDirective,
  verifyHumanDraftCompliance,
} from '../api/_lib/humanWritingPrompt';
import { evaluateDraftDiversity } from '../api/_lib/reviewDiversityEngine';
import { processGenerateReview } from '../api/_lib/apiCore';

const SAMPLE_QUESTIONS: FeedbackQuestion[] = [
  {
    id: 'q-experience',
    prompt: 'How was your experience overall?',
    type: 'rating',
    options: ['Excellent', 'Very Good', 'Good', 'Average', 'Poor'],
    required: true,
    enabled: true,
  },
  {
    id: 'q-highlights',
    prompt: 'What stood out most during your visit?',
    type: 'multiple',
    options: ['Fresh taste', 'Quick service', 'Clean seating', 'Polite staff'],
    required: true,
    enabled: true,
  },
  {
    id: 'q-comment',
    prompt: 'Additional comment',
    type: 'text',
    options: [],
    required: false,
    enabled: true,
    placeholder: 'Anything else to share?',
  },
];

test('TC-HRS-01: 1-to-5 Star Rating labels match exact specification across languages', () => {
  assert.equal(STAR_RATING_OPTIONS.length, 5);
  assert.equal(getStarRatingLabel(1, 'en'), '1 Star — Very dissatisfied');
  assert.equal(getStarRatingLabel(2, 'en'), '2 Stars — Dissatisfied');
  assert.equal(getStarRatingLabel(3, 'en'), '3 Stars — Average / Mixed experience');
  assert.equal(getStarRatingLabel(4, 'en'), '4 Stars — Satisfied');
  assert.equal(getStarRatingLabel(5, 'en'), '5 Stars — Very satisfied');

  assert.match(getStarRatingLabel(5, 'hi'), /स्टार/);
  assert.match(getStarRatingLabel(1, 'mr'), /स्टार/);
  assert.match(getStarRatingLabel(3, 'hinglish'), /Mixed/);
});

test('TC-HRS-02: Feedback questions personalize by star rating and drop redundant rating row', () => {
  const lowStarQs = personalizeQuestionsForStarRating(SAMPLE_QUESTIONS, 1, 'en');
  assert.equal(lowStarQs.some((q) => q.id === 'q-experience'), false, 'no duplicate rating question');
  const lowHighlight = lowStarQs.find((q) => q.id === 'q-highlights');
  assert.ok(lowHighlight);
  assert.match(lowHighlight.prompt, /disappointed|improvement/i);
  assert.ok(lowHighlight.options.some((o) => /waiting time/i.test(o)));

  const mixedQs = personalizeQuestionsForStarRating(SAMPLE_QUESTIONS, 3, 'en');
  const mixedHighlight = mixedQs.find((q) => q.id === 'q-highlights');
  assert.ok(mixedHighlight);
  assert.match(mixedHighlight.prompt, /average|good/i);

  const highQs = personalizeQuestionsForStarRating(SAMPLE_QUESTIONS, 5, 'en');
  const highHighlight = highQs.find((q) => q.id === 'q-highlights');
  assert.equal(highHighlight?.prompt, 'What stood out most during your visit?');
});

test('TC-HRS-03: Customer voice analyzer detects emotions, broken tuta-futa English, and proportional length', () => {
  const brokenVoice = analyzeCustomerVoice({
    selectedStarRating: 4,
    responses: [{ question: 'Standout', answers: ['Fresh taste'] }],
    additionalComments: 'food very good but little late, price ok',
    language: 'en',
    lengthTier: 'short',
  });
  assert.equal(brokenVoice.brokenEnglishDetected, true);
  assert.equal(brokenVoice.writingStyle, 'Broken English / Tuta-futa English');
  assert.ok(brokenVoice.detectedEmotion.includes('Satisfaction'));

  const excitedVoice = analyzeCustomerVoice({
    selectedStarRating: 5,
    responses: [
      { question: 'Items', answers: ['BBQ Shawarma', 'Peri Peri Shawarma', 'Mexican Salad'] },
      { question: 'Highlights', answers: ['Fresh taste', 'Polite staff', 'Quick service'] },
    ],
    additionalComments: 'Loved the spicy sauces and fresh wraps!',
    language: 'en',
    lengthTier: 'detailed',
  });
  assert.equal(excitedVoice.reviewLength, 'Detailed');
  assert.ok(excitedVoice.detectedEmotion.includes('Excitement'));

  const directive = buildHumanReviewSystemDirective({
    voice: brokenVoice,
    language: 'en',
    languageRule: 'Target Language: English.',
    staffRule: 'Mention staff only if explicitly selected.',
    allowBusinessNameInMain: false,
    allowCasualEmojis: true,
  });
  assert.match(directive, /Do NOT deliberately invent artificial comma typos/i);
  assert.match(directive, /I recently visited/);
  assert.match(directive, /dropped by/i);

  const shortEvenWithManyTags = analyzeCustomerVoice({
    selectedStarRating: 5,
    responses: [
      { question: 'Items', answers: ['A', 'B', 'C', 'D', 'E', 'F'] },
    ],
    additionalComments: '',
    language: 'en',
    lengthTier: 'short',
    honorExplicitLength: true,
  });
  assert.equal(shortEvenWithManyTags.reviewLength, 'Short');
});

test('TC-HRS-04: Compliance & diversity verifier catch banned phrasing, Hinglish leaks into English, and 1-star contradictions', () => {
  const bannedOpener = verifyHumanDraftCompliance({
    text: 'I recently visited this cafe with friends and tried their cold brew.',
    starRating: 5,
  });
  assert.equal(bannedOpener.passed, false);
  assert.equal(bannedOpener.qualityChecks.repeatedTemplateDetected, true);

  const droppedByLead = verifyHumanDraftCompliance({
    text: 'Dropped by for a quick shawarma and everything tasted fresh.',
    starRating: 5,
    language: 'en',
  });
  assert.equal(droppedByLead.passed, false);

  const hinglishLeak = verifyHumanDraftCompliance({
    text: 'The shawarma was ekdm mast yaar and quick service too.',
    starRating: 5,
    language: 'en',
    customerComment: 'fresh taste and quick service',
  });
  assert.equal(hinglishLeak.passed, false);
  assert.equal(hinglishLeak.qualityChecks.naturalLanguagePreserved, false);

  const bannedCloser = verifyHumanDraftCompliance({
    text: 'Loved the shawarma and garlic dip here. Will definitely visit again!',
    starRating: 5,
  });
  assert.equal(bannedCloser.passed, false);

  const lowStarLie = verifyHumanDraftCompliance({
    text: 'Outstanding place, super happy and loved everything overall!',
    starRating: 1,
  });
  assert.equal(lowStarLie.passed, false);
  assert.equal(lowStarLie.qualityChecks.ratingConsistency, false);

  const divCheck = evaluateDraftDiversity({
    candidateText: 'One of the best places for burgers in town, keep up the good work!',
    businessId: 'biz-hrs-div',
    previousDrafts: [],
  });
  assert.equal(divCheck.passed, false);
  assert.ok(divCheck.overusedExpressions.includes('one of the best places'));
  assert.ok(divCheck.overusedExpressions.includes('keep up the good work'));
});

test('TC-HRS-05: processGenerateReview respects star ratings (1, 3, 5), avoids artificial comma mistakes, and returns structured §17 fields', async () => {
  const prevKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = '';
  try {
    const lowStarRes = await processGenerateReview({
      businessId: 'biz-hrs-e2e',
      businessName: "Let's Shawarma",
      category: 'Fast Food & Quick Service',
      selectedStarRating: 1,
      style: 'short',
      rotateStyle: true,
      language: 'en',
      responses: [
        { question: 'Selected Star Rating', answers: ['1 Star — Very dissatisfied'] },
        {
          question: 'What disappointed you or needs improvement?',
          answers: ['Waiting time was too long', 'Quality or taste fell short'],
        },
      ],
      additionalComments: 'waited 35 mins and shawarma was cold',
    });

    assert.equal(lowStarRes.status, 200);
    assert.equal(lowStarRes.data.selectedStarRating, 1);
    assert.ok(Array.isArray(lowStarRes.data.detectedEmotion));
    assert.ok(
      (lowStarRes.data.detectedEmotion as string[]).some((e) =>
        ['Disappointment', 'Frustration'].includes(e),
      ),
    );
    const lowReview = String(lowStarRes.data.review || '');
    assert.ok(lowReview.length > 25);
    assert.ok(!/ ,/.test(lowReview), 'never injects artificial space-before-comma typos');
    assert.ok(!/\bawesome|delicious|glad i came|must try\b/i.test(lowReview));
    assert.ok(Array.isArray(lowStarRes.data.draftOptions));
    assert.equal(lowStarRes.data.qualityChecks && typeof lowStarRes.data.qualityChecks, 'object');

    const highStarRes = await processGenerateReview({
      businessId: 'biz-hrs-e2e',
      businessName: "Let's Shawarma",
      category: 'Fast Food & Quick Service',
      productsOffered: ['BBQ Shawarma', 'Peri Peri Shawarma'],
      selectedStarRating: 5,
      style: 'short',
      rotateStyle: true,
      language: 'en',
      responses: [
        { question: 'Selected Star Rating', answers: ['5 Stars — Very satisfied'] },
        { question: 'Items', answers: ['BBQ Shawarma'] },
      ],
      additionalComments: 'Super fresh wraps and quick counter pickup.',
    });
    assert.equal(highStarRes.status, 200);
    assert.equal(highStarRes.data.selectedStarRating, 5);
    assert.ok((highStarRes.data.alternates as string[]).length >= 1);
    assert.ok(!/ ,/.test(String(highStarRes.data.review || '')));
  } finally {
    if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevKey;
  }
});
