import type { QualityReviewLanguage } from './reviewQualityCore.js';

/**
 * Master Category Review Teacher
 *
 * Distills real-world lessons, emotional hooks, mini-storylines, category-specific SEO
 * keyword placement, and the Shop-Name-Over-City-Name rule from ReviewFlow's 500 genuine
 * Indian Google Reviews research dataset across 5 flagship categories:
 *   1. Cafés (`cafes`)
 *   2. Shawarma restaurants (`shawarma`)
 *   3. Clothing stores (`clothing`)
 *   4. Women's hair salons (`womens_salon`)
 *   5. Men's hair salons and barbershops (`mens_salon`)
 *   (+ `general` fallback for other local businesses)
 */

export type TeacherCategoryKey =
  | 'cafes'
  | 'shawarma'
  | 'clothing'
  | 'womens_salon'
  | 'mens_salon'
  | 'general';

export interface CategoryDetectionInput {
  category?: string;
  subcategoryName?: string;
  subcategoryId?: string;
  businessName?: string;
  servicesOffered?: string[];
  productsOffered?: string[];
}

export interface ShortlistedCategoryCurriculum {
  key: TeacherCategoryKey;
  datasetCategoryName: string;
  emotionalHooks: string[];
  storylineAngles: string[];
  seoLesson: string;
  naturalSeoExamples: string[];
  shortlistedRealReviewExemplars: {
    coolShort: string;
    emotionalMedium: string;
    storylineDetailed: string;
    mixedHonest: string;
    directNegative: string;
  };
  categoryAvoidList: string[];
}

export function detectTeacherCategory(input: CategoryDetectionInput): TeacherCategoryKey {
  const primaryLabel = `${input.category || ''} ${input.subcategoryName || ''} ${input.subcategoryId || ''} ${input.businessName || ''}`.toLowerCase();
  const offeringsLabel = [
    ...(Array.isArray(input.servicesOffered) ? input.servicesOffered : []),
    ...(Array.isArray(input.productsOffered) ? input.productsOffered : []),
  ]
    .join(' ')
    .toLowerCase();
  const combined = `${primaryLabel} ${offeringsLabel}`;

  // 1. Shawarma & Quick-Bite Grill / Roll Spots
  if (
    /\b(shawarma|shawafel|rumali|falafel|al[- ]?bake|lebanese|kebab|frankie|roll|rolls|wrap|wraps)\b/.test(
      combined,
    )
  ) {
    return 'shawarma';
  }

  // 2. Clothing Stores, Boutiques, Ethnic Wear & Menswear
  if (
    /\b(clothing|apparel|garment|garments|menswear|womenswear|kidswear|boutique|saree|sarees|lehenga|kurti|kurta|ethnic wear|readymade|suiting|shirting|fashion|denim|jeans|linen shirt|abaya|textile|textiles)\b/.test(
      combined,
    )
  ) {
    return 'clothing';
  }

  // 3. Salons — distinguish Men's Barbershops / Men's Salons vs Women's Hair & Beauty Salons
  const isSalon =
    /\b(salon|saloon|parlour|parlor|barber|barbershop|haircut|hair styling|hair color|hair colour|keratin|nanoplastia|hair botox|facial|waxing|bridal|makeup|beard|fade|shave|grooming|eyebrow|pedicure|manicure)\b/.test(
      combined,
    );

  if (isSalon) {
    const mensStrongSignal =
      /\b(men's salon|mens salon|men's saloon|mens saloon|barber|barbershop|gents parlour|gents salon|for men|men only|mens grooming|men's grooming)\b/.test(
        primaryLabel,
      );
    const womensStrongSignal =
      /\b(women's|womens|ladies|women only|bridal|beauty parlour|beauty parlor|makeup studio|saree draping|waxing|mehendi)\b/.test(
        primaryLabel,
      );
    const mensOfferingOnly =
      !womensStrongSignal &&
      /\b(beard trim|beard styling|beard grooming|low fade|skin fade|razor shave|italian beard)\b/.test(
        offeringsLabel,
      ) &&
      !/\b(bridal|saree|waxing|eyebrow|pedicure|ladies)\b/.test(offeringsLabel);

    if (mensStrongSignal || mensOfferingOnly) {
      return 'mens_salon';
    }
    return 'womens_salon';
  }

  // 4. Cafés, Coffee Houses, Sundae & Hangout Bistros
  if (
    /\b(cafe|café|coffee|espresso|cappuccino|latte|frappe|cold brew|pour[- ]?over|roastery|bistro|chai|tea house|waffle|sundae|bakery)\b/.test(
      combined,
    )
  ) {
    return 'cafes';
  }

  // Secondary check for general fast food -> shawarma/quick-bite style
  if (/\b(fast food|street food|burger|momos|fries|quick bite|snack bar)\b/.test(combined)) {
    return 'shawarma';
  }

  return 'general';
}

