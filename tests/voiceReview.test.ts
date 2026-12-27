import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  BusinessContextService,
  detectSpokenLanguageFromText,
  EmotionDetectionService,
  ExperienceAnalysisService,
  SEOKeywordMatcher,
  SpeechToTextService,
  VoiceReviewGenerator,
} from '../api/_lib/voiceReviewService';
import {
  buildAndroidChromeIntentUrl,
  detectMobileMicEnvironment,
  inferLiveSpokenEmotion,
} from '../src/utils/voiceEmotionPure';
import { VadEngine } from '../src/utils/vadEngine';
import {
  buildPostGenerationThankYou,
  buildVoicePreparingConfirmation,
  buildVoiceWelcomeGreeting,
  detectLiveSpokenLanguage,
  selectStrictFemaleBrowserVoice,
  toPronounceableSpeechText,
} from '../src/utils/voiceSpeechResponse';
import { fetchPublicProfileViaServer, processGenerateReview } from '../api/_lib/apiCore';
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

test('TC-VOICE-08: Flow mode helpers, Firestore rules, Portal selectors, and Voice UI components enforce ₹4,000 tier & remove Dynamic Composer', () => {
  assert.equal(sanitizeReviewFlowMode('voice_review'), 'voice_review');
  assert.equal(sanitizeReviewFlowModeForTier('voice_review', 'standard'), 'ai_drafted_instant');
  assert.equal(sanitizeReviewFlowModeForTier('voice_review', 'standard_plus'), 'voice_review');
  assert.equal(sanitizeReviewFlowMode('dynamic_composer'), 'guided_questions');

  const rules = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
  assert.ok(rules.includes("'voice_review'"));
  assert.equal(rules.includes('dynamic_composer'), false);

  const flowSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/CustomerReviewFlow.tsx'),
    'utf8',
  );
  assert.ok(flowSrc.includes('VoiceReviewPage'));
  assert.ok(flowSrc.includes('Voice Review'));
  assert.equal(flowSrc.includes('DynamicReviewComposer'), false);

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
  assert.ok(previewSrc.includes('Copy &amp; Post Review') || previewSrc.includes('Copy & Post Review'));
});

