import type { BusinessSubcategoryTemplate } from '../types';
import {
  DEFAULT_SUBCATEGORY_TEMPLATES,
  type CategoryCatalogSnapshot,
} from '../data/businessTaxonomy';

export interface CategorySuggestionInput {
  name?: string;
  description?: string;
  products?: string[];
  services?: string[];
  highlights?: string;
  freeText?: string;
}

export interface CategorySuggestionMatch {
  template: BusinessSubcategoryTemplate;
  score: number;
  matchedTerms: string[];
  reason: string;
}

interface WeightedRule {
  subcategoryId: string;
  /** High-precision phrases/brands that strongly identify this business type. */
  strong: string[];
  /** Supporting terms that increase confidence. */
  medium: string[];
  /** Terms that indicate this is a DIFFERENT type of business (e.g. Nike shop != gym/turf). */
  negative?: string[];
}

const WEIGHTED_CATEGORY_RULES: WeightedRule[] = [
  {
    subcategoryId: 'sportswear_footwear_store',
    strong: [
      'nike', 'puma', 'adidas', 'reebok', 'asics', 'skechers', 'under armour',
      'sportswear', 'activewear', 'sneaker', 'sneakers', 'running shoe', 'running shoes',
      'sports shoes', 'athletic footwear', 'tracksuit', 'tracksuits', 'jersey', 'jerseys',
      'football boots', 'turf shoes',
    ],
    medium: ['sports', 'shoe', 'shoes', 'footwear', 't-shirt', 'shorts', 'apparel', 'brands', 'branded', 'original'],
    negative: ['yoga class', 'pranayama', 'personal trainer', 'crossfit box', 'monthly membership', 'turf booking', 'box cricket'],
  },
  {
    subcategoryId: 'sports_goods_store',
    strong: [
      'sports shop', 'sports store', 'sports goods', 'sports gear', 'sports equipment',
      'multi-brand sports', 'nike', 'puma', 'adidas', 'decathlon', 'cosco', 'nivia',
      'sg', 'ss', 'mrf', 'yonex', 'li-ning', 'sportswear', 'sports items',
    ],
    medium: [
      'sports', 'sport', 'jersey', 'jerseys', 'shoes', 'cricket', 'badminton', 'football',
      'basketball', 'dumbbell', 'gym bag', 'grip', 'guards', 'tracksuit', 'shorts',
    ],
    negative: ['yoga studio', 'pilates', 'zumba', 'turf booking', 'slot booking', 'personal training studio', 'monthly gym membership'],
  },
  {
    subcategoryId: 'cricket_badminton_store',
    strong: [
      'cricket bat', 'cricket bats', 'english willow', 'kashmir willow', 'batting gloves',
      'batting pads', 'yonex', 'badminton racket', 'badminton rackets', 'racket stringing',
      'gutting', 'shuttlecock', 'shuttle', 'shuttles', 'cricket kit', 'cricket shop', 'badminton shop',
    ],
    medium: ['cricket', 'badminton', 'bat knocking', 'racket', 'squash', 'tennis', 'grip', 'sg', 'ss', 'mrf', 'li-ning'],
    negative: ['net coaching', 'academy', 'turf booking'],
  },
  {
    subcategoryId: 'cake_shop',
    strong: [
      'cake shop', 'cake store', 'custom cake', 'custom cakes', 'birthday cake', 'birthday cakes',
      'anniversary cake', 'theme cake', 'photo cake', 'eggless cake', 'truffle cake', 'red velvet cake',
      'fondant cake', 'celebration cake', 'designer cake', 'cakes',
    ],
    medium: ['cake', 'sponge', 'frosting', 'cream cake', 'rasmalai cake', 'pinata', 'cupcake'],
  },
  {
    subcategoryId: 'bakery',
    strong: [
      'bakery', 'bakeries', 'bakeshop', 'fresh bread', 'breads', 'khari', 'rusk', 'rusks',
      'veg puff', 'chicken puff', 'puffs', 'savoury bake', 'toast', 'croissant', 'croissants',
      'cookies', 'bun', 'buns', 'pav',
    ],
    medium: ['bake', 'baked', 'oven', 'loaf', 'biscuit', 'biscuits', 'garlic bread', 'muffin'],
  },
  {
    subcategoryId: 'pastry_shop',
    strong: ['pastry shop', 'patisserie', 'pastries', 'pastry', 'tart', 'macaron', 'cheesecake slice', 'brownie'],
    medium: ['dessert', 'eclairs', 'mousse', 'tiramisu'],
  },
  {
    subcategoryId: 'sweet_shop',
    strong: ['mithai', 'sweet shop', 'kaju katli', 'laddu', 'barfi', 'peda', 'jalebi', 'rasgulla', 'rasmalai', 'namkeen'],
    medium: ['sweets', 'pure ghee', 'festive box', 'halwai'],
  },
  {
    subcategoryId: 'coffee_shop',
    strong: ['coffee shop', 'espresso', 'cappuccino', 'latte', 'cold brew', 'pour over', 'vietnamese coffee', 'roastery'],
    medium: ['coffee', 'cafe', 'café', 'mocha', 'frappe', 'americano'],
  },
  {
    subcategoryId: 'small_cafe',
    strong: ['small cafe', 'small café', 'cozy cafe', 'hangout cafe'],
    medium: ['cafe', 'café', 'cold coffee', 'snacks', 'sandwich'],
  },
  {
    subcategoryId: 'bakery_cafe',
    strong: ['bakery cafe', 'bakery café', 'oven & bean'],
    medium: ['bakery', 'coffee', 'croissant', 'cake', 'cafe'],
  },
  {
    subcategoryId: 'tea_shop',
    strong: ['tea shop', 'chai stall', 'kulhad chai', 'irani chai', 'cutting chai', 'bun maska'],
    medium: ['chai', 'tea', 'tapri'],
  },
  {
    subcategoryId: 'shawarma_shop',
    strong: ['shawarma', 'al faham', 'kuboos', 'garlic toum', 'rumali shawarma'],
    medium: ['lebanese', 'arabian', 'roll', 'wrap'],
  },
  {
    subcategoryId: 'burger_joint',
    strong: ['burger joint', 'smash burger', 'chicken burger', 'veg burger', 'burgers'],
    medium: ['burger', 'fries', 'brioche', 'patty'],
  },
  {
    subcategoryId: 'pizza_outlet',
    strong: ['pizza outlet', 'pizzeria', 'margherita', 'hand-tossed pizza', 'thin crust pizza', 'pizzas'],
    medium: ['pizza', 'garlic bread', 'oregano', 'mozzarella'],
  },
  {
    subcategoryId: 'momos_shop',
    strong: ['momos', 'momo', 'tandoori momos', 'kurkure momos', 'steamed momos', 'dimsum'],
    medium: ['chutney', 'tibetan'],
  },
  {
    subcategoryId: 'small_restaurant',
    strong: ['restaurant', 'family restaurant', 'dining', 'thali', 'biryani', 'dhaba'],
    medium: ['meal', 'lunch', 'dinner', 'curry', 'paneer', 'kitchen', 'veg', 'non-veg'],
  },
  {
    subcategoryId: 'gym',
    strong: ['gym', 'strength training', 'weight training', 'personal training', 'crossfit', 'bodybuilding', 'dumbbells', 'treadmill'],
    medium: ['workout', 'cardio', 'membership', 'trainer', 'fitness club'],
    negative: ['sports shop', 'sports store', 'nike', 'puma', 'adidas', 'cricket bat', 'badminton racket', 'jersey'],
  },
  {
    subcategoryId: 'yoga_studio',
    strong: ['yoga studio', 'yoga classes', 'hatha yoga', 'vinyasa', 'pranayama', 'asana', 'prenatal yoga'],
    medium: ['yoga', 'meditation', 'breathwork', 'mindfulness'],
    negative: ['sports shop', 'nike', 'puma', 'adidas', 'cricket', 'football'],
  },
  {
    subcategoryId: 'pilates_zumba_studio',
    strong: ['pilates', 'zumba'],
    medium: ['dance fitness', 'flexibility', 'core class'],
  },
  {
    subcategoryId: 'sports_turf_academy',
    strong: ['turf', 'box cricket', 'turf booking', 'cricket net coaching', 'sports academy', 'court booking'],
    medium: ['coaching', 'academy', 'practice slots', 'training camp'],
    negative: ['sports shop', 'sports store', 'goods store', 'nike', 'puma', 'adidas', 'sneaker', 'retail'],
  },
  {
    subcategoryId: 'martial_arts_boxing',
    strong: ['martial arts', 'boxing academy', 'kickboxing', 'mma', 'karate', 'taekwondo', 'self-defence'],
    medium: ['combat', 'sparring', 'punching bag'],
  },
  {
    subcategoryId: 'footwear_store',
    strong: ['footwear store', 'shoe store', 'leather shoes', 'formal shoes', 'heels', 'kolhapuri', 'sandals', 'school shoes'],
    medium: ['footwear', 'shoes', 'slippers', 'loafers'],
  },
  {
    subcategoryId: 'clothing_store',
    strong: ['clothing store', 'apparel store', 'garments', 'menswear', 'womenswear', 'boutique', 'saree', 'kurti', 'lehenga', 'ethnic wear'],
    medium: ['clothing', 'shirt', 'jeans', 'dress', 'fabric', 'trial room', 'fashion'],
  },
  {
    subcategoryId: 'unisex_salon',
    strong: ['unisex salon', 'hair salon', 'haircut', 'keratin', 'hair spa', 'hair coloring', 'hair botox', 'nanoplastia'],
    medium: ['salon', 'stylist', 'grooming', 'beard'],
  },
  {
    subcategoryId: 'mens_salon',
    strong: ["men's salon", 'mens salon', 'barber shop', 'barbershop', 'gents salon', 'skin fade', 'beard sculpt'],
    medium: ['barber', 'fade', 'shave', 'trim'],
  },
  {
    subcategoryId: 'beauty_parlour',
    strong: ['beauty parlour', 'beauty parlor', 'bridal makeup', 'waxing', 'threading', 'facial'],
    medium: ['makeup', 'manicure', 'pedicure', 'skin care'],
  },
  {
    subcategoryId: 'dental_clinic',
    strong: ['dental clinic', 'dentist', 'root canal', 'teeth whitening', 'braces', 'aligners', 'implant', 'scaling'],
    medium: ['dental', 'tooth', 'teeth', 'oral'],
  },
  {
    subcategoryId: 'general_clinic',
    strong: ['general physician', 'opd', 'family doctor', 'medical clinic', 'clinic'],
    medium: ['doctor', 'consultation', 'fever', 'bp', 'diabetes'],
  },
  {
    subcategoryId: 'car_service_centre',
    strong: ['car service', 'car garage', 'auto workshop', 'wheel alignment', 'car ac', 'denting painting'],
    medium: ['garage', 'mechanic', 'servicing', 'car wash', 'oil change'],
  },
  {
    subcategoryId: 'bike_service_centre',
    strong: ['bike service', 'two wheeler workshop', 'scooter repair', 'bike mechanic'],
    medium: ['bike', 'scooter', 'puncture', 'engine oil'],
  },
  {
    subcategoryId: 'mobile_shop',
    strong: ['mobile shop', 'smartphone store', 'iphone', 'mobile repair', 'screen replacement'],
    medium: ['mobile', 'phone', 'charger', 'tempered glass'],
  },
  {
    subcategoryId: 'laptop_computer_store',
    strong: ['laptop store', 'computer shop', 'pc build', 'gaming pc', 'ssd upgrade', 'laptop repair'],
    medium: ['laptop', 'computer', 'desktop', 'motherboard', 'ram'],
  },
  {
    subcategoryId: 'jewellery_store',
    strong: ['jewellery', 'jewelry', 'gold showroom', 'hallmark', '22k gold', 'diamond ring', 'bridal set'],
    medium: ['gold', 'silver', 'necklace', 'bangles'],
  },
  {
    subcategoryId: 'budget_hotel',
    strong: ['hotel', 'budget hotel', 'business hotel', 'room booking', 'deluxe room', 'resort', 'homestay'],
    medium: ['rooms', 'stay', 'check-in', 'suite', 'breakfast'],
  },
  {
    subcategoryId: 'coaching_classes',
    strong: ['coaching', 'tuition', 'neet', 'jee', 'upsc', 'ielts', 'test prep'],
    medium: ['classes', 'batch', 'faculty', 'exam', 'academy'],
  },
];

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchesTerm(text: string, term: string): boolean {
  const escaped = escapeRegExp(term.toLowerCase());
  // Use word boundary checks for short tokens like "sg", "ss", "opd", "bat"
  const re = term.length <= 4 ? new RegExp(`\\b${escaped}\\b`, 'i') : new RegExp(`(?:^|[^a-z0-9])${escaped}(?:[^a-z0-9]|$)`, 'i');
  return re.test(text);
}

