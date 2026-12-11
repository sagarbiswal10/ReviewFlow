import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import {
  PayloadTooLargeError,
  VISITOR_QUOTA_MAX_GENERATIONS,
  VISITOR_QUOTA_WINDOW_MS,
  checkRateLimit,
  clearMemoryReviewPoolsForTest,
  consumeRateLimitSlot,
  isOriginAllowed,
  processAdminSetClientPassword,
  processGbpProxy,
  processGenerateReply,
  processGenerateReview,
  processGenerateSeoKeywords,
  processValidateQrStandSlot,
  readSafeJsonBody,
  sanitizeLogError,
  verifyFirebaseIdToken,
} from '../api/_lib/apiCore.ts';

test('TC-API-01: isOriginAllowed allows same-host, empty origin, and configured ALLOWED_ORIGINS only (strict when empty)', () => {
  const prevAllowed = process.env.ALLOWED_ORIGINS;
  try {
    process.env.ALLOWED_ORIGINS = '';
    assert.equal(isOriginAllowed('', 'reviewflow-mocha.vercel.app'), true);
    assert.equal(isOriginAllowed('https://reviewflow-mocha.vercel.app', 'reviewflow-mocha.vercel.app'), true);
    assert.equal(isOriginAllowed('http://localhost:3000', 'localhost:3000'), true);
    assert.equal(isOriginAllowed('https://evil-site.com', 'reviewflow-mocha.vercel.app'), false);

    process.env.ALLOWED_ORIGINS = 'https://reviewflow-mocha.vercel.app';
    assert.equal(isOriginAllowed('https://reviewflow-mocha.vercel.app', 'other.com'), true);
    assert.equal(isOriginAllowed('https://evil-site.com', 'reviewflow-mocha.vercel.app'), false);
  } finally {
    if (prevAllowed === undefined) delete process.env.ALLOWED_ORIGINS;
    else process.env.ALLOWED_ORIGINS = prevAllowed;
  }
});

test('TC-API-02: checkRateLimit enforces request caps per bucket key', () => {
  const key = `qa-rate-limit-${Date.now()}`;
  assert.equal(checkRateLimit(key, 2, 10_000), true);
  assert.equal(checkRateLimit(key, 2, 10_000), true);
  assert.equal(checkRateLimit(key, 2, 10_000), false);
  assert.equal(checkRateLimit(`${key}-other`, 2, 10_000), true);
});

test('TC-API-03: processGenerateReview validates required businessName and feedback answers', async () => {
  const noBiz = await processGenerateReview({
    businessName: '   ',
    category: 'Restaurants',
    responses: [{ question: 'Food', answers: ['Great'] }],
    style: 'short',
  });
  assert.equal(noBiz.status, 400);

  const noFeedback = await processGenerateReview({
    businessName: 'Bella Bistro',
    category: 'Restaurants',
    responses: [],
    additionalComments: '   ',
    style: 'short',
    language: 'hi',
  });
  assert.equal(noFeedback.status, 400);
});

test('TC-API-04: processGenerateReply validates businessName and integer starRating bounds (1-5)', async () => {
  const noBiz = await processGenerateReply({
    businessName: '',
    starRating: 5,
    reviewComment: 'Great!',
  });
  assert.equal(noBiz.status, 400);

  for (const invalidRating of [0, 6, 3.5, NaN]) {
    const res = await processGenerateReply({
      businessName: 'Lumina Studio',
      starRating: invalidRating,
      reviewComment: 'Nice visit',
    });
    assert.equal(res.status, 400);
  }
});

test('TC-API-05: processGenerateSeoKeywords rejects blank businessName', async () => {
  const res = await processGenerateSeoKeywords({
    businessName: ' ',
    category: 'Hair Salons',
  });
  assert.equal(res.status, 400);
});

