import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  BusinessContextService,
  ExperienceAnalysisService,
  SEOKeywordMatcher,
  SpeechToTextService,
  VoiceReviewGenerator,
} from '../api/_lib/voiceReviewService';
import { processGenerateReview } from '../api/_lib/apiCore';
import { computeBusinessAnalyticsInsights } from '../src/utils/analyticsInsights';
import { sanitizeReviewFlowMode, sanitizeReviewFlowModeForTier } from '../src/utils/domainHelpers';
import type { Business, ReviewEvent } from '../src/types';

test('TC-VOICE-01: BusinessContextService caches business context and refreshes cleanly when catalogue/SEO updates', () => {
  BusinessContextService.clearForTest();
  const baseInput = {
    businessId: 'oho-shawarma-kamothe',
    businessName: 'Oho Shawarma',
    category: 'Fast Food & Street Food',
    locality: 'Kamothe',
    city: 'Navi Mumbai',
    productsOffered: ['Paneer Shawarma', 'Chicken Shawarma'],
    servicesOffered: ['Quick Counter Takeaway'],
    seoKeywords: ['Best shawarma in Kamothe', 'Paneer shawarma in Kamothe'],
  };

  const first = BusinessContextService.resolveAndCache(baseInput);
  assert.equal(first.cacheHit, false);
  assert.equal(first.context.locationLabel, 'Kamothe, Navi Mumbai');

  const second = BusinessContextService.resolveAndCache(baseInput);
  assert.equal(second.cacheHit, true);

  const updated = BusinessContextService.resolveAndCache({
    ...baseInput,
    productsOffered: ['Paneer Shawarma', 'Chicken Shawarma', 'Cheese Shawarma'],
  });
  assert.equal(updated.cacheHit, false);
  assert.ok(updated.context.catalogueItems.includes('Cheese Shawarma'));
  BusinessContextService.clearForTest();
});

test('TC-VOICE-02: SEOKeywordMatcher strips hype prefixes and matches contextual keywords from customer speech only', () => {
  const { context } = BusinessContextService.resolveAndCache({
    businessId: 'oho-shawarma-seo',
    businessName: 'Oho Shawarma',
    category: 'Fast Food & Street Food',
    locality: 'Kamothe',
    city: 'Navi Mumbai',
    productsOffered: ['Paneer Shawarma', 'Chicken Shawarma'],
    seoKeywords: [
      'Best shawarma in Kamothe',
      'Paneer shawarma in Kamothe',
      'Chicken shawarma delivery in Vashi',
      'Best fast food in Kamothe',
    ],
  });

  const matched = SEOKeywordMatcher.matchRelevantKeywords({
    transcript: 'Yesterday I visited Oho Shawarma in Kamothe and tried paneer shawarma. Taste was good.',
    context,
    maxResults: 2,
  });

  assert.ok(matched.length >= 1 && matched.length <= 2);
  for (const kw of matched) {
    assert.equal(/\bbest\b/i.test(kw), false, `Must strip promotional hype word "best": ${kw}`);
  }
  assert.ok(
    matched.some((kw) => kw.toLowerCase().includes('paneer shawarma')),
    'Should prioritize spoken item SEO keyword match',
  );
  BusinessContextService.clearForTest();
});

test('TC-VOICE-03: ExperienceAnalysisService rejects empty/sparse transcripts and preserves mixed & negative sentiment accurately', () => {
  const { context } = BusinessContextService.resolveAndCache({
    businessId: 'oho-analysis',
    businessName: 'Oho Shawarma',
    category: 'Fast Food & Street Food',
    locality: 'Kamothe',
    productsOffered: ['Paneer Shawarma', 'Chicken Shawarma'],
  });

  const sparse = ExperienceAnalysisService.analyzeTranscript({
    transcript: 'Good.',
    context,
    language: 'en',
  });
  assert.equal(sparse.sufficient, false);
  assert.ok(sparse.insufficientReason);

  const mixed = ExperienceAnalysisService.analyzeTranscript({
    transcript: 'Food was good and Paneer Shawarma was tasty but service thoda slow tha.',
    context,
    language: 'hinglish',
  });
  assert.equal(mixed.sufficient, true);
  assert.equal(mixed.sentiment, 'mixed');
  assert.deepEqual(mixed.mentionedItems, ['Paneer Shawarma']);

  const negative = ExperienceAnalysisService.analyzeTranscript({
    transcript: 'I tried paneer shawarma. Service was slow and taste was bad.',
    context,
    language: 'en',
  });
  assert.equal(negative.sufficient, true);
  assert.equal(negative.sentiment, 'negative');
  assert.equal(negative.starRating, 2);
  BusinessContextService.clearForTest();
});

