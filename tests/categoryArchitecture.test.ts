import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_BUSINESS_CATEGORIES,
  DEFAULT_BUSINESS_TYPES,
  DEFAULT_SUBCATEGORY_TEMPLATES,
  getDefaultCategoryCatalog,
  getResolvedSubcategoryTemplate,
  inferSubcategoryForLegacyBusiness,
  searchSubcategories,
} from '../src/data/businessTaxonomy';
import { getCategoryFieldConfig } from '../src/data/categoryUiConfig';
import { buildCategorizedSeoSuggestions } from '../src/utils/seoKeywordEngine';
import { localizeQuestion } from '../src/data/localizedQuestions';
import { composeGroundedFallbackReview } from '../api/_lib/fallbackReviewComposer';
import { selectContextualReadyDrafts } from '../api/_lib/reviewTemplateBank';

const TEN_REQUIRED_SUBCATEGORIES: Array<{
  query: string;
  expectedSubcategoryId: string;
  sampleName: string;
  locality: string;
  city: string;
}> = [
  {
    query: 'Shawarma Shop',
    expectedSubcategoryId: 'shawarma_shop',
    sampleName: 'Al-Bake Shawarma Hub',
    locality: 'Shivajinagar',
    city: 'Pune',
  },
  {
    query: 'Small Restaurant',
    expectedSubcategoryId: 'small_restaurant',
    sampleName: 'Annapurna Kitchen',
    locality: 'Vashi',
    city: 'Navi Mumbai',
  },
  {
    query: 'Coffee Shop',
    expectedSubcategoryId: 'coffee_shop',
    sampleName: 'Roast & Bean Cafe',
    locality: 'Bandra West',
    city: 'Mumbai',
  },
  {
    query: 'Hair Salon',
    expectedSubcategoryId: 'small_hair_salon',
    sampleName: 'Stylish Hair Studio',
    locality: 'Andheri West',
    city: 'Mumbai',
  },
  {
    query: 'Gym',
    expectedSubcategoryId: 'gym',
    sampleName: 'IronPulse Fitness',
    locality: 'Kothrud',
    city: 'Pune',
  },
  {
    query: 'Clothing Store',
    expectedSubcategoryId: 'clothing_store',
    sampleName: 'Vasundhara Boutique',
    locality: 'Jayanagar',
    city: 'Bengaluru',
  },
  {
    query: 'Car Service Centre',
    expectedSubcategoryId: 'car_service_centre',
    sampleName: 'AutoCare Pro Garage',
    locality: 'Wakad',
    city: 'Pune',
  },
  {
    query: 'Dental Clinic',
    expectedSubcategoryId: 'dental_clinic',
    sampleName: 'SmileCraft Dental Care',
    locality: 'Indiranagar',
    city: 'Bengaluru',
  },
  {
    query: 'Hotel',
    expectedSubcategoryId: 'budget_hotel',
    sampleName: 'Comfort Inn Express',
    locality: 'Camp',
    city: 'Pune',
  },
  {
    query: 'Coaching Institute',
    expectedSubcategoryId: 'coaching_classes',
    sampleName: 'Apex Scholars Academy',
    locality: 'Dadar West',
    city: 'Mumbai',
  },
];

