import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { Business, FeedbackQuestion, ReviewEvent } from '../src/types';
import {
  buildMonthlyGoalCustomAttributesPatch,
  computeBusinessAnalyticsInsights,
  getMonthlyRedirectGoal,
  getOfferingTerminology,
} from '../src/utils/analyticsInsights';
import { mergeStaffOptionsIntoQuestions } from '../src/utils/knowledgeProfilePure';

const SAMPLE_BIZ: Business = {
  id: 'biz-ilaaqa',
  ownerId: 'owner-1',
  clientEmail: 'owner@ilaaqa.in',
  clientAccessLevel: 'full',
  enabledFeatures: {
    aiReviewDrafts: true,
    customQuestions: true,
    pdfPosterExport: true,
    analyticsView: true,
    inStoreQrStands: true,
    weeklyReports: true,
    formTemplates: true,
    qrStudio: true,
    brandingSettings: true,
  },
  slug: 'ilaaqa-cafe',
  name: 'Ilaaqa Cafe',
  category: 'Cafes & Bakeries',
  address: 'Kamothe, Navi Mumbai',
  locality: 'Kamothe',
  city: 'Navi Mumbai',
  productsOffered: ['Salt and Caramel Cold Coffee', 'Paneer Shawarma', 'Hazelnut Frappe'],
  servicesOffered: ['Quick Takeaway'],
  publicStaffOptions: [
    { id: 'st_rahul', fullName: 'Rahul', designation: 'Barista' },
    { id: 'st_priya', fullName: 'Priya', designation: 'Counter Lead' },
  ],
  customAttributes: {
    monthlyRedirectGoal: '40',
  },
  packageTier: 'standard_plus',
  phone: '9999999999',
  contactEmail: 'hello@ilaaqa.in',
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
  questions: [],
};

