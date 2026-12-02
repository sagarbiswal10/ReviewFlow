import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatConsentedDatasetAsJsonl,
  validateReviewQuality,
} from '../api/_lib/reviewQualityCore.ts';
import { createCategoryQuestions } from '../src/data/categoryPresets.ts';
import { BUSINESS_CATEGORIES } from '../src/types.ts';

import fs from 'node:fs';
import path from 'node:path';

test('TC-QUAL-01: Hinglish accepts pure Roman Hindi and rejects Devanagari or English vocabulary', () => {
  const goodRomanHindi = validateReviewQuality({
    reviewText:
      'Khana bahut accha tha aur sewa bhi jaldi mil gayi. Wahan ka mahaul theek-thaak tha lekin kul milakar anubhav accha raha. Dobara zaroor aayenge.',
    language: 'hinglish',
    businessName: 'Spice Villa',
    category: 'Restaurants',
    responses: [
      { question: 'Food', answers: ['Good'] },
      { question: 'Service', answers: ['Quick'] },
      { question: 'Ambience', answers: ['Average'] },
      { question: 'Return visit', answers: ['Yes'] },
    ],
  });
  assert.equal(goodRomanHindi.passed, true);
  assert.equal(goodRomanHindi.scriptCompliant, true);
  assert.ok(goodRomanHindi.score >= 85);

  const mixedEnglishInRomanHindi = validateReviewQuality({
    reviewText:
      'Andar aane ka kaam check-in se easily ho gaya aur staff ne help ki. Overall stay accha raha.',
    language: 'hinglish',
    businessName: 'Hotel Surya',
    category: 'Hotels',
    responses: [{ question: 'Check-in', answers: ['Smooth'] }],
  });
  assert.equal(mixedEnglishInRomanHindi.passed, false);
  assert.equal(mixedEnglishInRomanHindi.scriptCompliant, false);
  assert.ok(mixedEnglishInRomanHindi.issues.some((i) => i.type === 'script_mismatch'));

  const devanagariInHinglish = validateReviewQuality({
    reviewText: 'Khana अच्छा था aur sewa भी jaldi थी।',
    language: 'hinglish',
    businessName: 'Spice Villa',
    category: 'Restaurants',
    responses: [{ question: 'Food', answers: ['Good'] }],
  });
  assert.equal(devanagariInHinglish.passed, false);
  assert.equal(devanagariInHinglish.scriptCompliant, false);
  assert.ok(devanagariInHinglish.issues.some((i) => i.type === 'script_mismatch'));

  const pureEnglishAsHinglish = validateReviewQuality({
    reviewText: 'The food was very fresh and our waiter delivered everything quickly.',
    language: 'hinglish',
    businessName: 'Spice Villa',
    category: 'Restaurants',
    responses: [{ question: 'Food', answers: ['Good'] }],
  });
  assert.equal(pureEnglishAsHinglish.scriptCompliant, false);
});

test('TC-QUAL-02: Hindi and Marathi validate Devanagari compliance and reject Roman-only drafts', () => {
  const validHi = validateReviewQuality({
    reviewText: 'यहाँ का खाना काफी अच्छा था और स्टाफ भी बहुत अच्छा था। बस सर्विस में थोड़ा समय लगा।',
    language: 'hi',
    businessName: 'Spice Villa',
    category: 'Restaurants',
    responses: [{ question: 'Food', answers: ['Good'] }],
  });
  assert.equal(validHi.scriptCompliant, true);
  assert.equal(validHi.passed, true);

  const romanInsteadOfMr = validateReviewQuality({
    reviewText: 'The doctor explained everything clearly and clinic was clean.',
    language: 'mr',
    businessName: 'CarePlus Clinic',
    category: 'Healthcare',
    responses: [{ question: 'Care', answers: ['Good'] }],
  });
  assert.equal(romanInsteadOfMr.scriptCompliant, false);
  assert.equal(romanInsteadOfMr.passed, false);
});

test('TC-QUAL-03: Detects invented pricing, unmentioned dishes/services, and AI cliches', () => {
  const invented = validateReviewQuality({
    reviewText:
      'Had an amazing experience here. The biryani was great and parking was super convenient for just ₹350.',
    language: 'en',
    businessName: 'Urban Cafe',
    category: 'Restaurants',
    responses: [
      { question: 'What did you have?', answers: ['Drinks & Coffee'] },
      { question: 'Food', answers: ['Good'] },
    ],
  });
  assert.equal(invented.passed, false);
  assert.ok(invented.inventedClaimCount >= 2);
  assert.ok(invented.clicheCount >= 1);
});

test('TC-QUAL-04: Detects contradictions against return-visit answer and mixed feedback', () => {
  const contradictedReturn = validateReviewQuality({
    reviewText: 'Food was good and service was slow. Will definitely come back soon!',
    language: 'en',
    businessName: 'Urban Cafe',
    category: 'Restaurants',
    responses: [
      { question: 'Food', answers: ['Good'] },
      { question: 'Service', answers: ['Service Was Slightly Slow'] },
      { question: 'Would you visit again?', answers: ['No'] },
    ],
  });
  assert.equal(contradictedReturn.passed, false);
  assert.ok(contradictedReturn.contradictionCount >= 1);

  const glossedOverMixed = validateReviewQuality({
    reviewText: 'Everything was perfect with zero flaws at this place.',
    language: 'en',
    businessName: 'Urban Cafe',
    category: 'Restaurants',
    responses: [
      { question: 'Food', answers: ['Good'] },
      { question: 'Service', answers: ['Service Was Slightly Slow'] },
    ],
  });
  assert.equal(glossedOverMixed.passed, false);
  assert.ok(glossedOverMixed.contradictionCount >= 1);
});

test('TC-QUAL-05: Detects repeated content within a draft and across previousDrafts', () => {
  const repeated = validateReviewQuality({
    reviewText:
      'The food tasted fresh and good. The food tasted fresh and good overall during our dinner.',
    language: 'en',
    businessName: 'Urban Cafe',
    category: 'Restaurants',
    responses: [{ question: 'Food', answers: ['Good'] }],
    previousDrafts: [
      'The food tasted fresh and good overall during our dinner visit.',
    ],
  });
  assert.ok(repeated.repetitionCount >= 1);
  assert.ok(repeated.issues.some((i) => i.type === 'repetition'));
});

test('TC-QUAL-06: Phase 5 JSONL export produces valid Gemini fine-tuning lines', () => {
  const jsonl = formatConsentedDatasetAsJsonl([
    {
      language: 'hinglish',
      category: 'Restaurants',
      responsesSummary: 'Food: Good | Service: Quick | Ambience: Average | Return visit: Yes',
      finalReview:
        'Food accha tha aur service bhi kaafi quick thi. Ambience okay tha, but overall experience acha raha. Dobara visit karna pasand karunga.',
    },
  ]);
  const lines = jsonl.split('\n').filter(Boolean);
  assert.equal(lines.length, 1);
  const parsed = JSON.parse(lines[0]) as {
    contents: Array<{ role: string; parts: Array<{ text: string }> }>;
  };
  assert.equal(parsed.contents[0].role, 'user');
  assert.equal(parsed.contents[1].role, 'model');
  assert.ok(parsed.contents[1].parts[0].text.includes('Food accha tha'));
});

test('TC-QUAL-07: Phase 2 category presets include experience & return-visit anchors across all categories', () => {
  for (const cat of BUSINESS_CATEGORIES) {
    const qs = createCategoryQuestions(cat);
    assert.ok(qs.length >= 4, `Expected >= 4 questions for ${cat}`);
    assert.ok(qs.some((q) => q.id === 'q-experience'), `Expected q-experience for ${cat}`);
    assert.ok(qs.some((q) => q.id === 'q-return'), `Expected q-return for ${cat}`);
  }
});

