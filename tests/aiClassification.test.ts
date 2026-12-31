import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  analyzeRawBusinessTextDeterministically,
  processBusinessIntelligenceRequest,
} from '../api/_lib/businessUnderstandingEngine';
import {
  BusinessContextService,
  ExperienceAnalysisService,
  VoiceReviewGenerator,
} from '../api/_lib/voiceReviewService';
import {
  applyClassificationToKnowledgeProfile,
  computeClassificationSourceHash,
  reconcileBusinessClassification,
  synthesizeFallbackKnowledgeProfile,
  validateAndDedupeClassification,
} from '../src/utils/knowledgeProfilePure';
import type { AiBusinessClassification } from '../src/types';

describe('AI-Powered Dynamic Business Classification & Scrib Workspace Loader', () => {
  it('classifies the sports retail example into specific primary category and subcategories without duplicates', async () => {
    const description =
      'We sell cricket equipment, badminton rackets, footballs, sports shoes, gym accessories, and sportswear.';
    const res = await processBusinessIntelligenceRequest({
      action: 'classify_business',
      businessName: 'Apex Sports Hub',
      locality: 'Baner',
      city: 'Pune',
      description,
    });
    assert.equal(res.status, 200);
    const classification = res.data.classification as AiBusinessClassification;
    assert.ok(classification, 'classification payload must be present');
    assert.equal(classification.primaryCategory, 'Sports Equipment & Gear Retailer');
    assert.ok(classification.subcategories.includes('Cricket Equipment & Accessories'));
    assert.ok(classification.subcategories.includes('Badminton & Racket Equipment'));
    assert.ok(classification.subcategories.includes('Football Equipment'));
    assert.ok(classification.subcategories.includes('Sports Footwear'));
    assert.ok(classification.subcategories.includes('Sportswear & Athletic Apparel'));
    assert.ok(classification.subcategories.includes('Fitness Equipment & Accessories'));
    assert.ok(classification.industryTerminology.length >= 3);
    assert.ok(
      !classification.subcategories.some((s) => /yoga|gym membership|academy|turf/i.test(s)),
      'Sports equipment retailer must not receive unrelated gym/yoga/turf subcategories',
    );
  });

  it('rejects short descriptions and deduplicates/cleans invalid classification labels', async () => {
    const shortRes = await processBusinessIntelligenceRequest({
      action: 'classify_business',
      description: 'shop',
    });
    assert.equal(shortRes.status, 400);

    const validated = validateAndDedupeClassification({
      primaryCategory: 'Sports Equipment & Gear Retailer',
      subcategories: [
        'Sports Equipment & Gear Retailer', // duplicate of primary
        'Cricket Equipment & Accessories',
        'cricket equipment and accessories', // punctuation/case duplicate
        'General', // generic filler
        'Other Businesses', // generic filler
        'Badminton & Racket Equipment',
      ],
      industryTerminology: ['Racket Stringing', 'racket stringing', 'Bat Balance'],
    });
    assert.deepEqual(validated.subcategories, [
      'Cricket Equipment & Accessories',
      'Badminton & Racket Equipment',
    ]);
    assert.deepEqual(validated.industryTerminology, ['Racket Stringing', 'Bat Balance']);
  });

  it('reconciles automatic reclassification diffs and preserves owner-confirmed BI items', () => {
    const base = synthesizeFallbackKnowledgeProfile({
      id: 'biz_sports_1',
      ownerId: 'owner_1',
      clientEmail: 'owner@apex.in',
      name: 'Apex Sports Hub',
      address: 'Baner Road, Pune',
      category: 'Sports Shops',
      customBusinessType: 'Sports Equipment & Gear Retailer',
      secondaryActivities: ['Cricket Equipment & Accessories', 'Yoga Mats'],
      businessDescription: 'Cricket and yoga store',
      productsOffered: ['English Willow Bat'],
      servicesOffered: ['Bat Knocking'],
      businessHighlights: 'Authentic gear',
    });

    const nextClass: AiBusinessClassification = {
      primaryCategory: 'Sports Equipment & Gear Retailer',
      subcategories: [
        'Cricket Equipment & Accessories',
        'Badminton & Racket Equipment',
        'Sports Footwear',
      ],
      description: 'Cricket gear, badminton rackets, and running shoes.',
      industryTerminology: ['bat balance', 'racket stringing'],
      reviewContextSummary: 'Apex Sports Hub sells cricket, badminton, and sports footwear.',
      sourceDescriptionHash: computeClassificationSourceHash({
        businessName: 'Apex Sports Hub',
        description: 'Cricket gear, badminton rackets, and running shoes.',
      }),
      source: 'ai_description',
      status: 'classified',
      classifiedAt: new Date().toISOString(),
    };

    const { nextProfile, diff } = applyClassificationToKnowledgeProfile(base, nextClass);
    assert.equal(diff.primaryChanged, false);
    assert.deepEqual(diff.keptSubcategories, ['Cricket Equipment & Accessories']);
    assert.deepEqual(diff.removedSubcategories, ['Yoga Mats']);
    assert.deepEqual(diff.addedSubcategories, [
      'Badminton & Racket Equipment',
      'Sports Footwear',
    ]);
    // Existing owner-confirmed products & services must be preserved intact
    assert.ok(nextProfile.products.some((p) => p.name === 'English Willow Bat' && p.verificationStatus === 'owner_confirmed'));
    assert.ok(nextProfile.services.some((s) => s.name === 'Bat Knocking' && s.verificationStatus === 'owner_confirmed'));
    assert.equal(nextProfile.businessIdentity.customBusinessType, 'Sports Equipment & Gear Retailer');
    assert.deepEqual(nextProfile.businessIdentity.secondaryActivities, nextClass.subcategories);
    assert.equal(nextProfile.aiClassification?.primaryCategory, 'Sports Equipment & Gear Retailer');

    const det = analyzeRawBusinessTextDeterministically({
      businessName: 'Sweet Crumb',
      description: 'We run a custom cake shop specializing in birthday cakes and eggless truffle cakes.',
      sourceType: 'ai_description',
      sourceLabel: 'Test',
    });
    assert.equal(det.aiClassification?.primaryCategory, 'Custom Cake Shop');
    assert.ok(
      !det.aiClassification?.subcategories.some((s) => /bread|puff/i.test(s)),
      'Cake-only shop must not be classified with bread/puff bakery subcategories',
    );

    const h1 = computeClassificationSourceHash({ businessName: 'Apex', description: 'Cricket bats and balls' });
    const h2 = computeClassificationSourceHash({ businessName: 'Apex', description: 'Cricket bats and balls' });
    const h3 = computeClassificationSourceHash({ businessName: 'Apex', description: 'Cricket bats and badminton rackets' });
    assert.equal(h1, h2);
    assert.notEqual(h1, h3);

    const primaryDiff = reconcileBusinessClassification(
      { primaryCategory: 'Local Shop', subcategories: ['Shoes'] },
      { primaryCategory: 'Sports Equipment & Gear Retailer', subcategories: ['Sports Footwear'] },
    );
    assert.equal(primaryDiff.primaryChanged, true);
  });

  it('passes AI-generated primary category & subcategories into Review Bolo with strict grounding', () => {
    const first = BusinessContextService.resolveAndCache({
      businessId: 'biz_voice_ai_cls',
      businessName: 'Apex Sports Hub',
      category: 'Sports Shops',
      customBusinessType: 'Sports Equipment & Gear Retailer',
      secondaryActivities: ['Cricket Equipment & Accessories', 'Badminton & Racket Equipment'],
      productsOffered: ['English Willow Bat'],
      servicesOffered: ['Racket Stringing'],
      language: 'en',
    });
    assert.equal(first.cacheHit, false);
    assert.equal(first.context.customBusinessType, 'Sports Equipment & Gear Retailer');
    assert.deepEqual(first.context.secondaryActivities, [
      'Cricket Equipment & Accessories',
      'Badminton & Racket Equipment',
    ]);

    const analysis = ExperienceAnalysisService.analyzeTranscript({
      transcript: 'Great help choosing my badminton racket and quick stringing service at Apex Sports Hub.',
      context: first.context,
      language: 'en',
    });
    const prompt = VoiceReviewGenerator.buildSingleRequestPrompt({
      transcript: 'Great help choosing my badminton racket and quick stringing service at Apex Sports Hub.',
      language: 'en',
      analysis,
      context: first.context,
      matchedKeywords: [],
      seoBudget: 0,
    });
    assert.match(prompt, /Sports Equipment & Gear Retailer/);
    assert.match(prompt, /Badminton & Racket Equipment/);
    assert.match(prompt, /NEVER claim unmentioned items/i);

    const audioPrompt = VoiceReviewGenerator.buildSinglePassAudioToReviewPrompt({
      context: first.context,
      allowedLanguages: ['en', 'hi', 'mr', 'hinglish'],
    });
    assert.match(audioPrompt, /Sports Equipment & Gear Retailer/);
    assert.match(audioPrompt, /NEVER claim unmentioned items/i);
  });

  it('wires ScribWorkspaceLoader in App.tsx and removes manual DynamicCategorySelector from onboarding & branding', () => {
    const rootDir = path.resolve(import.meta.dirname, '..');
    const appSrc = fs.readFileSync(path.join(rootDir, 'src/App.tsx'), 'utf8');
    assert.ok(appSrc.includes('ScribWorkspaceLoader'), 'App.tsx must use ScribWorkspaceLoader');
    assert.ok(!appSrc.includes('Loading workspace...'), 'Old plain Loading workspace spinner must be removed');

    const loaderSrc = fs.readFileSync(
      path.join(rootDir, 'src/components/landing/scrib/ScribWorkspaceLoader.tsx'),
      'utf8',
    );
    assert.ok(loaderSrc.includes('rf-scrib-landing'), 'Loader must apply .rf-scrib-landing font/style scope');
    assert.ok(loaderSrc.includes('ScribPixelEmblem'), 'Loader must reuse landing page pixel emblem');

    const onboardingSrc = fs.readFileSync(path.join(rootDir, 'src/components/OnboardingModal.tsx'), 'utf8');
    assert.ok(
      onboardingSrc.includes('<AiBusinessClassificationPanel'),
      'OnboardingModal must render AiBusinessClassificationPanel',
    );
    assert.ok(
      !onboardingSrc.includes('<DynamicCategorySelector'),
      'OnboardingModal must remove manual DynamicCategorySelector',
    );
  });

  it('prevents button ripple layout expansion and keeps BI sub-tab navigation synced and click-safe', () => {
    const rootDir = path.resolve(import.meta.dirname, '..');
    const cssSrc = fs.readFileSync(path.join(rootDir, 'src/index.css'), 'utf8');
    assert.match(
      cssSrc,
      /\.rf-iridescent-ripple\s*\{[^}]*position:\s*absolute\s*!important/s,
      '.rf-iridescent-ripple must stay position: absolute !important so clicks never resize buttons',
    );
    assert.ok(
      cssSrc.includes('.rf-pearl-glass-btn-secondary > :not(.rf-iridescent-ripple):not(.absolute)'),
      '.rf-pearl-glass-btn-secondary child rule must exclude .rf-iridescent-ripple and .absolute',
    );
    assert.ok(
      cssSrc.includes('.rf-pearl-glass-btn-primary > :not(.rf-iridescent-ripple):not(.absolute)'),
      '.rf-pearl-glass-btn-primary child rule must exclude .rf-iridescent-ripple and .absolute',
    );

    const rippleHook = fs.readFileSync(
      path.join(rootDir, 'src/hooks/useIridescentButtonRipple.ts'),
      'utf8',
    );
    assert.ok(
      rippleHook.includes("ripple.style.position = 'absolute'"),
      'useIridescentButtonRipple must inline position: absolute on ripple spans',
    );

    const biSrc = fs.readFileSync(
      path.join(rootDir, 'src/components/BusinessIntelligenceWorkspace.tsx'),
      'utf8',
    );
    assert.ok(biSrc.includes('onSubTabChange'), 'BI workspace must support onSubTabChange syncing');
    assert.ok(biSrc.includes('handleSelectSubTab(id)'), 'BI sub-tabs must invoke handleSelectSubTab');

    const portalSrc = fs.readFileSync(
      path.join(rootDir, 'src/components/ClientPortalView.tsx'),
      'utf8',
    );
    assert.ok(portalSrc.includes('onSubTabChange='), 'ClientPortalView must pass onSubTabChange to BI workspace');
  });
});
