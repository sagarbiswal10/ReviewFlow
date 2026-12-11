import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { PublicProfile } from '../src/types';
import { BusinessCatalogService } from '../src/services/businessCatalogService';
import { ReviewTemplateService } from '../src/services/reviewTemplateService';
import { PlaceholderResolver } from '../src/services/placeholderResolver';
import { ReviewValidationService } from '../src/services/reviewValidationService';
import { ReviewComposerService } from '../src/services/reviewComposerService';
import { selectContextualReadyDrafts } from '../api/_lib/reviewTemplateBank';

const SAMPLE_FOOD_PROFILE: PublicProfile = {
  businessId: 'biz_focaccia',
  ownerId: 'owner_1',
  slug: 'artisan-bistro',
  name: 'Artisan Bistro',
  category: 'Restaurants',
  subcategoryName: 'Cafe & Wraps',
  locality: 'Baner',
  city: 'Pune',
  productsOffered: ['Chicken Focaccia', 'Paneer Focaccia', 'Cheese Focaccia'],
  servicesOffered: ['Quick Counter Takeaway', 'Dine-In'],
  googleReviewUrl: 'https://www.google.com/maps',
  logoDataUrl: '',
  branding: {
    primaryColor: '#0F766E',
    secondaryColor: '#0F172A',
    welcomeMessage: 'Welcome',
    thankYouMessage: 'Thanks',
    defaultReviewStyle: 'short',
  },
  qrConfig: {
    isActive: true,
    fgColor: '#0F172A',
    bgColor: '#FFFFFF',
    token: 'tok1234',
    includeLogo: false,
  },
  enabledFeatures: {
    aiReviewDrafts: true,
    customQuestions: true,
    pdfPosterExport: true,
    analyticsView: true,
    inStoreQrStands: true,
    gbpAutoReply: false,
    weeklyReports: true,
    formTemplates: true,
    qrStudio: true,
    brandingSettings: true,
  },
  questions: [],
};

test('TC-DRC-01: BusinessCatalogService loads live business items dynamically without hardcoding', () => {
  const catalog = BusinessCatalogService.fromProfile(SAMPLE_FOOD_PROFILE);
  assert.equal(catalog.businessName, 'Artisan Bistro');
  assert.deepEqual(
    catalog.products.map((p) => p.name),
    ['Chicken Focaccia', 'Paneer Focaccia', 'Cheese Focaccia'],
  );
  const switchable = BusinessCatalogService.getSwitchableItemNames(catalog, 'product');
  assert.equal(switchable[0], 'Chicken Focaccia');
  assert.ok(switchable.includes('Paneer Focaccia'));
});

test('TC-DRC-02: PlaceholderResolver detects drafted catalogue item and swaps Chicken Focaccia -> Paneer Focaccia inline', () => {
  const catalog = BusinessCatalogService.fromProfile(SAMPLE_FOOD_PROFILE);
  const drafted = 'Really happy with Artisan Bistro. Tried the Chicken Focaccia in Baner and loved the flavor!';
  const segments = PlaceholderResolver.tokenizeReviewWithCatalogueDropdowns(drafted, catalog);
  const dropdowns = segments.filter((s) => s.type === 'dropdown');
  assert.equal(dropdowns.length, 1);
  assert.equal(dropdowns[0].matchedItemName, 'Chicken Focaccia');

  const swapped = PlaceholderResolver.replaceDraftSegmentItem(
    drafted,
    catalog,
    dropdowns[0].slotIndex,
    'Paneer Focaccia',
  );
  assert.equal(
    swapped,
    'Really happy with Artisan Bistro. Tried the Paneer Focaccia in Baner and loved the flavor!',
  );
});