test('TC-VOICE-04: SpeechToTextService validates audio format, duration, and base64 byte budget strictly', () => {
  const valid = SpeechToTextService.validateAudioInput('dGVzdGF1ZGlv', 'audio/webm;codecs=opus', 12);
  assert.equal(valid.ok, true);
  assert.equal(valid.mimeType, 'audio/webm');

  const badMime = SpeechToTextService.validateAudioInput('dGVzdA==', 'application/exe', 5);
  assert.equal(badMime.ok, false);

  const tooLong = SpeechToTextService.validateAudioInput('dGVzdA==', 'audio/webm', 95);
  assert.equal(tooLong.ok, false);

  const oversized = SpeechToTextService.validateAudioInput('a'.repeat(800_000), 'audio/webm', 15);
  assert.equal(oversized.ok, false);
});

test('TC-VOICE-05: VoiceReviewGenerator validation rejects hallucinated items, hype, negative flipping, and script mismatches', () => {
  const { context } = BusinessContextService.resolveAndCache({
    businessId: 'studio19-kamothe',
    businessName: 'Studio19',
    category: 'Hair Salons',
    locality: 'Kamothe',
    productsOffered: ['NanoPlastia Treatment', 'Keratin'],
    servicesOffered: ['Haircut'],
  });

  const negAnalysis = ExperienceAnalysisService.analyzeTranscript({
    transcript: 'Got a haircut here, service was slow and staff seemed rude.',
    context,
    language: 'en',
  });

  const flipped = VoiceReviewGenerator.validateGeneratedReview({
    reviewText: 'Amazing experience! Loved it completely and best haircut.',
    language: 'en',
    analysis: negAnalysis,
    context,
    transcript: 'Got a haircut here, service was slow and staff seemed rude.',
  });
  assert.equal(flipped.valid, false);

  const hallucinatedItem = VoiceReviewGenerator.validateGeneratedReview({
    reviewText: 'Got a haircut and NanoPlastia Treatment at Studio19.',
    language: 'en',
    analysis: ExperienceAnalysisService.analyzeTranscript({
      transcript: 'Got a haircut at Studio19. Stylist did a good job.',
      context,
      language: 'en',
    }),
    context,
    transcript: 'Got a haircut at Studio19. Stylist did a good job.',
  });
  assert.equal(hallucinatedItem.valid, false);

  const validReview = VoiceReviewGenerator.validateGeneratedReview({
    reviewText: 'Got a haircut at Studio19 in Kamothe. The stylist understood what I wanted and price was reasonable.',
    language: 'en',
    analysis: ExperienceAnalysisService.analyzeTranscript({
      transcript: 'I got a haircut at Studio19 in Kamothe. The stylist understood what I wanted and price was reasonable.',
      context,
      language: 'en',
    }),
    context,
    transcript: 'I got a haircut at Studio19 in Kamothe. The stylist understood what I wanted and price was reasonable.',
  });
  assert.equal(validReview.valid, true);
  BusinessContextService.clearForTest();
});