test('TC-VOICE-09: Voice reviews rotate SEO cadence (not every review gets SEO keywords), detect vocal emotions, and auto-generate hands-free on silence', async () => {
  const prevGemini = process.env.GEMINI_API_KEY;
  const prevApiKey = process.env.API_KEY;
  process.env.GEMINI_API_KEY = '';
  process.env.API_KEY = '';
  BusinessContextService.clearForTest();
  SEOKeywordMatcher.resetCadenceForTest();

  try {
    // 1. SEO Cadence Rotation: consecutive positive reviews alternate between SEO-enriched and SEO-free ([1, 0, 1, 0, 2, 0])
    const budgets = Array.from({ length: 6 }, () =>
      SEOKeywordMatcher.nextVoiceSeoKeywordBudget('oho-cadence-biz', 'positive'),
    );
    assert.deepEqual(budgets, [1, 0, 1, 0, 2, 0]);
    assert.equal(
      SEOKeywordMatcher.nextVoiceSeoKeywordBudget('oho-cadence-biz', 'negative'),
      0,
      'Negative reviews must never force SEO keywords',
    );
    assert.equal(
      SEOKeywordMatcher.nextVoiceSeoKeywordBudget('oho-cadence-biz', 'mixed'),
      0,
      'Mixed reviews must never force SEO keywords',
    );

    // 2. Vocal + lexical emotion detection
    const excited = EmotionDetectionService.detectEmotion({
      transcript: 'Tried the paneer shawarma and taste was really good',
      sentiment: 'positive',
      acoustics: { energyLevel: 68, peakEnergy: 84, pitchVariance: 45, speakingPaceWpm: 155 },
      category: 'Fast Food & Street Food',
    });
    assert.equal(excited.primary, 'excited_delighted');
    assert.equal(excited.intensity, 'strong');
    assert.ok(excited.emojiHint);

    const calm = EmotionDetectionService.detectEmotion({
      transcript: 'Had paneer shawarma, taste was good and price was reasonable.',
      sentiment: 'positive',
      acoustics: { energyLevel: 24, peakEnergy: 38, pitchVariance: 14, speakingPaceWpm: 110 },
      category: 'Fast Food & Street Food',
    });
    assert.equal(calm.primary, 'calm_satisfied');

    const frustrated = EmotionDetectionService.detectEmotion({
      transcript: 'Order took way too long and the wrap was cold.',
      sentiment: 'negative',
      acoustics: { energyLevel: 64, peakEnergy: 80, pitchVariance: 42, speakingPaceWpm: 150 },
      category: 'Fast Food & Street Food',
    });
    assert.equal(frustrated.primary, 'disappointed_frustrated');
    assert.equal(frustrated.emojiHint, undefined);

    const clientLive = inferLiveSpokenEmotion({
      liveTranscript: 'Loved the paneer shawarma, ekdam mast taste!',
      energyLevel: 60,
      pitchVariance: 40,
    });
    assert.equal(clientLive.key, 'excited_delighted');

    // 3. End-to-end API verifies review #1 gets SEO keyword while review #2 has seoBudget=0 (no forced SEO tail)
    SEOKeywordMatcher.resetCadenceForTest();
    const payload = {
      businessId: 'oho-rotation-e2e',
      businessName: 'Oho Shawarma',
      category: 'Fast Food & Street Food',
      locality: 'Kamothe',
      city: 'Navi Mumbai',
      productsOffered: ['Paneer Shawarma'],
      seoKeywords: ['Best shawarma in Kamothe', 'Paneer shawarma in Kamothe'],
      language: 'en' as const,
      responses: [],
      style: 'short' as const,
    };

    const rev1 = await processGenerateReview({
      ...payload,
      visitorId: 'vis_a',
      mode: 'voice_review',
      voiceTranscript: 'Tried paneer shawarma, taste was good and staff was polite.',
      voiceAcoustics: { energyLevel: 65, peakEnergy: 82, pitchVariance: 44, speakingPaceWpm: 148 },
    });
    assert.equal(rev1.status, 200);
    assert.equal(rev1.data.seoBudget, 1);
    assert.equal(rev1.data.emotion, 'excited_delighted');
    assert.ok(((rev1.data.matchedKeywords as string[]) || []).length === 1);

    const rev2 = await processGenerateReview({
      ...payload,
      visitorId: 'vis_b',
      mode: 'voice_review',
      voiceTranscript: 'Tried paneer shawarma, taste was good and portion was decent.',
      voiceAcoustics: { energyLevel: 25, peakEnergy: 35, pitchVariance: 12, speakingPaceWpm: 108 },
    });
    assert.equal(rev2.status, 200);
    assert.equal(rev2.data.seoBudget, 0);
    assert.equal(rev2.data.emotion, 'calm_satisfied');
    assert.deepEqual(rev2.data.matchedKeywords, []);
    assert.equal(
      (rev2.data.review as string).toLowerCase().includes('kamothe'),
      false,
      'SEO-free cadence slot must omit unmentioned locality/SEO keyword',
    );

    // 4. Verify zero-click silence auto-stop & live emotion indicator in UI source
    const recorderSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/voice/AudioRecorder.tsx'),
      'utf8',
    );
    assert.ok(recorderSrc.includes('AUTO_SILENCE_STOP_MS'));
    assert.ok(recorderSrc.includes('autoStopOnSilence'));
    assert.ok(recorderSrc.includes('liveEmotion.label'));

    const pageSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/VoiceReviewPage.tsx'),
      'utf8',
    );
    assert.ok(pageSrc.includes('Zero-Click Voice Pipeline'));
    const loaderSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/voice/ReviewGenerationLoader.tsx'),
      'utf8',
    );
    assert.ok(loaderSrc.includes('Understanding your experience...'));
    assert.ok(loaderSrc.includes('Crafting your review...'));
  } finally {
    BusinessContextService.clearForTest();
    if (prevGemini === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevGemini;
    if (prevApiKey === undefined) delete process.env.API_KEY;
    else process.env.API_KEY = prevApiKey;
  }
});