test('TC-QUAL-08: Flags stiff corporate vocabulary, promotional fluff, hashtags, emojis, and titles in Hinglish', () => {
  const stiffReport = validateReviewQuality({
    reviewText:
      'Review: The cuisine was exquisite and personnel hospitality was an epitome of excellence! #foodie 😍',
    language: 'hinglish',
    businessName: 'Spice Garden',
    category: 'Restaurants',
    responses: [{ question: 'Food', answers: ['Good'] }],
  });
  assert.ok(stiffReport.clicheCount >= 2);
  assert.ok(stiffReport.issues.some((i) => i.type === 'formatting_violation'));
  assert.equal(stiffReport.passed, false);

  const naturalMixed = validateReviewQuality({
    reviewText:
      'Thoda intezar karna pada lekin khana kaafi accha tha aur wahan ke logon ka bartaav accha laga.',
    language: 'hinglish',
    businessName: 'Spice Garden',
    category: 'Restaurants',
    responses: [
      { question: 'Food', answers: ['Good'] },
      { question: 'Wait time', answers: ['Wait Was Slightly Long'] },
    ],
  });
  assert.equal(naturalMixed.passed, true);
  assert.equal(naturalMixed.clicheCount, 0);
});

test('TC-QUAL-09: Rejects inflating Average feedback into excellent and allows requested user emojis', () => {
  const inflatedReport = validateReviewQuality({
    reviewText: 'Food kaafi accha tha aur ambience was excellent and outstanding!',
    language: 'hinglish',
    businessName: 'Spice Garden',
    category: 'Restaurants',
    responses: [
      { question: 'Food', answers: ['Good'] },
      { question: 'Ambience', answers: ['Average'] },
    ],
  });
  assert.equal(inflatedReport.passed, false);
  assert.ok(inflatedReport.contradictionCount >= 1);

  const humanClaimReport = validateReviewQuality({
    reviewText: 'As a human-written review, food accha tha aur service quick thi.',
    language: 'hinglish',
    businessName: 'Spice Garden',
    category: 'Restaurants',
    responses: [{ question: 'Food', answers: ['Good'] }],
  });
  assert.equal(humanClaimReport.passed, false);
  assert.ok(humanClaimReport.issues.some((i) => i.type === 'formatting_violation'));
});

test('TC-QUAL-10: Hinglish V2 detects excessive punctuation, choppy robotic checklist flow, and stiff vocabulary', () => {
  const choppyRobotic = validateReviewQuality({
    reviewText: 'Food was good. Service was good. Ambience was average. Overall experience was satisfactory!!',
    language: 'hinglish',
    businessName: 'Urban Kitchen',
    category: 'Restaurants',
    responses: [
      { question: 'Food', answers: ['Good'] },
      { question: 'Service', answers: ['Good'] },
      { question: 'Ambience', answers: ['Average'] },
    ],
  });
  assert.ok(choppyRobotic.clicheCount >= 2);
  assert.ok(choppyRobotic.issues.some((i) => i.type === 'formatting_violation'));
  assert.equal(choppyRobotic.passed, false);
});

test('TC-QUAL-11: Roman Hindi validates universal categories without English vocabulary', () => {
  const hotelRomanHindi = validateReviewQuality({
    reviewText:
      'Andar aane ka kaam aasani se ho gaya tha aur madad bhi mil gayi. Lekin baaki logon ka bartaav accha nahi laga. Sach kahun toh poora anubhav kuch khaas nahi raha.',
    language: 'hinglish',
    businessName: 'Surya Palace',
    category: 'Hotels',
    responses: [
      { question: 'Check-in', answers: ['Smooth'] },
      { question: 'Concierge', answers: ['Helpful'] },
      { question: 'Other staff', answers: ['Poor'] },
    ],
  });
  assert.equal(hotelRomanHindi.passed, true);
  assert.equal(hotelRomanHindi.scriptCompliant, true);
  assert.equal(hotelRomanHindi.clicheCount, 0);
});

test('TC-QUAL-12: CustomerReviewFlow removes Hinglish sub-label, starts QR visits at Step 1, allows Back to Questions, and caps generations at 5', () => {
  const flowSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/CustomerReviewFlow.tsx'),
    'utf-8',
  );
  assert.equal(flowSource.includes('Roman Hindi+Eng'), false);
  assert.ok(flowSource.includes("useState<FlowStep>('feedback')"));
  assert.ok(flowSource.includes('Back to Questions'));
  assert.ok(flowSource.includes('MAX_USER_REVIEW_GENERATIONS = 5'));
});

test('TC-QUAL-13: Owner Name Intelligence blocks fabricated owner mentions unless customer named them', () => {
  const fabricatedOwner = validateReviewQuality({
    reviewText:
      'Had a great haircut at ABC Tattoo Studio. Rahul personally guided me through the custom tattoo design cleanly.',
    language: 'en',
    businessName: 'ABC Tattoo Studio',
    ownerName: 'Rahul',
    category: 'Other Businesses',
    responses: [{ question: 'Experience', answers: ['Great'] }],
    additionalComments: 'Clean studio and neat finish.',
  });
  assert.ok((fabricatedOwner.ownerHallucinationCount ?? 0) >= 1);
  assert.equal(fabricatedOwner.passed, false);

  const genuineOwnerMention = validateReviewQuality({
    reviewText:
      'Visited ABC Tattoo Studio for a custom piece and Rahul personally walked me through the placement and aftercare.',
    language: 'en',
    businessName: 'ABC Tattoo Studio',
    ownerName: 'Rahul',
    category: 'Other Businesses',
    responses: [{ question: 'Experience', answers: ['Great'] }],
    additionalComments: 'Rahul personally helped me finalize the custom tattoo sketch.',
  });
  assert.equal(genuineOwnerMention.ownerHallucinationCount, 0);
  assert.equal(genuineOwnerMention.passed, true);
});

test('TC-QUAL-14: Zero-Copying validation rejects verbatim phrase reuse from referenceReviews and passes original writing', () => {
  const referenceReviews = [
    'The salon is super clean, peaceful atmosphere, and the stylists take time to understand what haircut suits your face.',
  ];
  const copiedDraft = validateReviewQuality({
    reviewText:
      'Really liked the visit because the stylists take time to understand what haircut suits your face properly.',
    language: 'en',
    businessName: 'Enrich Salon',
    category: 'Hair Salons',
    responses: [{ question: 'Experience', answers: ['Great'] }],
    referenceReviews,
  });
  assert.ok((copiedDraft.copiedReferenceCount ?? 0) >= 1);
  assert.equal(copiedDraft.originalityPassed, false);
  assert.equal(copiedDraft.passed, false);

  const originalDraft = validateReviewQuality({
    reviewText:
      'My appointment at Enrich Salon went smoothly. The staff listened carefully to my styling preferences and kept the station neat.',
    language: 'en',
    businessName: 'Enrich Salon',
    category: 'Hair Salons',
    responses: [{ question: 'Experience', answers: ['Great'] }],
    referenceReviews,
  });
  assert.equal(originalDraft.copiedReferenceCount, 0);
  assert.equal(originalDraft.originalityPassed, true);
  assert.equal(originalDraft.passed, true);
});