export const SHORTLISTED_CATEGORY_CURRICULUM: Record<
  TeacherCategoryKey,
  ShortlistedCategoryCurriculum
> = {
  cafes: {
    key: 'cafes',
    datasetCategoryName: 'Cafés',
    emotionalHooks: [
      'Unwinding comfort — walking in tired or catching up with friends and losing track of time because the playlist and lighting feel easygoing.',
      'Real brew satisfaction — tasting actual roasted coffee, balanced cold coffee, or crisp snacks rather than overly sugary milk or soggy food.',
      'Unhurried warmth — courteous counter/table staff who serve hot food on time and never hover or rush you to vacate the table.',
    ],
    storylineAngles: [
      'Stopped into [Shop Name] thinking we would just grab a quick coffee, ended up sitting and chatting way longer because the vibe was so chill.',
      'Needed a quiet corner after a busy afternoon and [Shop Name] sorted my mood right away with fresh coffee and warm snacks.',
      'Walked into [Shop Name] with friends on a whim for cold coffee and bites — everything came out hot, crisp, and nicely plated.',
    ],
    seoLesson:
      'For Cafés, weave 1 natural coffee/hangout/menu SEO term (e.g. cold coffee, pour-over coffee, cozy cafe ambience, breakfast or snacks) anchored directly to the cafe name ("[Item] at [Shop Name]"), never stuffing standalone city names.',
    naturalSeoExamples: [
      'cold coffee and snacks at [Shop Name]',
      '[Shop Name] when you want a chill cafe vibe and proper coffee',
      'fresh brew and relaxed seating at [Shop Name]',
    ],
    shortlistedRealReviewExemplars: {
      coolShort:
        'Loved the Belgian chocolate sundae and cold coffee at [Shop Name] — rich flavour, chill music, and super polite staff.',
      emotionalMedium:
        'Really nice vibe at [Shop Name]. Our cappuccino came out hot with proper foam, crinkle fries were crisp and well-seasoned, and nobody rushed our table.',
      storylineDetailed:
        'Walked into [Shop Name] with friends just for one quick cold coffee and ended up hanging out for over an hour. The brew had real roasted flavour without excessive sugar, snacks arrived fresh, and the staff kept things warm and easygoing.',
      mixedHonest:
        'Nice ambience and decent snacks at [Shop Name], though the coffee took a little longer than expected during the evening rush.',
      directNegative:
        'Seating at [Shop Name] looks nice, but our order took way too long and the food arrived lukewarm.',
    },
    categoryAvoidList: [
      'artisanal culinary journey',
      'symphony of flavours',
      'exquisite beverage curation',
      'dropped by',
    ],
  },

  shawarma: {
    key: 'shawarma',
    datasetCategoryName: 'Shawarma restaurants',
    emotionalHooks: [
      'Craving & first-bite punch — watching chicken or paneer come piping hot off the rotisserie grill with smoky spice and creamy garlic mayo.',
      'Portion & value satisfaction — a well-stuffed rumali or pita wrap that actually fills you up without dripping grease.',
      'Trust in counter hygiene — seeing a clean prep counter and quick hands even when there is a queue at billing.',
    ],
    storylineAngles: [
      'Walked up to [Shop Name] starving after a long evening and that first hot bite of their shawarma genuinely fixed my mood.',
      'Saw a small crowd outside [Shop Name] and decided to try a wrap — totally understood the hype once it came hot off the grill.',
      'Grabbed takeaway from [Shop Name] on the way home and the roll stayed warm, tightly packed, and juicy till the last bite.',
    ],
    seoLesson:
      'For Shawarma spots, weave 1 natural item/style SEO phrase (e.g. chicken shawarma, paneer shawarma, rumali shawarma roll, garlic mayo) tied straight to the shop name ("chicken shawarma at [Shop Name]"), avoiding forced city-only tags.',
    naturalSeoExamples: [
      'juicy chicken shawarma at [Shop Name]',
      'fresh paneer shawarma roll from [Shop Name]',
      '[Shop Name] for a loaded shawarma wrap with punchy garlic mayo',
    ],
    shortlistedRealReviewExemplars: {
      coolShort:
        'Tender, well-spiced chicken shawarma with creamy garlic mayo at [Shop Name]... clean counter and quick service.',
      emotionalMedium:
        'Tried the shawarma roll at [Shop Name] and honestly loved the balance of smoky filling and sauces. Prepared fresh right in front of you and easy on the pocket.',
      storylineDetailed:
        'Stopped at [Shop Name] hungry in the evening and even with a short line at the counter, rolls moved fast. Filling was generous, spices were spot on without drowning in mayo, and the prep area looked neat and hygienic.',
      mixedHonest:
        'Quick service at [Shop Name] and fresh bread, though the mayonnaise felt a bit heavy for my taste today.',
      directNegative:
        'Disappointed with my order at [Shop Name] today — filling felt dry and portion size was smaller than expected.',
    },
    categoryAvoidList: [
      'gastronomic delight',
      'culinary masterpiece',
      'mouth-watering delicacy',
      'dropped in',
    ],
  },

  clothing: {
    key: 'clothing',
    datasetCategoryName: 'Clothing stores',
    emotionalHooks: [
      'Confidence in the fit & fabric — trying on an outfit and immediately loving how breathable the fabric feels and how neatly it sits.',
      'Zero-pressure browsing — patient sales staff who pull out the right sizes and colours without hovering or pushing expensive pieces.',
      'Relief during occasion/casual shopping — finding fresh designs (ethnic wear, sarees, menswear, denim, or casual shirts) with neat alterations under one roof.',
    ],
    storylineAngles: [
      'Went into [Shop Name] looking for just one outfit and honestly ended up loving almost everything they pulled out in my size.',
      'Had a family occasion coming up and was struggling to find a good fit until the team at [Shop Name] patiently helped match the right fabric and style.',
      'Walked into [Shop Name] for quick casual shopping — trial rooms were neat, nobody pushed unnecessary items, and the fit worked right away.',
    ],
    seoLesson:
      'For Clothing stores, weave 1 natural apparel/fabric/fit SEO phrase (e.g. readymade garments, ethnic wear, menswear collection, sarees, casual shirts, fabric quality, or fitting) linked to the store name ("collection at [Shop Name]"), never replacing the store name with the city.',
    naturalSeoExamples: [
      'fresh clothing collection and neat fitting at [Shop Name]',
      '[Shop Name] for good fabric quality and patient staff',
      'ethnic and casual wear options at [Shop Name]',
    ],
    shortlistedRealReviewExemplars: {
      coolShort:
        'Awesome collection and breathable fabric at [Shop Name] — fit came out spot on and staff were super polite.',
      emotionalMedium:
        'Really happy shopping at [Shop Name]. Good variety across sizes, fair pricing for the fabric quality, and the team showed options patiently without any sales pressure.',
      storylineDetailed:
        'Walked into [Shop Name] hunting for an outfit before an event and expected a long search, but they sorted my size and colour preference in minutes. Fabric feels comfortable on the skin, trial room was clean, and billing was completely straightforward.',
      mixedHonest:
        'Stylish clothing selection at [Shop Name] and polite staff, though prices felt slightly on the higher side for a few pieces.',
      directNegative:
        'Unhappy with the alteration finish at [Shop Name] — measurements were given clearly, yet the fitting still came back loose.',
    },
    categoryAvoidList: [
      'best dishes',
      'tasty',
      'delicious',
      'sartorial elegance',
      'wardrobe curation',
    ],
  },

  womens_salon: {
    key: 'womens_salon',
    datasetCategoryName: "Women's hair salons",
    emotionalHooks: [
      'Mirror-moment relief & joy — walking in slightly nervous about a new haircut, hair colour, or facial and walking out loving how natural, light, and flattering it looks.',
      'Being genuinely heard — a stylist or beautician who checks reference photos, explains what suits your hair/skin texture, and never pushes pricey packages.',
      'Relaxing, gentle care — clean towels, sanitized brushes, and light, patient hands during facials, eyebrows, waxing, or hair wash.',
    ],
    storylineAngles: [
      'Was lowkey nervous about losing too much length, so having the stylist at [Shop Name] check every step in the mirror with me felt really reassuring.',
      'Booked [Shop Name] before a family get-together for hair and skin care — gentle hands, calm vibe, and my hair still feels soft days later.',
      'Walked into [Shop Name] unsure which treatment suited my hair, and got honest, pressure-free advice that turned out way nicer than I hoped.',
    ],
    seoLesson:
      "For Women's hair salons, weave 1 natural service SEO phrase (e.g. haircut and styling, highlights, hair spa, facial, eyebrows, bridal makeup, beauty salon) paired with the salon name ('haircut and styling at [Shop Name]'), keeping city names out unless already gently paired with the salon.",
    naturalSeoExamples: [
      'haircut and hair spa at [Shop Name]',
      'relaxing facial and clean beauty service at [Shop Name]',
      '[Shop Name] for natural hair colouring and attentive stylists',
    ],
    shortlistedRealReviewExemplars: {
      coolShort:
        'Got my haircut and layers done at [Shop Name] and honestly love how light it feels... stylist listened to every detail.',
      emotionalMedium:
        'Such a relaxing facial and hair wash experience at [Shop Name]. Clean stations, gentle hands, and zero pushy upselling of extra packages.',
      storylineDetailed:
        'Visited [Shop Name] before an event hoping for a fresh look without going overboard. The stylist patiently checked what suited my face first, kept everything neat and hygienic, and the final styling held up effortlessly all evening.',
      mixedHonest:
        'Happy with how my haircut turned out at [Shop Name], though weekend waiting time ran a bit longer than my slot.',
      directNegative:
        'Felt rushed during my appointment at [Shop Name] today and the final styling did not match what I had asked for.',
    },
    categoryAvoidList: [
      'pampering sanctuary',
      'rejuvenating oasis',
      'handled with utmost professionalism',
      'uses premium products',
    ],
  },

  mens_salon: {
    key: 'mens_salon',
    datasetCategoryName: "Men's hair salons and barbershops",
    emotionalHooks: [
      'Sharp-lineup confidence — getting out of the barber chair with a clean fade, neat side edges, and a beard trim shaped with real precision.',
      'Focused barber craft — a barber who actually listens to "keep the top length, clean up the sides" instead of rushing or chatting away distracted.',
      'Clean, no-nonsense chair hygiene — sanitized clippers, fresh cape/towel, comfortable AC seating, and fair transparent rates.',
    ],
    storylineAngles: [
      'Walked into [Shop Name] needing a proper cleanup before the week kicked off, and the barber took his time getting the fade and beard line sharp.',
      'Usually struggle to find a barber who does not cut shorter than asked, so [Shop Name] checking length in the mirror midway was a breath of fresh air.',
      'Stopped into [Shop Name] after work for a haircut and head massage — clean clippers, relaxed vibe, and walked out feeling fresh.',
    ],
    seoLesson:
      "For Men's hair salons & barbershops, weave 1 natural grooming SEO phrase (e.g. men's haircut, low fade haircut, beard trim and styling, hair spa, men's salon) anchored to the shop name ('haircut and beard trim at [Shop Name]'), preferring the shop name over city names.",
    naturalSeoExamples: [
      'clean fade haircut and beard trim at [Shop Name]',
      "men's grooming and hair wash at [Shop Name]",
      '[Shop Name] for a sharp haircut without the rush',
    ],
    shortlistedRealReviewExemplars: {
      coolShort:
        'Clean fade and sharp beard trim at [Shop Name] — barber actually listened to the length I wanted.',
      emotionalMedium:
        'Solid grooming session at [Shop Name]. Clippers and station were clean, the barber paid attention to small edge details, and pricing felt fair.',
      storylineDetailed:
        'Walked into [Shop Name] before a busy week needing a neat haircut and beard shape-up. Instead of rushing the chair, the stylist checked how I part my hair first, blended the sides cleanly, and wrapped up without a long wait.',
      mixedHonest:
        'Haircut skill at [Shop Name] is good and rates are decent, though waiting time in the evening can get a bit long.',
      directNegative:
        'Not happy with my trim at [Shop Name] today — barber seemed distracted and cut it much shorter than requested.',
    },
    categoryAvoidList: [
      'bespoke gentleman grooming',
      'masterclass in barbering',
      'maintains an efficient service',
      'sister bridal makeup',
    ],
  },

  general: {
    key: 'general',
    datasetCategoryName: 'Local Business',
    emotionalHooks: [
      'Relief & trust — getting clear, honest answers upfront without hidden charges or pushy sales talk.',
      'Feeling respected — polite staff who listen patiently and finish the work neatly on time.',
    ],
    storylineAngles: [
      'Walked into [Shop Name] hoping to get things sorted without hassle, and the team explained everything clearly right from the start.',
      'First time trying [Shop Name] after looking around nearby, and the calm, straightforward service genuinely stood out.',
    ],
    seoLesson:
      'Weave at most 1 natural service/product keyword anchored directly to [Shop Name], never forcing standalone city names.',
    naturalSeoExamples: [
      'dependable service at [Shop Name]',
      '[Shop Name] for straightforward work and polite staff',
    ],
    shortlistedRealReviewExemplars: {
      coolShort:
        'Smooth, straightforward experience at [Shop Name] — polite people and neat work.',
      emotionalMedium:
        'Really liked how clearly they explained things at [Shop Name] before starting. Fair pricing, tidy setup, and zero rush.',
      storylineDetailed:
        'Went to [Shop Name] unsure what option would suit best, and getting plain honest advice without any sales pressure made all the difference. Everything finished on time and came out neat.',
      mixedHonest:
        'Work at [Shop Name] turned out fine and staff were polite, though pacing felt a bit slow during peak hours.',
      directNegative:
        'Disappointed with [Shop Name] today — coordination felt messy and it took much longer than promised.',
    },
    categoryAvoidList: [
      'epitome of excellence',
      'world-class establishment',
      'seamless from start to finish',
    ],
  },
};