test('TC-BI-01: computeBusinessAnalyticsInsights ranks Top Dishes, Staff Scorecard, Monthly Goal, Language %, Peak Hours & 3-Bullet Takeaways', () => {
  // Saturday evening 18:30 local time in December 2026
  const satEveningMs = new Date(2026, 11, 5, 18, 30, 0).getTime();
  const satEvening2Ms = new Date(2026, 11, 5, 19, 15, 0).getTime();
  const tueMorningMs = new Date(2026, 11, 8, 9, 30, 0).getTime();

  const events: ReviewEvent[] = [
    {
      id: 'ev1',
      businessId: SAMPLE_BIZ.id,
      ownerId: SAMPLE_BIZ.ownerId,
      slug: SAMPLE_BIZ.slug,
      eventType: 'scan',
      reviewStyle: 'short',
      sentiment: '',
      selectedHighlights: [],
      sessionId: 'sess_1',
      createdAt: satEveningMs,
    },
    {
      id: 'ev2',
      businessId: SAMPLE_BIZ.id,
      ownerId: SAMPLE_BIZ.ownerId,
      slug: SAMPLE_BIZ.slug,
      eventType: 'scan',
      reviewStyle: 'short',
      sentiment: '',
      selectedHighlights: [],
      sessionId: 'sess_2',
      createdAt: satEvening2Ms,
    },
    {
      id: 'ev3',
      businessId: SAMPLE_BIZ.id,
      ownerId: SAMPLE_BIZ.ownerId,
      slug: SAMPLE_BIZ.slug,
      eventType: 'scan',
      reviewStyle: 'short',
      sentiment: '',
      selectedHighlights: [],
      sessionId: 'sess_3',
      createdAt: tueMorningMs,
    },
    // Customer 1: 5-star review mentioning Cold Coffee & Rahul
    {
      id: 'ev4',
      businessId: SAMPLE_BIZ.id,
      ownerId: SAMPLE_BIZ.ownerId,
      slug: SAMPLE_BIZ.slug,
      eventType: 'generate',
      reviewStyle: 'short',
      sentiment: 'positive',
      language: 'en',
      selectedHighlights: ['Rating: 5★', 'Staff: Rahul', 'Salt and Caramel Cold Coffee'],
      sessionId: 'sess_1',
      createdAt: satEveningMs,
    },
    {
      id: 'ev5',
      businessId: SAMPLE_BIZ.id,
      ownerId: SAMPLE_BIZ.ownerId,
      slug: SAMPLE_BIZ.slug,
      eventType: 'copy_redirect',
      reviewStyle: 'short',
      sentiment: 'positive',
      language: 'en',
      selectedHighlights: ['Rating: 5★', 'Staff: Rahul', 'Salt and Caramel Cold Coffee'],
      sessionId: 'sess_1',
      createdAt: satEveningMs,
    },
    // Customer 2: 2-star negative review mentioning Paneer Shawarma & Priya (1 redirect check)
    {
      id: 'ev6',
      businessId: SAMPLE_BIZ.id,
      ownerId: SAMPLE_BIZ.ownerId,
      slug: SAMPLE_BIZ.slug,
      eventType: 'generate',
      reviewStyle: 'short',
      sentiment: 'negative',
      language: 'hinglish',
      selectedHighlights: ['Rating: 2★', 'Priya — Counter Lead', 'Paneer Shawarma'],
      sessionId: 'sess_2',
      createdAt: satEvening2Ms,
    },
    // Customer 3: Ready AI Draft 4-star review mentioning Cold Coffee
    {
      id: 'ev7',
      businessId: SAMPLE_BIZ.id,
      ownerId: SAMPLE_BIZ.ownerId,
      slug: SAMPLE_BIZ.slug,
      eventType: 'copy_redirect',
      reviewStyle: 'detailed',
      sentiment: 'positive',
      language: 'en',
      selectedHighlights: [
        'instant-ai-draft',
        'Mode: Ready AI Drafts',
        'Rating: 4★',
        'Salt and Caramel Cold Coffee',
      ],
      sessionId: 'sess_3',
      createdAt: tueMorningMs,
    },
  ];

  const insights = computeBusinessAnalyticsInsights(events, SAMPLE_BIZ, events, {
    nowMs: tueMorningMs,
  });

  // Goal progress: 2 redirects out of custom goal 40
  assert.equal(getMonthlyRedirectGoal(SAMPLE_BIZ), 40);
  assert.equal(insights.monthlyGoal.target, 40);
  assert.equal(insights.monthlyGoal.achievedThisMonth, 2);
  assert.equal(insights.monthlyGoal.remaining, 38);
  assert.equal(insights.monthlyGoal.progressPct, 5);

  const nextAttrs = buildMonthlyGoalCustomAttributesPatch(SAMPLE_BIZ, 100);
  assert.equal(nextAttrs.monthlyRedirectGoal, '100');

  // Top Dishes: Salt and Caramel Cold Coffee leads with 2 Google redirects and 4.5★ avg (5 & 4)
  assert.equal(insights.topItems[0].name, 'Salt and Caramel Cold Coffee');
  assert.equal(insights.topItems[0].googleRedirects, 2);
  assert.equal(insights.topItems[0].avgRating, 4.5);

  const shawarma = insights.topItems.find((i) => i.name === 'Paneer Shawarma');
  assert.ok(shawarma);
  assert.equal(shawarma.negativeCount, 1);
  assert.equal(shawarma.avgRating, 2);

  // Staff Scorecard: Rahul (5.0★ pos), Priya (2.0★ neg flagged)
  const rahul = insights.staffScorecard.find((s) => s.name === 'Rahul');
  const priya = insights.staffScorecard.find((s) => s.name === 'Priya');
  assert.ok(rahul && priya);
  assert.equal(rahul.role, 'Barista');
  assert.equal(rahul.mentions, 1);
  assert.equal(rahul.avgRating, 5);
  assert.equal(rahul.positiveCount, 1);
  assert.equal(priya.mentions, 1);
  assert.equal(priya.avgRating, 2);
  assert.equal(priya.negativeCount, 1);

  // Language Breakdown: EN vs Hinglish > 0
  const enStat = insights.languageBreakdown.find((l) => l.code === 'en');
  const hingStat = insights.languageBreakdown.find((l) => l.code === 'hinglish');
  assert.ok(enStat && hingStat);
  assert.ok(enStat.pct > hingStat.pct && hingStat.pct > 0);

  // Peak Hours / Busy Day: Saturday Evening (2 scans)
  assert.match(insights.peakHeatmap.peakLabel, /Sat/);
  assert.match(insights.peakHeatmap.peakLabel, /5–8 PM/);

  // 3-Bullet Love & Fix Takeaway highlights Cold Coffee / Rahul in Loved and Shawarma / Priya in Watch out
  assert.match(insights.loveAndFix.lovedBullet, /Salt and Caramel Cold Coffee/);
  assert.match(insights.loveAndFix.fixBullet, /Paneer Shawarma|Priya/);
  assert.match(insights.loveAndFix.tipBullet, /Sat · 5–8 PM/);
});

