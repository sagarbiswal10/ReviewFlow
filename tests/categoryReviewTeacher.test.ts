import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SHORTLISTED_CATEGORY_CURRICULUM,
  buildMasterTeacherPrompt,
  detectTeacherCategory,
  enforceShopNameOverCity,
} from '../api/_lib/categoryReviewTeacher.ts';
import {
  applyPersonaTouches,
  diversifyPooledDraftHumanErrors,
  pickPersona,
} from '../api/_lib/reviewHumanizer.ts';
import {
  buildBackendPoolReviewsForLanguage,
  buildBucketedBackendPoolsForLanguage,
} from '../api/_lib/reviewTemplateBank.ts';
import { validateReviewQuality } from '../api/_lib/reviewQualityCore.ts';
import {
  clearMemoryReviewPoolsForTest,
  processGenerateReview,
} from '../api/_lib/apiCore.ts';
import { getStarterReferenceReviewsForCategory } from '../src/data/realReviewDatasets.ts';

test('TC-TEACH-01: Master Teacher classifies all 5 shortlisted Google Review categories and builds emotional + storyline + SEO lessons anchored to Shop Name', () => {
  assert.equal(
    detectTeacherCategory({
      category: 'Cafes & Bakeries',
      businessName: 'Ilaaqa Cafe',
      productsOffered: ['Cold Coffee', 'Hazelnut Frappe'],
    }),
    'cafes',
  );
  assert.equal(
    detectTeacherCategory({
      category: 'Fast Food & Street Food',
      businessName: 'Oho Shawarma',
      productsOffered: ['Paneer Shawarma', 'Chicken Rumali Shawarma'],
    }),
    'shawarma',
  );
  assert.equal(
    detectTeacherCategory({
      category: 'Clothing & Apparel',
      businessName: 'Martand Menswear',
      productsOffered: ['Linen Shirt', 'Baggy Jeans'],
    }),
    'clothing',
  );
  assert.equal(
    detectTeacherCategory({
      category: 'Beauty Salons',
      businessName: 'Glow Aura Ladies Salon',
      servicesOffered: ['Hydra Facial', 'Bridal Makeup', 'Haircut and Styling'],
    }),
    'womens_salon',
  );
  assert.equal(
    detectTeacherCategory({
      category: 'Hair Salons',
      businessName: 'Sharp Edge Barbershop',
      servicesOffered: ['Low Fade Haircut', 'Beard Trim'],
    }),
    'mens_salon',
  );

  for (const key of ['cafes', 'shawarma', 'clothing', 'womens_salon', 'mens_salon'] as const) {
    const lesson = SHORTLISTED_CATEGORY_CURRICULUM[key];
    assert.ok(lesson.emotionalHooks.length >= 3, `${key} must teach >= 3 emotional hooks`);
    assert.ok(lesson.storylineAngles.length >= 3, `${key} must teach >= 3 storyline angles`);
    assert.ok(lesson.seoLesson.includes('[Shop Name]'), `${key} SEO lesson must anchor to [Shop Name]`);

    const prompt = buildMasterTeacherPrompt({
      businessName: 'Sample Shop',
      category: lesson.datasetCategoryName,
      locality: 'Kamothe',
      city: 'Navi Mumbai',
      language: 'en',
      mode: 'pool',
    });
    assert.match(prompt, /SHOP NAME > CITY NAME PRIORITY/);
    assert.match(prompt, /Sample Shop/);
    assert.match(prompt, /NATURAL MINI-STORYLINES/);
    assert.match(prompt, /MAKE THEM A LITTLE LESS/i);
  }
});