test('TC-API-06: processValidateQrStandSlot enforces slot range (1-100), clean businessId, and default quota (4)', async () => {
  const badBiz = await processValidateQrStandSlot({ businessId: '../hack', slotNumber: 1 });
  assert.equal(badBiz.status, 400);

  const badSlot = await processValidateQrStandSlot({ businessId: 'biz_123', slotNumber: 0 });
  assert.equal(badSlot.status, 400);

  const allowedSlot = await processValidateQrStandSlot({ businessId: 'biz_123', slotNumber: 4 });
  assert.equal(allowedSlot.status, 200);
  assert.equal(allowedSlot.data.allowed, true);
  assert.equal(allowedSlot.data.standId, 'biz_123_slot_4');

  const overQuota = await processValidateQrStandSlot({ businessId: 'biz_123', slotNumber: 5 });
  assert.equal(overQuota.status, 403);
  assert.equal(overQuota.data.allowed, false);
});

test('TC-API-07: processGbpProxy validates OAuth token, GBP resource paths, and supported actions', async () => {
  const noToken = await processGbpProxy({ action: 'list_locations', gbpAccessToken: '' });
  assert.equal(noToken.status, 400);

  const badLocation = await processGbpProxy({
    action: 'fetch_reviews',
    gbpAccessToken: 'fake-token',
    locationName: 'invalid/location/path',
  });
  assert.equal(badLocation.status, 400);

  const badReply = await processGbpProxy({
    action: 'publish_reply',
    gbpAccessToken: 'fake-token',
    locationName: 'accounts/123/locations/456',
    externalReviewId: 'bad/id',
    replyText: 'Thank you!',
  });
  assert.equal(badReply.status, 400);

  const unknownAction = await processGbpProxy({
    action: 'delete_everything' as never,
    gbpAccessToken: 'fake-token',
  });
  assert.equal(unknownAction.status, 400);
});

test('TC-API-08: processGenerateReview enforces max 5 generations with 5-minute auto-refresh window', async () => {
  assert.equal(VISITOR_QUOTA_MAX_GENERATIONS, 5);
  assert.equal(VISITOR_QUOTA_WINDOW_MS, 5 * 60 * 1000);

  const bizId = `biz_limit_${Date.now()}`;
  const visitorId = `vis_limit_${Date.now()}`;
  const bucketKey = `visitor:${bizId}:${visitorId}`;

  for (let i = 0; i < 5; i += 1) {
    const slot = consumeRateLimitSlot(bucketKey, VISITOR_QUOTA_MAX_GENERATIONS, VISITOR_QUOTA_WINDOW_MS);
    assert.equal(slot.allowed, true);
    assert.equal(slot.remaining, 4 - i);
    assert.ok(slot.resetAt > Date.now());
  }

  const blocked = await processGenerateReview({
    businessId: bizId,
    visitorId,
    businessName: 'Spice Villa',
    category: 'Restaurants',
    responses: [{ question: 'Food', answers: ['Good'] }],
    style: 'short',
    language: 'hinglish',
  });
  assert.equal(blocked.status, 429);
  assert.equal(blocked.data.quotaRemaining, 0);
  assert.ok(typeof blocked.data.quotaResetAt === 'number');
  assert.ok(String(blocked.data.error || '').includes('5'));

  // Verify automatic refresh after 5 minutes + 1ms
  const simKey = `visitor:sim_${Date.now()}`;
  const startMs = 1_700_000_000_000;
  for (let i = 0; i < 5; i += 1) {
    assert.equal(consumeRateLimitSlot(simKey, 5, VISITOR_QUOTA_WINDOW_MS, startMs + i * 1000).allowed, true);
  }
  assert.equal(consumeRateLimitSlot(simKey, 5, VISITOR_QUOTA_WINDOW_MS, startMs + 60_000).allowed, false);
  const refreshed = consumeRateLimitSlot(simKey, 5, VISITOR_QUOTA_WINDOW_MS, startMs + VISITOR_QUOTA_WINDOW_MS + 1);
  assert.equal(refreshed.allowed, true);
  assert.equal(refreshed.count, 1);
  assert.equal(refreshed.remaining, 4);
});