test('TC-QUAL-15: Rejects unsupported SEO superlative claims such as best, top-rated, number one, or most popular', () => {
  const hypedDraft = validateReviewQuality({
    reviewText:
      'This is the best tattoo studio and top-rated salon in Andheri West with great service.',
    language: 'en',
    businessName: 'ABC Tattoo Studio',
    category: 'Hair Salons',
    responses: [{ question: 'Service', answers: ['Great'] }],
  });
  assert.ok(hypedDraft.inventedClaimCount >= 1);
  assert.ok(hypedDraft.issues.some((i) => i.type === 'invented_claim'));
  assert.equal(hypedDraft.passed, false);
});

test('TC-QUAL-16: Master prompt blocks robotic corporate phrases and produces varied human conversational ready drafts', async () => {
  const { selectContextualReadyDrafts } = await import('../api/_lib/reviewTemplateBank.ts');

  const robotic = validateReviewQuality({
    reviewText:
      'Well-organized process from start to finish. Calm and well-coordinated, I appreciated the clear guidance regarding Hair coloring Sector 19.',
    language: 'en',
    businessName: 'Studio19',
    category: 'Hair Salons',
    responses: [{ question: 'Experience', answers: ['Great'] }],
  });
  assert.ok(robotic.clicheCount >= 2);
  assert.equal(robotic.passed, false);

  const drafts = selectContextualReadyDrafts({
    businessName: 'Studio19',
    category: 'Hair Salons',
    ownerName: 'Shabana Maam',
    locality: 'Sector 19',
    city: 'Navi Mumbai',
    servicesOffered: ['Haircut', 'Hair colouring', 'Keratin treatment'],
    seoKeywords: ['Haircut and styling Mansarovar', 'Hair coloring Sector 19', 'Keratin treatment Kamothe'],
    language: 'en',
    count: 5,
    seed: 1,
  });
  assert.equal(drafts.length, 5);
  const banned = /well-organized process|from start to finish|well-coordinated|overseen smoothly|clear guidance regarding|stood out nicely|overall pace felt|upkeep looked neglected/i;
  for (const d of drafts) {
    assert.equal(banned.test(d), false, `Found robotic AI phrase in: ${d}`);
  }
  // Openings across positive drafts must vary
  const openWords = drafts.slice(0, 3).map((d) => d.split(/\s+/).slice(0, 2).join(' ').toLowerCase());
  assert.equal(new Set(openWords).size, 3, `Expected 3 distinct openings, got: ${openWords.join(', ')}`);
});

test('TC-QUAL-17: SEO keywords normalize bare "<Service> <Area>" tags grammatically and avoid awkward "for <place>" phrasing', async () => {
  const { buildContextualSeoSuggestions } = await import('../src/utils/seoKeywordEngine.ts');
  const { selectContextualReadyDrafts } = await import('../api/_lib/reviewTemplateBank.ts');

  const generated = buildContextualSeoSuggestions({
    businessName: 'Studio19',
    category: 'Hair Salon',
    locality: 'Sector 19',
    address: 'Plot 12, Sector 19, Kamothe, Navi Mumbai',
    city: 'Navi Mumbai',
    servicesOffered: ['Hair coloring', 'Haircut and styling', 'Keratin treatment'],
  });

  const enSeo = generated.en ?? [];
  assert.equal(enSeo.includes('Studio19'), false, 'Bare business name must not pollute EN SEO keywords');
  assert.equal(enSeo.some((k) => /sector 19/i.test(k)), false, 'Sector 19 must never appear in EN SEO keywords');
  assert.ok(
    enSeo.includes('hair coloring in Kamothe'),
    `Expected neighborhood SEO phrase, got: ${enSeo.join(', ')}`,
  );
  assert.ok(enSeo.includes('haircut and styling in Kamothe'));

  for (const seed of [1, 2, 3, 4]) {
    const drafts = selectContextualReadyDrafts({
      businessName: 'Studio19',
      category: 'Hair Salon',
      locality: 'Sector 19',
      address: 'Plot 12, Sector 19, Kamothe, Navi Mumbai',
      city: 'Navi Mumbai',
      ownerName: 'Shabana Maam',
      servicesOffered: ['Hair coloring', 'Haircut and styling', 'Keratin treatment', 'Men grooming'],
      seoKeywords: [
        'Studio19',
        'Hair coloring Sector 19',
        'Haircut and styling Sector 19',
        'Keratin treatment Kamothe',
        'Men grooming in Kamothe',
      ],
      language: 'en',
      seed,
    });
    const positiveJoined = drafts.slice(0, 3).join(' ');
    assert.equal(
      /Sector 19|Hair coloring Sector 19|Haircut and styling Sector 19|Keratin treatment Kamothe|Got .* done here|for Studio19|at Studio19 near/i.test(
        positiveJoined,
      ),
      false,
      `Seed ${seed} leaked sector/ungrammatical string:\n${positiveJoined}`,
    );
    assert.ok(
      /hair coloring in Kamothe|haircut and styling in Kamothe|keratin treatment in Kamothe|men grooming in Kamothe/.test(
        positiveJoined,
      ),
      `Seed ${seed} should include normalized neighborhood SEO phrase`,
    );
  }

  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const placeDrafts = selectContextualReadyDrafts({
      businessName: 'Studio19',
      category: 'Hair Salon',
      locality: 'Sector 19',
      address: 'Plot 12, Sector 19, Kamothe, Navi Mumbai',
      city: 'Navi Mumbai',
      servicesOffered: ['Haircut and styling'],
      seoKeywords: ['hair salon in Sector 19'],
      language: 'en',
      seed,
    });
    for (const d of placeDrafts.slice(0, 3)) {
      assert.equal(
        /sector 19|\bfor hair salon in |\bStopped by \(hair salon|\bWent there \(hair salon/i.test(d),
        false,
        `Seed ${seed} leaked sector or awkward place-noun framing: ${d}`,
      );
    }
  }
});

test('TC-QUAL-18: Drafts follow natural writing priority (varied non-formulaic openings, SEO outside sentence 1, no invented stories)', async () => {
  const { selectContextualReadyDrafts } = await import('../api/_lib/reviewTemplateBank.ts');
  const { composeGroundedFallbackReview } = await import('../api/_lib/fallbackReviewComposer.ts');

  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const drafts = selectContextualReadyDrafts({
      businessName: 'Studio19',
      category: 'Hair Salon',
      locality: 'Sector 19',
      address: 'Plot 12, Sector 19, Kamothe, Navi Mumbai',
      city: 'Navi Mumbai',
      servicesOffered: ['Hair coloring', 'Haircut and styling', 'Keratin treatment'],
      seoKeywords: ['Hair coloring Sector 19', 'Keratin treatment Kamothe', 'hair salon in Sector 19'],
      language: 'en',
      seed,
    });

    for (const d of drafts) {
      assert.equal(
        /^(Came here|Visited|Had an experience|Got my)\b/i.test(d),
        false,
        `Seed ${seed} started with formulaic banned opening: ${d}`,
      );
      assert.equal(
        /last weekend|friend recommended|tight schedule|fairly busy hour|waiting area|nothing felt rushed|warm without being pushy|walked out feeling pleased|simple and clear|no complaints at all|glad i picked them for/i.test(
          d,
        ),
        false,
        `Seed ${seed} included flagged template phrasing: ${d}`,
      );
      assert.equal(/sector 19/i.test(d), false, `Seed ${seed} included Sector 19: ${d}`);
    }

    for (const positive of drafts.slice(0, 3)) {
      const firstSentence = positive.split('.')[0] || positive;
      assert.equal(
        /\b(in Sector 19|in Kamothe|in Navi Mumbai)\b/i.test(firstSentence),
        false,
        `Seed ${seed} forced location SEO into opening sentence: ${firstSentence}`,
      );
    }

    const ellipsisCount = drafts.filter((d) => d.includes('...')).length;
    assert.ok(ellipsisCount <= 2, `Seed ${seed} overused "..." pauses (${ellipsisCount}/5)`);
  }

  const guided = composeGroundedFallbackReview({
    businessName: 'Studio19',
    responses: [
      { question: 'Service', answers: ['Haircut'] },
      { question: 'Experience', answers: ['Good'] },
    ],
    style: 'short',
    language: 'en',
    variationSeed: 1,
  });
  assert.equal(/haircut and good/i.test(guided.reviewText), false, `Found awkward sentiment merge: ${guided.reviewText}`);
});