describe('Dynamic Business Category Hierarchy & Subcategory Engine', () => {
  it('provides full 3-level hierarchy covering all 10 Level-1 categories and 100+ subcategories', () => {
    const catalog = getDefaultCategoryCatalog();
    assert.equal(catalog.categories.length, 10);
    assert.ok(catalog.types.length >= 25);
    assert.ok(catalog.templates.length >= 100);
    assert.equal(catalog.feedbackTemplates.length, catalog.templates.length);

    const categoryIds = new Set(DEFAULT_BUSINESS_CATEGORIES.map((c) => c.categoryId));
    const typeIds = new Set(DEFAULT_BUSINESS_TYPES.map((t) => t.typeId));

    for (const typeRec of catalog.types) {
      assert.ok(categoryIds.has(typeRec.categoryId), `Missing category for ${typeRec.typeId}`);
    }
    for (const tpl of DEFAULT_SUBCATEGORY_TEMPLATES) {
      assert.ok(categoryIds.has(tpl.categoryId), `Missing category for ${tpl.subcategoryId}`);
      assert.ok(typeIds.has(tpl.typeId), `Missing type for ${tpl.subcategoryId}`);
      assert.ok(tpl.questionBank.length >= 4, `Too few questions for ${tpl.subcategoryId}`);
      assert.ok(tpl.productsSchema.suggestions.length >= 2, `Missing product suggestions for ${tpl.subcategoryId}`);
      assert.ok(tpl.servicesSchema.suggestions.length >= 2, `Missing service suggestions for ${tpl.subcategoryId}`);
    }
  });

  it('supports instant search across Level 1, 2, 3 names and suggested products', () => {
    const shawarmaMatches = searchSubcategories('shawarma');
    assert.ok(shawarmaMatches.some((t) => t.subcategoryId === 'shawarma_shop'));

    const dentalMatches = searchSubcategories('root canal');
    assert.ok(dentalMatches.some((t) => t.subcategoryId === 'dental_clinic'));
  });

  it('produces tailored UI schemas, categorized SEO, 4-language questions, and AI drafts for all 10 benchmark business types', () => {
    const seenBadges = new Set<string>();
    const seenQuestionPrompts = new Set<string>();

    for (const tc of TEN_REQUIRED_SUBCATEGORIES) {
      const tpl = getResolvedSubcategoryTemplate(tc.query);
      assert.equal(
        tpl.subcategoryId,
        tc.expectedSubcategoryId,
        `Query "${tc.query}" should resolve to ${tc.expectedSubcategoryId}`,
      );
      seenBadges.add(tpl.uiConfiguration.badgeText);

      // 1. Dynamic UI config differs meaningfully per subcategory
      const fieldCfg = getCategoryFieldConfig(tpl.legacyCategory, tpl.subcategoryId);
      assert.ok(fieldCfg.productsLabel.length > 3);
      assert.ok(fieldCfg.servicesLabel.length > 3);
      assert.ok((fieldCfg.customFields || []).length >= 2, `${tc.query} should expose custom attributes`);

      // 2. Categorized SEO Keywords (Primary, Secondary, Location-Based) without hype superlatives
      const seo = buildCategorizedSeoSuggestions({
        businessName: tc.sampleName,
        category: tpl.legacyCategory,
        subcategoryId: tpl.subcategoryId,
        locality: tc.locality,
        city: tc.city,
        servicesOffered: tpl.servicesSchema.suggestions.slice(0, 3),
        productsOffered: tpl.productsSchema.suggestions.slice(0, 3),
        packageTier: 'standard_plus',
      });

      const enBuckets = seo.bucketsByLanguage.en;
      assert.ok(enBuckets, `Missing English SEO buckets for ${tc.query}`);
      assert.ok(enBuckets.primary.length >= 2, `Missing Primary SEO for ${tc.query}`);
      assert.ok(enBuckets.secondary.length >= 2, `Missing Secondary SEO for ${tc.query}`);
      assert.ok(enBuckets.locationBased.length >= 1, `Missing Location SEO for ${tc.query}`);

      for (const kw of enBuckets.all) {
        assert.ok(
          !/\b(best|top[- ]?rated|#1|number one|most popular)\b/i.test(kw),
          `Superlative leaked into SEO keyword: "${kw}"`,
        );
      }

      // 3. Multi-type Feedback Questions (rating/boolean/multiple/text) + EN/HI/MR/Hinglish translations
      const qTypes = new Set(tpl.questionBank.map((q) => q.type));
      assert.ok(qTypes.has('rating'), `${tc.query} should include rating question`);
      assert.ok(qTypes.has('boolean'), `${tc.query} should include boolean Yes/No question`);
      assert.ok(qTypes.has('text'), `${tc.query} should include text question`);

      seenQuestionPrompts.add(tpl.questionBank[1]?.prompt || tpl.questionBank[0].prompt);

      for (const q of tpl.questionBank) {
        const hi = localizeQuestion(q, 'hi');
        const mr = localizeQuestion(q, 'mr');
        const hinglish = localizeQuestion(q, 'hinglish');
        assert.ok(hi.prompt.trim().length > 0);
        assert.ok(mr.prompt.trim().length > 0);
        assert.ok(hinglish.prompt.trim().length > 0);
      }

      // 4. Contextual fallback review composer + ready drafts work cleanly
      const fallback = composeGroundedFallbackReview({
        businessName: tc.sampleName,
        category: tpl.legacyCategory,
        subcategoryName: tpl.subcategoryName,
        businessDescription: tpl.sampleDescription,
        responses: [
          { question: tpl.questionBank[0].prompt, answers: ['Excellent'] },
          {
            question: tpl.questionBank[1].prompt,
            answers: [tpl.productsSchema.suggestions[0] || tpl.servicesSchema.suggestions[0]],
          },
        ],
        style: 'detailed',
        language: 'en',
        servicesOffered: tpl.servicesSchema.suggestions.slice(0, 3),
        productsOffered: tpl.productsSchema.suggestions.slice(0, 3),
        seoKeywords: enBuckets.primary,
        selectedOptionCount: 3,
      });
      assert.ok(fallback.reviewText.length > 30);

      const instant = selectContextualReadyDrafts({
        businessName: tc.sampleName,
        category: tpl.legacyCategory,
        subcategoryId: tpl.subcategoryId,
        subcategoryName: tpl.subcategoryName,
        locality: tc.locality,
        city: tc.city,
        servicesOffered: tpl.servicesSchema.suggestions.slice(0, 3),
        productsOffered: tpl.productsSchema.suggestions.slice(0, 3),
        seoKeywords: enBuckets.all,
        language: 'en',
        count: 5,
        seed: 2,
      });
      assert.equal(instant.length, 5);
    }

    assert.ok(seenBadges.size >= 8, 'Each category should showcase distinct UI badges');
    assert.ok(seenQuestionPrompts.size >= 6, 'Feedback prompts must adapt by business domain');
  });

  it('infers exact subcategories non-destructively for legacy business records', () => {
    assert.equal(
      inferSubcategoryForLegacyBusiness({
        category: 'Fast Food & Street Food',
        name: 'Al-Bake Shawarma',
        productsOffered: ['Classic Chicken Shawarma'],
      }).subcategoryId,
      'shawarma_shop',
    );
    assert.equal(
      inferSubcategoryForLegacyBusiness({
        category: 'Healthcare',
        name: 'BrightSmile Dental Care',
        servicesOffered: ['Root Canal', 'Teeth Scaling'],
      }).subcategoryId,
      'dental_clinic',
    );
    assert.equal(
      inferSubcategoryForLegacyBusiness({
        category: 'Cafes & Bakeries',
        name: 'Third Wave Coffee',
        productsOffered: ['Iced Espresso', 'Cold Brew'],
      }).subcategoryId,
      'coffee_shop',
    );
  });

  it('keeps firestore.rules synchronized and Vercel API function count within <= 12 limit', () => {
    const rootDir = path.resolve(import.meta.dirname, '..');
    const rules = fs.readFileSync(path.join(rootDir, 'firestore.rules'), 'utf8');

    for (const requiredToken of [
      "'categoryId'",
      "'typeId'",
      "'subcategoryId'",
      "'subcategoryName'",
      "'templateVersion'",
      "'businessDescription'",
      "'operatingHours'",
      "'customAttributes'",
      'match /businessCategories/{categoryId}',
      'match /businessTypes/{typeId}',
      'match /businessTemplates/{templateId}',
      'match /feedbackTemplates/{templateId}',
    ]) {
      assert.ok(rules.includes(requiredToken), `Missing ${requiredToken} in firestore.rules`);
    }

    // Count non-helper serverless endpoint files inside api/
    const countApiEndpoints = (dir: string): number => {
      let count = 0;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.isDirectory()) {
          if (!entry.name.startsWith('_')) {
            count += countApiEndpoints(path.join(dir, entry.name));
          }
        } else if (entry.name.endsWith('.ts') && !entry.name.startsWith('_')) {
          count += 1;
        }
      }
      return count;
    };
    const fnCount = countApiEndpoints(path.join(rootDir, 'api'));
    assert.ok(fnCount <= 12, `Vercel function count (${fnCount}) exceeds 12 limit`);
  });
});