test('TC-DRC-03: ReviewTemplateService adapts per category and ReviewValidationService blocks empty submissions', () => {
  const foodTpl = ReviewTemplateService.getTemplateForCategory('Restaurants');
  const salonTpl = ReviewTemplateService.getTemplateForCategory('Hair Salons');
  const gymTpl = ReviewTemplateService.getTemplateForCategory('Gyms');
  const hotelTpl = ReviewTemplateService.getTemplateForCategory('Hotels');

  assert.equal(foodTpl.domain, 'food');
  assert.equal(salonTpl.domain, 'salon');
  assert.equal(gymTpl.domain, 'fitness');
  assert.equal(hotelTpl.domain, 'hospitality');

  // Product-only without any opinion must not compose a review
  const invalid = ReviewValidationService.validateSelections({ item: 'Paneer Focaccia' }, 'en');
  assert.equal(invalid.valid, false);
});

test('TC-DRC-04: Hybrid composer preserves negative + positive balance without fabricating claims across EN/HI/MR/Hinglish', async () => {
  const catalog = BusinessCatalogService.fromProfile(SAMPLE_FOOD_PROFILE);
  const template = ReviewTemplateService.getTemplateForCategory(SAMPLE_FOOD_PROFILE.category);

  for (const lang of ['en', 'hi', 'mr', 'hinglish'] as const) {
    const res = await ReviewComposerService.composeReview({
      catalog,
      template,
      language: lang,
      selections: {
        item: 'Paneer Focaccia',
        itemExperience: 'exp_not_satisfied',
        staff: 'staff_helpful',
        pricing: 'price_value',
        overall: 'overall_visit_again',
      },
      useAiPolish: false,
    });
    assert.equal(res.ok, true);
    assert.ok(res.reviewText.includes('Paneer Focaccia'));
    assert.ok(res.reviewText.includes('Artisan Bistro'));
    const check = ReviewValidationService.validateComposedDraft({
      text: res.reviewText,
      template,
      selections: {
        item: 'Paneer Focaccia',
        itemExperience: 'exp_not_satisfied',
        staff: 'staff_helpful',
        pricing: 'price_value',
        overall: 'overall_visit_again',
      },
      language: lang,
    });
    assert.equal(check.valid, true, `Validation issues for ${lang}: ${check.issues.join(', ')}`);
  }
});

test('TC-DRC-05: 5 drafted reviews enforce exact order (1 Excellent Balanced, 2 Very Good Detailed, 3 Good Detailed, 4 Average Professional, 5 Poor Short) with business name populated', () => {
  const drafts = selectContextualReadyDrafts({
    businessName: 'Artisan Bistro',
    category: 'Restaurants',
    locality: 'Baner',
    city: 'Pune',
    productsOffered: ['Chicken Focaccia', 'Paneer Focaccia'],
    servicesOffered: ['Counter Takeaway'],
    seoKeywords: ['cafe in Baner', 'focaccia in Pune'],
    language: 'en',
    count: 5,
    seed: 1,
  });

  assert.equal(drafts.length, 5);
  const wc = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

  // Business name populated across cards 1..4 automatically
  assert.ok(drafts[0].includes('Artisan Bistro'));
  assert.ok(drafts[1].includes('Artisan Bistro'));
  assert.ok(drafts[2].includes('Artisan Bistro'));
  assert.ok(drafts[3].includes('Artisan Bistro'));

  // Cards 2 & 3 (Detailed) are longer than Card 1 (Balanced) and Card 5 (Poor Short)
  assert.ok(wc(drafts[1]) > wc(drafts[0]), `Card 2 (${wc(drafts[1])}w) > Card 1 (${wc(drafts[0])}w)`);
  assert.ok(wc(drafts[2]) > wc(drafts[0]), `Card 3 (${wc(drafts[2])}w) > Card 1 (${wc(drafts[0])}w)`);
  assert.notEqual(drafts[1], drafts[2], 'Detailed cards 2 and 3 must be distinct');

  // Card 4 is Average Professional; Card 5 is Poor Short
  assert.match(drafts[3].toLowerCase(), /okay|decent|average|fair|fine|acceptable|satisfactory/);
  assert.match(drafts[4].toLowerCase(), /disappointed|below|not satisfied|frustrated|would not recommend/);
  assert.ok(wc(drafts[4]) < wc(drafts[3]) || wc(drafts[4]) <= 26, `Card 5 should be short (${wc(drafts[4])}w)`);

  // DynamicReviewComposer component exists & CustomerReviewFlow applies starter item selections cleanly as text
  const flowSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/CustomerReviewFlow.tsx'),
    'utf8',
  );
  assert.ok(flowSrc.includes('DynamicReviewComposer'));
  assert.ok(flowSrc.includes('applySelectedItemsToDraft'));
  assert.ok(flowSrc.includes('What dishes or drinks did you have?'));
  assert.ok(flowSrc.includes('How was your experience?'));
});