test('TC-QUAL-19: Never emit "Sector 19" or phase/block numbers in SEO keywords or AI/ready drafts; use real neighborhood/city or omit', async () => {
  const { buildContextualSeoSuggestions } = await import('../src/utils/seoKeywordEngine.ts');
  const { selectContextualReadyDrafts, extractLocationCandidates } = await import(
    '../api/_lib/reviewTemplateBank.ts'
  );

  // Case 1: Address/city present ("Kamothe", "Navi Mumbai") -> NEVER emit "Sector 19"
  const qualifiedDrafts = selectContextualReadyDrafts({
    businessName: 'Studio19',
    category: 'Hair Salon',
    locality: 'Sector 19',
    city: 'Navi Mumbai',
    servicesOffered: ['Hair coloring'],
    seoKeywords: ['Hair coloring Sector 19', 'hair salon in Sector 19'],
    language: 'en',
    seed: 1,
  });
  for (const d of qualifiedDrafts) {
    assert.equal(/sector 19/i.test(d), false, `Found unwanted "Sector 19" in draft: ${d}`);
  }
  assert.ok(qualifiedDrafts.slice(0, 3).some((d) => d.includes('Navi Mumbai')));
  assert.deepEqual(extractLocationCandidates('Sector 19', 'Navi Mumbai'), ['Navi Mumbai']);

  // Case 2: With Kamothe in address, prefer "Kamothe" and exclude "Sector 19"
  assert.deepEqual(
    extractLocationCandidates('Sector 19', 'Navi Mumbai', 'Plot 5, Sector 19, Kamothe, Navi Mumbai'),
    ['Kamothe', 'Navi Mumbai'],
  );

  // Case 3: Without city/neighborhood, omit location completely
  const noCitySeo = buildContextualSeoSuggestions({
    businessName: 'Studio19',
    category: 'Hair Salon',
    locality: 'Sector 19',
    servicesOffered: ['Hair coloring', 'Haircut'],
  });
  for (const lang of ['en', 'hi', 'mr', 'hinglish'] as const) {
    for (const kw of noCitySeo[lang] ?? []) {
      assert.equal(/sector 19/i.test(kw), false, `Unexpected "Sector 19" in ${lang} SEO: ${kw}`);
    }
  }
  assert.deepEqual(extractLocationCandidates('Sector 19'), []);

  const unqualifiedDrafts = selectContextualReadyDrafts({
    businessName: 'Studio19',
    category: 'Hair Salon',
    locality: 'Sector 19',
    servicesOffered: ['Hair coloring'],
    seoKeywords: ['Hair coloring Sector 19', 'hair salon in Sector 19'],
    language: 'en',
    seed: 2,
  });
  for (const d of unqualifiedDrafts) {
    assert.equal(/sector 19/i.test(d), false, `Found "Sector 19" when no city provided: ${d}`);
  }
});