export interface BuildMasterTeacherPromptInput {
  businessName: string;
  category?: string;
  subcategoryName?: string;
  subcategoryId?: string;
  servicesOffered?: string[];
  productsOffered?: string[];
  locality?: string;
  city?: string;
  language: QualityReviewLanguage;
  mode: 'pool' | 'guided' | 'voice';
  includeStorylineHint?: boolean;
}

/**
 * Generates the Master Teacher Lesson injected into AI generation calls so Gemini/OpenAI
 * writes cool, emotionally magnetic, category-authentic reviews that prioritize the Shop Name
 * over the City Name and keep human errors light & believable.
 */
export function buildMasterTeacherPrompt(input: BuildMasterTeacherPromptInput): string {
  const catKey = detectTeacherCategory(input);
  const lesson = SHORTLISTED_CATEGORY_CURRICULUM[catKey];
  const shop = (input.businessName || '').trim() || 'the shop';
  const subArea = (input.locality || '').trim();
  const city = (input.city || '').trim();

  const instantiate = (sample: string) => sample.replace(/\[Shop Name\]/g, shop);

  const storylineRule =
    input.mode === 'voice'
      ? '- STORYLINE & EMOTION: Preserve the customer\'s real spoken story arc and emotion naturally without inventing extra plot points.'
      : input.includeStorylineHint === false
        ? '- CRISP COOL RHYTHM: Keep this short review punchy, emotional, and effortless (no long arrival backstory).'
        : '- NATURAL MINI-STORYLINES (IN ~35-40% OF MEDIUM/DETAILED REVIEWS): Let some longer reviews open with a cool, relatable real-life moment (e.g. why they walked in, a craving, pre-event nerves, or browsing without pressure -> what happened -> how they felt walking out). Keep short reviews crisp without backstories, and NEVER invent fake discounts, fake companions in guided mode, or fairy-tale drama.';

  const shopVsCityRule = [
    `SHOP NAME > CITY NAME PRIORITY (CRITICAL):`,
    `- Give clear preference to mentioning the shop name "${shop}" naturally (1 natural mention is great; never repeat "${shop}" 2-3 times in one short review).`,
    city
      ? `- NEVER drop "${shop}" and forcefully insert the city name "${city}" instead! Customers scanning QR at the counter connect with "${shop}", NOT generic "in ${city}" filler.`
      : `- Focus on "${shop}" rather than generic city/location filler.`,
    subArea
      ? `- Only mention neighborhood "${subArea}" occasionally (at most ~1 in 4 reviews or when an SEO keyword naturally includes it), and ALWAYS pair it with "${shop}" (e.g. "at ${shop} in ${subArea}"), NEVER standalone "in ${city || subArea}" without "${shop}".`
      : '',
  ]
    .filter(Boolean)
    .join('\n');

  const humanErrorLesson =
    input.language === 'en'
      ? '- SUBTLE HUMAN TOUCHES ("KEEP THEM, MAKE THEM A LITTLE LESS"): Keep real phone-typing warmth alive — e.g. at most ONE subtle touch in casual positive drafts (a soft "..." thought pause, casual contraction, or 1 gentle letter stretch when handled by the app) — NEVER stack multiple typos, 4-letter stretches, and broken grammar in the same review. Keep Professional, Mixed/3-star, and Negative/1-2 star reviews 100% clean and typo-free.'
      : '- SUBTLE PHONE-TYPING WARMTH ("KEEP IT, MAKE IT A LITTLE LESS"): Use at most ONE gentle "..." pause or 1 light conversational stretch occasionally on upbeat positive reviews — NEVER stack multiple stretched words in the same review, and keep Mixed/Negative reviews completely clean.';

  const exemplarLines =
    input.language === 'en'
      ? [
          `SHORTLISTED REAL GOOGLE REVIEW CALIBRATION FOR ${lesson.datasetCategoryName.toUpperCase()} (study cool tone, emotion & shop-name flow — NEVER copy verbatim or invent unconfirmed items):`,
          `  • Cool Short: "${instantiate(lesson.shortlistedRealReviewExemplars.coolShort)}"`,
          `  • Emotional Medium: "${instantiate(lesson.shortlistedRealReviewExemplars.emotionalMedium)}"`,
          `  • Storyline Detailed: "${instantiate(lesson.shortlistedRealReviewExemplars.storylineDetailed)}"`,
          `  • Honest Mixed/Negative calibration: "${instantiate(lesson.shortlistedRealReviewExemplars.mixedHonest)}"`,
        ].join('\n')
      : `CATEGORY EMOTION & REAL-GOOGLE LESSON (${lesson.datasetCategoryName}): Capture genuine customer feelings (${lesson.emotionalHooks[0]}) in natural everyday ${input.language === 'hi' ? 'Devanagari Hindi' : input.language === 'mr' ? 'Devanagari Marathi' : 'Mumbai Roman Hinglish'} while keeping "${shop}" as the anchor.`;

  return [
    `=== MASTER REVIEW TEACHER CURRICULUM (${lesson.datasetCategoryName.toUpperCase()}) ===`,
    'GOAL: When a real customer scans the QR code and reads this review on their phone, it must sound cool, warm, emotionally real, and effortless — making them smile and want to post it!',
    `EMOTIONAL HOOKS THAT MAKE ${lesson.datasetCategoryName.toUpperCase()} REVIEWS FEEL REAL:\n- ${lesson.emotionalHooks.join('\n- ')}`,
    storylineRule,
    shopVsCityRule,
    `CATEGORY SEO LESSON: ${lesson.seoLesson.replace(/\[Shop Name\]/g, shop)}`,
    humanErrorLesson,
    `BANNED CATEGORY CLICHÉS: Never write ${lesson.categoryAvoidList.map((x) => `"${x}"`).join(', ')}.`,
    exemplarLines,
  ].join('\n');
}