test('TC-VOICE-10: Voice review rejects ₹3,000 Standard package with 403, enables microphone=(self) headers, Android mic prompt, and REST profile fallback', async () => {
  const deniedReview = await processGenerateReview({
    businessId: 'std-3000-biz',
    businessName: 'Standard Salon',
    category: 'Hair Salons',
    packageTier: 'standard',
    mode: 'voice_review',
    voiceTranscript: 'Haircut was really nice and fast.',
    language: 'en',
    responses: [],
  });
  assert.equal(deniedReview.status, 403);

  const deniedStt = await processGenerateReview({
    businessId: 'std-3000-biz',
    businessName: 'Standard Salon',
    category: 'Hair Salons',
    packageTier: 'standard',
    mode: 'voice_transcribe',
    voiceAudioBase64: Buffer.from('test').toString('base64'),
    voiceAudioMimeType: 'audio/webm',
    language: 'en',
    responses: [],
  });
  assert.equal(deniedStt.status, 403);

  const serverSrc = fs.readFileSync(path.resolve(process.cwd(), 'server.ts'), 'utf8');
  assert.ok(serverSrc.includes('microphone=(self)'));
  assert.equal(serverSrc.includes('microphone=()'), false);

  const vercelSrc = fs.readFileSync(path.resolve(process.cwd(), 'vercel.json'), 'utf8');
  assert.ok(vercelSrc.includes('microphone=(self)'));
  assert.equal(vercelSrc.includes('microphone=()'), false);

  const androidChrome = detectMobileMicEnvironment(
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126.0.0.0 Mobile Safari/537.36',
    true,
    'myreviewflow.in',
  );
  assert.equal(androidChrome.isAndroid, true);
  assert.equal(androidChrome.isInAppWebView, false);

  const androidWebView = detectMobileMicEnvironment(
    'Mozilla/5.0 (Linux; Android 13; SM-A536E Build/TP1A; wv) AppleWebKit/537.36 Version/4.0 Chrome/124.0.0.0 Mobile Safari/537.36',
    true,
    'myreviewflow.in',
  );
  assert.equal(androidWebView.isAndroid, true);
  assert.equal(androidWebView.isInAppWebView, true);
  assert.equal(
    buildAndroidChromeIntentUrl('https://myreviewflow.in/review/oho-shawarma?v=abc'),
    'intent://myreviewflow.in/review/oho-shawarma?v=abc#Intent;scheme=https;package=com.android.chrome;end',
  );

  const bizServiceSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/services/businessService.ts'),
    'utf8',
  );
  assert.ok(bizServiceSrc.includes('fetchPublicProfileViaRest'));
});

test('TC-VOICE-11: Reliable end-of-speech auto-generate and animated Google Paste Walkthrough Modal integration', () => {
  const recorderSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/voice/AudioRecorder.tsx'),
    'utf8',
  );
  assert.ok(recorderSrc.includes('AUTO_SILENCE_STOP_MS = 1400'));
  assert.ok(recorderSrc.includes('voiceAvg'));
  assert.ok(recorderSrc.includes('pauseDetected'));
  assert.ok(recorderSrc.includes('Live Transcript'));
  assert.equal(recorderSrc.includes('Finished speaking'), false);
  assert.ok(recorderSrc.includes('onspeechend'));

  const modalSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/GooglePasteGuideModal.tsx'),
    'utf8',
  );
  assert.ok(modalSrc.includes('GooglePasteGuideModal'));
  assert.ok(modalSrc.includes('2. Hold → Paste'));
  assert.ok(modalSrc.includes('Please Paste Your Review on Google'));
  assert.ok(modalSrc.includes('Open Google & Paste Review'));

  const voicePreviewSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/voice/GeneratedReviewPreview.tsx'),
    'utf8',
  );
  assert.ok(voicePreviewSrc.includes('Your Review Is Ready!'));
  assert.ok(voicePreviewSrc.includes('Copy &amp; Post Review') || voicePreviewSrc.includes('Copy & Post Review'));
  assert.ok(voicePreviewSrc.includes('Regenerate'));
  assert.ok(voicePreviewSrc.includes('Edit'));

  const flowSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/CustomerReviewFlow.tsx'),
    'utf8',
  );
  assert.ok(flowSrc.includes('GooglePasteGuideModal'));
  assert.ok(flowSrc.includes('setPasteGuideModal'));
  assert.ok(flowSrc.includes('Watch How to Paste'));
});

