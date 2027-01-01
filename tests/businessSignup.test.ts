import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';

// Run with FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 and the repository rules.
// Point only the Firebase bootstrap at the emulator. Exercise the actual
// business service, including its sanitizers and both batched writes.
const emulator = process.env.FIRESTORE_EMULATOR_HOST;
test(
  'a Gmail user can create a salon with Google and QR metadata only for their own account',
  {
    skip: !emulator && 'requires Firestore emulator',
  },
  async () => {
    const [host, port] = emulator!.split(':');
    assert.ok(['127.0.0.1', 'localhost'].includes(host) && Number(port) > 0);
    const { createServer } = await import('vite');
    const { doc, getDoc, terminate } = await import('firebase/firestore');
    const { deleteApp } = await import('firebase/app');
    const server = await createServer({
      configFile: false,
      optimizeDeps: { noDiscovery: true },
      server: { middlewareMode: true, hmr: false, watch: null },
      define: {
        'import.meta.env.VITE_PUBLIC_APP_URL': JSON.stringify(
          'https://example.org',
        ),
      },
      plugins: [
        {
          name: 'firebase-test-bootstrap',
          load(id) {
            if (!id.endsWith('/src/firebase.ts')) return;
            return `
          import { initializeApp } from 'firebase/app';
          import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
          export const app = initializeApp({projectId:'demo-reviewflow'}, 'signup-test');
          export const db = getFirestore(app);
          connectFirestoreEmulator(db, '${host}', ${Number(port)}, {
            mockUserToken: {sub:'salon-owner', email:'Salon.User@gmail.com', email_verified:true}
          });
          export const auth = {}, firebaseRestConfig = {}, OperationType = {};
          export function handleFirestoreError(error) { throw error; }
        `;
          },
        },
      ],
    });
    const { app, db } = await server.ssrLoadModule('/src/firebase.ts');
    try {
      const { createBusiness } = await server.ssrLoadModule(
        '/src/services/businessService.ts',
      );
      const name = 'Test Unisex Salon';
      const slug = 'salon-' + randomUUID();
      const url =
        'https://search.google.com/local/writereview?placeid=TestPlace';
      const input = {
        name,
        slug,
        category: 'Hair Salons',
        packageTier: 'standard_plus',
        clientEmail: 'salon.user@gmail.com',
        clientAccessLevel: 'full',
        googleReviewUrl: url,
        address: 'Rose Road, Pune',
        questions: [],
        customBusinessType: 'Unisex salon',
        businessDescription: 'Hair care',
        specialtiesSummary: ['Colour'],
        amenitiesSummary: ['Parking'],
        secondaryActivities: ['Nails'],
        publicStaffOptions: ['Stylist'],
        googleConnection: {
          connected: true,
          businessName: name,
          connectionMethod: 'places_api',
          placeId: 'TestPlace',
          reviewUrl: url,
          rating: 4.8,
          userRatingCount: 22,
        },
      };
      const created = await createBusiness('salon-owner', input);
      assert.equal(created.metadataSaved, true);
      assert.equal(created.slug, slug);
      const read = async (path: string) =>
        (await getDoc(doc(db, path))).data()!;
      const business = await read('businesses/' + created.id);
      const profile = await read('publicProfiles/' + slug);
      const stats = await read('businessStats/' + created.id);
      assert.equal(business.ownerId, 'salon-owner');
      assert.equal(profile.businessId, created.id);
      assert.equal(stats.slug, slug);
      assert.equal(stats.scans, 0);
      assert.equal(profile.googleReviewUrl, url);
      assert.equal(profile.googleConnection.placeId, 'TestPlace');
      assert.deepEqual(business.googleConnection, profile.googleConnection);
      assert.equal(profile.qr.landingUrl, 'https://example.org/review/' + slug);
      assert.equal(profile.clientEmail, undefined);
      // The generated slug, rather than the original taken slug, must appear on the QR.
      const manual = await createBusiness('salon-owner', {
        ...input,
        googleConnection: undefined,
      });
      assert.notEqual(manual.slug, slug);
      assert.equal(manual.metadataSaved, true);
      const other = await read('publicProfiles/' + manual.slug);
      assert.equal(other.businessId, manual.id);
      assert.equal(
        other.qr.landingUrl,
        'https://example.org/review/' + manual.slug,
      );
      assert.equal(other.googleReviewUrl, url);
      assert.equal(other.googleConnection, undefined);
      await assert.rejects(
        createBusiness('another-user', { ...input, slug: slug + '-other' }),
        { code: 'permission-denied' },
      );
      assert.equal(await read('publicProfiles/' + slug + '-other'), undefined);
      await assert.rejects(
        createBusiness('salon-owner', {
          ...input,
          slug: slug + '-email',
          clientEmail: 'other@gmail.com',
        }),
        { code: 'permission-denied' },
      );
    } finally {
      await terminate(db);
      await deleteApp(app);
      await server.close();
    }
  },
);