test('TC-BI-02: mergeStaffOptionsIntoQuestions automatically syncs Name + Role staff into Question Builder', () => {
  const baseQuestions: FeedbackQuestion[] = [
    {
      id: 'q-highlights',
      prompt: 'What stood out?',
      type: 'multiple',
      options: ['Taste', 'Service'],
      required: false,
      enabled: true,
    },
    {
      id: 'q-open-feedback',
      prompt: 'Anything else?',
      type: 'text',
      options: [],
      required: false,
      enabled: true,
    },
  ];

  const synced = mergeStaffOptionsIntoQuestions(baseQuestions, [
    { id: 's1', fullName: 'Rahul', designation: 'Barista' },
    { id: 's2', fullName: 'Priya', designation: 'Counter Lead' },
  ]);

  const staffQ = synced.find((q) => q.id === 'q-staff-assisted');
  assert.ok(staffQ, 'Should automatically insert q-staff-assisted before open feedback');
  assert.deepEqual(staffQ.options, [
    'Rahul · Barista',
    'Priya · Counter Lead',
    'Whole team / Not sure',
  ]);
  assert.equal(synced[synced.length - 1].id, 'q-open-feedback');

  // Updating staff later refreshes options in place cleanly
  const updated = mergeStaffOptionsIntoQuestions(synced, [
    { id: 's3', fullName: 'Aman', designation: 'Chef' },
  ]);
  const updatedStaffQ = updated.find((q) => q.id === 'q-staff-assisted');
  assert.deepEqual(updatedStaffQ?.options, ['Aman · Chef', 'Whole team / Not sure']);
});

test('TC-BI-03: Client Portal uses simplified BI & Staff UI while Business Management Portal exposes full BI & Analytics', () => {
  const clientSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/ClientPortalView.tsx'),
    'utf8',
  );
  const biWorkspaceSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/BusinessIntelligenceWorkspace.tsx'),
    'utf8',
  );
  const adminBiSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/AdminBusinessIntelligenceTab.tsx'),
    'utf8',
  );
  const overviewSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/OverviewTab.tsx'),
    'utf8',
  );

  assert.ok(clientSrc.includes('BusinessInsightsPanel'));
  assert.ok(clientSrc.includes('shouldUseAdminPrivilegesInClientPortal'));
  assert.ok(clientSrc.includes('simpleMode={!portalIsAdmin}'));
  assert.ok(biWorkspaceSrc.includes('Add Staff Member (Name & Role Only)'));
  assert.ok(biWorkspaceSrc.includes('Staff Name *'));
  assert.ok(biWorkspaceSrc.includes('Role / What they do'));
  assert.ok(adminBiSrc.includes('BusinessInsightsPanel'));
  assert.ok(overviewSrc.includes('BusinessInsightsPanel'));
});

test('TC-BI-04: Category-aware BI terminology renders Top Products & Services for Clothing & Apparel instead of Top Dishes', () => {
  const clothingTerms = getOfferingTerminology('Clothing & Apparel', 'Clothing Store');
  assert.equal(clothingTerms.topSectionTitle, 'Top Products & Services');
  assert.equal(clothingTerms.emptyMentionsTitle, 'No product or service mentions yet');
  assert.equal(clothingTerms.pluralNoun, 'products');

  const foodTerms = getOfferingTerminology('Cafes & Bakeries', 'Coffee Shop');
  assert.equal(foodTerms.topSectionTitle, 'Top Dishes & Drinks');
  assert.equal(foodTerms.pluralNoun, 'dishes');

  const salonTerms = getOfferingTerminology('Hair Salons', 'Unisex Salon');
  assert.equal(salonTerms.topSectionTitle, 'Top Treatments & Services');

  const emptyClothingInsights = computeBusinessAnalyticsInsights(
    [],
    {
      ...SAMPLE_BIZ,
      id: 'biz-martand',
      category: 'Clothing & Apparel',
      productsOffered: ['Baggy Jeans', 'Straight Fit Jeans', 'T-Shirt'],
      servicesOffered: [],
    },
    [],
  );
  assert.match(emptyClothingInsights.loveAndFix.lovedBullet, /top-loved products and staff/i);
  assert.equal(/dish/i.test(emptyClothingInsights.loveAndFix.lovedBullet), false);

  const insightsPanelSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/BusinessInsightsPanel.tsx'),
    'utf8',
  );
  assert.ok(insightsPanelSrc.includes('terminology.topSectionTitle'));
  assert.ok(insightsPanelSrc.includes('terminology.emptyMentionsTitle'));
  assert.equal(insightsPanelSrc.includes('Top Dishes &amp; Services'), false);
});