test('TC-VOICE-12: Adaptive VadEngine DSP silence auto-stop & strict female voice selection', () => {
  const makeFreq = (speechBinLevel: number, rumbleLevel = 0) => {
    const arr = new Uint8Array(256);
    for (let i = 0; i <= 2; i += 1) arr[i] = rumbleLevel;
    for (let i = 3; i <= 40; i += 1) arr[i] = speechBinLevel;
    return arr;
  };
  const makeTime = (amplitude: number) => {
    const arr = new Uint8Array(512);
    for (let i = 0; i < arr.length; i += 1) {
      arr[i] = i % 2 === 0 ? 128 + amplitude : 128 - amplitude;
    }
    return arr;
  };

  const vad = new VadEngine({ silenceTimeoutMs: 1700 });
  vad.reset(0);

  // Calibrate noise floor over initial 400ms with low ambient chatter
  for (let t = 50; t <= 400; t += 50) {
    const r = vad.processFrame({
      frequencyData: makeFreq(14, 30),
      timeDomainData: makeTime(2),
      sampleRate: 48000,
      nowMs: t,
    });
    assert.equal(r.shouldAutoStop, false);
  }

  // Simulate customer speaking meaningfully for 600ms (12 frames)
  for (let t = 450; t <= 1050; t += 50) {
    const r = vad.processFrame({
      frequencyData: makeFreq(115, 10),
      timeDomainData: makeTime(32),
      sampleRate: 48000,
      nowMs: t,
    });
    assert.equal(r.shouldAutoStop, false);
  }

  // Brief 800ms pause (customer thinking) -> must NOT stop yet
  for (let t = 1100; t <= 1850; t += 50) {
    const r = vad.processFrame({
      frequencyData: makeFreq(10, 8),
      timeDomainData: makeTime(1),
      sampleRate: 48000,
      nowMs: t,
    });
    assert.equal(r.shouldAutoStop, false);
  }

  // Customer resumes speaking -> resets silence timer cleanly!
  for (let t = 1900; t <= 2200; t += 50) {
    const r = vad.processFrame({
      frequencyData: makeFreq(110, 10),
      timeDomainData: makeTime(28),
      sampleRate: 48000,
      nowMs: t,
    });
    assert.equal(r.shouldAutoStop, false);
  }

  // Continuous silence > hangover (300ms) + 1700ms -> shouldAutoStop becomes true!
  let autoStoppedAt: number | null = null;
  for (let t = 2250; t <= 4600; t += 50) {
    const r = vad.processFrame({
      frequencyData: makeFreq(8, 5),
      timeDomainData: makeTime(1),
      sampleRate: 48000,
      nowMs: t,
    });
    if (r.shouldAutoStop) {
      autoStoppedAt = t;
      break;
    }
  }
  assert.ok(autoStoppedAt !== null && autoStoppedAt >= 3900);

  // Strict female voice preference excludes male Rishi/Daniel defaults
  const iosMixedVoices = [
    { name: 'Rishi', lang: 'en-IN' },
    { name: 'Daniel', lang: 'en-GB' },
    { name: 'Samantha', lang: 'en-US' },
    { name: 'Lekha', lang: 'hi-IN' },
    { name: 'Veena', lang: 'en-IN' },
  ];
  const enPick = selectStrictFemaleBrowserVoice(iosMixedVoices, 'en');
  assert.equal(enPick?.name, 'Veena');
  const hiPick = selectStrictFemaleBrowserVoice(iosMixedVoices, 'hi');
  assert.equal(hiPick?.name, 'Lekha');
  const hinglishPick = selectStrictFemaleBrowserVoice(iosMixedVoices, 'hinglish');
  assert.equal(hinglishPick?.name, 'Lekha');

  assert.ok(
    buildVoiceWelcomeGreeting('en', 'Cream Cafe').startsWith('Thank you for visiting Cream Cafe!')
  );
  assert.ok(
    buildVoiceWelcomeGreeting('hinglish', 'Cream Cafe').startsWith('Thank you for visiting Cream Cafe!')
  );
  assert.ok(buildVoiceWelcomeGreeting('hi', 'Cream Cafe').includes('Cream Cafe'));
  assert.ok(
    toPronounceableSpeechText(
      buildVoiceWelcomeGreeting('hinglish', 'Cream Cafe'),
      'hinglish'
    ).includes('थैंक यू')
  );
  assert.ok(buildVoicePreparingConfirmation('en').includes('preparing your review'));
});