test('TC-QUAL-20: Master Prompt delivers natural spoken Salon, Cake Shop, and Cafe reviews in Hinglish, Hindi, and Marathi without bookish phrasing', async () => {
  const { buildBackendPoolReviewsForLanguage, selectContextualReadyDrafts } = await import(
    '../api/_lib/reviewTemplateBank.ts'
  );
  const { getStarterReferenceReviewsForCategory } = await import(
    '../src/data/realReviewDatasets.ts'
  );

  const bookishRegex =
    /कार्यप्रणाली|व्यावसायिक शिस्त|प्रकर्षाने जाणवतात|नियमित मानकों|संपूर्ण प्रक्रियेत|प्रवेश से लेकर|संमिश्र/;
  const superlativeOrSectorRegex = /\b(best|top-rated|number one|#1|sector 19|phase 2)\b/i;

  const priorityCases = [
    {
      label: 'Salon',
      businessName: 'Studio19 Salon',
      category: 'Hair Salons' as const,
      city: 'Navi Mumbai',
      locality: 'Kamothe',
      servicesOffered: ['Hair Styling', 'Facial', 'Bridal Makeup'],
      domainSignal: {
        en: /haircut|facial|bridal|towel|clean/i,
        hi: /हेयरकट|फेशियल|ब्राइडल|क्लीनअप/,
        mr: /हेअरकट|फेशियल|ब्राइडल|क्लीनअप/,
        hinglish: /baal|facial|cleanup|bridal|cutting/i,
      },
    },
    {
      label: 'Cake Shop',
      businessName: 'Sweet Crumb Cake Shop',
      category: 'Restaurants' as const,
      city: 'Pune',
      locality: 'Kothrud',
      productsOffered: ['Chocolate Truffle Cake', 'Birthday Theme Cake'],
      domainSignal: {
        en: /cake|sponge|packing|birthday|anniversary|pastry/i,
        hi: /केक|स्पंज|पैकिंग|बर्थडे|पेस्ट्री/,
        mr: /केक|स्पंज|पॅकिंग|वाढदिवसा|बर्थडे/,
        hinglish: /cake|sponge|packing|birthday|anniversary|pastry/i,
      },
    },
    {
      label: 'Cafe',
      businessName: 'Brew House Cafe',
      category: 'Restaurants' as const,
      city: 'Mumbai',
      locality: 'Bandra',
      servicesOffered: ['Cold Coffee', 'Cappuccino', 'Sandwiches'],
      domainSignal: {
        en: /coffee|wi-fi|seating|vibe|cappuccino/i,
        hi: /कॉफी|वाईफाई|सीटिंग|वाइब|कैपुचीनो/,
        mr: /कॉफी|वायफाय|सीटिंग|वाइब|कॅपुचिनो/,
        hinglish: /coffee|wifi|seating|vibe|cappuccino/i,
      },
    },
  ];

  for (const testCase of priorityCases) {
    for (const lang of ['en', 'hi', 'mr', 'hinglish'] as const) {
      const pool = buildBackendPoolReviewsForLanguage({
        businessName: testCase.businessName,
        category: testCase.category,
        city: testCase.city,
        locality: testCase.locality,
        servicesOffered: testCase.servicesOffered,
        productsOffered: testCase.productsOffered,
        language: lang,
        seed: 1,
      });
      assert.ok(
        pool.length >= 60,
        `${testCase.label} (${lang}) expected >= 60 pool drafts, got ${pool.length}`,
      );
      const joinedTop10 = pool.slice(0, 10).join(' ');
      assert.ok(
        testCase.domainSignal[lang].test(joinedTop10),
        `${testCase.label} (${lang}) top pool reviews should include domain details: ${joinedTop10}`,
      );

      for (const draft of pool) {
        assert.equal(bookishRegex.test(draft), false, `Bookish word leaked in ${lang}: ${draft}`);
        assert.equal(
          superlativeOrSectorRegex.test(draft),
          false,
          `Superlative/sector leaked in ${lang}: ${draft}`,
        );
      }

      if (lang === 'hinglish') {
        for (const draft of pool.slice(0, 6)) {
          const check = validateReviewQuality({
            reviewText: draft,
            language: 'hinglish',
            businessName: testCase.businessName,
            category: testCase.category,
            responses: [
              {
                question: 'Service',
                answers: [...(testCase.servicesOffered || []), ...(testCase.productsOffered || [])],
              },
            ],
          });
          assert.equal(
            check.scriptCompliant,
            true,
            `${testCase.label} hinglish failed script compliance: ${draft} -> ${JSON.stringify(check.issues)}`,
          );
        }
      }

      const ready5 = selectContextualReadyDrafts({
        businessName: testCase.businessName,
        category: testCase.category,
        city: testCase.city,
        locality: testCase.locality,
        servicesOffered: testCase.servicesOffered,
        productsOffered: testCase.productsOffered,
        language: lang,
        seed: 2,
      });
      assert.equal(ready5.length, 5);
      for (const d of ready5) {
        assert.equal(bookishRegex.test(d), false, `Bookish phrase in ready5 (${lang}): ${d}`);
      }
    }
  }

  const cakeRefs = getStarterReferenceReviewsForCategory('Restaurants', 'Sweet Crumb Cake Shop');
  assert.ok(cakeRefs.some((r) => /cake|केक/i.test(r.text)));
  const cafeRefs = getStarterReferenceReviewsForCategory('Restaurants', 'Brew House Cafe');
  assert.ok(cafeRefs.some((r) => /coffee|कॉफी/i.test(r.text)));
});

test('TC-QUAL-21: Mumbai Hinglish Review Engine works across Mode One pools, Mode Two guided fallback, script validation, and used-hash tracking', async () => {
  const { buildBackendPoolReviewsForLanguage } = await import(
    '../api/_lib/reviewTemplateBank.ts'
  );
  const { composeGroundedFallbackReview } = await import(
    '../api/_lib/fallbackReviewComposer.ts'
  );
  const {
    processGenerateReview,
    clearMemoryReviewPoolsForTest,
    hashReviewPoolText,
  } = await import('../api/_lib/apiCore.ts');

  const mumbaiMarkers =
    /\b(bhot|bohot|ekdm|hogya|hogye|agaya|rha|acha|muje|kia|idhr|idhrich|kadak|kadakkk|jhakaas|mast|masttt|bhari|majja|paisa vasool|sahi hai|sach mai|staff)\b/i;
  const emojiRegex = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  const bannedSuperlativeOrSector =
    /\b(best|top-rated|top rated|number one|#1|no\.?\s*1|most popular|sector\s*\d+|phase\s*\d+)\b/i;

  // 1. Validate Mumbai Hinglish sentence passes script & quality checks
  const mumbaiValidation = validateReviewQuality({
    reviewText: 'Baal ekdm smooth hogye. Staff ne ache se samjhaya. Sach mai majja aagaya, paisa vasool tha.',
    language: 'hinglish',
    businessName: 'Studio19 Salon',
    category: 'Hair Salon',
    responses: [
      { question: 'Service', answers: ['Haircut', 'Smooth'] },
      { question: 'Staff', answers: ['Polite'] },
      { question: 'Value', answers: ['Worth the price'] },
    ],
  });
  assert.equal(mumbaiValidation.scriptCompliant, true);
  assert.equal(mumbaiValidation.passed, true);

  // 2. Mode One backend pool generation in Hinglish for Salon, Cake Shop, and Cafe
  const domainCases = [
    {
      businessName: 'Studio19 Hair Salon',
      category: 'Beauty Salon',
      servicesOffered: ['Haircut', 'Keratin treatment', 'Hydra Facial'],
    },
    {
      businessName: 'Sweet Crumb Cake Shop',
      category: 'Bakery',
      productsOffered: ['Chocolate Truffle Cake', 'Custom Birthday Cake'],
    },
    {
      businessName: 'Brew House Cafe',
      category: 'Cafe',
      productsOffered: ['Cold Coffee', 'Hazelnut Latte'],
    },
  ];

  for (const dc of domainCases) {
    const pool = buildBackendPoolReviewsForLanguage({
      businessName: dc.businessName,
      category: dc.category,
      city: 'Navi Mumbai',
      locality: 'Kamothe',
      servicesOffered: dc.servicesOffered,
      productsOffered: dc.productsOffered,
      language: 'hinglish',
      seed: 1,
    });
    assert.ok(pool.length >= 60, `Expected >=60 Hinglish drafts for ${dc.businessName}`);
    const joined = pool.slice(0, 15).join(' ');
    assert.ok(
      mumbaiMarkers.test(joined),
      `Expected Mumbai Hinglish vocabulary in ${dc.businessName}: ${joined}`,
    );
    for (const draft of pool) {
      assert.equal(/[\u0900-\u097F]/.test(draft), false, `Devanagari leaked into Hinglish: ${draft}`);
      assert.equal(emojiRegex.test(draft), false, `Emoji leaked into Hinglish: ${draft}`);
      assert.equal(
        bannedSuperlativeOrSector.test(draft),
        false,
        `Superlative/sector leaked into Hinglish: ${draft}`,
      );
    }
  }

  // 3. Mode Two grounded fallback composer in Hinglish (positive + negative/mixed)
  const positiveGuided = composeGroundedFallbackReview({
    businessName: 'Studio19',
    category: 'Hair Salon',
    responses: [
      { question: 'Service', answers: ['Haircut'] },
      { question: 'Overall Experience', answers: ['Great'] },
      { question: 'Staff', answers: ['Friendly'] },
    ],
    style: 'detailed',
    language: 'hinglish',
    variationSeed: 1,
  });
  assert.ok(
    mumbaiMarkers.test(positiveGuided.reviewText),
    `Guided Hinglish positive review missed Mumbai expressions: ${positiveGuided.reviewText}`,
  );
  assert.equal(emojiRegex.test(positiveGuided.reviewText), false);
  assert.equal(/[\u0900-\u097F]/.test(positiveGuided.reviewText), false);

  const negativeGuided = composeGroundedFallbackReview({
    businessName: 'Studio19',
    category: 'Hair Salon',
    responses: [
      { question: 'Service', answers: ['Haircut'] },
      { question: 'Overall Experience', answers: ['Poor'] },
    ],
    style: 'professional',
    language: 'hinglish',
    variationSeed: 2,
  });
  assert.equal(
    negativeGuided.sentiment === 'negative' || negativeGuided.sentiment === 'very_negative',
    true,
    `Expected negative sentiment, got ${negativeGuided.sentiment}: ${negativeGuided.reviewText}`,
  );
  assert.equal(
    /majja aagaya|jhakaas|kadak/i.test(negativeGuided.reviewText),
    false,
    `Negative review leaked overly hyped praise: ${negativeGuided.reviewText}`,
  );

  // 4. processGenerateReview instant_pool_fetch + pool_mark_used with poolVersion
  clearMemoryReviewPoolsForTest();
  const bizId = `biz_mumbai_${Date.now()}`;
  const firstFetch = await processGenerateReview({
    mode: 'instant_pool_fetch',
    businessId: bizId,
    businessName: 'Studio19 Salon',
    category: 'Beauty Salon',
    city: 'Navi Mumbai',
    locality: 'Kamothe',
    servicesOffered: ['Haircut', 'Keratin treatment'],
    language: 'hinglish',
    sessionId: 'sess-1',
    variationSeed: 1,
  });
  assert.equal(firstFetch.status, 200);
  const firstDrafts = Array.isArray(firstFetch.data.drafts) ? (firstFetch.data.drafts as string[]) : [];
  assert.equal(firstDrafts.length, 5);
  assert.ok(mumbaiMarkers.test(firstDrafts.join(' ')));

  const copiedReview = firstDrafts[0];
  const markRes = await processGenerateReview({
    mode: 'instant_pool_mark_used',
    businessId: bizId,
    businessName: 'Studio19 Salon',
    language: 'hinglish',
    usedReviewText: copiedReview,
  });
  assert.equal(markRes.status, 200);

  const secondFetch = await processGenerateReview({
    mode: 'instant_pool_fetch',
    businessId: bizId,
    businessName: 'Studio19 Salon',
    category: 'Beauty Salon',
    city: 'Navi Mumbai',
    locality: 'Kamothe',
    servicesOffered: ['Haircut', 'Keratin treatment'],
    language: 'hinglish',
    sessionId: 'sess-2',
    variationSeed: 2,
  });
  assert.equal(secondFetch.status, 200);
  const secondDrafts = Array.isArray(secondFetch.data.drafts) ? (secondFetch.data.drafts as string[]) : [];
  assert.equal(
    secondDrafts.some((d) => hashReviewPoolText(d) === hashReviewPoolText(copiedReview)),
    false,
    'Copied review must stay excluded via usedHashes across fetches',
  );
});

test('TC-QUAL-22: Natural Local Hindi Review Generation Engine works across Mode One pools, Mode Two fallback, Devanagari validation, and used-hash tracking', async () => {
  const { buildBackendPoolReviewsForLanguage } = await import(
    '../api/_lib/reviewTemplateBank.ts'
  );
  const { composeGroundedFallbackReview } = await import(
    '../api/_lib/fallbackReviewComposer.ts'
  );
  const {
    processGenerateReview,
    clearMemoryReviewPoolsForTest,
    hashReviewPoolText,
  } = await import('../api/_lib/apiCore.ts');

  const spokenHindiMarkers =
    /बहुत अच्छा|बहुत बढ़िया|एकदम बढ़िया|मस्त|जबरदस्त|गजब|क्या बात है|मजा आ गया|दिल खुश|पैसा वसूल|सही में|इधर|कमाल कर दिया|झकास/;
  const formalHindiBanned = /अत्यंत अच्छा|अत्यधिक सुंदर|पुनः आऊँगा|संतुष्ट हूँ|कार्यप्रणाली|नियमित मानकों/;
  const emojiRegex = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  const bannedSuperlativeOrSector =
    /\b(best|top-rated|top rated|number one|#1|no\.?\s*1|most popular|sector\s*\d+|phase\s*\d+)\b/i;

  // 1. Phone-typed natural Devanagari Hindi passes quality & script checks
  const hindiValidation = validateReviewQuality({
    reviewText: 'बाल एकदम बढ़िया कर दिया। आप लोगों का व्यवहार बहुत अच्छा लगा... अब तो इधर ही आने का।',
    language: 'hi',
    businessName: 'Studio19 Salon',
    category: 'Hair Salon',
    responses: [
      { question: 'Service', answers: ['Haircut'] },
      { question: 'Staff', answers: ['Friendly'] },
    ],
  });
  assert.equal(hindiValidation.scriptCompliant, true);
  assert.equal(hindiValidation.passed, true);

  // 2. Mode One Hindi pool generation for Salon, Cake Shop, and Cafe
  const domainCases = [
    {
      businessName: 'Studio19 Salon',
      category: 'Beauty Salon',
      servicesOffered: ['Haircut and Styling', 'Hydra Facial', 'Hair Botox'],
    },
    {
      businessName: 'Sweet Crumb Cake Shop',
      category: 'Bakery',
      productsOffered: ['Chocolate Truffle Cake', 'Anniversary Cake'],
    },
    {
      businessName: 'Brew House Cafe',
      category: 'Cafe',
      servicesOffered: ['Cold Coffee', 'Cappuccino'],
    },
  ];

  for (const dc of domainCases) {
    const pool = buildBackendPoolReviewsForLanguage({
      businessName: dc.businessName,
      category: dc.category,
      city: 'Mumbai',
      locality: 'Andheri',
      servicesOffered: dc.servicesOffered,
      productsOffered: dc.productsOffered,
      language: 'hi',
      seed: 1,
    });
    assert.ok(pool.length >= 60, `Expected >=60 Hindi drafts for ${dc.businessName}`);
    const joined = pool.slice(0, 15).join(' ');
    assert.ok(
      spokenHindiMarkers.test(joined),
      `Expected natural spoken Hindi vocabulary in ${dc.businessName}: ${joined}`,
    );

    let firstVisitOpenerCount = 0;
    for (const draft of pool) {
      assert.ok(/[\u0900-\u097F]/.test(draft), `Missing Devanagari script: ${draft}`);
      assert.equal(formalHindiBanned.test(draft), false, `Formal textbook Hindi leaked: ${draft}`);
      assert.equal(emojiRegex.test(draft), false, `Emoji leaked into Hindi: ${draft}`);
      assert.equal(
        bannedSuperlativeOrSector.test(draft),
        false,
        `Superlative/sector leaked into Hindi: ${draft}`,
      );
      if (/^(आज )?(मैं )?पहली बार/.test(draft.trim())) {
        firstVisitOpenerCount += 1;
      }
    }
    assert.ok(
      firstVisitOpenerCount <= 2,
      `Overused "पहली बार आया था" opening in ${dc.businessName} (${firstVisitOpenerCount} times)`,
    );
  }

  // 3. Mode Two grounded fallback composer in Hindi (positive + negative)
  const positiveGuided = composeGroundedFallbackReview({
    businessName: 'Studio19',
    category: 'Beauty Salon',
    responses: [
      { question: 'Service', answers: ['Haircut'] },
      { question: 'Overall Experience', answers: ['Great'] },
      { question: 'Staff', answers: ['Polite'] },
    ],
    style: 'detailed',
    language: 'hi',
    variationSeed: 1,
  });
  assert.ok(/[\u0900-\u097F]/.test(positiveGuided.reviewText));
  assert.ok(
    spokenHindiMarkers.test(positiveGuided.reviewText),
    `Guided Hindi positive review missed spoken expressions: ${positiveGuided.reviewText}`,
  );
  assert.equal(formalHindiBanned.test(positiveGuided.reviewText), false);
  assert.equal(emojiRegex.test(positiveGuided.reviewText), false);

  const negativeGuided = composeGroundedFallbackReview({
    businessName: 'Studio19',
    category: 'Beauty Salon',
    responses: [
      { question: 'Service', answers: ['Haircut'] },
      { question: 'Overall Experience', answers: ['Poor'] },
    ],
    style: 'professional',
    language: 'hi',
    variationSeed: 2,
  });
  assert.equal(
    negativeGuided.sentiment === 'negative' || negativeGuided.sentiment === 'very_negative',
    true,
    `Expected negative sentiment, got ${negativeGuided.sentiment}: ${negativeGuided.reviewText}`,
  );
  assert.equal(
    /मजा आ गया|दिल खुश|झकास|पैसा वसूल/.test(negativeGuided.reviewText),
    false,
    `Negative Hindi review leaked hyped praise: ${negativeGuided.reviewText}`,
  );

  // 4. processGenerateReview instant_pool_fetch + instant_pool_mark_used in Hindi
  clearMemoryReviewPoolsForTest();
  const bizId = `biz_hindi_${Date.now()}`;
  const firstFetch = await processGenerateReview({
    mode: 'instant_pool_fetch',
    businessId: bizId,
    businessName: 'Studio19 Salon',
    category: 'Beauty Salon',
    city: 'Mumbai',
    locality: 'Andheri',
    servicesOffered: ['Haircut and Styling', 'Hydra Facial'],
    language: 'hi',
    sessionId: 'sess-hi-1',
    variationSeed: 1,
  });
  assert.equal(firstFetch.status, 200);
  const firstDrafts = Array.isArray(firstFetch.data.drafts) ? (firstFetch.data.drafts as string[]) : [];
  assert.equal(firstDrafts.length, 5);
  assert.ok(spokenHindiMarkers.test(firstDrafts.join(' ')));

  const copiedReview = firstDrafts[0];
  const markRes = await processGenerateReview({
    mode: 'instant_pool_mark_used',
    businessId: bizId,
    businessName: 'Studio19 Salon',
    language: 'hi',
    usedReviewText: copiedReview,
  });
  assert.equal(markRes.status, 200);

  const secondFetch = await processGenerateReview({
    mode: 'instant_pool_fetch',
    businessId: bizId,
    businessName: 'Studio19 Salon',
    category: 'Beauty Salon',
    city: 'Mumbai',
    locality: 'Andheri',
    servicesOffered: ['Haircut and Styling', 'Hydra Facial'],
    language: 'hi',
    sessionId: 'sess-hi-2',
    variationSeed: 2,
  });
  assert.equal(secondFetch.status, 200);
  const secondDrafts = Array.isArray(secondFetch.data.drafts) ? (secondFetch.data.drafts as string[]) : [];
  assert.equal(
    secondDrafts.some((d) => hashReviewPoolText(d) === hashReviewPoolText(copiedReview)),
    false,
    'Copied Hindi review must stay excluded via usedHashes across fetches',
  );
});

test('TC-QUAL-23: Question Builder translates custom Salon questions & options into Hinglish cleanly without "What Seva..." or stale English', async () => {
  const {
    buildAutoTranslatedQuestionContent,
    localizeQuestion,
  } = await import('../src/data/localizedQuestions.ts');
  const { processGenerateReview } = await import('../api/_lib/apiCore.ts');

  const salonOptions = [
    'Haircut and Styling',
    'Hair Coloring',
    'Hair Wash and Care',
    "Men's Grooming",
    'Facial and Skin Care',
    'NanoPlastia Treatment',
    'Hair Botox Treatment',
    'Kerasmooth Treatment',
    'Hair Protein Treatment',
    'Dandruff Treatment',
    'Hydra Facial',
    'Korean Facial',
    'Tightening and Brightening Facial',
    'Other',
  ];

  // Simulate the exact broken state visible before this fix ("What Seva did you Visit us for?" + English options)
  const staleQuestion = {
    id: 'q-studio19-services',
    prompt: 'What service did you visit us for?',
    type: 'multiple' as const,
    options: salonOptions,
    required: true,
    translations: {
      hinglish: {
        prompt: 'What Seva did you Visit us for?',
        options: salonOptions,
      },
    },
  };

  // 1. Live form localization recovers automatically from stale/broken values
  const liveHinglish = localizeQuestion(staleQuestion, 'hinglish');
  assert.equal(/what\s+seva\s+did\s+you/i.test(liveHinglish.prompt), false);
  assert.equal(liveHinglish.prompt, 'Aaj aap kis service ke liye aaye the?');
  for (let i = 0; i < salonOptions.length; i += 1) {
    assert.notEqual(
      liveHinglish.options[i].displayLabel.trim().toLowerCase(),
      salonOptions[i].trim().toLowerCase(),
      `Option "${salonOptions[i]}" stayed raw English in Hinglish`,
    );
  }

  // 2. Question Builder "Auto-Translate All" overwrites stale values cleanly across Hinglish, Hindi, Marathi
  for (const lang of ['hinglish', 'hi', 'mr'] as const) {
    const built = buildAutoTranslatedQuestionContent(staleQuestion, lang, true);
    assert.equal(/what\s+seva\s+did\s+you/i.test(built.prompt), false);
    assert.notEqual(built.prompt.trim().toLowerCase(), staleQuestion.prompt.trim().toLowerCase());
    for (let i = 0; i < salonOptions.length; i += 1) {
      assert.notEqual(
        built.options[i].trim().toLowerCase(),
        salonOptions[i].trim().toLowerCase(),
        `[${lang}] Option "${salonOptions[i]}" was not translated`,
      );
    }
  }

  // 3. Genuine custom owner translations stay intact unless forceOverwrite is true
  const customEditedQuestion = {
    ...staleQuestion,
    translations: {
      hinglish: {
        prompt: 'Aapko aaj kaun si service chahiye thi?',
        options: salonOptions.map((o, idx) => (idx === 0 ? 'Baal Cutting aur Setting' : o)),
      },
    },
  };
  const preservedLive = localizeQuestion(customEditedQuestion, 'hinglish');
  assert.equal(preservedLive.prompt, 'Aapko aaj kaun si service chahiye thi?');
  assert.equal(preservedLive.options[0].displayLabel, 'Baal Cutting aur Setting');
  assert.notEqual(preservedLive.options[1].displayLabel, 'Hair Coloring');

  // 4. Backend translate_questions endpoint handles offline mode & rejects English target cleanly
  const badTarget = await processGenerateReview({
    mode: 'translate_questions',
    businessName: 'Studio19',
    category: 'Hair Salons',
    language: 'en',
    questionsToTranslate: [{ id: 'q1', prompt: 'What service did you visit us for?', options: ['Other'] }],
  });
  assert.equal(badTarget.status, 400);

  const okTranslate = await processGenerateReview({
    mode: 'translate_questions',
    businessName: 'Studio19',
    category: 'Hair Salons',
    language: 'hinglish',
    questionsToTranslate: [{ id: 'q1', prompt: 'What service did you visit us for?', options: ['Other'] }],
  });
  assert.equal(okTranslate.status, 200);
});

test('TC-QUAL-24: Every language (EN, HI, MR, Hinglish) includes natural human phone-typing pauses (...) and light stretched letters sparingly', async () => {
  const { buildBackendPoolReviewsForLanguage } = await import(
    '../api/_lib/reviewTemplateBank.ts'
  );
  const { composeGroundedFallbackReview } = await import(
    '../api/_lib/fallbackReviewComposer.ts'
  );

  const stretchRegexByLang = {
    en: /\b(sooo|reallyy|niiiice|superr|honestlyyy)\b/i,
    hi: /(मस्तत|बढ़ियाा|बहुतत|भाईी|कमालल)/,
    mr: /(खूपप|मस्तत|छानन|एकदमम|भारीचच)/,
    hinglish: /\b(masttt|bhottt|kadakkk|bhaiii|sahi haiii)\b/i,
  };

  for (const lang of ['en', 'hi', 'mr', 'hinglish'] as const) {
    const pool = buildBackendPoolReviewsForLanguage({
      businessName: 'Studio19 Salon',
      category: 'Beauty Salon',
      city: 'Navi Mumbai',
      locality: 'Kamothe',
      servicesOffered: ['Haircut and Styling', 'Hydra Facial'],
      language: lang,
      seed: 1,
    });
    const combinedPool = pool.join(' ');
    assert.ok(combinedPool.includes('...'), `Expected "..." human pauses in ${lang} pool`);
    assert.ok(
      stretchRegexByLang[lang].test(combinedPool),
      `Expected subtle stretched words in ${lang} pool`,
    );

    const guidedSamples = [1, 2, 3, 4].map((variationSeed) =>
      composeGroundedFallbackReview({
        businessName: 'Studio19 Salon',
        category: 'Beauty Salon',
        responses: [
          { question: 'Service', answers: ['Haircut'] },
          { question: 'Overall Experience', answers: ['Great'] },
        ],
        style: 'detailed',
        language: lang,
        variationSeed,
      }).reviewText,
    );
    const combinedGuided = guidedSamples.join(' ');
    assert.ok(
      combinedGuided.includes('...') || stretchRegexByLang[lang].test(combinedGuided),
      `Expected natural human typing quirks in ${lang} guided fallback: ${combinedGuided}`,
    );
  }
});

test('TC-QUAL-25: Standard (₹3,000) plan enforces English-only across Portal Analytics, Overview, Branding Writing Library, and Question Builder', async () => {
  const { getAllowedLanguagesForTier, sanitizeReviewFlowModeForTier } = await import(
    '../src/utils/domainHelpers.ts'
  );
  assert.deepEqual(getAllowedLanguagesForTier('standard'), ['en']);
  assert.deepEqual(getAllowedLanguagesForTier('standard_plus'), ['en', 'hi', 'mr', 'hinglish']);
  assert.equal(sanitizeReviewFlowModeForTier('guided_questions', 'standard'), 'ai_drafted_instant');

  const portalSrc = fs.readFileSync(
    path.resolve('src/components/ClientPortalView.tsx'),
    'utf-8',
  );
  assert.ok(portalSrc.includes("Object.entries(langBuckets).filter(([k]) => k === 'en')"));
  assert.ok(portalSrc.includes('Supports English Ready AI Drafts'));
  assert.ok(portalSrc.includes('!isStandardPlan'));

  const brandingSrc = fs.readFileSync(
    path.resolve('src/components/BrandingTab.tsx'),
    'utf-8',
  );
  assert.ok(brandingSrc.includes('LANGUAGE_TABS.filter((t) => allowedLanguages.includes(t.id))'));
  assert.ok(brandingSrc.includes('allowedLanguages.includes(r.language)'));

  const qbSrc = fs.readFileSync(
    path.resolve('src/components/QuestionBuilderTab.tsx'),
    'utf-8',
  );
  assert.ok(qbSrc.includes('visibleLanguageTabs.map'));
  assert.ok(qbSrc.includes('getAllowedLanguagesForTier(business.packageTier)'));
});

test('TC-QUAL-26: Fast Food (Shawarma) Instant AI Drafts & pools recommend productsOffered, weave SEO keywords, and pass quality validation across EN/HI/MR/Hinglish', async () => {
  const { selectContextualReadyDrafts, buildBackendPoolReviewsForLanguage } = await import(
    '../api/_lib/reviewTemplateBank.ts'
  );

  const productsOffered = ['Classic Chicken Shawarma', 'Cheese Burst Shawarma', 'Peri-Peri Fries'];
  const servicesOffered = ['Counter Takeaway', 'Quick Dine-In'];

  const seoByLang = {
    en: ['chicken shawarma in Baner', 'fresh shawarma and wraps in Baner'],
    hi: ['बाणेर में चिकन शॉर्मा', 'गरमा गरम शॉर्मा'],
    mr: ['बाणेर मध्ये चिकन शॉर्मा', 'ताजा शॉर्मा कॉर्नर'],
    hinglish: ['Baner mein chicken shawarma', 'garam aur taaza shawarma'],
  } as const;

  for (const lang of ['en', 'hi', 'mr', 'hinglish'] as const) {
    const ready = selectContextualReadyDrafts({
      businessName: 'Al-Bake Shawarma Hub',
      category: 'Fast Food & Street Food',
      city: 'Pune',
      locality: 'Baner',
      servicesOffered,
      productsOffered,
      seoKeywords: [...seoByLang[lang]],
      language: lang,
      count: 5,
      seed: 1,
    });
    assert.equal(ready.length, 5, `Expected 5 ready drafts for ${lang}`);
    const positiveCombined = ready.slice(0, 3).join(' ').toLowerCase();
    assert.ok(
      productsOffered.some((p) => positiveCombined.includes(p.toLowerCase())),
      `Expected configured shawarma product in ${lang} ready drafts: ${positiveCombined}`,
    );
    assert.ok(
      seoByLang[lang].some((k) => positiveCombined.includes(k.toLowerCase())),
      `Expected SEO keyword in ${lang} ready drafts: ${positiveCombined}`,
    );

    const pool = buildBackendPoolReviewsForLanguage({
      businessName: 'Al-Bake Shawarma Hub',
      category: 'Fast Food & Street Food',
      city: 'Pune',
      locality: 'Baner',
      servicesOffered,
      productsOffered,
      seoKeywords: [...seoByLang[lang]],
      language: lang,
      seed: 1,
    });
    assert.ok(pool.length >= 60, `Expected rich backend pool for ${lang}, got ${pool.length}`);
    const firstTimeJoined = pool.join(' ').toLowerCase();
    const firstTimeMarker =
      lang === 'en'
        ? /first time|first visit/
        : lang === 'hi'
          ? /पहली बार/
          : lang === 'mr'
            ? /पहिल्यांदाच|पहिल्या भेटीत/
            : /pehli baar/;
    assert.ok(
      firstTimeMarker.test(firstTimeJoined),
      `Expected natural first-time recommendation phrasing in ${lang} pool`,
    );

    // Every contextual positive ready draft should pass validateReviewQuality cleanly when business offerings are supplied
    for (const draft of ready.slice(0, 3)) {
      const report = validateReviewQuality({
        reviewText: draft,
        language: lang,
        businessName: 'Al-Bake Shawarma Hub',
        category: 'Fast Food & Street Food',
        servicesOffered,
        productsOffered,
        seoKeywords: [...seoByLang[lang]],
        responses: [{ question: 'Order', answers: ['Shawarma & Wraps', 'Fresh & Hot Food'] }],
      });
      assert.equal(
        report.passed,
        true,
        `Expected ${lang} draft to pass validation (${JSON.stringify(report.issues)}): ${draft}`,
      );
    }
  }
});

test('TC-QUAL-27: Multi-option guided feedback generates fuller reviews incorporating bestselling products and SEO keywords across languages', async () => {
  const { composeGroundedFallbackReview } = await import(
    '../api/_lib/fallbackReviewComposer.ts'
  );

  const shortSingle = composeGroundedFallbackReview({
    businessName: 'Al-Bake Shawarma Hub',
    category: 'Fast Food & Street Food',
    responses: [{ question: 'Experience', answers: ['Good'] }],
    style: 'short',
    language: 'en',
    variationSeed: 1,
    selectedOptionCount: 1,
  });

  const multiOption = composeGroundedFallbackReview({
    businessName: 'Al-Bake Shawarma Hub',
    category: 'Fast Food & Street Food',
    responses: [
      { question: 'What did you try?', answers: ['Shawarma & Wraps', 'Fries & Sides'] },
      { question: 'Taste & Freshness', answers: ['Excellent'] },
      {
        question: 'What stood out?',
        answers: ['Fresh & Hot Food', 'Generous Portion & Filling', 'Quick Service', 'Clean Counter & Hygiene'],
      },
      { question: 'Visit again?', answers: ['Yes'] },
    ],
    style: 'short',
    language: 'en',
    variationSeed: 1,
    productsOffered: ['Classic Chicken Shawarma', 'Cheese Burst Shawarma'],
    seoKeywords: ['chicken shawarma in Baner'],
    selectedOptionCount: 8,
  });

  const singleWords = shortSingle.reviewText.split(/\s+/).length;
  const multiWords = multiOption.reviewText.split(/\s+/).length;
  assert.ok(
    multiWords >= singleWords * 2,
    `Expected multi-option review (${multiWords}w) to be substantially fuller than single-option short review (${singleWords}w): "${multiOption.reviewText}"`,
  );
  assert.ok(
    multiOption.reviewText.toLowerCase().includes('shawarma'),
    `Expected bestselling shawarma item inside multi-option review: "${multiOption.reviewText}"`,
  );
  assert.ok(
    multiOption.reviewText.toLowerCase().includes('baner'),
    `Expected SEO keyword phrase inside multi-option review: "${multiOption.reviewText}"`,
  );
});












