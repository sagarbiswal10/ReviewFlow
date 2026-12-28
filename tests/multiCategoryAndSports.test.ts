import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_BUSINESS_CATEGORIES,
  DEFAULT_BUSINESS_TYPES,
  DEFAULT_SUBCATEGORY_TEMPLATES,
  inferSubcategoryForLegacyBusiness,
} from '../src/data/businessTaxonomy';
import {
  combineCategoriesDisplayLabel,
  suggestCategoriesFromBusinessInfo,
} from '../src/utils/categorySuggestionEngine';
import {
  buildDynamicDashboardConfig,
  mapToClosestLegacyCategory,
} from '../src/utils/dynamicUiEngine';

describe('Clean unbundled taxonomy, Sports Retail & Multi-Category engine', () => {
  it('removes Mind/Yoga/Sports mashup and isolates Sports Retail under Retail & Shopping', () => {
    assert.ok(
      !DEFAULT_BUSINESS_TYPES.some((t) => /mind,\s*yoga\s*&\s*sports/i.test(t.name)),
      'Mind, Yoga & Sports mashup type must be removed',
    );
    const fitnessCat = DEFAULT_BUSINESS_CATEGORIES.find((c) => c.categoryId === 'cat_fitness_sports');
    assert.equal(fitnessCat?.name, 'Fitness & Gyms');

    const sportsRetailType = DEFAULT_BUSINESS_TYPES.find((t) => t.typeId === 'type_sports_retail');
    assert.ok(sportsRetailType, 'Dedicated Sports & Athletic Retail type should exist');
    assert.equal(sportsRetailType.categoryId, 'cat_retail_shopping');

    const sportsSub = DEFAULT_SUBCATEGORY_TEMPLATES.find((t) => t.subcategoryId === 'sports_goods_store');
    assert.equal(sportsSub?.typeId, 'type_sports_retail');
    assert.equal(sportsSub?.legacyCategory, 'Sports Shops');

    const sportswearSub = DEFAULT_SUBCATEGORY_TEMPLATES.find((t) => t.subcategoryId === 'sportswear_footwear_store');
    assert.equal(sportswearSub?.typeId, 'type_sports_retail');
    assert.equal(sportswearSub?.legacyCategory, 'Sports Shops');

    const yogaType = DEFAULT_BUSINESS_TYPES.find((t) => t.typeId === 'type_yoga_mindfulness');
    const academyType = DEFAULT_BUSINESS_TYPES.find((t) => t.typeId === 'type_sports_academies');
    assert.ok(yogaType && academyType, 'Yoga and Sports Academies must be separate types');
  });

  it('suggests Sports Retail categories (never Gym/Yoga/Turf) for Nike & Puma sports shops', () => {
    const matches = suggestCategoriesFromBusinessInfo({
      name: 'Apex Athletic House',
      description: 'Multi-brand sports shop selling original Nike, Puma, and Adidas running shoes, jerseys, tracksuits, and cricket bats.',
    });
    const ids = matches.map((m) => m.template.subcategoryId);
    assert.ok(
      ids.includes('sportswear_footwear_store') && ids.includes('sports_goods_store'),
      `Expected sportswear & sports shop suggestions, got: ${ids.join(', ')}`,
    );
    assert.ok(!ids.includes('gym'), 'Must NOT suggest Gym for a Nike/Puma sports shop');
    assert.ok(!ids.includes('yoga_studio'), 'Must NOT suggest Yoga for a Nike/Puma sports shop');
    assert.ok(!ids.includes('sports_turf_academy'), 'Must NOT suggest Turf Academy for a sports shop');

    const inferred = inferSubcategoryForLegacyBusiness({
      name: 'StrideX Sports',
      productsOffered: ['Nike Running Shoes', 'Puma Jerseys'],
    });
    assert.equal(inferred.legacyCategory, 'Sports Shops');
    assert.equal(
      mapToClosestLegacyCategory({
        customBusinessType: 'Nike & Puma Sports Shop',
        mainCategory: 'Fitness & Gyms',
      }),
      'Sports Shops',
    );
  });

  it('supports multi-category Cake Shop + Bakery while keeping Cake-only shops focused on cakes', () => {
    const combo = suggestCategoriesFromBusinessInfo({
      description: 'Cake shop and bakery serving custom birthday cakes, fresh bread, puffs, cookies, and rusks.',
    });
    const comboIds = combo.map((m) => m.template.subcategoryId);
    assert.ok(comboIds.includes('cake_shop'), 'Combo shop should suggest Cake Shop');
    assert.ok(comboIds.includes('bakery'), 'Combo shop should suggest Bakery');

    const cakeOnly = suggestCategoriesFromBusinessInfo({
      description: 'Custom birthday cakes, anniversary cakes, eggless truffle cake, and red velvet cakes only.',
    });
    assert.equal(cakeOnly[0]?.template.subcategoryId, 'cake_shop');
    assert.ok(
      !cakeOnly.some((m) => m.template.subcategoryId === 'bakery'),
      'Cake-only shop should not force Bakery suggestion',
    );

    assert.equal(combineCategoriesDisplayLabel('Cake Shop', ['Bakery']), 'Cake Shop + Bakery');
    assert.equal(combineCategoriesDisplayLabel('Cake Shop', []), 'Cake Shop');
  });

  it('tailors Business Intelligence dynamic workspace for Sports Retail and Cake vs Cake+Bakery', () => {
    const sportsCfg = buildDynamicDashboardConfig({
      businessName: 'ProPlay Sports',
      mainCategory: 'Sports Shops',
      customBusinessType: 'Sports Shop & Gear Store',
      secondaryActivities: ['Sportswear & Sneaker Store'],
      businessDescription: 'Nike and Puma running shoes, jerseys, cricket bats',
    });
    assert.equal(sportsCfg.iconKey, 'ShoppingBag');
    assert.match(sportsCfg.productsSectionTitle, /Sports Gear|Footwear/i);
    assert.ok(!/gym|workout|trainer/i.test(sportsCfg.servicesSectionTitle));

    const cakeOnlyCfg = buildDynamicDashboardConfig({
      businessName: 'Velvet Crumb',
      mainCategory: 'Cafes & Bakeries',
      customBusinessType: 'Cake Shop',
      secondaryActivities: [],
    });
    assert.equal(cakeOnlyCfg.productsSectionTitle, 'Signature & Custom Cakes');

    const cakeBakeryCfg = buildDynamicDashboardConfig({
      businessName: 'Velvet Crumb',
      mainCategory: 'Cafes & Bakeries',
      customBusinessType: 'Cake Shop',
      secondaryActivities: ['Bakery'],
    });
    assert.equal(cakeBakeryCfg.productsSectionTitle, 'Cakes, Breads & Bakery Items');
  });

  it('keeps Branding category selector admin-only and persists multi-category updates', () => {
    const rootDir = path.resolve(import.meta.dirname, '..');
    const branding = fs.readFileSync(path.join(rootDir, 'src/components/BrandingTab.tsx'), 'utf8');
    const selectorIdx = branding.indexOf('<DynamicCategorySelector');
    assert.ok(selectorIdx > 0, 'DynamicCategorySelector missing in BrandingTab');
    const preceding = branding.slice(Math.max(0, selectorIdx - 420), selectorIdx);
    assert.ok(preceding.includes('{isAdmin &&'), 'BrandingTab category selector must be gated by {isAdmin &&');

    const bizService = fs.readFileSync(path.join(rootDir, 'src/services/businessService.ts'), 'utf8');
    assert.ok(
      bizService.includes('updates.secondaryActivities !== undefined'),
      'updateBusiness must persist secondaryActivities',
    );
    assert.ok(
      bizService.includes('updates.customBusinessType !== undefined'),
      'updateBusiness must persist customBusinessType',
    );
  });
});