test('TC-API-09: readSafeJsonBody rejects payloads exceeding the configured byte limit and sanitizeLogError redacts keys', async () => {
  const smallReq = Readable.from([JSON.stringify({ ok: true })]) as AsyncIterable<unknown> & {
    body?: unknown;
  };
  const parsed = await readSafeJsonBody(smallReq, 1024);
  assert.equal(parsed.ok, true);

  const oversizedReq = Readable.from(['x'.repeat(2048)]) as AsyncIterable<unknown> & {
    body?: unknown;
  };
  await assert.rejects(() => readSafeJsonBody(oversizedReq, 1024), PayloadTooLargeError);

  const preParsedOversized = { body: { big: 'a'.repeat(2048) } } as AsyncIterable<unknown> & {
    body?: unknown;
  };
  await assert.rejects(() => readSafeJsonBody(preParsedOversized, 1024), PayloadTooLargeError);

  const cleanMsg = sanitizeLogError(new Error('Upstream failed using AIzaSyTestKey1234567890'));
  assert.equal(cleanMsg.includes('AIzaSyTestKey'), false);
  assert.ok(cleanMsg.includes('[redacted-key]'));
});

test('TC-API-10: verifyFirebaseIdToken rejects malformed tokens and accepts unverified email claims while SMTP verification is disabled', async () => {
  await assert.rejects(() => verifyFirebaseIdToken('not.a.valid.jwt.token'), /Malformed bearer token/i);

  const b64 = (obj: Record<string, unknown>) =>
    Buffer.from(JSON.stringify(obj), 'utf-8')
      .toString('base64')
      .replace(/=/g, '')
      .replace(/\+/g, '-')
      .replace(/\//g, '_');

  const futureExp = Math.floor(Date.now() / 1000) + 3600;
  const unverifiedToken = [
    b64({ alg: 'RS256', kid: 'kid-1' }),
    b64({
      sub: 'user-123',
      email: 'user@example.com',
      email_verified: false,
      iat: futureExp - 3600,
      exp: futureExp,
    }),
    'fakesig',
  ].join('.');

  // Email verification gate was intentionally disabled until SMTP/verification is configured;
  // verification should fail only on RSA cert / signature mismatch, never on email_verified === false.
  await assert.rejects(
    () => verifyFirebaseIdToken(unverifiedToken),
    (err: unknown) => {
      const msg = err instanceof Error ? err.message : String(err);
      assert.equal(/verify your email address/i.test(msg), false);
      return true;
    },
  );
});

test('TC-API-11: processGenerateReview succeeds via grounded fallback across languages when GEMINI_API_KEY is unset', async () => {
  const prevGeminiKey = process.env.GEMINI_API_KEY;
  const prevApiKey = process.env.API_KEY;
  try {
    process.env.GEMINI_API_KEY = '';
    process.env.API_KEY = '';

    for (const lang of ['en', 'hinglish', 'hi', 'mr'] as const) {
      const res = await processGenerateReview({
        businessName: 'Oho Shwarma',
        category: 'Restaurants',
        responses: [
          { question: 'Overall experience', answers: ['Good', 'Friendly staff'] },
        ],
        additionalComments: lang === 'en' ? 'Quick counter service.' : '',
        style: 'short',
        language: lang,
        variationSeed: 1,
      });

      assert.equal(res.status, 200);
      assert.equal(typeof res.data.review, 'string');
      assert.ok(String(res.data.review).includes('Oho Shwarma'));
      const report = res.data.qualityReport as { scriptCompliant?: boolean; passed?: boolean };
      assert.equal(report?.scriptCompliant, true);
      assert.equal(report?.passed, true);
    }

    const mixedRes = await processGenerateReview({
      businessName: 'Oho Shwarma',
      category: 'Restaurants',
      responses: [
        { question: 'Food', answers: ['Tasty food'] },
        { question: 'Wait time', answers: ['Slow service'] },
      ],
      style: 'detailed',
      language: 'en',
      variationSeed: 2,
    });
    assert.equal(mixedRes.status, 200);
    assert.equal(mixedRes.data.sentiment, 'mixed');
  } finally {
    if (prevGeminiKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevGeminiKey;
    if (prevApiKey === undefined) delete process.env.API_KEY;
    else process.env.API_KEY = prevApiKey;
  }
});

test('TC-API-12: verifyGoogleReviewsWebhookAuth enforces GBP_WEBHOOK_SECRET across token, header, and bearer', async () => {
  const prevSecret = process.env.GBP_WEBHOOK_SECRET;
  try {
    process.env.GBP_WEBHOOK_SECRET = 'super-secret-token-123';
    const mod = await import('../api/_lib/apiCore.ts');

    const bad = await mod.verifyGoogleReviewsWebhookAuth({ queryToken: 'wrong' });
    assert.equal(bad.ok, false);

    const byQuery = await mod.verifyGoogleReviewsWebhookAuth({ queryToken: 'super-secret-token-123' });
    assert.equal(byQuery.ok, true);

    const byHeader = await mod.verifyGoogleReviewsWebhookAuth({ headerSecret: 'super-secret-token-123' });
    assert.equal(byHeader.ok, true);

    const byBearer = await mod.verifyGoogleReviewsWebhookAuth({
      authHeader: 'Bearer super-secret-token-123',
    });
    assert.equal(byBearer.ok, true);
  } finally {
    if (prevSecret === undefined) delete process.env.GBP_WEBHOOK_SECRET;
    else process.env.GBP_WEBHOOK_SECRET = prevSecret;
  }
});

test('TC-API-13: processGoogleReviewsWebhook decodes Google Pub/Sub base64 payloads cleanly', async () => {
  const prevGeminiKey = process.env.GEMINI_API_KEY;
  try {
    process.env.GEMINI_API_KEY = '';
    const mod = await import('../api/_lib/apiCore.ts');

    const pubsubPayload = {
      businessId: 'biz_123',
      businessName: 'Kamothe Glow Salon',
      category: 'Hair Salons',
      review: {
        name: 'accounts/acc1/locations/loc2/reviews/rev999',
        reviewer: { displayName: 'Aarav Patel' },
        starRating: 'TWO',
        comment: 'Had to wait 25 minutes.',
      },
    };

    const res = await mod.processGoogleReviewsWebhook({
      message: {
        data: Buffer.from(JSON.stringify(pubsubPayload), 'utf-8').toString('base64'),
        messageId: 'msg-1',
      },
    });
    // Without GEMINI_API_KEY, processGenerateReply cleanly returns 400 (after decoding Pub/Sub + resolving businessName)
    assert.equal(res.status, 400);
    assert.match(String(res.data.error), /GEMINI_API_KEY/i);

    const missingBiz = await mod.processGoogleReviewsWebhook({
      reviewerName: 'Guest',
      starRating: 5,
    });
    assert.equal(missingBiz.status, 400);
    assert.match(String(missingBiz.data.error), /Business could not be resolved/i);
  } finally {
    if (prevGeminiKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevGeminiKey;
  }
});

test('TC-API-14: verifyGooglePubSubOidcToken validates Google RS256 OIDC JWTs and rejects wrong audience', async () => {
  const cryptoMod = await import('node:crypto');
  const mod = await import('../api/_lib/apiCore.ts');

  const { publicKey, privateKey } = cryptoMod.generateKeyPairSync('rsa', {
    modulusLength: 2048,
  });
  const pubJwk = {
    ...(publicKey.export({ format: 'jwk' }) as Record<string, unknown>),
    kid: 'test-pubsub-key',
    alg: 'RS256',
    use: 'sig',
  };

  const b64url = (obj: Record<string, unknown>) =>
    Buffer.from(JSON.stringify(obj), 'utf-8')
      .toString('base64')
      .replace(/=/g, '')
      .replace(/\+/g, '-')
      .replace(/\//g, '_');

  const signJwt = (claims: Record<string, unknown>) => {
    const unsigned = `${b64url({ alg: 'RS256', typ: 'JWT', kid: 'test-pubsub-key' })}.${b64url(claims)}`;
    const signer = cryptoMod.createSign('RSA-SHA256');
    signer.update(unsigned);
    const sig = signer
      .sign(privateKey, 'base64')
      .replace(/=/g, '')
      .replace(/\+/g, '-')
      .replace(/\//g, '_');
    return `${unsigned}.${sig}`;
  };

  const nowSec = Math.floor(Date.now() / 1000);
  const devEndpoint =
    'https://reviewflow-git-dev-sagarbiswal10s-projects.vercel.app/api/webhooks/google-reviews';

  const validJwt = signJwt({
    iss: 'https://accounts.google.com',
    aud: devEndpoint,
    sub: '1122334455',
    email: 'pubsub-invoker@review-generator-1a999.iam.gserviceaccount.com',
    email_verified: true,
    iat: nowSec - 10,
    exp: nowSec + 3600,
  });

  const verified = await mod.verifyGooglePubSubOidcToken(validJwt, {
    expectedAudience: devEndpoint,
    jwksOverride: [pubJwk],
  });
  assert.equal(verified.aud, devEndpoint);
  assert.equal(verified.email, 'pubsub-invoker@review-generator-1a999.iam.gserviceaccount.com');

  const wrongAudJwt = signJwt({
    iss: 'https://accounts.google.com',
    aud: 'https://other-site.example.com/webhook',
    sub: '1122334455',
    iat: nowSec - 10,
    exp: nowSec + 3600,
  });
  await assert.rejects(
    () =>
      mod.verifyGooglePubSubOidcToken(wrongAudJwt, {
        expectedAudience: devEndpoint,
        jwksOverride: [pubJwk],
      }),
    /audience mismatch/i,
  );

  const wrongIssJwt = signJwt({
    iss: 'https://evil.example.com',
    aud: devEndpoint,
    sub: '1122334455',
    iat: nowSec - 10,
    exp: nowSec + 3600,
  });
  await assert.rejects(
    () =>
      mod.verifyGooglePubSubOidcToken(wrongIssJwt, {
        expectedAudience: devEndpoint,
        jwksOverride: [pubJwk],
      }),
    /issuer/i,
  );
});

test('TC-API-14: processAdminSetClientPassword enforces admin authz, password validation, and service-account configuration check', async () => {
  const prevAdmins = process.env.ADMIN_EMAILS;
  const prevSa = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  const prevGoogleSa = process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON;
  try {
    process.env.ADMIN_EMAILS = 'admin@reviewflow.test';
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON = '';
    process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON = '';

    // 1. Unauthenticated caller -> 401
    const unauthRes = await processAdminSetClientPassword({
      email: 'client@business.com',
      password: 'Password123',
    });
    assert.equal(unauthRes.status, 401);

    // 2. Non-admin caller -> 403
    const nonAdminRes = await processAdminSetClientPassword(
      { email: 'client@business.com', password: 'Password123' },
      { uid: 'non-admin-uid', email: 'stranger@gmail.com' },
    );
    assert.equal(nonAdminRes.status, 403);

    // 3. Admin caller with invalid email -> 400
    const badEmailRes = await processAdminSetClientPassword(
      { email: 'not-an-email', password: 'Password123' },
      { uid: 'admin-uid', email: 'admin@reviewflow.test' },
    );
    assert.equal(badEmailRes.status, 400);

    // 4. Admin caller with password shorter than 6 characters -> 400
    const shortPwdRes = await processAdminSetClientPassword(
      { email: 'client@business.com', password: '12345' },
      { uid: 'admin-uid', email: 'admin@reviewflow.test' },
    );
    assert.equal(shortPwdRes.status, 400);

    // 5. Admin caller with valid inputs but missing FIREBASE_SERVICE_ACCOUNT_JSON -> 501 guidance
    const missingSaRes = await processAdminSetClientPassword(
      { email: 'client@business.com', password: 'TempPass99!' },
      { uid: 'admin-uid', email: 'admin@reviewflow.test' },
    );
    assert.equal(missingSaRes.status, 501);
    assert.match(String(missingSaRes.data.error || ''), /FIREBASE_SERVICE_ACCOUNT_JSON/i);
  } finally {
    if (prevAdmins === undefined) delete process.env.ADMIN_EMAILS;
    else process.env.ADMIN_EMAILS = prevAdmins;
    if (prevSa === undefined) delete process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    else process.env.FIREBASE_SERVICE_ACCOUNT_JSON = prevSa;
    if (prevGoogleSa === undefined) delete process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON;
    else process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON = prevGoogleSa;
  }
});

test('TC-API-15: Review pool serves different drafts per QR scan, never repeats used reviews, and replenishes per-language when exhausted', async () => {
  const prevSa = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  const prevGoogleSa = process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON;
  const prevGemini = process.env.GEMINI_API_KEY;
  const prevApiKey = process.env.API_KEY;
  clearMemoryReviewPoolsForTest();

  try {
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON = '';
    process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON = '';
    process.env.GEMINI_API_KEY = '';
    process.env.API_KEY = '';

    const basePayload = {
      businessId: 'biz_pool_test_studio19',
      businessName: 'Studio19',
      category: 'Hair Salons',
      locality: 'Kamothe',
      city: 'Navi Mumbai',
      servicesOffered: ['Haircut', 'Hair coloring', 'Keratin treatment'],
      seoKeywords: ['haircut in Kamothe', 'hair coloring in Kamothe'],
      packageTier: 'standard_plus' as const,
      responses: [],
      style: 'short' as const,
    };

    // 1. Scan 1 in English fetches initial batch
    const scan1 = await processGenerateReview({
      ...basePayload,
      mode: 'instant_pool_fetch',
      language: 'en',
      sessionId: 'qr_scan_session_001',
      variationSeed: 1,
    });
    assert.equal(scan1.status, 200);
    const scan1Drafts = scan1.data.drafts as string[];
    assert.equal(scan1Drafts.length, 5);
    assert.ok(Number(scan1.data.poolRemaining) >= 30);
    assert.equal(scan1.data.generationRound, 1);

    // 2. Reload on SAME scan session stays stable
    const reload1 = await processGenerateReview({
      ...basePayload,
      mode: 'instant_pool_fetch',
      language: 'en',
      sessionId: 'qr_scan_session_001',
      variationSeed: 1,
    });
    assert.deepEqual(reload1.data.drafts, scan1Drafts);

    // 3. Different QR scan session receives DIFFERENT drafts immediately
    const scan2 = await processGenerateReview({
      ...basePayload,
      mode: 'instant_pool_fetch',
      language: 'en',
      sessionId: 'qr_scan_session_002',
      variationSeed: 7,
    });
    assert.equal(scan2.status, 200);
    const scan2Drafts = scan2.data.drafts as string[];
    assert.equal(scan2Drafts.length, 5);
    assert.notDeepEqual(scan2Drafts, scan1Drafts);

    // 4. Mark a selected review as used -> removed permanently from pool and never repeats
    const chosenReview = scan1Drafts[0];
    const initialRemaining = Number(scan2.data.poolRemaining);
    const markRes = await processGenerateReview({
      ...basePayload,
      mode: 'instant_pool_mark_used',
      language: 'en',
      sessionId: 'qr_scan_session_001',
      usedReviewText: chosenReview,
    });
    assert.equal(markRes.status, 200);
    assert.equal(markRes.data.ok, true);
    assert.equal(markRes.data.poolRemaining, initialRemaining - 1);

    // 5. Mark all remaining English reviews used until < 5 remain -> next fetch triggers Round 2 refill ONLY in English
    let remaining = Number(markRes.data.poolRemaining);
    let safety = 0;
    while (remaining >= 5 && safety < 40) {
      safety += 1;
      const probe = await processGenerateReview({
        ...basePayload,
        mode: 'instant_pool_fetch',
        language: 'en',
        sessionId: `qr_drain_${safety}`,
        variationSeed: safety,
      });
      const probeDrafts = probe.data.drafts as string[];
      assert.equal(probeDrafts.includes(chosenReview), false, 'Used review must never reappear');
      for (const txt of probeDrafts) {
        const m = await processGenerateReview({
          ...basePayload,
          mode: 'instant_pool_mark_used',
          language: 'en',
          usedReviewText: txt,
        });
        remaining = Number(m.data.poolRemaining);
        if (remaining < 5) break;
      }
    }

    assert.ok(remaining < 5, `Expected pool to drain below 5, got ${remaining}`);
    const refilledFetch = await processGenerateReview({
      ...basePayload,
      mode: 'instant_pool_fetch',
      language: 'en',
      sessionId: 'qr_scan_after_exhaustion',
      variationSeed: 12,
    });
    assert.equal(refilledFetch.status, 200);
    assert.equal((refilledFetch.data.drafts as string[]).length, 5);
    assert.equal((refilledFetch.data.drafts as string[]).includes(chosenReview), false);
    assert.equal(refilledFetch.data.generationRound, 2);

    // 6. Verify Hindi pool remained completely independent at Round 1
    const hiFetch = await processGenerateReview({
      ...basePayload,
      mode: 'instant_pool_fetch',
      language: 'hi',
      sessionId: 'qr_scan_hi_001',
      variationSeed: 3,
    });
    assert.ok(hiFetch.status === 200);
    assert.equal(hiFetch.data.generationRound, 1);
    assert.match((hiFetch.data.drafts as string[])[0], /[\u0900-\u097F]/);
  } finally {
    clearMemoryReviewPoolsForTest();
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

test('TC-API-16: Backend pool splits 5 tier buckets, retires originalDraftText cleanly, serves distinct batches to different users, and fixes location phrasing', async () => {
  const prevSa = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  const prevGoogleSa = process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON;
  const prevGemini = process.env.GEMINI_API_KEY;
  const prevApiKey = process.env.API_KEY;
  delete process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  delete process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON;
  process.env.GEMINI_API_KEY = '';
  process.env.API_KEY = '';
  clearMemoryReviewPoolsForTest();

  try {
    const cafePayload = {
      businessId: 'ilaaqa-kamothe-test',
      businessName: 'Ilaaqa Cafe',
      category: 'Cafe',
      locality: 'Kamothe',
      city: 'Navi Mumbai',
      address: 'Shop 4, Kamothe, Navi Mumbai',
      servicesOffered: ['Dine-In', 'Takeaway'],
      productsOffered: ['Salt and Caramel Cold Coffee', 'Hazelnut Frappe'],
      seoKeywords: ['cold coffee in Kamothe'],
      language: 'en' as const,
      responses: [],
      style: 'short' as const,
    };

    const userAFetch = await processGenerateReview({
      ...cafePayload,
      mode: 'instant_pool_fetch',
      sessionId: 'customer_alpha',
      variationSeed: 1,
    });
    assert.equal(userAFetch.status, 200);
    const counts = userAFetch.data.bucketCounts as Record<string, number>;
    assert.ok(counts, 'Response exposes per-tier bucketCounts');
    assert.ok(counts.excellent > 0 && counts.very_good > 0 && counts.good > 0 && counts.average > 0 && counts.poor > 0);

    const userADrafts = userAFetch.data.drafts as string[];
    const userBFetch = await processGenerateReview({
      ...cafePayload,
      mode: 'instant_pool_fetch',
      sessionId: 'customer_beta',
      variationSeed: 1,
    });
    assert.equal(userBFetch.status, 200);
    const userBDrafts = userBFetch.data.drafts as string[];

    // No active overlap between simultaneous distinct customers when buckets have supply
    for (let slot = 0; slot < 5; slot += 1) {
      assert.notEqual(
        userADrafts[slot],
        userBDrafts[slot],
        `Slot ${slot} must differ between simultaneous customers`,
      );
    }

    // Ensure any draft mentioning the neighborhood grounds the business name cleanly (never orphaned "[item] in Kamothe" alone)
    for (const draft of [...userADrafts, ...userBDrafts]) {
      if (/\bin\s+kamothe\b/i.test(draft)) {
        assert.ok(
          draft.includes('Ilaaqa Cafe'),
          `Neighborhood mention must pair with business name: ${draft}`,
        );
      }
    }

    // Customized dish replacement still retires the underlying original bucket draft
    const initialPoorCount = counts.poor;
    const poorOriginal = userADrafts[4];
    const customizedCopy = poorOriginal.includes('Salt and Caramel Cold Coffee')
      ? poorOriginal.replace('Salt and Caramel Cold Coffee', 'Hazelnut Frappe')
      : `Had the Hazelnut Frappe. ${poorOriginal}`;

    const markCustomized = await processGenerateReview({
      ...cafePayload,
      mode: 'instant_pool_mark_used',
      usedReviewText: customizedCopy,
      originalDraftText: poorOriginal,
    });
    assert.equal(markCustomized.status, 200);
    const afterCounts = markCustomized.data.bucketCounts as Record<string, number>;
    assert.equal(
      afterCounts.poor,
      initialPoorCount - 1,
      'originalDraftText should retire the exact poor bucket entry cleanly',
    );
  } finally {
    clearMemoryReviewPoolsForTest();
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

test('TC-API-17: Instant AI drafts include authentic emojis on positive slots, none on average/poor, non-food emojis for apparel, and retire cleanly via stripped base hash', async () => {
  const prevSa = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  const prevGoogleSa = process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON;
  const prevGemini = process.env.GEMINI_API_KEY;
  const prevApiKey = process.env.API_KEY;
  delete process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  delete process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON;
  process.env.GEMINI_API_KEY = '';
  process.env.API_KEY = '';
  clearMemoryReviewPoolsForTest();

  try {
    const apparelPayload = {
      businessId: 'martand-emoji-test',
      businessName: 'Martand Menswear',
      category: 'Clothing & Apparel',
      locality: 'Kamothe',
      city: 'Navi Mumbai',
      address: 'Shop 7, Kamothe, Navi Mumbai',
      servicesOffered: ['Custom Alterations'],
      productsOffered: ['Baggy Jeans', 'Linen Shirt'],
      seoKeywords: ['menswear store in Kamothe'],
      language: 'en' as const,
      responses: [],
      style: 'short' as const,
    };

    const fetched = await processGenerateReview({
      ...apparelPayload,
      mode: 'instant_pool_fetch',
      sessionId: 'emoji_session_01',
      variationSeed: 7,
    });
    assert.equal(fetched.status, 200);
    const drafts = fetched.data.drafts as string[];
    assert.equal(drafts.length, 5);

    const hasEmoji = (text: string) => /\p{Extended_Pictographic}/u.test(text);
    const positiveWithEmoji = [drafts[0], drafts[1], drafts[2]].filter(hasEmoji);
    assert.ok(hasEmoji(drafts[0]), 'Excellent slot [0] should carry authentic emoji');
    assert.equal(positiveWithEmoji.length, 2, 'Two positive slots should include emojis');
    assert.equal(hasEmoji(drafts[3]), false, 'Average slot [3] must remain emoji-free');
    assert.equal(hasEmoji(drafts[4]), false, 'Poor slot [4] must remain emoji-free');

    for (const d of drafts) {
      for (const foodEmoji of ['😋', '🤤', '🍽️']) {
        assert.equal(
          d.includes(foodEmoji),
          false,
          `Non-food clothing business must not receive food emoji ${foodEmoji}: ${d}`,
        );
      }
    }

    const countsBefore = fetched.data.bucketCounts as Record<string, number>;
    const markUsed = await processGenerateReview({
      ...apparelPayload,
      mode: 'instant_pool_mark_used',
      usedReviewText: drafts[0],
      originalDraftText: drafts[0],
    });
    assert.equal(markUsed.status, 200);
    assert.equal(markUsed.data.usedCount, 1);
    const countsAfter = markUsed.data.bucketCounts as Record<string, number>;
    assert.equal(
      countsAfter.excellent,
      Math.min(35, countsBefore.excellent) - 1,
      'Emoji-decorated draft should still retire its underlying excellent bucket entry via stripped hash',
    );

    const fetchedSecondUser = await processGenerateReview({
      ...apparelPayload,
      mode: 'instant_pool_fetch',
      sessionId: 'emoji_session_02',
      variationSeed: 7,
    });
    assert.equal(fetchedSecondUser.status, 200);
    const stripEmojis = (s: string) =>
      s.replace(/\p{Extended_Pictographic}\uFE0F?/gu, '').replace(/\s+/g, ' ').trim();
    assert.notEqual(
      stripEmojis((fetchedSecondUser.data.drafts as string[])[0]),
      stripEmojis(drafts[0]),
      'Retired excellent review must not be served to subsequent customers',
    );
  } finally {
    clearMemoryReviewPoolsForTest();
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