test('TC-VOICE-06: processGenerateReview handles voice_review & voice_transcribe end-to-end with latency, fallback, and validation', async () => {
  const prevSa = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  const prevGoogleSa = process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON;
  const prevGemini = process.env.GEMINI_API_KEY;
  const prevApiKey = process.env.API_KEY;
  delete process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  delete process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON;
  process.env.GEMINI_API_KEY = '';
  process.env.API_KEY = '';
  BusinessContextService.clearForTest();

  try {
    const baseVoicePayload = {
      businessId: 'oho-voice-test',
      businessName: 'Oho Shawarma',
      category: 'Fast Food & Street Food',
      locality: 'Kamothe',
      city: 'Navi Mumbai',
      productsOffered: ['Paneer Shawarma', 'Chicken Shawarma'],
      servicesOffered: ['Takeaway'],
      seoKeywords: ['Best shawarma in Kamothe', 'Paneer shawarma in Kamothe'],
      language: 'en' as const,
      visitorId: 'voice_tester_1',
      responses: [],
      style: 'short' as const,
    };

    // Insufficient transcript rejected cleanly with 422
    const sparseRes = await processGenerateReview({
      ...baseVoicePayload,
      mode: 'voice_review',
      voiceTranscript: 'ok',
    });
    assert.equal(sparseRes.status, 422);
    assert.equal(sparseRes.data.insufficientDetails, true);

    // Valid transcript succeeds with grounded deterministic fallback + timing metrics
    const voiceRes = await processGenerateReview({
      ...baseVoicePayload,
      mode: 'voice_review',
      voiceTranscript:
        'I visited Oho Shawarma in Kamothe and tried their paneer shawarma. Taste was good, staff was polite, and price was reasonable.',
      speechDurationMs: 420,
    });
    assert.equal(voiceRes.status, 200);
    assert.equal(typeof voiceRes.data.review, 'string');
    assert.ok((voiceRes.data.review as string).includes('Oho Shawarma'));
    assert.ok((voiceRes.data.review as string).toLowerCase().includes('paneer shawarma'));
    assert.equal(voiceRes.data.sentiment, 'positive');
    assert.equal(voiceRes.data.source, 'template-fallback');
    assert.equal(voiceRes.data.speechDurationMs, 420);
    assert.equal(typeof voiceRes.data.generationDurationMs, 'number');
    assert.equal(typeof voiceRes.data.totalDurationMs, 'number');
    assert.deepEqual(voiceRes.data.mentionedItems, ['Paneer Shawarma']);

    // Audio transcription rejects bad mime cleanly and returns 503 if Gemini key unconfigured
    const badStt = await processGenerateReview({
      ...baseVoicePayload,
      mode: 'voice_transcribe',
      voiceAudioBase64: 'dGVzdA==',
      voiceAudioMimeType: 'text/plain',
      voiceDurationSec: 5,
    });
    assert.equal(badStt.status, 400);

    const noKeyStt = await processGenerateReview({
      ...baseVoicePayload,
      mode: 'voice_transcribe',
      voiceAudioBase64: 'dGVzdA==',
      voiceAudioMimeType: 'audio/webm',
      voiceDurationSec: 5,
    });
    assert.equal(noKeyStt.status, 503);
  } finally {
    BusinessContextService.clearForTest();
    if (prevSa === undefined) delete process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    else process.env.FIREBASE_SERVICE_ACCOUNT_JSON = prevSa;
    if (prevGoogleSa === undefined) delete process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON;
    else process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON = prevGoogleSa;
    if (prevGemini === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevGemini;
    if (prevApiKey === undefined) delete process.env.API_KEY;
    else process.env.API_KEY = prevApiKey;
  }
});

test('TC-VOICE-07: AnalyticsInsights computes Voice Review metrics & P95 latency while isolating voice-* tags from dish rankings', () => {
  const sampleBiz: Pick<
    Business,
    'id' | 'packageTier' | 'productsOffered' | 'servicesOffered' | 'publicStaffOptions' | 'customAttributes' | 'category'
  > = {
    id: 'oho-analytics-voice',
    packageTier: 'standard_plus',
    category: 'Fast Food & Street Food',
    productsOffered: ['Paneer Shawarma'],
    servicesOffered: ['Takeaway'],
    publicStaffOptions: [],
    customAttributes: {},
  };

  const events: ReviewEvent[] = [
    {
      id: 'ev-1',
      businessId: sampleBiz.id,
      ownerId: 'owner-1',
      slug: 'oho',
      eventType: 'form_start',
      reviewStyle: 'voice_review',
      sentiment: 'voice_session',
      language: 'hinglish',
      selectedHighlights: ['voice-review', 'voice-session'],
      createdAt: new Date(),
    },
    {
      id: 'ev-2',
      businessId: sampleBiz.id,
      ownerId: 'owner-1',
      slug: 'oho',
      eventType: 'form_start',
      reviewStyle: 'voice_review',
      sentiment: 'voice_recorded',
      language: 'hinglish',
      selectedHighlights: ['voice-review', 'voice-recorded', 'voice-rec-ms:12000'],
      createdAt: new Date(),
    },
    {
      id: 'ev-3',
      businessId: sampleBiz.id,
      ownerId: 'owner-1',
      slug: 'oho',
      eventType: 'form_start',
      reviewStyle: 'voice_review',
      sentiment: 'voice_transcribed',
      language: 'hinglish',
      selectedHighlights: ['voice-review', 'voice-transcribed'],
      createdAt: new Date(),
    },
    {
      id: 'ev-4',
      businessId: sampleBiz.id,
      ownerId: 'owner-1',
      slug: 'oho',
      eventType: 'generate',
      reviewStyle: 'voice_review',
      sentiment: 'positive',
      language: 'hinglish',
      selectedHighlights: ['voice-review', 'Rating: 5★', 'voice-gen-ms:2100', 'Paneer Shawarma'],
      createdAt: new Date(),
    },
    {
      id: 'ev-5',
      businessId: sampleBiz.id,
      ownerId: 'owner-1',
      slug: 'oho',
      eventType: 'copy_redirect',
      reviewStyle: 'voice_review',
      sentiment: 'positive',
      language: 'hinglish',
      selectedHighlights: ['voice-review', 'Rating: 5★', 'Paneer Shawarma'],
      createdAt: new Date(),
    },
  ];

  const insights = computeBusinessAnalyticsInsights(events, sampleBiz, events);
  assert.equal(insights.voiceMetrics.totalSessions, 1);
  assert.equal(insights.voiceMetrics.successfulRecordings, 1);
  assert.equal(insights.voiceMetrics.successfulTranscriptions, 1);
  assert.equal(insights.voiceMetrics.reviewsGenerated, 1);
  assert.equal(insights.voiceMetrics.reviewsCopiedAndLinksClicked, 1);
  assert.equal(insights.voiceMetrics.avgRecordingSec, 12);
  assert.equal(insights.voiceMetrics.avgGenerationMs, 2100);
  assert.equal(insights.voiceMetrics.p95GenerationMs, 2100);
  assert.ok(insights.topItems.some((item) => item.name === 'Paneer Shawarma'));
  assert.equal(
    insights.topItems.some((item) => item.name.toLowerCase().startsWith('voice-')),
    false,
    'System voice telemetry markers must never appear in top dishes',
  );
});

test('TC-VOICE-08: Flow mode helpers, Firestore rules, Portal selectors, and Voice UI components integrate cleanly', () => {
  assert.equal(sanitizeReviewFlowMode('voice_review'), 'voice_review');
  assert.equal(sanitizeReviewFlowModeForTier('voice_review', 'standard'), 'voice_review');

  const rules = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
  assert.ok(rules.includes("'voice_review'"));

  const flowSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/CustomerReviewFlow.tsx'),
    'utf8',
  );
  assert.ok(flowSrc.includes('VoiceReviewPage'));
  assert.ok(flowSrc.includes('Voice Review'));

  const voicePageSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/VoiceReviewPage.tsx'),
    'utf8',
  );
  assert.ok(voicePageSrc.includes('Share Your Experience'));
  assert.ok(voicePageSrc.includes('Tell us about your experience'));

  const previewSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/voice/GeneratedReviewPreview.tsx'),
    'utf8',
  );
  assert.ok(previewSrc.includes('Your Review Is Ready!'));
  assert.ok(previewSrc.includes('Continue to Google Reviews'));
});