test('TC-VOICE-13: QR public profile fetch races same-origin proxy, REST, and SDK with server endpoint & cache fallback', async () => {
  const emptyRes = await fetchPublicProfileViaServer('x');
  assert.equal(emptyRes.ok, true);
  assert.equal(emptyRes.status, 'not_found');

  const healthApiSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'api/health.ts'),
    'utf8',
  );
  assert.ok(healthApiSrc.includes('publicSlug'));
  assert.ok(healthApiSrc.includes('fetchPublicProfileViaServer'));

  const bizServiceSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/services/businessService.ts'),
    'utf8',
  );
  assert.ok(bizServiceSrc.includes('fetchPublicProfileViaSameOriginProxy'));
  assert.ok(bizServiceSrc.includes('fetchPublicProfileViaRest'));
  assert.ok(bizServiceSrc.includes('readCachedPublicProfile'));
});

test('TC-VOICE-14: VadEngine expires external speech hint cleanly, rejects brief transients, and verifies post-gen thank-you phrase', () => {
  const makeFreq = (speechBinLevel: number) => {
    const arr = new Uint8Array(256);
    for (let i = 3; i <= 40; i += 1) arr[i] = speechBinLevel;
    return arr;
  };
  const makeTime = (amplitude: number) => {
    const arr = new Uint8Array(512);
    for (let i = 0; i < arr.length; i += 1) {
      arr[i] = i % 2 === 0 ? 128 + amplitude : 128 - amplitude;
    }
    return arr;
  };

  const vad = new VadEngine({ silenceTimeoutMs: 1700 });
  vad.reset(0);

  // Calibrate ambient noise floor
  for (let t = 50; t <= 400; t += 50) {
    vad.processFrame({
      frequencyData: makeFreq(12),
      timeDomainData: makeTime(2),
      sampleRate: 48000,
      nowMs: t,
    });
  }

  // Two brief clink frames (< 4 frames) must NOT trigger speech onset
  for (const t of [450, 500]) {
    const r = vad.processFrame({
      frequencyData: makeFreq(140),
      timeDomainData: makeTime(40),
      sampleRate: 48000,
      nowMs: t,
    });
    assert.equal(r.isSpeechFrame, false);
  }

  // Notify external speech recognition at t=600 -> must NOT lock VAD open past 420ms TTL + hangover + silenceTimeoutMs
  vad.notifyExternalSpeechActivity(600, 12);
  let stoppedAfterExpiry: number | null = null;
  for (let t = 650; t <= 3500; t += 50) {
    const r = vad.processFrame({
      frequencyData: makeFreq(8),
      timeDomainData: makeTime(1),
      sampleRate: 48000,
      nowMs: t,
    });
    if (r.shouldAutoStop) {
      stoppedAfterExpiry = t;
      break;
    }
  }
  assert.ok(stoppedAfterExpiry !== null && stoppedAfterExpiry >= 2300 && stoppedAfterExpiry <= 3200);
  assert.equal(
    buildPostGenerationThankYou('en'),
    'Thank you! Please copy and post your review on Google.',
  );
});