/**
 * Post-generation guardrail ensuring a review never forcefully mentions the standalone
 * city name while omitting the shop name (`businessName`).
 *
 * Example fixed:
 *   "Loved the cold coffee and cozy seating in Navi Mumbai." (missing "Ilaaqa Cafe")
 *   -> "Loved the cold coffee and cozy seating at Ilaaqa Cafe." (or "at Ilaaqa Cafe in Kamothe" if locality was what appeared)
 */
export function enforceShopNameOverCity(
  reviewText: string,
  params: {
    businessName?: string;
    city?: string;
    locality?: string;
    language?: QualityReviewLanguage;
  },
): string {
  const text = (reviewText || '').trim();
  const biz = (params.businessName || '').trim();
  if (!text || !biz || biz.toLowerCase() === 'this business') return text;

  const lowerText = text.toLowerCase();
  const hasBiz = lowerText.includes(biz.toLowerCase());
  const city = (params.city || '').trim();
  const locality = (params.locality || '').trim();

  // Case 1: Review omitted shop name completely, yet forcefully inserted `in/around/near <City>`!
  if (!hasBiz && city && city.length >= 3) {
    const escapedCity = city.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (!params.language || params.language === 'en') {
      const enCityPrepRe = new RegExp(`\\b(in|around|near|across)\\s+${escapedCity}\\b`, 'i');
      if (enCityPrepRe.test(text)) {
        // Replace forced city mention directly with the shop name so shop name takes priority
        return text.replace(enCityPrepRe, `at ${biz}`).replace(/\s{2,}/g, ' ').trim();
      }
    } else if (params.language === 'hinglish') {
      const hgCityRe = new RegExp(`\\b${escapedCity}\\s+(?:mein|mai|side|ke paas)\\b`, 'i');
      if (hgCityRe.test(text)) {
        return text.replace(hgCityRe, `${biz} par`).replace(/\s{2,}/g, ' ').trim();
      }
    }
  }

  // Case 2: Review omitted shop name completely, yet inserted `in/around <Locality>` (orphaned area without shop name)
  if (
    !hasBiz &&
    locality &&
    locality.length >= 3 &&
    (!params.language || params.language === 'en')
  ) {
    const escapedLoc = locality.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const enLocPrepRe = new RegExp(`\\b(in|around|near)\\s+(${escapedLoc})\\b`, 'i');
    if (enLocPrepRe.test(text)) {
      return text
        .replace(enLocPrepRe, (_m, prep: string, locMatch: string) => `at ${biz} ${prep.toLowerCase()} ${locMatch}`)
        .replace(/\s{2,}/g, ' ')
        .trim();
    }
  }

  return text;
}