test('TC-DRC-06: PlaceholderResolver.applySelectedItemsToDraft weaves customer-picked dishes cleanly into plain review text', () => {
  const cafeCatalog = BusinessCatalogService.fromProfile({
    ...SAMPLE_FOOD_PROFILE,
    businessId: 'cafe-ilaaqa',
    name: 'Ilaaqa Cafe',
    category: 'Cafes & Bakeries',
    productsOffered: ['Salt and Caramel Cold Coffee', 'Hazelnut Frappe', 'Paneer Tikka Sandwich'],
    servicesOffered: ['Dine-In', 'Takeaway'],
  });

  const baseDraft = 'Had the Hazelnut Frappe at Ilaaqa Cafe and loved how smooth the brew tasted.';
  const updatedSingle = PlaceholderResolver.applySelectedItemsToDraft(
    baseDraft,
    cafeCatalog,
    ['Salt and Caramel Cold Coffee'],
    'en',
  );
  assert.ok(updatedSingle.includes('Salt and Caramel Cold Coffee'));
  assert.equal(updatedSingle.includes('Hazelnut Frappe'), false);

  const updatedMulti = PlaceholderResolver.applySelectedItemsToDraft(
    baseDraft,
    cafeCatalog,
    ['Salt and Caramel Cold Coffee', 'Paneer Tikka Sandwich'],
    'en',
  );
  assert.ok(updatedMulti.includes('Salt and Caramel Cold Coffee and Paneer Tikka Sandwich'));

  // Generic draft without catalogue item weaves crisp lead note instead of breaking text
  const genericDraft = 'Friendly vibes and quick service on our evening visit.';
  const updatedGeneric = PlaceholderResolver.applySelectedItemsToDraft(
    genericDraft,
    cafeCatalog,
    ['Salt and Caramel Cold Coffee'],
    'en',
  );
  assert.ok(updatedGeneric.includes('Salt and Caramel Cold Coffee'));
  assert.ok(updatedGeneric.includes(genericDraft));
});

test('TC-DRC-07: Clothing & Retail reviews avoid food phrasing ("Had the", "dishes") and previews support Mobile View', () => {
  const clothingCatalog = BusinessCatalogService.fromProfile({
    ...SAMPLE_FOOD_PROFILE,
    businessId: 'martand-apparel',
    name: 'Martand',
    category: 'Clothing & Apparel',
    subcategoryName: 'Clothing Store',
    productsOffered: ['Baggy Jeans', 'Straight Fit Jeans', 'T-Shirt'],
    servicesOffered: ['Custom Alterations'],
  });

  const genericClothingDraft = 'Good fabric quality and helpful sizing advice at Martand.';
  const updatedClothing = PlaceholderResolver.applySelectedItemsToDraft(
    genericClothingDraft,
    clothingCatalog,
    ['Baggy Jeans'],
    'en',
  );
  assert.ok(updatedClothing.includes('Picked up Baggy Jeans.'));
  assert.equal(updatedClothing.includes('Had the Baggy Jeans.'), false);

  const flowSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/CustomerReviewFlow.tsx'),
    'utf8',
  );
  assert.ok(flowSrc.includes('Which outfits or clothing items did you shop for?'));
  assert.ok(flowSrc.includes('Or type another outfit / clothing item (optional)...'));

  const clientPortalSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/ClientPortalView.tsx'),
    'utf8',
  );
  const adminSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/ManagementConsoleView.tsx'),
    'utf8',
  );
  assert.ok(clientPortalSrc.includes('Mobile View'));
  assert.ok(clientPortalSrc.includes('max-w-[390px]'));
  assert.ok(adminSrc.includes('Mobile View'));
  assert.ok(adminSrc.includes('max-w-[390px]'));
});