test('TC-VOICE-15: Auto language detection across EN/HI/MR/Hinglish, single-pass audio fallback, and immediate-speech VAD calibration', async () => {
  assert.equal(detectSpokenLanguageFromText('Coffee and pastries were super fresh!'), 'en');
  assert.equal(detectSpokenLanguageFromText('यहाँ की कॉफी बहुत अच्छी थी और स्टाफ भी अच्छा है।'), 'hi');
  assert.equal(detectSpokenLanguageFromText('इथली सर्व्हिस खूप छान आहे आणि कॉफी मस्त होती.'), 'mr');
  assert.equal(detectSpokenLanguageFromText('Yahan ki coffee bahut mast thi aur staff bhi accha tha'), 'hinglish');

  assert.equal(detectLiveSpokenLanguage('Yahan ka cold coffee bahut accha laga'), 'hinglish');
  assert.equal(detectLiveSpokenLanguage('खूप छान अनुभव होता'), 'mr');

  // Immediate talking during initial 200ms must not push noiseFloor high enough to block detection
  const makeFreq = (speechBinLevel: number) => {
    const arr = new Uint8Array(256);
    for (let i = 3; i <= 40; i += 1) arr[i] = speechBinLevel;
    return arr;
  };
  const makeTime = (amplitude: number) => {
    const arr = new Uint8Array(512);
    for (let i = 0; i < arr.length; i += 1) {
      arr[i] = i % 2 === 0 ? 128 + amplitude : 128 - amplitude;
    }
    return arr;
  };
  const immediateVad = new VadEngine();
  immediateVad.reset(0);
  for (let t = 40; t <= 400; t += 40) {
    immediateVad.processFrame({
      frequencyData: makeFreq(125),
      timeDomainData: makeTime(34),
      sampleRate: 48000,
      nowMs: t,
    });
  }
  let stoppedSoon = false;
  for (let t = 440; t <= 2400; t += 40) {
    const res = immediateVad.processFrame({
      frequencyData: makeFreq(8),
      timeDomainData: makeTime(1),
      sampleRate: 48000,
      nowMs: t,
    });
    if (res.shouldAutoStop) {
      stoppedSoon = true;
      break;
    }
  }
  assert.equal(stoppedSoon, true);

  const prevGemini = process.env.GEMINI_API_KEY;
  const prevApiKey = process.env.API_KEY;
  process.env.GEMINI_API_KEY = '';
  process.env.API_KEY = '';
  BusinessContextService.clearForTest();

  try {
    const autoRes = await processGenerateReview({
      businessId: 'auto-lang-cafe',
      businessName: 'Cream Cafe',
      category: 'Cafes & Coffee Shops',
      packageTier: 'standard_plus',
      mode: 'voice_review',
      language: 'en',
      autoDetectLanguage: true,
      allowedLanguages: ['en', 'hi', 'mr', 'hinglish'],
      voiceTranscript: 'Yahan ka cappuccino bahut mast tha aur staff bahut friendly tha',
      responses: [],
      style: 'short',
    });
    assert.equal(autoRes.status, 200);
    assert.equal(autoRes.data.detectedLanguage, 'hinglish');
    assert.equal(autoRes.data.language, 'hinglish');

    const singlePassRes = await processGenerateReview({
      businessId: 'auto-lang-cafe',
      businessName: 'Cream Cafe',
      category: 'Cafes & Coffee Shops',
      packageTier: 'standard_plus',
      mode: 'voice_audio_to_review',
      language: 'en',
      allowedLanguages: ['en', 'hi', 'mr', 'hinglish'],
      voiceTranscript: 'कॉफी बहुत बढ़िया थी और माहौल शांत था।',
      responses: [],
      style: 'short',
    });
    assert.equal(singlePassRes.status, 200);
    assert.equal(singlePassRes.data.detectedLanguage, 'hi');

    const translateOfflineRes = await processGenerateReview({
      businessId: 'auto-lang-cafe',
      businessName: 'Cream Cafe',
      category: 'Cafes & Coffee Shops',
      packageTier: 'standard_plus',
      mode: 'translate_review',
      language: 'mr',
      reviewTextToTranslate: 'Loved the cappuccino at Cream Cafe!',
      responses: [],
      style: 'short',
    });
    assert.equal(translateOfflineRes.status, 200);
    assert.equal(translateOfflineRes.data.language, 'mr');
  } finally {
    BusinessContextService.clearForTest();
    if (prevGemini === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevGemini;
    if (prevApiKey === undefined) delete process.env.API_KEY;
    else process.env.API_KEY = prevApiKey;
  }
});

test('TC-VOICE-16: VadEngine auto-stops cleanly under constant background noise (cafe/AC/crowd) and after mid-session noise elevation', () => {
  const makeFreq = (speechBinLevel: number) => {
    const arr = new Uint8Array(256);
    for (let i = 3; i <= 40; i += 1) arr[i] = speechBinLevel;
    return arr;
  };
  const makeTime = (amplitude: number) => {
    const arr = new Uint8Array(512);
    for (let i = 0; i < arr.length; i += 1) {
      arr[i] = i % 2 === 0 ? 128 + amplitude : 128 - amplitude;
    }
    return arr;
  };

  // Scenario A: Constant loud café/fan ambient noise (level 42 / amp 10 — previously bypassed noiseFloor!)
  const vad = new VadEngine({ silenceTimeoutMs: 1400 });
  vad.reset(0);

  for (let t = 50; t <= 350; t += 50) {
    vad.processFrame({
      frequencyData: makeFreq(42),
      timeDomainData: makeTime(10),
      sampleRate: 48000,
      nowMs: t,
    });
  }

  // User speaks clearly above the background noise for 600ms
  for (let t = 400; t <= 1000; t += 50) {
    const r = vad.processFrame({
      frequencyData: makeFreq(155),
      timeDomainData: makeTime(38),
      sampleRate: 48000,
      nowMs: t,
    });
    assert.equal(r.shouldAutoStop, false);
  }

  // User stops speaking while the exact same steady noisy background (42 / 10) continues
  let stoppedUnderNoise = false;
  for (let t = 1050; t <= 3500; t += 50) {
    const r = vad.processFrame({
      frequencyData: makeFreq(42),
      timeDomainData: makeTime(10),
      sampleRate: 48000,
      nowMs: t,
    });
    if (r.shouldAutoStop) {
      stoppedUnderNoise = true;
      break;
    }
  }
  assert.equal(stoppedUnderNoise, true, 'VAD must auto-stop when user stops talking even under steady background noise');

  // Scenario B: Noise jumps up flatly mid-session right after speech ends
  const vadB = new VadEngine({ silenceTimeoutMs: 1400 });
  vadB.reset(0);
  for (let t = 50; t <= 300; t += 50) {
    vadB.processFrame({
      frequencyData: makeFreq(10),
      timeDomainData: makeTime(2),
      sampleRate: 48000,
      nowMs: t,
    });
  }
  for (let t = 350; t <= 900; t += 50) {
    vadB.processFrame({
      frequencyData: makeFreq(130),
      timeDomainData: makeTime(34),
      sampleRate: 48000,
      nowMs: t,
    });
  }
  let stoppedAfterNoiseJump = false;
  for (let t = 950; t <= 6200; t += 50) {
    const r = vadB.processFrame({
      frequencyData: makeFreq(55),
      timeDomainData: makeTime(13),
      sampleRate: 48000,
      nowMs: t,
    });
    if (r.shouldAutoStop) {
      stoppedAfterNoiseJump = true;
      break;
    }
  }
  assert.equal(stoppedAfterNoiseJump, true, 'VAD must adapt floor upward and auto-stop when flat elevated noise persists');
});