test('TC-TEACH-02: All 5 shortlisted categories produce cool, emotional, storyline-capable pools across EN/HI/MR/Hinglish with valid script & domain signals', () => {
  const categoryFixtures = [
    {
      label: 'Cafés',
      businessName: 'Ilaaqa Cafe',
      category: 'Cafes & Bakeries' as const,
      locality: 'Kamothe',
      city: 'Navi Mumbai',
      productsOffered: ['Belgian Cold Coffee', 'Grilled Cheese Sandwich'],
      servicesOffered: ['Cozy Dine-In'],
      seoKeywords: ['cold coffee in Kamothe'],
      enSignal: /coffee|vibe|seating|brew|cappuccino/i,
    },
    {
      label: 'Shawarma restaurants',
      businessName: 'Oho Shawarma',
      category: 'Fast Food & Street Food' as const,
      locality: 'Baner',
      city: 'Pune',
      productsOffered: ['Chicken Rumali Shawarma', 'Paneer Shawarma'],
      servicesOffered: ['Quick Counter Takeaway'],
      seoKeywords: ['chicken shawarma in Baner'],
      enSignal: /shawarma|grill|filling|garlic mayo|counter/i,
    },
    {
      label: 'Clothing stores',
      businessName: 'Martand Menswear',
      category: 'Clothing & Apparel' as const,
      locality: 'Jayanagar',
      city: 'Bengaluru',
      productsOffered: ['Linen Casual Shirt', 'Stretch Denim'],
      servicesOffered: ['Custom Alterations'],
      seoKeywords: ['menswear collection in Jayanagar'],
      enSignal: /fabric|fit|collection|outfit|sizes|trial/i,
    },
    {
      label: "Women's hair salons",
      businessName: 'Velvet Crown Ladies Salon',
      category: 'Beauty Salons' as const,
      locality: 'Bandra',
      city: 'Mumbai',
      servicesOffered: ['Haircut and Layers', 'Hydra Facial', 'Bridal Makeup'],
      seoKeywords: ['haircut and styling in Bandra'],
      enSignal: /stylist|facial|haircut|layers|towels|mirror/i,
    },
    {
      label: "Men's hair salons and barbershops",
      businessName: 'Fade Craft Barbershop',
      category: 'Hair Salons' as const,
      locality: 'Kothrud',
      city: 'Pune',
      servicesOffered: ['Low Fade Haircut', 'Beard Trim'],
      seoKeywords: ['fade haircut in Kothrud'],
      enSignal: /fade|beard|barber|clippers|mirror/i,
    },
  ];

  const storylineSignalEn =
    /\b(walked into|walked up|stepped into|stopped into|had a family occasion|usually struggle|was lowkey nervous|thinking we'd just|saw a small evening crowd)\b/i;

  for (const fixture of categoryFixtures) {
    const starterRefs = getStarterReferenceReviewsForCategory(fixture.category, fixture.businessName);
    assert.ok(starterRefs.length >= 4, `Expected starter reference reviews for ${fixture.label}`);
    for (const ref of starterRefs) {
      assert.equal(/\bdropped\s+(?:by|in)\b/i.test(ref.text), false, `No "Dropped in/by" in starter refs: ${ref.text}`);
    }

    for (const lang of ['en', 'hi', 'mr', 'hinglish'] as const) {
      const pool = buildBackendPoolReviewsForLanguage({
        businessName: fixture.businessName,
        category: fixture.category,
        locality: fixture.locality,
        city: fixture.city,
        productsOffered: fixture.productsOffered,
        servicesOffered: fixture.servicesOffered,
        seoKeywords: fixture.seoKeywords,
        language: lang,
        seed: 1,
      });

      assert.ok(pool.length >= 55, `${fixture.label} (${lang}) should build >= 55 reviews, got ${pool.length}`);

      if (lang === 'en') {
        const topJoined = pool.slice(0, 12).join(' ');
        assert.ok(
          fixture.enSignal.test(topJoined),
          `${fixture.label} EN pool must reflect category vocabulary: ${topJoined}`,
        );
        // Verify some reviews weave a natural mini-storyline while short reviews remain direct
        const storylineMatches = pool.filter((r) => storylineSignalEn.test(r));
        assert.ok(
          storylineMatches.length >= 3 && storylineMatches.length < pool.length * 0.65,
          `${fixture.label} EN pool should include selective storylines (got ${storylineMatches.length}/${pool.length})`,
        );
        if (fixture.label === 'Clothing stores') {
          for (const d of pool.slice(0, 10)) {
            assert.equal(/\b(tasty|delicious|best dishes|gravy)\b/i.test(d), false, `Food word leaked into clothing draft: ${d}`);
          }
        }
      }

      if (lang === 'hinglish') {
        for (const draft of pool.slice(0, 6)) {
          const report = validateReviewQuality({
            reviewText: draft,
            language: 'hinglish',
            businessName: fixture.businessName,
            category: fixture.category,
            responses: [
              {
                question: 'Items',
                answers: [...(fixture.productsOffered || []), ...(fixture.servicesOffered || [])],
              },
            ],
          });
          assert.equal(
            report.scriptCompliant,
            true,
            `${fixture.label} Hinglish draft failed script compliance: ${draft} -> ${JSON.stringify(report.issues)}`,
          );
        }
      }
    }
  }
});

test('TC-TEACH-03: Human errors are kept alive yet made lighter (no 100% small-seed mutation, max 1 stretch per draft, zero jarring typos, clean average/poor)', () => {
  const pickedPersonas = new Set(
    Array.from({ length: 12 }, (_, idx) =>
      pickPersona('persona-rotation-check', 'short', idx + 1),
    ),
  );
  assert.ok(
    pickedPersonas.has('clean_natural'),
    'Casual positive persona rotation includes clean_natural for lighter overall error rate',
  );

  const cleanSample =
    'Tried the Paneer Shawarma at Oho Shawarma. Fresh off the grill, really nice garlic sauce, and polite staff.';
  let mutatedCount = 0;
  const totalRuns = 60;
  const extremeStretchOrUglyTypo = /\b(teh|definit|gooood|niiiice|soooo|honestlyyyy|suuuuper|amaaaazing)\b/i;

  for (let step = 1; step <= totalRuns; step += 1) {
    const out = diversifyPooledDraftHumanErrors(cleanSample, `oho-shawarma-biz-${step}`, step, false);
    if (out !== cleanSample) mutatedCount += 1;
    assert.equal(
      extremeStretchOrUglyTypo.test(out),
      false,
      `Must never inject ugly typos or 4x+ stretches: ${out}`,
    );
  }

  // Previously 100% (60/60) of small seeds were mutated; now ~40-65% get 1 light touch while the rest stay clean
  assert.ok(
    mutatedCount >= 18 && mutatedCount <= 44,
    `Expected balanced ~50% light human touch rate across small seeds, got ${mutatedCount}/${totalRuns}`,
  );

  // Verify casual_typo persona adds at most 1 light touch and never ugly typos
  for (let s = 1; s <= 30; s += 1) {
    const touched = applyPersonaTouches(cleanSample, {
      persona: 'casual_typo',
      category: 'Fast Food & Street Food',
      businessId: 'oho-shawarma-biz',
      sentiment: 'positive',
      seed: s * 97,
    });
    assert.equal(extremeStretchOrUglyTypo.test(touched), false, `casual_typo emitted jarring typo: ${touched}`);
  }

  // Verify bucketed pools keep Average & Poor 100% clean without stretched words
  const buckets = buildBucketedBackendPoolsForLanguage({
    businessName: 'Ilaaqa Cafe',
    category: 'Cafes & Bakeries',
    locality: 'Kamothe',
    city: 'Navi Mumbai',
    productsOffered: ['Cold Coffee'],
    language: 'en',
    seed: 1,
  });
  for (const cleanTier of ['average', 'poor'] as const) {
    for (const draft of buckets[cleanTier]) {
      assert.equal(
        /\b(reallyy|superr|niice|sooo|honestlyyy|taasty|freessh)\b/i.test(draft),
        false,
        `${cleanTier} bucket must remain clean without stretched words: ${draft}`,
      );
    }
  }
});

test('TC-TEACH-04: Shop Name takes strict priority over City Name across enforceShopNameOverCity, Instant Pool Drafts, and Guided Fallback', async () => {
  // 1. Direct unit checks on enforceShopNameOverCity
  const forcedCityEn = enforceShopNameOverCity(
    'Loved the cold coffee and cozy seating in Navi Mumbai.',
    {
      businessName: 'Ilaaqa Cafe',
      city: 'Navi Mumbai',
      locality: 'Kamothe',
      language: 'en',
    },
  );
  assert.ok(forcedCityEn.includes('Ilaaqa Cafe'), `Must restore Shop Name: ${forcedCityEn}`);
  assert.equal(forcedCityEn.includes('Navi Mumbai'), false, `Must remove forced standalone City Name: ${forcedCityEn}`);

  const orphanedLocalityEn = enforceShopNameOverCity(
    'Great chicken shawarma roll and quick service in Baner.',
    {
      businessName: 'Oho Shawarma',
      city: 'Pune',
      locality: 'Baner',
      language: 'en',
    },
  );
  assert.ok(
    orphanedLocalityEn.includes('at Oho Shawarma in Baner'),
    `Must attach Shop Name before orphaned neighborhood: ${orphanedLocalityEn}`,
  );

  const forcedCityHinglish = enforceShopNameOverCity(
    'Kapde ka design aur fitting Pune mein bhot bhari mila.',
    {
      businessName: 'Martand Menswear',
      city: 'Pune',
      locality: 'Kothrud',
      language: 'hinglish',
    },
  );
  assert.ok(forcedCityHinglish.includes('Martand Menswear'), `Hinglish guardrail must restore Shop Name: ${forcedCityHinglish}`);
  assert.equal(forcedCityHinglish.includes('Pune mein'), false);

  // 2. End-to-end QR scan sessions: Shop Name is strongly preferred over City Name
  const prevGemini = process.env.GEMINI_API_KEY;
  const prevApiKey = process.env.API_KEY;
  const prevSa = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  process.env.GEMINI_API_KEY = '';
  process.env.API_KEY = '';
  delete process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  clearMemoryReviewPoolsForTest();

  try {
    let totalDrafts = 0;
    let draftsWithShopName = 0;
    let draftsWithStandaloneCity = 0;

    for (let scan = 1; scan <= 5; scan += 1) {
      const res = await processGenerateReview({
        businessId: 'shop-priority-cafe-test',
        businessName: 'Ilaaqa Cafe',
        category: 'Cafes & Bakeries',
        locality: 'Kamothe',
        city: 'Navi Mumbai',
        address: 'Shop 4, Kamothe, Navi Mumbai',
        productsOffered: ['Belgian Cold Coffee', 'Peri Peri Fries'],
        servicesOffered: ['Cozy Dine-In'],
        seoKeywords: ['cold coffee in Kamothe'],
        language: 'en',
        mode: 'instant_pool_fetch',
        sessionId: `scan_shop_pref_${scan}`,
        variationSeed: scan,
        responses: [],
        style: 'short',
      });
      assert.equal(res.status, 200);
      const drafts = res.data.drafts as string[];
      assert.equal(drafts.length, 5);

      for (const d of drafts) {
        totalDrafts += 1;
        const hasShop = d.includes('Ilaaqa Cafe');
        const hasCity = /\bnavi mumbai\b/i.test(d);
        if (hasShop) draftsWithShopName += 1;
        if (hasCity && !hasShop) draftsWithStandaloneCity += 1;
        assert.equal(
          hasCity,
          false,
          `Draft should prefer Shop Name ("Ilaaqa Cafe") and neighborhood over city name ("Navi Mumbai"): ${d}`,
        );
      }
    }

    assert.equal(draftsWithStandaloneCity, 0, 'Zero drafts may mention city name without shop name');
    assert.ok(
      draftsWithShopName >= Math.floor(totalDrafts * 0.8),
      `Expected >=80% of QR scan drafts to feature Shop Name, got ${draftsWithShopName}/${totalDrafts}`,
    );

    // 3. Guided Question Builder review also prioritizes Shop Name over City Name
    const guidedRes = await processGenerateReview({
      businessId: 'shop-priority-shawarma-guided',
      businessName: 'Oho Shawarma',
      category: 'Fast Food & Street Food',
      locality: 'Kamothe',
      city: 'Navi Mumbai',
      productsOffered: ['Paneer Shawarma'],
      language: 'en',
      style: 'detailed',
      variationSeed: 1,
      responses: [
        { question: 'What did you try?', answers: ['Paneer Shawarma'] },
        { question: 'How was your experience?', answers: ['Great taste', 'Polite staff'] },
      ],
    });
    assert.equal(guidedRes.status, 200);
    const guidedReview = String(guidedRes.data.review || '');
    assert.ok(guidedReview.includes('Oho Shawarma'), `Guided review should include Shop Name: ${guidedReview}`);
    assert.equal(/\bnavi mumbai\b/i.test(guidedReview), false, `Guided review should not force City Name: ${guidedReview}`);
  } finally {
    clearMemoryReviewPoolsForTest();
    if (prevGemini === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevGemini;
    if (prevApiKey === undefined) delete process.env.API_KEY;
    else process.env.API_KEY = prevApiKey;
    if (prevSa === undefined) delete process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    else process.env.FIREBASE_SERVICE_ACCOUNT_JSON = prevSa;
  }
});