test('TC-DRC-08: Dynamic Composer has its own standalone button outside Instant AI Drafts and guided drafts cache per language until Regenerate', () => {
  const flowSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/CustomerReviewFlow.tsx'),
    'utf8',
  );
  assert.equal(flowSrc.includes('Customize Sentence'), false);
  assert.ok(flowSrc.includes('aria-label="Instant Review Mode Switcher"'));
  assert.ok(flowSrc.includes('5 Ready AI Drafts'));
  assert.ok(flowSrc.includes('Dynamic Composer'));
  assert.ok(flowSrc.includes('generatedDraftByLangRef'));
  assert.ok(flowSrc.includes('applyInstantDraftEmojis'));
});

test('TC-DRC-09: Question Builder edits Dynamic Composer sentences & options cleanly and UI renders bigger interactive chip controls', async () => {
  const {
    DYNAMIC_COMPOSER_CONFIG_ID,
    extractDynamicComposerConfig,
    extractGuidedQuestions,
    mergeDynamicComposerIntoQuestions,
  } = await import('../src/utils/dynamicComposerConfig');

  const baseGuided = [
    {
      id: 'q-1',
      prompt: 'What did you order?',
      type: 'multiple' as const,
      options: ['Paneer Focaccia', 'Cold Coffee'],
      required: false,
      enabled: true,
    },
  ];

  const mergedQuestions = mergeDynamicComposerIntoQuestions(baseGuided, {
    heading: { en: 'Tell us how your bite was' },
    steps: [
      {
        id: 'step_lead',
        sentenceTemplate: { en: 'Tried {{item}} from {{biz}} and {{itemExperience}}.' },
      },
      { id: 'step_pricing', enabled: false },
    ],
    fields: {
      itemExperience: {
        placeholder: { en: 'Pick taste vibe' },
        options: [
          {
            id: 'custom_crispy',
            sentiment: 'positive',
            labels: { en: 'Super crispy & flavorful' },
          },
        ],
      },
    },
  });

  assert.equal(mergedQuestions.length, 2);
  assert.equal(mergedQuestions[1].id, DYNAMIC_COMPOSER_CONFIG_ID);
  assert.equal(extractGuidedQuestions(mergedQuestions).length, 1);
  assert.ok(extractDynamicComposerConfig(mergedQuestions)?.fields?.itemExperience);

  const customizedProfile: PublicProfile = {
    ...SAMPLE_FOOD_PROFILE,
    questions: mergedQuestions,
  };
  const customTemplate = ReviewTemplateService.getTemplateForBusiness(customizedProfile);
  assert.equal(customTemplate.heading.en, 'Tell us how your bite was');
  assert.equal(
    customTemplate.steps.some((s) => s.id === 'step_pricing'),
    false,
    'Disabled step_pricing must be hidden',
  );
  assert.equal(customTemplate.fieldsById.itemExperience.placeholder.en, 'Pick taste vibe');
  assert.equal(
    customTemplate.fieldsById.itemExperience.options?.[0].labels.en,
    'Super crispy & flavorful',
  );

  const catalog = BusinessCatalogService.fromProfile(customizedProfile);
  const res = await ReviewComposerService.composeReview({
    catalog,
    template: customTemplate,
    language: 'en',
    selections: {
      item: 'Paneer Focaccia',
      itemExperience: 'custom_crispy',
    },
    useAiPolish: false,
  });
  assert.equal(res.ok, true);
  assert.ok(res.reviewText.includes('Paneer Focaccia'));
  assert.ok(res.reviewText.toLowerCase().includes('super crispy & flavorful'));

  const qbSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/QuestionBuilderTab.tsx'),
    'utf8',
  );
  assert.ok(qbSrc.includes('DynamicComposerEditorSection'));
  assert.ok(qbSrc.includes('Dynamic Composer Questions &amp; Options'));

  const drcSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/DynamicReviewComposer.tsx'),
    'utf8',
  );
  assert.ok(drcSrc.includes('getTemplateForBusiness'));
  assert.ok(drcSrc.includes('text-[17px] sm:text-[19px]'));
  assert.ok(drcSrc.includes('renderFieldPickerTray'));
});