/**
 * Pure, deterministic, zero-latency category recommender that ranks clean
 * subcategories directly from the owner's/admin's business info.
 *
 * Examples:
 * - "Sports shop selling Nike, Puma shoes, jerseys, cricket bats"
 *   -> ranks `sportswear_footwear_store` & `sports_goods_store` (& `cricket_badminton_store`), NOT `gym`/`yoga_studio`/`sports_turf_academy`.
 * - "Cake shop and bakery serving birthday cakes, fresh bread, puffs"
 *   -> ranks BOTH `cake_shop` AND `bakery` at the top so the owner can multi-select both.
 * - "Custom birthday cakes, eggless truffle and red velvet cakes only"
 *   -> ranks `cake_shop` strongly at #1 and does NOT force `bakery`.
 */
export function suggestCategoriesFromBusinessInfo(
  input: CategorySuggestionInput,
  catalog?: Partial<CategoryCatalogSnapshot>,
  limit = 6,
): CategorySuggestionMatch[] {
  const templates =
    catalog?.templates && catalog.templates.length > 0
      ? catalog.templates.filter((t) => t.active !== false)
      : DEFAULT_SUBCATEGORY_TEMPLATES.filter((t) => t.active !== false);

  const byId = new Map(templates.map((t) => [t.subcategoryId, t]));

  const textParts = [
    input.freeText || '',
    input.name || '',
    input.description || '',
    input.highlights || '',
    ...(input.products || []),
    ...(input.services || []),
  ]
    .map((p) => p.trim())
    .filter(Boolean);

  const fullText = textParts.join(' | ').toLowerCase();
  if (fullText.length < 2) return [];

  const matchesById = new Map<string, CategorySuggestionMatch>();
  const rejectedIds = new Set<string>();

  for (const rule of WEIGHTED_CATEGORY_RULES) {
    const tpl = byId.get(rule.subcategoryId);
    if (!tpl) continue;

    let score = 0;
    let negativeHit = false;
    const matchedTerms: string[] = [];

    for (const term of rule.strong) {
      if (matchesTerm(fullText, term)) {
        score += 10;
        if (!matchedTerms.includes(term)) matchedTerms.push(term);
      }
    }
    for (const term of rule.medium) {
      if (matchesTerm(fullText, term)) {
        score += 3;
        if (!matchedTerms.includes(term)) matchedTerms.push(term);
      }
    }
    if (rule.negative) {
      for (const neg of rule.negative) {
        if (matchesTerm(fullText, neg)) {
          negativeHit = true;
          score -= 12;
        }
      }
    }

    if (score >= 6 && matchedTerms.length > 0) {
      matchesById.set(tpl.subcategoryId, {
        template: tpl,
        score,
        matchedTerms: matchedTerms.slice(0, 5),
        reason: `Matched: ${matchedTerms.slice(0, 4).join(', ')}`,
      });
    } else if (negativeHit) {
      rejectedIds.add(tpl.subcategoryId);
    }
  }

  // Fallback token overlap against template names/suggestions for rare/custom categories
  if (matchesById.size < limit) {
    const queryWords = fullText
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 4 && !['shop', 'store', 'with', 'that', 'from', 'also', 'sell', 'selling', 'only', 'near', 'good', 'best', 'fresh', 'custom', 'services', 'service', 'products', 'items', 'offer', 'offers', 'offering'].includes(w));

    for (const tpl of templates) {
      if (matchesById.has(tpl.subcategoryId) || rejectedIds.has(tpl.subcategoryId)) continue;
      if (tpl.subcategoryId === 'other_general_business') continue;

      const tplName = tpl.subcategoryName.toLowerCase();
      let score = 0;
      const matchedTerms: string[] = [];

      if (tplName.length >= 4 && fullText.includes(tplName)) {
        score += 14;
        matchedTerms.push(tpl.subcategoryName);
      } else {
        for (const w of queryWords) {
          if (matchesTerm(tplName, w)) {
            score += 5;
            if (!matchedTerms.includes(w)) matchedTerms.push(w);
          } else if (
            tpl.productsSchema.suggestions.some((s) => matchesTerm(s.toLowerCase(), w)) ||
            tpl.servicesSchema.suggestions.some((s) => matchesTerm(s.toLowerCase(), w))
          ) {
            score += 2;
            if (!matchedTerms.includes(w)) matchedTerms.push(w);
          }
        }
      }

      if (score >= 5 && matchedTerms.length > 0) {
        matchesById.set(tpl.subcategoryId, {
          template: tpl,
          score,
          matchedTerms: matchedTerms.slice(0, 4),
          reason: `Matched: ${matchedTerms.slice(0, 3).join(', ')}`,
        });
      }
    }
  }

  return Array.from(matchesById.values())
    .sort((a, b) => b.score - a.score || a.template.subcategoryName.localeCompare(b.template.subcategoryName))
    .slice(0, limit);
}

export function combineCategoriesDisplayLabel(
  primaryName: string,
  secondaryActivities?: string[],
): string {
  const cleanPrimary = primaryName.trim();
  const extras = (secondaryActivities || [])
    .map((s) => s.trim())
    .filter((s) => s && s.toLowerCase() !== cleanPrimary.toLowerCase());
  if (extras.length === 0) return cleanPrimary;
  return [cleanPrimary, ...extras.slice(0, 3)].filter(Boolean).join(' + ');
}
