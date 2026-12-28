import type {
  BusinessCatalogItemSchema,
  BusinessCategory,
  BusinessCustomFieldSchema,
  BusinessMainCategoryRecord,
  BusinessSubcategorySeoConfig,
  BusinessSubcategorySummary,
  BusinessSubcategoryTemplate,
  BusinessSubcategoryUiConfig,
  BusinessTypeRecord,
  FeedbackQuestion,
  FeedbackTemplateRecord,
  ReviewLanguage,
} from '../types';
import {
  SUBCATEGORY_ARCHETYPE_PRESETS,
  type SubcategoryArchetypePreset,
} from './businessTaxonomyPresets';

export type ArchetypeKey = keyof typeof SUBCATEGORY_ARCHETYPE_PRESETS;

interface SubcategoryOverrideSpec {
  id: string;
  name: string;
  typeId: string;
  archetype: ArchetypeKey;
  legacyCategory?: BusinessCategory;
  icon?: string;
  badgeText?: string;
  nameLabel?: string;
  typeLabel?: string;
  showProductsFirst?: boolean;
  productsLabel?: string;
  productsHint?: string;
  productsPlaceholder?: string;
  productsEmptyState?: string;
  productsSuggestions?: string[];
  servicesLabel?: string;
  servicesHint?: string;
  servicesPlaceholder?: string;
  servicesEmptyState?: string;
  servicesSuggestions?: string[];
  highlightsLabel?: string;
  highlightsPlaceholder?: string;
  customFields?: BusinessCustomFieldSchema[];
  seoPrimaryPatterns?: string[];
  seoSecondaryKeywords?: string[];
  seoLocationPatterns?: string[];
  seoHinglishPhrases?: string[];
  aiInstructions?: string;
  sampleBusinessName?: string;
  sampleDescription?: string;
  extraQuestion?: FeedbackQuestion;
}

export interface CategoryCatalogSnapshot {
  categories: BusinessMainCategoryRecord[];
  types: BusinessTypeRecord[];
  templates: BusinessSubcategoryTemplate[];
  feedbackTemplates: FeedbackTemplateRecord[];
}

const DEFAULT_SUPPORTED_LANGUAGES: ReviewLanguage[] = ['en', 'hinglish', 'hi', 'mr'];

export const DEFAULT_BUSINESS_CATEGORIES: BusinessMainCategoryRecord[] = [
  {
    categoryId: 'cat_food_restaurants',
    name: 'Food & Restaurants',
    icon: 'Utensils',
    description: 'Fast food counters, shawarma outlets, family dining, cafés, bakeries, and mithai shops.',
    legacyCategory: 'Restaurants',
    active: true,
    order: 1,
  },
  {
    categoryId: 'cat_beauty_personal_care',
    name: 'Beauty & Personal Care',
    icon: 'Scissors',
    description: 'Hair salons, barber studios, bridal makeup artists, skin clinics, spas, and nail bars.',
    legacyCategory: 'Hair Salons',
    active: true,
    order: 2,
  },
  {
    categoryId: 'cat_retail_shopping',
    name: 'Retail & Shopping',
    icon: 'ShoppingBag',
    description: 'Sports shops, sportswear & sneakers, fashion stores, boutiques, jewellery, electronics, and daily stores.',
    legacyCategory: 'Retail Stores',
    active: true,
    order: 3,
  },
  {
    categoryId: 'cat_automotive',
    name: 'Automotive & Mobility',
    icon: 'Car',
    description: 'Car garages, two-wheeler workshops, detailing studios, tyre centres, and dealerships.',
    legacyCategory: 'Automobile Services',
    active: true,
    order: 4,
  },
  {
    categoryId: 'cat_healthcare_medical',
    name: 'Healthcare & Medical',
    icon: 'Stethoscope',
    description: 'Dental clinics, multi-speciality clinics, eye care, diagnostics, pharmacies, and vet care.',
    legacyCategory: 'Healthcare',
    active: true,
    order: 5,
  },
  {
    categoryId: 'cat_fitness_sports',
    name: 'Fitness & Gyms',
    icon: 'Dumbbell',
    description: 'Gyms, strength clubs, personal training, yoga studios, Pilates, and coaching academies (for retail sports shops see Retail & Shopping → Sports & Athletic Retail).',
    legacyCategory: 'Gyms',
    active: true,
    order: 6,
  },
  {
    categoryId: 'cat_home_professional',
    name: 'Home & Professional Services',
    icon: 'Wrench',
    description: 'Electricians, plumbers, AC repair, interior designers, CA firms, and legal advisors.',
    legacyCategory: 'Other Businesses',
    active: true,
    order: 7,
  },
  {
    categoryId: 'cat_education_training',
    name: 'Education & Coaching',
    icon: 'GraduationCap',
    description: 'Coaching institutes, preschools, coding bootcamps, music/dance academies, and tuitions.',
    legacyCategory: 'Other Businesses',
    active: true,
    order: 8,
  },
  {
    categoryId: 'cat_hospitality_stays',
    name: 'Hospitality & Stays',
    icon: 'Building2',
    description: 'Budget hotels, boutique stays, resorts, homestays, guest houses, and PG accommodations.',
    legacyCategory: 'Hotels',
    active: true,
    order: 9,
  },
  {
    categoryId: 'cat_events_travel_lifestyle',
    name: 'Events, Travel & Lifestyle',
    icon: 'Sparkles',
    description: 'Wedding planners, photography studios, travel agencies, courier hubs, and pet grooming.',
    legacyCategory: 'Other Businesses',
    active: true,
    order: 10,
  },
];

interface BusinessTypeSeed {
  typeId: string;
  categoryId: string;
  name: string;
  description: string;
  order: number;
}

const DEFAULT_TYPE_SEEDS: BusinessTypeSeed[] = [
  { typeId: 'type_fast_food_qsr', categoryId: 'cat_food_restaurants', name: 'Fast Food & Quick Service', description: 'Quick counters, street food, rolls, shawarma, burgers & pizzas', order: 1 },
  { typeId: 'type_restaurants_dining', categoryId: 'cat_food_restaurants', name: 'Restaurants & Dining', description: 'Family dining, regional kitchens, fine dining & buffets', order: 2 },
  { typeId: 'type_cafes_beverages', categoryId: 'cat_food_restaurants', name: 'Cafés & Beverages', description: 'Coffee shops, tea stalls, juice centres & ice cream parlours', order: 3 },
  { typeId: 'type_bakery_sweets', categoryId: 'cat_food_restaurants', name: 'Bakery, Cakes & Sweets', description: 'Pick Cake Shop, Bakery, Pastry Shop or combine multiple if you serve both', order: 4 },

  { typeId: 'type_hair_grooming', categoryId: 'cat_beauty_personal_care', name: 'Hair & Grooming', description: 'Men, women & unisex hair salons, barbers & colour studios', order: 5 },
  { typeId: 'type_beauty_wellness', categoryId: 'cat_beauty_personal_care', name: 'Beauty & Wellness', description: 'Beauty parlours, bridal makeup, nail art, skin & spa', order: 6 },

  { typeId: 'type_sports_retail', categoryId: 'cat_retail_shopping', name: 'Sports & Athletic Retail', description: 'Sports shops, Nike/Puma/Adidas sportswear, athletic shoes, jerseys & equipment', order: 7 },
  { typeId: 'type_fashion_clothing', categoryId: 'cat_retail_shopping', name: 'Fashion & Clothing', description: 'Apparel stores, boutiques, ethnic wear, kids wear & footwear', order: 8 },
  { typeId: 'type_jewellery_accessories', categoryId: 'cat_retail_shopping', name: 'Jewellery & Accessories', description: 'Gold showrooms, bridal jewellery, watches & optical frames', order: 9 },
  { typeId: 'type_electronics_gadgets', categoryId: 'cat_retail_shopping', name: 'Electronics & Gadgets', description: 'Mobile stores, laptop repair & showroom, home appliances', order: 10 },
  { typeId: 'type_daily_specialty_retail', categoryId: 'cat_retail_shopping', name: 'Daily Needs & Specialty Retail', description: 'Groceries, supermarkets, gifting, books & furniture', order: 11 },

  { typeId: 'type_vehicle_service', categoryId: 'cat_automotive', name: 'Vehicle Service & Care', description: 'Car & bike servicing, detailing, tyres, AC & battery care', order: 12 },
  { typeId: 'type_vehicle_dealers_spares', categoryId: 'cat_automotive', name: 'Auto Spares & Mobility', description: 'Auto parts, EV showrooms, driving schools & rentals', order: 13 },

  { typeId: 'type_clinics_doctors', categoryId: 'cat_healthcare_medical', name: 'Clinics & Doctors', description: 'General physicians, paediatric, dermatology & specialty clinics', order: 14 },
  { typeId: 'type_dental_eye_care', categoryId: 'cat_healthcare_medical', name: 'Dental & Eye Care', description: 'Dental clinics, orthodontists, eye clinics & optical clinics', order: 15 },
  { typeId: 'type_diagnostics_pharmacy', categoryId: 'cat_healthcare_medical', name: 'Diagnostics & Pharmacy', description: 'Pathology labs, scan centres, medical stores & ayurveda', order: 16 },
  { typeId: 'type_therapy_veterinary', categoryId: 'cat_healthcare_medical', name: 'Therapy & Veterinary Care', description: 'Physiotherapy, chiropractic, speech therapy & vet clinics', order: 17 },

  { typeId: 'type_gyms_training', categoryId: 'cat_fitness_sports', name: 'Gyms & Strength Training', description: 'Gyms, strength clubs, CrossFit boxes & personal training', order: 18 },
  { typeId: 'type_yoga_mindfulness', categoryId: 'cat_fitness_sports', name: 'Yoga & Mindfulness', description: 'Yoga studios, pranayama, Pilates & Zumba classes', order: 19 },
  { typeId: 'type_sports_academies', categoryId: 'cat_fitness_sports', name: 'Sports Coaching & Turf', description: 'Cricket/football coaching academies, turf bookings & combat training', order: 20 },

  { typeId: 'type_home_repairs', categoryId: 'cat_home_professional', name: 'Home Maintenance & Repairs', description: 'Plumbers, electricians, AC technicians, appliance & pest control', order: 21 },
  { typeId: 'type_design_cleaning_estate', categoryId: 'cat_home_professional', name: 'Design, Cleaning & Real Estate', description: 'Interior designers, deep cleaning, packers & property consultants', order: 22 },
  { typeId: 'type_professional_services', categoryId: 'cat_home_professional', name: 'Professional & Business Services', description: 'CA firms, tax consultants, legal offices, printing & IT agencies', order: 23 },

  { typeId: 'type_schools_early', categoryId: 'cat_education_training', name: 'Schools & Early Learning', description: 'Preschools, daycare & Montessori academies', order: 24 },
  { typeId: 'type_coaching_prep', categoryId: 'cat_education_training', name: 'Coaching & Test Prep', description: 'Coaching classes, NEET/JEE/UPSC prep, IELTS & tuition centres', order: 25 },
  { typeId: 'type_skills_creative', categoryId: 'cat_education_training', name: 'Skills, Coding & Creative', description: 'Coding institutes, computer courses, music, dance & art schools', order: 26 },

  { typeId: 'type_hotels_resorts', categoryId: 'cat_hospitality_stays', name: 'Hotels & Resorts', description: 'Budget hotels, business hotels, boutique hotels & resorts', order: 27 },
  { typeId: 'type_homestays_pg', categoryId: 'cat_hospitality_stays', name: 'Homestays, Villas & Stays', description: 'Homestays, service apartments, lodges & PG accommodations', order: 28 },

  { typeId: 'type_events_media', categoryId: 'cat_events_travel_lifestyle', name: 'Events & Photography', description: 'Wedding planners, banquet halls, photographers & caterers', order: 29 },
  { typeId: 'type_travel_logistics_pets', categoryId: 'cat_events_travel_lifestyle', name: 'Travel, Logistics & Pet Care', description: 'Travel agencies, tour operators, couriers & pet grooming centres', order: 30 },
];

const SUBCATEGORY_SPECS: SubcategoryOverrideSpec[] = [
  // A. Food & Restaurants -> Fast Food & Quick Service
  {
    id: 'small_fast_food_outlet',
    name: 'Small Fast Food Outlet',
    typeId: 'type_fast_food_qsr',
    archetype: 'fast_food_general',
    legacyCategory: 'Fast Food & Street Food',
    sampleBusinessName: 'Spice Bite Express',
  },
  {
    id: 'quick_service_restaurant',
    name: 'Quick Service Restaurant (QSR)',
    typeId: 'type_fast_food_qsr',
    archetype: 'fast_food_general',
    legacyCategory: 'Fast Food & Street Food',
    badgeText: 'Quick Service Restaurant',
    servicesSuggestions: ['Counter Self-Service', 'Combo Meals', 'Express Takeaway', 'Digital Ordering'],
    sampleBusinessName: 'Urban Crave QSR',
  },
  {
    id: 'shawarma_shop',
    name: 'Shawarma Shop',
    typeId: 'type_fast_food_qsr',
    archetype: 'shawarma_shop',
    legacyCategory: 'Fast Food & Street Food',
  },
  {
    id: 'burger_joint',
    name: 'Burger Joint',
    typeId: 'type_fast_food_qsr',
    archetype: 'fast_food_general',
    legacyCategory: 'Fast Food & Street Food',
    badgeText: 'Burger Joint Profile',
    productsLabel: 'Most-Selling Burgers & Combos',
    productsPlaceholder: 'e.g., Crispy Chicken Burger, Double Smash Burger, Loaded Cheese Fries',
    productsEmptyState: 'Add your bestselling burgers and meal combos so customers mention them in reviews.',
    productsSuggestions: ['Classic Smash Burger', 'Crispy Chicken Burger', 'Peri-Peri Paneer Burger', 'Loaded Cheese Fries', 'Classic Cold Coffee'],
    servicesSuggestions: ['Freshly Grilled Counter Order', 'Burger Meal Combos', 'Quick Takeaway', 'Late-Night Delivery'],
    seoPrimaryPatterns: ['burger joint in {locality}', 'smash burgers near {city}', 'crispy chicken burger in {locality}'],
    aiInstructions: 'Highlight freshly toasted buns, juicy patty, crispy fries, and quick counter service when relevant.',
    sampleBusinessName: 'Craft Bun Burger Co.',
    sampleDescription: 'Neighborhood burger joint known for hand-smashed patties, brioche buns, and crisp peri-peri fries.',
  },
  {
    id: 'pizza_outlet',
    name: 'Pizza Outlet',
    typeId: 'type_fast_food_qsr',
    archetype: 'fast_food_general',
    legacyCategory: 'Fast Food & Street Food',
    badgeText: 'Pizza Kitchen Profile',
    productsLabel: 'Signature Pizzas & Garlic Breads',
    productsPlaceholder: 'e.g., Margherita Fresh Basil, Peri-Peri Paneer Pizza, Stuffed Garlic Bread',
    productsEmptyState: 'Add your most-ordered pizzas and sides to weave authentic dish names into reviews.',
    productsSuggestions: ['Classic Margherita', 'Peri-Peri Paneer Pizza', 'Farmhouse Thin Crust', 'Stuffed Garlic Bread', 'Choco Lava Cake'],
    servicesSuggestions: ['Fresh Hand-Tossed Crust', 'Hot Box Takeaway', 'Value Party Combos', 'Fast Local Delivery'],
    seoPrimaryPatterns: ['pizza outlet in {locality}', 'fresh hand-tossed pizza in {city}', 'garlic bread near {locality}'],
    aiInstructions: 'Focus on fresh dough, balanced cheese melt, crisp crust, and hot box packaging.',
    sampleBusinessName: 'hearthSlice Pizzeria',
    sampleDescription: 'Fresh-dough pizza kitchen serving hand-tossed thin-crust pies and stuffed garlic breads.',
  },
  {
    id: 'sandwich_shop',
    name: 'Sandwich Shop',
    typeId: 'type_fast_food_qsr',
    archetype: 'fast_food_general',
    legacyCategory: 'Fast Food & Street Food',
    productsLabel: 'Signature Grilled Sandwiches',
    productsSuggestions: ['Bombay Masala Toast', 'Paneer Tikka Club Sandwich', 'Cheese Corn Grill', 'Cold Coffee'],
    seoPrimaryPatterns: ['sandwich shop in {locality}', 'grilled sandwich near {city}'],
    sampleBusinessName: 'Toast & Melt Corner',
  },
  {
    id: 'rolls_wraps_shop',
    name: 'Rolls & Wraps Shop',
    typeId: 'type_fast_food_qsr',
    archetype: 'fast_food_general',
    legacyCategory: 'Fast Food & Street Food',
    productsLabel: 'Signature Kathi Rolls & Wraps',
    productsSuggestions: ['Double Egg Chicken Roll', 'Paneer Tikka Kathi Roll', 'Cheese Seekh Wrap', 'Mint Chaas'],
    seoPrimaryPatterns: ['kathi roll shop in {locality}', 'wraps and rolls near {city}'],
    sampleBusinessName: 'WrapCraft Kathi House',
  },
  {
    id: 'momos_shop',
    name: 'Momos Shop',
    typeId: 'type_fast_food_qsr',
    archetype: 'fast_food_general',
    legacyCategory: 'Fast Food & Street Food',
    badgeText: 'Momos & Tibetan Counter',
    productsLabel: 'Bestselling Momos & Chutneys',
    productsSuggestions: ['Steamed Chicken Momos', 'Kurkure Paneer Momos', 'Tandoori Momos', 'Schezwan Fried Momos'],
    seoPrimaryPatterns: ['momos corner in {locality}', 'tandoori momos near {city}'],
    aiInstructions: 'Mention thin wrapper, juicy stuffing, spicy red chutney balance, and hot serving.',
    sampleBusinessName: 'Himalayan Steam Momos',
  },
  {
    id: 'fried_chicken_outlet',
    name: 'Fried Chicken Outlet',
    typeId: 'type_fast_food_qsr',
    archetype: 'fast_food_general',
    legacyCategory: 'Fast Food & Street Food',
    productsLabel: 'Crispy Chicken Buckets & Strips',
    productsSuggestions: ['Crispy Fried Chicken Bucket', 'Peri-Peri Popcorn Chicken', 'Zinger Fillet Burger', 'Garlic Dip'],
    seoPrimaryPatterns: ['fried chicken in {locality}', 'crispy chicken bucket near {city}'],
    sampleBusinessName: 'CrunchBox Chicken',
  },
  {
    id: 'food_truck',
    name: 'Food Truck',
    typeId: 'type_fast_food_qsr',
    archetype: 'fast_food_general',
    legacyCategory: 'Fast Food & Street Food',
    productsSuggestions: ['Loaded Nachos', 'Signature Street Tacos', 'Sloppy Burger', 'Mint Cooler'],
    servicesSuggestions: ['Open-Air Evening Service', 'Quick Standing Counter', 'Live Grill Counter'],
    seoPrimaryPatterns: ['food truck in {locality}', 'evening street eats near {city}'],
    sampleBusinessName: 'Rolling Grill Truck',
  },
  {
    id: 'street_food_stall',
    name: 'Street Food Stall',
    typeId: 'type_fast_food_qsr',
    archetype: 'fast_food_general',
    legacyCategory: 'Fast Food & Street Food',
    productsLabel: 'Most-Selling Chaat & Street Dishes',
    productsSuggestions: ['Crispy Pani Puri', 'Butter Pav Bhaji', 'Vada Pav', 'Dahi Papdi Chaat', 'Tawa Pulao'],
    servicesSuggestions: ['Fresh Tawa Preparation', 'Hygienic Disposable Packing', 'Quick Evening Counter'],
    seoPrimaryPatterns: ['hygienic street food in {locality}', 'chaat counter in {city}'],
    sampleBusinessName: 'chatkara Street Stall',
  },
  {
    id: 'takeaway_restaurant',
    name: 'Takeaway Restaurant',
    typeId: 'type_fast_food_qsr',
    archetype: 'fast_food_general',
    legacyCategory: 'Fast Food & Street Food',
    productsSuggestions: ['Signature Meal Box', 'Tandoori Starter Pack', 'Dum Biryani Handi', 'Combo Thali'],
    servicesSuggestions: ['Spill-Proof Packing', 'Express Counter Pickup', 'Bulk Office Parcels'],
    seoPrimaryPatterns: ['takeaway restaurant in {locality}', 'quick parcel food in {city}'],
    sampleBusinessName: 'Parcel Kitchen Express',
  },

  // A. Food & Restaurants -> Restaurants & Dining
  {
    id: 'small_restaurant',
    name: 'Small Restaurant',
    typeId: 'type_restaurants_dining',
    archetype: 'restaurant_dining',
    legacyCategory: 'Restaurants',
    badgeText: 'Neighborhood Dining Profile',
    sampleBusinessName: 'Annapurna Kitchen',
    sampleDescription: 'Warm neighborhood kitchen serving fresh homestyle Indian meals, thalis, and comfort classics.',
  },
  {
    id: 'casual_dining_restaurant',
    name: 'Casual Dining Restaurant',
    typeId: 'type_restaurants_dining',
    archetype: 'restaurant_dining',
    legacyCategory: 'Restaurants',
    sampleBusinessName: 'Bistro Courtyard',
  },
  {
    id: 'family_restaurant',
    name: 'Family Restaurant',
    typeId: 'type_restaurants_dining',
    archetype: 'restaurant_dining',
    legacyCategory: 'Restaurants',
    productsSuggestions: ['Special Family Platter', 'Paneer Butter Masala', 'Butter Chicken', 'Garlic Naan', 'Veg Dum Biryani'],
    servicesSuggestions: ['Spacious Family Seating', 'Kids-Friendly Options', 'Group Dinner Service', 'Valet / Easy Parking'],
    seoPrimaryPatterns: ['family restaurant in {locality}', 'family dinner spot in {city}'],
    sampleBusinessName: 'Saffron Table Family Kitchen',
  },
  {
    id: 'fine_dining_restaurant',
    name: 'Fine Dining Restaurant',
    typeId: 'type_restaurants_dining',
    archetype: 'restaurant_dining',
    legacyCategory: 'Restaurants',
    badgeText: 'Fine Dining Experience',
    productsLabel: 'Chef Signatures & Tasting Courses',
    productsSuggestions: ['Chef Tasting Menu', 'Slow-Cooked Dal Signature', 'Artisan Kebabs', 'Mocktail Pairings'],
    servicesSuggestions: ['Table Reservation', 'Sommelier / Pairing Help', 'Private Dining Table', 'Attentive Course Service'],
    seoPrimaryPatterns: ['fine dining restaurant in {locality}', 'date night dining in {city}'],
    aiInstructions: 'Use refined hospitality tone highlighting plating, calm ambience, courteous servers, and nuanced flavours.',
    sampleBusinessName: 'The Verandah Table',
  },
  {
    id: 'multi_cuisine_restaurant',
    name: 'Multi-Cuisine Restaurant',
    typeId: 'type_restaurants_dining',
    archetype: 'restaurant_dining',
    legacyCategory: 'Restaurants',
    productsSuggestions: ['North Indian Mains', 'Oriental Sizzlers', 'Wood-Fired Starters', 'Fresh Mocktails'],
    seoPrimaryPatterns: ['multi cuisine restaurant in {locality}', 'group dining in {city}'],
    sampleBusinessName: 'Flavours Junction',
  },
  {
    id: 'indian_restaurant',
    name: 'Indian Restaurant',
    typeId: 'type_restaurants_dining',
    archetype: 'restaurant_dining',
    legacyCategory: 'Restaurants',
    sampleBusinessName: 'Desi Tadka Kitchen',
  },
  {
    id: 'north_indian_restaurant',
    name: 'North Indian Restaurant',
    typeId: 'type_restaurants_dining',
    archetype: 'restaurant_dining',
    legacyCategory: 'Restaurants',
    productsSuggestions: ['Dal Makhani', 'Butter Chicken', 'Tandoori Paneer Tikka', 'Stuffed Kulcha', 'Lassi'],
    seoPrimaryPatterns: ['north indian restaurant in {locality}', 'tandoori food in {city}'],
    sampleBusinessName: 'Dilli Haveli Kitchen',
  },
  {
    id: 'south_indian_restaurant',
    name: 'South Indian Restaurant',
    typeId: 'type_restaurants_dining',
    archetype: 'restaurant_dining',
    legacyCategory: 'Restaurants',
    productsLabel: 'Signature Dosas, Idlis & Filter Coffee',
    productsSuggestions: ['Ghee Roast Masala Dosa', 'Rava Idli', 'Medu Vada', 'Filter Coffee', 'South Indian Meals'],
    seoPrimaryPatterns: ['south indian restaurant in {locality}', 'crispy masala dosa near {city}'],
    aiInstructions: 'Note crisp dosa fermentation, fresh coconut chutney, hot sambar aroma, and authentic filter coffee.',
    sampleBusinessName: 'Dakshin Bhavan',
  },
  {
    id: 'chinese_restaurant',
    name: 'Chinese Restaurant',
    typeId: 'type_restaurants_dining',
    archetype: 'restaurant_dining',
    legacyCategory: 'Restaurants',
    productsSuggestions: ['Chilli Paneer Dry', 'Burnt Garlic Fried Rice', 'Hakka Noodles', 'Manchow Soup', 'Crispy Honey Chilli Potato'],
    seoPrimaryPatterns: ['chinese restaurant in {locality}', 'indo chinese food in {city}'],
    sampleBusinessName: 'Wok & Lantern',
  },
  {
    id: 'mughlai_restaurant',
    name: 'Mughlai Restaurant',
    typeId: 'type_restaurants_dining',
    archetype: 'restaurant_dining',
    legacyCategory: 'Restaurants',
    productsSuggestions: ['Chicken Dum Biryani', 'Galouti Kebab', 'Mutton Rogan Josh', 'Rumali Roti', 'Shahi Tukda'],
    seoPrimaryPatterns: ['mughlai restaurant in {locality}', 'dum biryani and kebabs in {city}'],
    sampleBusinessName: 'Nawab Dastarkhwan',
  },
  {
    id: 'arabian_restaurant',
    name: 'Arabian Restaurant',
    typeId: 'type_restaurants_dining',
    archetype: 'restaurant_dining',
    legacyCategory: 'Restaurants',
    productsSuggestions: ['Chicken Mandi Platter', 'Mutton Kabsa', 'Al Faham Charcoal', 'Hummus & Pita', 'Kunafa'],
    seoPrimaryPatterns: ['arabian mandi restaurant in {locality}', 'al faham grill in {city}'],
    sampleBusinessName: 'Al-Mandi Majlis',
  },
  {
    id: 'mediterranean_restaurant',
    name: 'Mediterranean Restaurant',
    typeId: 'type_restaurants_dining',
    archetype: 'restaurant_dining',
    legacyCategory: 'Restaurants',
    productsSuggestions: ['Mezze Platter', 'Falafel Wrap', 'Grilled Halloumi Bowl', 'Pita & Baba Ganoush'],
    seoPrimaryPatterns: ['mediterranean food in {locality}', 'mezze bowl in {city}'],
    sampleBusinessName: 'Olive Grove Kitchen',
  },
  {
    id: 'vegetarian_restaurant',
    name: 'Vegetarian Restaurant',
    typeId: 'type_restaurants_dining',
    archetype: 'restaurant_dining',
    legacyCategory: 'Restaurants',
    productsSuggestions: ['Pure Veg Special Thali', 'Paneer Lababdar', 'Veg Handi Biryani', 'Jain Meals Available'],
    seoPrimaryPatterns: ['pure veg restaurant in {locality}', 'veg family dining in {city}'],
    sampleBusinessName: 'Satvik Bhojan',
  },
  {
    id: 'non_vegetarian_restaurant',
    name: 'Non-Vegetarian Restaurant',
    typeId: 'type_restaurants_dining',
    archetype: 'restaurant_dining',
    legacyCategory: 'Restaurants',
    productsSuggestions: ['Chicken Handi', 'Mutton Sukka', 'Surmai Tawa Fry', 'Biryani Platter'],
    seoPrimaryPatterns: ['non veg restaurant in {locality}', 'seafood and meat kitchen in {city}'],
    sampleBusinessName: 'Spice Grills & Curries',
  },
  {
    id: 'buffet_restaurant',
    name: 'Buffet Restaurant',
    typeId: 'type_restaurants_dining',
    archetype: 'restaurant_dining',
    legacyCategory: 'Restaurants',
    productsLabel: 'Live Grills & Buffet Counters',
    productsSuggestions: ['Unlimited Grill Starters', 'Main Course Spread', 'Chaat Live Counter', 'Dessert Bar'],
    seoPrimaryPatterns: ['buffet restaurant in {locality}', 'unlimited lunch buffet in {city}'],
    sampleBusinessName: 'Grand Feast Buffet',
  },
  {
    id: 'rooftop_restaurant',
    name: 'Rooftop Restaurant',
    typeId: 'type_restaurants_dining',
    archetype: 'restaurant_dining',
    legacyCategory: 'Restaurants',
    productsSuggestions: ['Wood-Fired Starters', 'Signature Mocktails', 'Sizzlers', 'Tandoor Platter'],
    servicesSuggestions: ['Open-Air Rooftop Seating', 'Evening Music Vibe', 'Celebration Table Setup'],
    seoPrimaryPatterns: ['rooftop restaurant in {locality}', 'open air dining in {city}'],
    sampleBusinessName: 'Skyline Terrace Dining',
  },

  // A. Food & Restaurants -> Cafés & Beverages
  {
    id: 'small_cafe',
    name: 'Small Café',
    typeId: 'type_cafes_beverages',
    archetype: 'cafe_beverages',
    legacyCategory: 'Cafes & Bakeries',
    sampleBusinessName: 'Corner Brew Café',
  },
  {
    id: 'coffee_shop',
    name: 'Coffee Shop',
    typeId: 'type_cafes_beverages',
    archetype: 'cafe_beverages',
    legacyCategory: 'Cafes & Bakeries',
    badgeText: 'Coffee Shop Profile',
    productsLabel: 'Signature Coffees, Brews & Café Bites',
    productsPlaceholder: 'e.g., Iced Vietnamese Coffee, Cappuccino, Cold Brew, Butter Croissant',
    productsEmptyState: 'Add your house roasts and café pairings so guests highlight what to order.',
    productsSuggestions: ['Iced Vietnamese Coffee', 'Artisan Cappuccino', 'Pour-Over Cold Brew', 'Hazelnut Frappe', 'Butter Croissant', 'Tiramisu Jar'],
    servicesSuggestions: ['Specialty Espresso Bar', 'Work-Friendly Wi-Fi & Plug Points', 'Quick Takeaway Cup', 'Fresh Bean Retail'],
    customFields: [
      { key: 'specialtyVibe', label: 'Roast / Seating Focus', placeholder: 'e.g., Single-origin espresso, Quiet work café, Co-working friendly', type: 'text' },
      { key: 'operatingHours', label: 'Opening Hours', placeholder: 'e.g., 8:00 AM – 10:30 PM', type: 'text' },
      { key: 'seatingCapacity', label: 'Seating Comfort', placeholder: 'e.g., Indoor AC + Outdoor patio with Wi-Fi', type: 'text' },
    ],
    seoPrimaryPatterns: ['coffee shop in {locality}', 'specialty coffee near {city}', 'work friendly cafe in {locality}'],
    aiInstructions: 'Reflect coffee roast aroma, smooth milk texture, pleasant music/Wi-Fi vibe, and specific drink names.',
    sampleBusinessName: 'Third Wave Roasters Local',
    sampleDescription: 'Neighborhood specialty coffee shop serving fresh single-origin espresso, iced cold brew, and warm croissants.',
  },
  {
    id: 'premium_cafe',
    name: 'Premium Café',
    typeId: 'type_cafes_beverages',
    archetype: 'cafe_beverages',
    legacyCategory: 'Cafes & Bakeries',
    productsSuggestions: ['Single-Origin Pour Over', 'Matcha Latte', 'Avocado Sourdough Toast', 'Lotus Biscoff Cheesecake'],
    seoPrimaryPatterns: ['aesthetic cafe in {locality}', 'brunch cafe in {city}'],
    sampleBusinessName: 'Loom & Latte Café',
  },
  {
    id: 'tea_shop',
    name: 'Tea Shop',
    typeId: 'type_cafes_beverages',
    archetype: 'cafe_beverages',
    legacyCategory: 'Cafes & Bakeries',
    badgeText: 'Chai & Tea Lounge',
    productsLabel: 'Special Teas & Evening Snacks',
    productsSuggestions: ['Adrak Elaichi Kulhad Chai', 'Masala Cutting Chai', 'Bun Maska', 'Irani Chai', 'Samosa Plate'],
    seoPrimaryPatterns: ['kulhad chai shop in {locality}', 'tea cafe near {city}'],
    sampleBusinessName: 'Chai Kettle Corner',
  },
  {
    id: 'juice_centre',
    name: 'Juice Centre',
    typeId: 'type_cafes_beverages',
    archetype: 'cafe_beverages',
    legacyCategory: 'Cafes & Bakeries',
    productsLabel: 'Fresh Cold-Pressed Juices & Smoothies',
    productsSuggestions: ['Fresh Watermelon Mint', 'Mosambi Fresh Juice', 'ABC Detox Juice', 'Dry Fruit Mastani'],
    seoPrimaryPatterns: ['fresh juice centre in {locality}', 'cold pressed juice in {city}'],
    sampleBusinessName: 'Orchard Fresh Juicery',
  },
  {
    id: 'milkshake_shop',
    name: 'Milkshake Shop',
    typeId: 'type_cafes_beverages',
    archetype: 'cafe_beverages',
    legacyCategory: 'Cafes & Bakeries',
    productsSuggestions: ['Belgian Chocolate Thick Shake', 'Oreo Crumble Shake', 'KitKat Fudge Shake', 'Mango Mastani'],
    seoPrimaryPatterns: ['thick milkshakes in {locality}', 'dessert shakes in {city}'],
    sampleBusinessName: 'ShakeLab Studio',
  },
  {
    id: 'bubble_tea_shop',
    name: 'Bubble Tea Shop',
    typeId: 'type_cafes_beverages',
    archetype: 'cafe_beverages',
    legacyCategory: 'Cafes & Bakeries',
    productsSuggestions: ['Brown Sugar Boba Milk Tea', 'Taro Bubble Tea', 'Matcha Boba', 'Passionfruit Popping Boba'],
    seoPrimaryPatterns: ['bubble tea shop in {locality}', 'boba tea in {city}'],
    sampleBusinessName: 'Boba Bliss Bar',
  },
  {
    id: 'dessert_cafe',
    name: 'Dessert Café',
    typeId: 'type_cafes_beverages',
    archetype: 'cafe_beverages',
    legacyCategory: 'Cafes & Bakeries',
    productsSuggestions: ['Belgian Waffle', 'Sizzling Brownie', 'Nutella Crepe', 'Lotus Biscoff Pancakes'],
    seoPrimaryPatterns: ['dessert cafe in {locality}', 'waffles and brownies in {city}'],
    sampleBusinessName: 'Sugarwhisk Dessert Bar',
  },
  {
    id: 'ice_cream_parlour',
    name: 'Ice Cream Parlour',
    typeId: 'type_cafes_beverages',
    archetype: 'cafe_beverages',
    legacyCategory: 'Cafes & Bakeries',
    productsSuggestions: ['Fresh Tender Coconut Scoop', 'Roasted Almond Gelato', 'Belgian Dark Choco Cone', 'Hot Fudge Sundae'],
    seoPrimaryPatterns: ['ice cream parlour in {locality}', 'fresh gelato near {city}'],
    sampleBusinessName: 'Creamery Artisans',
  },
  {
    id: 'bakery_cafe',
    name: 'Bakery Café',
    typeId: 'type_cafes_beverages',
    archetype: 'bakery_sweets',
    legacyCategory: 'Cafes & Bakeries',
    sampleBusinessName: 'Oven & Bean Bakery Café',
  },

  // A. Food & Restaurants -> Bakery, Cakes & Sweets
  {
    id: 'bakery',
    name: 'Bakery',
    typeId: 'type_bakery_sweets',
    archetype: 'bakery_sweets',
    legacyCategory: 'Cafes & Bakeries',
    badgeText: 'Bakery & Fresh Bakes',
    productsLabel: 'Breads, Puffs, Cookies & Savoury Bakes',
    productsSuggestions: ['Fresh Milk & Multigrain Bread', 'Veg & Chicken Puffs', 'Butter Croissant', 'Crisp Toast & Khari', 'Cookies & Rusks', 'Garlic Loaf'],
    servicesSuggestions: ['Fresh Morning Batch Baking', 'Daily Counter Takeaway', 'Bulk Tea-Time Snack Boxes', 'Home Delivery'],
    seoPrimaryPatterns: ['bakery in {locality}', 'fresh bread and puffs in {city}'],
    aiInstructions: 'Highlight oven-fresh aroma, crisp flaky puffs, soft daily breads, clean display counter, and fair pricing. Only mention cakes if the business also serves cakes.',
    sampleBusinessName: 'Golden Loaf Bakery',
  },
  {
    id: 'cake_shop',
    name: 'Cake Shop',
    typeId: 'type_bakery_sweets',
    archetype: 'bakery_sweets',
    legacyCategory: 'Cafes & Bakeries',
    badgeText: 'Cake Shop Profile',
    productsLabel: 'Signature Celebration & Custom Cakes',
    productsSuggestions: ['Chocolate Truffle Cake', 'Fresh Fruit Cream Cake', 'Red Velvet Cake', 'Rasmalai Tres Leches', 'Custom Photo & Theme Cakes'],
    servicesSuggestions: ['Custom Birthday & Anniversary Cakes', 'Same-Day Express Cake', '100% Eggless Options', 'Sturdy Box Packing'],
    seoPrimaryPatterns: ['custom cake shop in {locality}', 'fresh birthday cakes in {city}'],
    aiInstructions: 'Focus strictly on celebration cakes — moist sponge texture, balanced cream sweetness, neat custom design/name lettering, sturdy box packing, and on-time pickup. Only mention bread/bakery items if Bakery is also selected.',
    sampleBusinessName: 'Velvet Crumb Cakes',
  },
  { id: 'pastry_shop', name: 'Pastry Shop', typeId: 'type_bakery_sweets', archetype: 'bakery_sweets', legacyCategory: 'Cafes & Bakeries', sampleBusinessName: 'Le Petit Tart Pastry' },
  {
    id: 'sweet_shop',
    name: 'Sweet Shop',
    typeId: 'type_bakery_sweets',
    archetype: 'bakery_sweets',
    legacyCategory: 'Cafes & Bakeries',
    badgeText: 'Mithai & Sweet Shop',
    productsLabel: 'Pure Ghee Sweets & Namkeen',
    productsSuggestions: ['Kaju Katli', 'Motichoor Laddu', 'Malai Peda', 'Kesar Rasmalai', 'Dry Fruit Gift Box'],
    servicesSuggestions: ['Pure Ghee Preparation', 'Festive Gift Hampers', 'Corporate Sweet Boxes', 'Bulk Wedding Orders'],
    seoPrimaryPatterns: ['pure ghee sweet shop in {locality}', 'kaju katli and mithai in {city}'],
    aiInstructions: 'Mention fresh dairy/ghee aroma, balanced sweetness, clean packing boxes, and hygienic counters.',
    sampleBusinessName: 'Brijwasi Mithai Bhandar',
  },
  { id: 'chocolate_shop', name: 'Chocolate Shop', typeId: 'type_bakery_sweets', archetype: 'bakery_sweets', legacyCategory: 'Cafes & Bakeries', productsSuggestions: ['Dark Almond Truffles', 'Hazelnut Pralines', 'Gift Hamper Box'], sampleBusinessName: 'Cocoa Craft Chocolatier' },
  { id: 'donut_shop', name: 'Donut Shop', typeId: 'type_bakery_sweets', archetype: 'bakery_sweets', legacyCategory: 'Cafes & Bakeries', productsSuggestions: ['Glazed Classic Donut', 'Boston Cream Filled', 'Choco Hazelnut Donut'], sampleBusinessName: 'GlazeRing Donuts' },
  { id: 'dessert_shop', name: 'Dessert Shop', typeId: 'type_bakery_sweets', archetype: 'bakery_sweets', legacyCategory: 'Cafes & Bakeries', productsSuggestions: ['Kunafa Dessert Bowl', 'Tiramisu Tub', 'Baked Cheesecake Slice'], sampleBusinessName: 'SweetJar Treats' },
  { id: 'mithai_shop', name: 'Mithai Shop', typeId: 'type_bakery_sweets', archetype: 'bakery_sweets', legacyCategory: 'Cafes & Bakeries', productsSuggestions: ['Fresh Rasgulla', 'Kaju Barfi', 'Ghee Jalebi', 'Festive Mithai Thali'], sampleBusinessName: 'Shree Ganesh Mithai' },

  // B. Beauty & Personal Care -> Hair & Grooming
  { id: 'mens_salon', name: "Men's Salon", typeId: 'type_hair_grooming', archetype: 'hair_salon', legacyCategory: 'Hair Salons', productsSuggestions: ['Skin Fade Haircut', 'Beard Sculpt & Steam', 'Charcoal Detox Cleanup'], sampleBusinessName: 'Dapper Blade Men Salon' },
  { id: 'womens_salon', name: "Women's Salon", typeId: 'type_hair_grooming', archetype: 'hair_salon', legacyCategory: 'Hair Salons', servicesSuggestions: ['Layer & Feather Cut', 'Kerasmooth Treatment', 'Balayage Highlighting', 'Moroccan Hair Spa'], sampleBusinessName: 'Grace & Gloss Studio' },
  { id: 'unisex_salon', name: 'Unisex Salon', typeId: 'type_hair_grooming', archetype: 'hair_salon', legacyCategory: 'Hair Salons', sampleBusinessName: 'LuxeLocks Unisex Salon' },
  { id: 'luxury_salon', name: 'Luxury Salon', typeId: 'type_hair_grooming', archetype: 'hair_salon', legacyCategory: 'Hair Salons', sampleBusinessName: 'Maison Velvet Hair Lounge' },
  { id: 'small_hair_salon', name: 'Small Hair Salon', typeId: 'type_hair_grooming', archetype: 'hair_salon', legacyCategory: 'Hair Salons', sampleBusinessName: 'Classic Cut Hair Studio' },
  { id: 'barber_shop', name: 'Barber Shop', typeId: 'type_hair_grooming', archetype: 'hair_salon', legacyCategory: 'Hair Salons', servicesSuggestions: ['Classic Scissor Cut', 'Beard Trim & Hot Towel Shave', 'Head Massage'], sampleBusinessName: 'Heritage Barber Co.' },
  { id: 'hair_studio', name: 'Hair Studio', typeId: 'type_hair_grooming', archetype: 'hair_salon', legacyCategory: 'Hair Salons', sampleBusinessName: 'Studio Strand & Cut' },
  { id: 'hair_colour_studio', name: 'Hair Colour Studio', typeId: 'type_hair_grooming', archetype: 'hair_salon', legacyCategory: 'Hair Salons', servicesSuggestions: ['Global Hair Colour', 'Balayage & Ombre', 'Root Touch-Up', 'Olaplex Bond Repair'], sampleBusinessName: 'Hue & Shine Colour Bar' },

  // B. Beauty & Personal Care -> Beauty & Wellness
  { id: 'beauty_parlour', name: 'Beauty Parlour', typeId: 'type_beauty_wellness', archetype: 'beauty_wellness', legacyCategory: 'Beauty Salons', sampleBusinessName: 'Noor Beauty Parlour' },
  { id: 'nail_studio', name: 'Nail Studio', typeId: 'type_beauty_wellness', archetype: 'beauty_wellness', legacyCategory: 'Beauty Salons', servicesSuggestions: ['Gel Nail Extensions', 'French Manicure', 'Custom Nail Art', 'Spa Pedicure'], seoPrimaryPatterns: ['nail art studio in {locality}', 'gel nail extensions in {city}'], sampleBusinessName: 'Polish & Glaze Nail Bar' },
  { id: 'nail_salon', name: 'Nail Salon', typeId: 'type_beauty_wellness', archetype: 'beauty_wellness', legacyCategory: 'Beauty Salons', servicesSuggestions: ['Acrylic Extensions', 'Gel Polish', 'Cuticle Care Pedicure'], sampleBusinessName: 'Tips & Gloss Nail Salon' },
  { id: 'makeup_studio', name: 'Makeup Studio', typeId: 'type_beauty_wellness', archetype: 'beauty_wellness', legacyCategory: 'Beauty Salons', servicesSuggestions: ['HD Party Makeup', 'Airbrush Makeup', 'Saree Draping & Hairdo'], sampleBusinessName: 'GlowCraft Makeup Studio' },
  { id: 'bridal_makeup_studio', name: 'Bridal Makeup Studio', typeId: 'type_beauty_wellness', archetype: 'beauty_wellness', legacyCategory: 'Beauty Salons', badgeText: 'Bridal Makeup Studio', servicesSuggestions: ['Bridal HD & Airbrush Makeup', 'Pre-Bridal Skin Prep', 'Sangeet & Engagement Looks', 'Family Party Makeup'], seoPrimaryPatterns: ['bridal makeup artist in {locality}', 'airbrush bridal makeup in {city}'], aiInstructions: 'Highlight long-wear natural skin finish, punctual wedding-morning timing, calm team, and drape finesse.', sampleBusinessName: 'Aarohi Bridal Atelier' },
  { id: 'skincare_clinic', name: 'Skincare Clinic', typeId: 'type_beauty_wellness', archetype: 'beauty_wellness', legacyCategory: 'Beauty Salons', servicesSuggestions: ['Medical Hydra Facial', 'Acne & Pigmentation Care', 'Chemical Peel', 'Laser Hair Reduction'], sampleBusinessName: 'DermaGlow Skin Studio' },
  { id: 'facial_studio', name: 'Facial Studio', typeId: 'type_beauty_wellness', archetype: 'beauty_wellness', legacyCategory: 'Beauty Salons', servicesSuggestions: ['Korean Glass-Skin Facial', 'Oxygen Glow Therapy', 'De-Tan & Brightening'], sampleBusinessName: 'Aura Facial Lounge' },
  { id: 'spa', name: 'Spa', typeId: 'type_beauty_wellness', archetype: 'beauty_wellness', legacyCategory: 'Spas', badgeText: 'Spa & Therapy Profile', servicesLabel: 'Massages & Spa Therapies', servicesSuggestions: ['Deep Tissue Massage', 'Swedish Aroma Therapy', 'Balinese Massage', 'Foot Reflexology', 'Steam & Sauna'], productsSuggestions: ['Full-Body De-Stress Ritual', 'Couple Spa Package', 'Herbal Oil Therapy'], seoPrimaryPatterns: ['wellness spa in {locality}', 'deep tissue massage in {city}'], aiInstructions: 'Focus on calming aroma, trained therapist pressure control, quiet private rooms, and post-session freshness.', sampleBusinessName: 'Serene Leaf Spa' },
  { id: 'massage_centre', name: 'Massage Centre', typeId: 'type_beauty_wellness', archetype: 'beauty_wellness', legacyCategory: 'Spas', servicesSuggestions: ['Deep Tissue Pain Relief', 'Ayurvedic Abhyanga', 'Foot & Back Reflexology'], sampleBusinessName: 'Prana Therapy Centre' },
  { id: 'tattoo_studio', name: 'Tattoo Studio', typeId: 'type_beauty_wellness', archetype: 'beauty_wellness', legacyCategory: 'Beauty Salons', badgeText: 'Tattoo & Piercing Art', servicesSuggestions: ['Custom Minimalist Tattoo', 'Portrait & Sleeve Art', 'Cover-Up Tattoo', 'Safe Body Piercing'], productsSuggestions: ['Healing Aftercare Balm', 'Custom Design Sketching'], seoPrimaryPatterns: ['hygienic tattoo studio in {locality}', 'custom tattoo artist in {city}'], aiInstructions: 'Emphasize sterile single-use needles, linework precision, clear design briefing, and aftercare guidance.', sampleBusinessName: 'InkLine Tattoo Collective' },
  { id: 'eyelash_eyebrow_studio', name: 'Eyelash & Eyebrow Studio', typeId: 'type_beauty_wellness', archetype: 'beauty_wellness', legacyCategory: 'Beauty Salons', servicesSuggestions: ['Lash Extensions', 'Brow Lamination', 'Microblading', 'Precision Threading'], sampleBusinessName: 'Brow & Lash Bar' },

  // C. Retail & Shopping -> Fashion & Clothing
  { id: 'clothing_store', name: 'Clothing Store', typeId: 'type_fashion_clothing', archetype: 'clothing_fashion', legacyCategory: 'Clothing & Apparel', sampleBusinessName: 'Vasundhara Apparels' },
  { id: 'mens_clothing_store', name: "Men's Clothing Store", typeId: 'type_fashion_clothing', archetype: 'clothing_fashion', legacyCategory: 'Clothing & Apparel', productsSuggestions: ['Linen Formal Shirts', 'Stretch Chinos', 'Wedding Blazers & Suits', 'Ethnic Kurtas'], sampleBusinessName: 'GentCraft Menswear' },
  { id: 'womens_clothing_store', name: "Women's Clothing Store", typeId: 'type_fashion_clothing', archetype: 'clothing_fashion', legacyCategory: 'Clothing & Apparel', productsSuggestions: ['Festive Kurti Sets', 'Co-ord Outfits', 'Designer Sarees', 'Office Western Wear'], sampleBusinessName: 'Naari Trends Boutique' },
  { id: 'kids_clothing_store', name: 'Kids Clothing Store', typeId: 'type_fashion_clothing', archetype: 'clothing_fashion', legacyCategory: 'Clothing & Apparel', productsSuggestions: ['100% Cotton Daily Wear', 'Kids Festive Ethnic Sets', 'Newborn Gift Packs'], sampleBusinessName: 'Little Looms Kidswear' },
  { id: 'boutique', name: 'Boutique', typeId: 'type_fashion_clothing', archetype: 'clothing_fashion', legacyCategory: 'Clothing & Apparel', servicesSuggestions: ['Bespoke Blouse Stitching', 'Bridal Custom Fitting', 'Fabric & Dye Consultation'], sampleBusinessName: 'Meera Designer Boutique' },
  { id: 'ethnic_wear_store', name: 'Ethnic Wear Store', typeId: 'type_fashion_clothing', archetype: 'clothing_fashion', legacyCategory: 'Clothing & Apparel', productsSuggestions: ['Bridal Lehengas', 'Banarasi & Silk Sarees', 'Sherwanis', 'Kurta Pyjama Sets'], sampleBusinessName: 'Rivaayat Ethnic House' },
  { id: 'tailoring_custom_stitching', name: 'Tailoring & Custom Stitching', typeId: 'type_fashion_clothing', archetype: 'clothing_fashion', legacyCategory: 'Clothing & Apparel', showProductsFirst: false, servicesSuggestions: ['Bespoke Suit Tailoring', 'Exact Measurement Stitching', 'Quick Dress Alteration'], sampleBusinessName: 'Master Stitch Tailors' },
  { id: 'footwear_store', name: 'Footwear Store', typeId: 'type_fashion_clothing', archetype: 'clothing_fashion', legacyCategory: 'Retail Stores', productsLabel: 'Footwear Collections & Brands', productsSuggestions: ['Leather Formal Shoes', 'Cushioned Running Sneakers', 'Bridal Heels & Kolhapuris', 'Kids School Shoes'], seoPrimaryPatterns: ['footwear store in {locality}', 'comfortable shoes in {city}'], sampleBusinessName: 'StrideWell Footwear' },
  { id: 'bag_luggage_store', name: 'Bag & Luggage Store', typeId: 'type_fashion_clothing', archetype: 'clothing_fashion', legacyCategory: 'Retail Stores', productsSuggestions: ['Hard-Shell Trolley Suitcases', 'Laptop Backpacks', 'Leather Handbags'], sampleBusinessName: 'Voyager Bags & Luggage' },

  // C. Retail & Shopping -> Jewellery & Accessories
  { id: 'jewellery_store', name: 'Jewellery Store', typeId: 'type_jewellery_accessories', archetype: 'jewellery_store', legacyCategory: 'Jewelry & Gold Shops', sampleBusinessName: 'Swarna Mandir Jewellers' },
  { id: 'gold_diamond_showroom', name: 'Gold & Diamond Showroom', typeId: 'type_jewellery_accessories', archetype: 'jewellery_store', legacyCategory: 'Jewelry & Gold Shops', sampleBusinessName: 'Kundan Heritage Jewels' },
  { id: 'imitation_fashion_jewellery', name: 'Imitation & Fashion Jewellery', typeId: 'type_jewellery_accessories', archetype: 'jewellery_store', legacyCategory: 'Jewelry & Gold Shops', productsSuggestions: ['Bridal AD Sets', 'Oxidised Jhumkas', 'Temple Necklaces', 'Daily Wear Bangles'], sampleBusinessName: 'Shringaar Fashion Jewels' },
  { id: 'watch_store', name: 'Watch Store', typeId: 'type_jewellery_accessories', archetype: 'electronics_gadgets', legacyCategory: 'Retail Stores', productsSuggestions: ['Analog Chronograph Watches', 'Smartwatches', 'Original Watch Straps', 'Battery & Seal Replacement'], sampleBusinessName: 'Chrono Time Gallery' },
  { id: 'optical_eyewear_store', name: 'Optical & Eyewear Store', typeId: 'type_jewellery_accessories', archetype: 'electronics_gadgets', legacyCategory: 'Retail Stores', badgeText: 'Optical & Eyewear Store', productsSuggestions: ['Blue-Cut Prescription Glasses', 'Progressive Lenses', 'Polarized Sunglasses', 'Contact Lenses'], servicesSuggestions: ['Computerized Eye Testing', 'Precision Lens Fitting', 'Frame Alignment & Repair'], seoPrimaryPatterns: ['optical store in {locality}', 'eye testing and frames in {city}'], sampleBusinessName: 'ClearSight Opticals' },

  // C. Retail & Shopping -> Electronics & Gadgets
  { id: 'mobile_shop', name: 'Mobile Shop', typeId: 'type_electronics_gadgets', archetype: 'electronics_gadgets', legacyCategory: 'Retail Stores', sampleBusinessName: 'SmartConnect Mobile Hub' },
  { id: 'laptop_computer_store', name: 'Laptop & Computer Store', typeId: 'type_electronics_gadgets', archetype: 'electronics_gadgets', legacyCategory: 'Retail Stores', productsSuggestions: ['Business & Gaming Laptops', 'SSD & RAM Upgrades', 'Custom Desktops', 'Original Chargers'], servicesSuggestions: ['Same-Day Screen/Battery Repair', 'OS & Data Recovery', 'Custom PC Build'], seoPrimaryPatterns: ['laptop store and repair in {locality}', 'computer shop in {city}'], sampleBusinessName: 'ByteCraft Computers' },
  { id: 'electronics_appliance_store', name: 'Electronics & Appliance Store', typeId: 'type_electronics_gadgets', archetype: 'electronics_gadgets', legacyCategory: 'Retail Stores', productsSuggestions: ['Smart LED TVs', 'Inverter Split ACs', 'Front-Load Washing Machines', 'Kitchen Chimneys'], servicesSuggestions: ['No-Cost EMI Support', 'Same-Day Delivery & Demo', 'Installation Coordination'], sampleBusinessName: 'HomeTech Appliances' },
  { id: 'camera_audio_store', name: 'Camera & Audio Store', typeId: 'type_electronics_gadgets', archetype: 'electronics_gadgets', legacyCategory: 'Retail Stores', productsSuggestions: ['Mirrorless Cameras', 'Prime Lenses', 'Studio Microphones', 'Noise-Cancelling Headphones'], sampleBusinessName: 'Lens & Sound Pro' },

  // C. Retail & Shopping -> Sports & Athletic Retail
  {
    id: 'sports_goods_store',
    name: 'Sports Shop & Gear Store',
    typeId: 'type_sports_retail',
    archetype: 'sports_retail',
    legacyCategory: 'Sports Shops',
    badgeText: 'Sports Shop & Gear Store',
    sampleBusinessName: 'ProPlay Sports',
  },
  {
    id: 'sportswear_footwear_store',
    name: 'Sportswear & Sneaker Store',
    typeId: 'type_sports_retail',
    archetype: 'sports_retail',
    legacyCategory: 'Sports Shops',
    badgeText: 'Sportswear & Athletic Footwear',
    productsLabel: 'Branded Shoes, Jerseys & Activewear',
    productsPlaceholder: 'e.g., Nike Running Shoes, Puma Tracksuits, Adidas Sneakers, Training T-Shirts, Team Jerseys',
    productsSuggestions: ['Nike Running & Lifestyle Shoes', 'Puma Training Shoes & Tracksuits', 'Adidas Jerseys & Shorts', 'Sports Socks & Caps', 'Gym Duffel Bags'],
    servicesSuggestions: ['True Shoe Sizing & Fit Help', 'Original Branded Warranty', 'Easy Size Exchange', 'New Season Drops'],
    seoPrimaryPatterns: ['sportswear store in {locality}', 'sports shoes shop in {city}', 'branded athletic wear near {locality}'],
    aiInstructions: 'Focus strictly on branded sportswear and athletic footwear retail (e.g., Nike, Puma, Adidas only if carried or mentioned by customer): authenticity, comfortable cushioning/fit, fresh collections across sizes, helpful staff, and fair billing. Never describe it as a gym or coaching academy.',
    sampleBusinessName: 'StrideX Sportswear',
    sampleDescription: 'Multi-brand sportswear and sneaker retail store stocking original Nike, Puma, and Adidas running shoes, tracksuits, jerseys, and activewear.',
  },
  {
    id: 'cricket_badminton_store',
    name: 'Cricket, Badminton & Racket Shop',
    typeId: 'type_sports_retail',
    archetype: 'sports_retail',
    legacyCategory: 'Sports Shops',
    badgeText: 'Cricket & Racket Specialist',
    productsLabel: 'Bats, Rackets, Kits & Court Gear',
    productsSuggestions: ['English Willow Cricket Bats', 'Kashmir Willow Bats & Gloves', 'Yonex Badminton Rackets', 'Feather & Nylon Shuttles', 'Batting Pads & Kit Bags'],
    servicesSuggestions: ['Professional Racket Stringing', 'Bat Knocking & Oiling', 'Grip Replacement', 'Club & Team Kit Orders'],
    seoPrimaryPatterns: ['cricket shop in {locality}', 'badminton racket stringing in {city}', 'sports equipment store near {locality}'],
    sampleBusinessName: 'MatchPoint Cricket & Badminton',
  },

  // C. Retail & Shopping -> Daily Needs & Specialty Retail
  { id: 'grocery_kirana_store', name: 'Grocery & Kirana Store', typeId: 'type_daily_specialty_retail', archetype: 'clothing_fashion', legacyCategory: 'Local Shops & Stores', badgeText: 'Grocery & Daily Store', productsLabel: 'Fresh Staples & Daily Essentials', productsSuggestions: ['Organic Pulses & Rice', 'Cold-Pressed Oils', 'Fresh Dairy & Bread', 'Monthly Ration Packs'], servicesSuggestions: ['WhatsApp Order List', 'Quick Home Delivery', 'Fair MRP & Fresh Stock'], seoPrimaryPatterns: ['grocery store in {locality}', 'fresh kirana delivery in {city}'], sampleBusinessName: 'FreshBasket Mart' },
  { id: 'supermarket', name: 'Supermarket', typeId: 'type_daily_specialty_retail', archetype: 'clothing_fashion', legacyCategory: 'Retail Stores', productsSuggestions: ['Fresh Produce', 'Imported Pantry Goods', 'Household Cleaning', 'Gourmet Snacks'], servicesSuggestions: ['Express Checkout Counters', 'Wide Aisle Parking', 'Same-Day Home Delivery'], sampleBusinessName: 'CityValue Supermarket' },
  { id: 'gift_stationery_shop', name: 'Gift & Stationery Shop', typeId: 'type_daily_specialty_retail', archetype: 'clothing_fashion', legacyCategory: 'Local Shops & Stores', productsSuggestions: ['Art & School Supplies', 'Corporate Gift Hampers', 'Greeting Cards', 'Custom Mugs & Frames'], sampleBusinessName: 'PaperCraft & Gifts' },
  { id: 'furniture_home_decor', name: 'Furniture & Home Decor Store', typeId: 'type_daily_specialty_retail', archetype: 'clothing_fashion', legacyCategory: 'Retail Stores', productsSuggestions: ['Solid Teak Dining Sets', 'Ergonomic Office Chairs', 'Custom Modular Sofas', 'Lighting & Rugs'], servicesSuggestions: ['Custom Fabric & Polish', 'Home Delivery & Assembly'], sampleBusinessName: 'CraftWood Living' },
  { id: 'hardware_paint_store', name: 'Hardware & Paint Store', typeId: 'type_daily_specialty_retail', archetype: 'clothing_fashion', legacyCategory: 'Local Shops & Stores', productsSuggestions: ['Washable Interior Emulsions', 'Waterproofing Compounds', 'Bathroom Fittings', 'Power Tools'], servicesSuggestions: ['Computerized Shade Mixing', 'Contractor Quantity Estimate'], sampleBusinessName: 'ColourBuild Hardware' },

  // D. Automotive & Mobility
  { id: 'car_service_centre', name: 'Car Service Centre', typeId: 'type_vehicle_service', archetype: 'car_bike_automotive', legacyCategory: 'Automobile Services', sampleBusinessName: 'AutoCare Pro Garage' },
  { id: 'bike_service_centre', name: 'Bike Service Centre', typeId: 'type_vehicle_service', archetype: 'car_bike_automotive', legacyCategory: 'Automobile Services', badgeText: 'Two-Wheeler Workshop', servicesLabel: 'Bike & Scooter Repairs', servicesSuggestions: ['Periodic Bike Service', 'Engine Oil & Filter Change', 'Brake Pad & Chain Tuning', 'Clutch & Carburetor Work', 'Puncture & Tyre Replacement'], productsSuggestions: ['Synthetic Engine Oil', 'Genuine Brake Pads', 'Chain Sprocket Kit'], seoPrimaryPatterns: ['bike service centre in {locality}', 'two wheeler mechanic near {city}'], sampleBusinessName: 'RevUp Two-Wheeler Workshop' },
  { id: 'car_detailing_wash', name: 'Car Detailing & Wash Studio', typeId: 'type_vehicle_service', archetype: 'car_bike_automotive', legacyCategory: 'Automobile Services', badgeText: 'Detailing & PPF Studio', servicesSuggestions: ['9H Ceramic Coating', 'Self-Healing PPF', 'Deep Interior Steam Clean', '3M Rubbing & Polishing', 'Foam Wash'], productsSuggestions: ['3-Year Ceramic Package', 'Full Body PPF Shield', 'Underbody Anti-Rust Coat'], seoPrimaryPatterns: ['car detailing studio in {locality}', 'ceramic coating and ppf in {city}'], sampleBusinessName: 'GlossLab Detailing' },
  { id: 'tyre_wheel_alignment', name: 'Tyre & Wheel Alignment Centre', typeId: 'type_vehicle_service', archetype: 'car_bike_automotive', legacyCategory: 'Automobile Services', servicesSuggestions: ['3D Wheel Alignment', 'Wheel Balancing', 'Nitrogen Fill', 'Tubeless Tyre Fitment'], sampleBusinessName: 'GripLine Tyres' },
  { id: 'car_ac_electrical', name: 'Car AC & Electrical Workshop', typeId: 'type_vehicle_service', archetype: 'car_bike_automotive', legacyCategory: 'Automobile Services', servicesSuggestions: ['AC Gas Refill & Leak Test', 'Compressor Service', 'ECU Scanner Diagnostics', 'Battery Replacement'], sampleBusinessName: 'CoolDrive Auto Electricals' },
  { id: 'auto_accessories_shop', name: 'Car Accessories Shop', typeId: 'type_vehicle_dealers_spares', archetype: 'car_bike_automotive', legacyCategory: 'Automobile Services', showProductsFirst: true, productsSuggestions: ['Android Stereo & 360 Camera', 'Custom Leather Seat Covers', '7D Floor Mats', 'LED Headlight Upgrades'], servicesSuggestions: ['Neat Plug-and-Play Wiring', 'Dashcam Installation'], sampleBusinessName: 'DriveStyle Car Decor' },
  { id: 'used_car_bike_dealer', name: 'Pre-Owned Car / Bike Dealer', typeId: 'type_vehicle_dealers_spares', archetype: 'car_bike_automotive', legacyCategory: 'Automobile Services', servicesSuggestions: ['Certified Multi-Point Inspection', 'RTO Ownership Transfer', 'Easy Vehicle Finance'], sampleBusinessName: 'TrustWheel Pre-Owned' },
  { id: 'ev_showroom_service', name: 'EV Showroom & Service', typeId: 'type_vehicle_dealers_spares', archetype: 'car_bike_automotive', legacyCategory: 'Automobile Services', servicesSuggestions: ['Test Ride & Range Demo', 'EV Charger Setup', 'Battery Health Check'], sampleBusinessName: 'VoltRide EV Hub' },
  { id: 'driving_school', name: 'Motor Driving School', typeId: 'type_vehicle_dealers_spares', archetype: 'car_bike_automotive', legacyCategory: 'Automobile Services', servicesSuggestions: ['Dual-Control Car Lessons', 'Traffic & Parking Mastery', 'RTO License Assistance'], sampleBusinessName: 'SafeWheel Driving Academy' },

  // E. Healthcare & Medical
  { id: 'dental_clinic', name: 'Dental Clinic', typeId: 'type_dental_eye_care', archetype: 'healthcare_clinic', legacyCategory: 'Healthcare', sampleBusinessName: 'SmileCraft Dental Care' },
  { id: 'general_clinic', name: 'General Physician Clinic', typeId: 'type_clinics_doctors', archetype: 'healthcare_clinic', legacyCategory: 'Healthcare', servicesSuggestions: ['General OPD Consultation', 'Fever & Infection Care', 'Diabetes & BP Management', 'Preventive Vaccines'], productsSuggestions: ['Annual Health Screening', 'Senior Citizen Care Plan'], seoPrimaryPatterns: ['general physician in {locality}', 'family doctor near {city}'], sampleBusinessName: 'Arogya Family Clinic' },
  { id: 'pediatric_clinic', name: 'Paediatric Clinic', typeId: 'type_clinics_doctors', archetype: 'healthcare_clinic', legacyCategory: 'Healthcare', servicesSuggestions: ['Child Vaccination', 'Growth & Nutrition Check', 'Newborn Care', 'Pediatric OPD'], sampleBusinessName: 'LittleSteps Child Care' },
  { id: 'dermatology_clinic', name: 'Dermatology Clinic', typeId: 'type_clinics_doctors', archetype: 'healthcare_clinic', legacyCategory: 'Healthcare', servicesSuggestions: ['Acne & Scar Treatment', 'Hair Fall PRP', 'Allergy & Eczema Care', 'Laser Mole/Wart Removal'], sampleBusinessName: 'ClearDerma Medical Clinic' },
  { id: 'orthopaedic_clinic', name: 'Orthopaedic Clinic', typeId: 'type_clinics_doctors', archetype: 'healthcare_clinic', legacyCategory: 'Healthcare', servicesSuggestions: ['Joint & Knee Pain Care', 'Fracture Plaster & Follow-Up', 'Sports Injury Rehab'], sampleBusinessName: 'OrthoPlus Joint Care' },
  { id: 'eye_clinic', name: 'Eye Clinic', typeId: 'type_dental_eye_care', archetype: 'healthcare_clinic', legacyCategory: 'Healthcare', servicesSuggestions: ['Comprehensive Vision Exam', 'Cataract Evaluation', 'LASIK Consultation', 'Retina & Glaucoma Check'], seoPrimaryPatterns: ['eye specialist clinic in {locality}', 'cataract eye clinic in {city}'], sampleBusinessName: 'Drishti Eye Centre' },
  { id: 'pathology_lab', name: 'Pathology & Diagnostic Lab', typeId: 'type_diagnostics_pharmacy', archetype: 'healthcare_clinic', legacyCategory: 'Healthcare', badgeText: 'Diagnostics & Blood Lab', servicesLabel: 'Blood Tests, Scans & Home Collection', servicesSuggestions: ['Home Sample Collection', 'Same-Day Digital Reports', 'Complete Blood Count & Thyroid', '2D Echo / Ultrasound'], productsSuggestions: ['Full Body Preventive Checkup', 'Senior Wellness Panel', 'Diabetes & Heart Package'], seoPrimaryPatterns: ['pathology lab in {locality}', 'home blood sample collection in {city}'], aiInstructions: 'Highlight painless phlebotomy, spotless collection room, fast WhatsApp/PDF reports, and accurate billing.', sampleBusinessName: 'Pristine Diagnostics' },
  { id: 'pharmacy_medical_store', name: 'Pharmacy / Medical Store', typeId: 'type_diagnostics_pharmacy', archetype: 'healthcare_clinic', legacyCategory: 'Healthcare', showProductsFirst: true, productsLabel: 'Medicines, Wellness & Surgical Care', productsSuggestions: ['Genuine Prescription Medicines', 'Baby Care & Formula', 'BP Monitors & Glucometers', 'Protein & Vitamins'], servicesSuggestions: ['Quick Prescription Check', 'Free Home Delivery', 'Cold-Chain Storage'], seoPrimaryPatterns: ['medical store in {locality}', '24x7 pharmacy near {city}'], sampleBusinessName: 'MedCare Chemist' },
  { id: 'ayurveda_homeopathy', name: 'Ayurveda / Homeopathy Clinic', typeId: 'type_diagnostics_pharmacy', archetype: 'healthcare_clinic', legacyCategory: 'Healthcare', servicesSuggestions: ['Nadi Pariksha & Consultation', 'Panchakarma Detox', 'Chronic Allergy & Digestion Care'], sampleBusinessName: 'Prakriti Wellness Clinic' },
  { id: 'physiotherapy_centre', name: 'Physiotherapy Centre', typeId: 'type_therapy_veterinary', archetype: 'healthcare_clinic', legacyCategory: 'Healthcare', servicesSuggestions: ['Back & Neck Pain Rehab', 'Post-Surgery Recovery', 'Dry Needling & Electrotherapy', 'Sports Rehab'], seoPrimaryPatterns: ['physiotherapy centre in {locality}', 'back pain physiotherapist in {city}'], sampleBusinessName: 'ActiveSpine Physio' },
  { id: 'veterinary_clinic', name: 'Veterinary Clinic', typeId: 'type_therapy_veterinary', archetype: 'healthcare_clinic', legacyCategory: 'Healthcare', badgeText: 'Pet Hospital & Vet Care', servicesSuggestions: ['Pet Vaccination & Deworming', 'Dog/Cat OPD Consultation', 'Gentle Pet Surgery', 'Lab & Grooming Support'], seoPrimaryPatterns: ['veterinary clinic in {locality}', 'pet doctor near {city}'], aiInstructions: 'Highlight gentle handling of dogs/cats, calm vet explanation, clean tables, and post-visit check-in.', sampleBusinessName: 'Paws & Care Vet Clinic' },

  // F. Fitness & Gyms
  { id: 'gym', name: 'Gym', typeId: 'type_gyms_training', archetype: 'fitness_gym', legacyCategory: 'Gyms', sampleBusinessName: 'IronPulse Fitness Club' },
  { id: 'fitness_studio', name: 'Fitness Studio', typeId: 'type_gyms_training', archetype: 'fitness_gym', legacyCategory: 'Gyms', servicesSuggestions: ['Functional HIIT Classes', 'Small-Group Coaching', 'Mobility & Core Work'], sampleBusinessName: 'Kinetic Fit Studio' },
  { id: 'crossfit_functional', name: 'CrossFit & Functional Box', typeId: 'type_gyms_training', archetype: 'fitness_gym', legacyCategory: 'Gyms', servicesSuggestions: ['Daily WOD Coaching', 'Olympic Lifting Form', 'Metabolic Conditioning'], sampleBusinessName: 'Box72 Functional Arena' },
  { id: 'personal_training_studio', name: 'Personal Training Studio', typeId: 'type_gyms_training', archetype: 'fitness_gym', legacyCategory: 'Gyms', servicesSuggestions: ['1-on-1 Dedicated Trainer', 'Body Recomposition Plan', 'Injury-Safe Strength Coaching'], sampleBusinessName: 'OneRep Private Training' },
  { id: 'yoga_studio', name: 'Yoga Studio', typeId: 'type_yoga_mindfulness', archetype: 'fitness_gym', legacyCategory: 'Gyms', badgeText: 'Yoga & Mindfulness Studio', servicesLabel: 'Yoga Batches & Wellness Sessions', servicesSuggestions: ['Hatha & Vinyasa Flow', 'Pranayama & Breathwork', 'Prenatal Yoga', 'Therapeutic Back Care Yoga'], productsSuggestions: ['Monthly Unlimited Batches', 'Beginners Alignment Course'], seoPrimaryPatterns: ['yoga classes in {locality}', 'therapeutic yoga studio in {city}'], aiInstructions: 'Mention calm studio atmosphere, posture correction by instructor, breathwork clarity, and mental freshness.', sampleBusinessName: 'Sattva Yoga Shala' },
  { id: 'pilates_zumba_studio', name: 'Pilates / Zumba Studio', typeId: 'type_yoga_mindfulness', archetype: 'fitness_gym', legacyCategory: 'Gyms', servicesSuggestions: ['Reformer & Mat Pilates', 'High-Energy Zumba', 'Core & Flexibility Classes'], sampleBusinessName: 'Rhythm & Core Studio' },
  { id: 'martial_arts_boxing', name: 'Martial Arts & Boxing Academy', typeId: 'type_sports_academies', archetype: 'fitness_gym', legacyCategory: 'Gyms', servicesSuggestions: ['Boxing & Kickboxing', 'MMA Conditioning', 'Kids Self-Defence'], sampleBusinessName: 'StrikeForce Combat Gym' },
  { id: 'sports_turf_academy', name: 'Sports Academy & Turf', typeId: 'type_sports_academies', archetype: 'fitness_gym', legacyCategory: 'Gyms', servicesSuggestions: ['Cricket Net Coaching', 'Badminton Court Booking', 'Football Box Turf Slots'], sampleBusinessName: 'Apex Arena Sports' },

  // G. Home, Repair & Professional Services
  { id: 'plumbing_service', name: 'Plumbing Service', typeId: 'type_home_repairs', archetype: 'home_professional', legacyCategory: 'Other Businesses', badgeText: 'Home Plumbing & Pipe Care', servicesSuggestions: ['Leakage & Tap Repair', 'Bathroom Fitting Installation', 'Pipeline & Motor Work', 'Blocked Drain Clearing'], seoPrimaryPatterns: ['plumber service in {locality}', 'water leak repair near {city}'], sampleBusinessName: 'QuickFix Plumbing' },
  { id: 'electrician_service', name: 'Electrician Service', typeId: 'type_home_repairs', archetype: 'home_professional', legacyCategory: 'Other Businesses', servicesSuggestions: ['MCB & Short-Circuit Repair', 'Inverter & UPS Setup', 'Fan, Light & Switchboard Work'], sampleBusinessName: 'VoltSafe Electricals' },
  { id: 'ac_repair_service', name: 'AC & Appliance Repair Service', typeId: 'type_home_repairs', archetype: 'home_professional', legacyCategory: 'Other Businesses', badgeText: 'AC & Appliance Technician', servicesSuggestions: ['AC Jet Foam Service', 'AC Gas Refill & Cooling Check', 'Washing Machine Repair', 'Fridge & Microwave Service'], productsSuggestions: ['Annual 2-Service AC Pack', 'Copper Pipe Installation'], seoPrimaryPatterns: ['ac repair service in {locality}', 'split ac jet cleaning in {city}'], aiInstructions: 'Mention punctual technician visit, neat drop-cloth hygiene, instant cooling improvement, and honest part pricing.', sampleBusinessName: 'CoolTech Home Appliances' },
  { id: 'pest_control_service', name: 'Pest Control Service', typeId: 'type_home_repairs', archetype: 'home_professional', legacyCategory: 'Other Businesses', servicesSuggestions: ['Odourless Gel Cockroach Control', 'Anti-Termite Drill Treatment', 'Bed Bug & Mosquito Care'], sampleBusinessName: 'ShieldGuard Pest Control' },
  { id: 'home_deep_cleaning', name: 'Home Deep Cleaning', typeId: 'type_design_cleaning_estate', archetype: 'home_professional', legacyCategory: 'Other Businesses', servicesSuggestions: ['Full Home Deep Cleaning', 'Kitchen Chimney & Degreasing', 'Sofa & Mattress Shampooing'], sampleBusinessName: 'SparkleCrew Cleaners' },
  { id: 'interior_designer', name: 'Interior Designer', typeId: 'type_design_cleaning_estate', archetype: 'home_professional', legacyCategory: 'Other Businesses', badgeText: 'Interior & Turnkey Studio', servicesSuggestions: ['2BHK/3BHK Turnkey Interiors', 'Modular Kitchen & Wardrobes', '3D Design Visualization', 'Office Workspace Design'], productsSuggestions: ['Turnkey Home Package', 'Modular Kitchen Unit'], seoPrimaryPatterns: ['interior designer in {locality}', 'modular kitchen studio in {city}'], aiInstructions: 'Highlight 3D design clarity, neat carpentry finish, timeline discipline, and transparent material billing.', sampleBusinessName: 'Studio Oak & Brass' },
  { id: 'packers_movers', name: 'Packers & Movers', typeId: 'type_design_cleaning_estate', archetype: 'home_professional', legacyCategory: 'Other Businesses', servicesSuggestions: ['Multi-Layer Bubble Packing', 'Local Home Shifting', 'Car/Bike Relocation', 'Careful Unpacking'], sampleBusinessName: 'SafeShift Relocations' },
  { id: 'real_estate_consultant', name: 'Real Estate Consultant', typeId: 'type_design_cleaning_estate', archetype: 'home_professional', legacyCategory: 'Other Businesses', servicesSuggestions: ['Verified Flat Visits', 'Rent & Lease Agreement', 'RERA & Home Loan Guidance'], sampleBusinessName: 'KeyStone Homes Advisory' },
  { id: 'chartered_accountant', name: 'Chartered Accountant & Tax Firm', typeId: 'type_professional_services', archetype: 'home_professional', legacyCategory: 'Other Businesses', servicesSuggestions: ['Income Tax Return Filing', 'GST Registration & Filing', 'Company Incorporation & Audit'], sampleBusinessName: 'FinLedger & Associates' },
  { id: 'legal_law_firm', name: 'Legal & Documentation Advisory', typeId: 'type_professional_services', archetype: 'home_professional', legacyCategory: 'Other Businesses', servicesSuggestions: ['Property Title Verification', 'Legal Drafting & Notarization', 'Civil & Corporate Counsel'], sampleBusinessName: 'Veritas Legal Chambers' },
  { id: 'printing_signage_shop', name: 'Printing & Signage Shop', typeId: 'type_professional_services', archetype: 'home_professional', legacyCategory: 'Local Shops & Stores', servicesSuggestions: ['Visiting Cards & Brochures', 'LED Sign Boards & Flex', 'Corporate Merchandise Printing'], sampleBusinessName: 'PrintMatrix Studio' },
  { id: 'digital_it_agency', name: 'Digital Marketing & IT Agency', typeId: 'type_professional_services', archetype: 'home_professional', legacyCategory: 'Other Businesses', servicesSuggestions: ['Website & App Development', 'Local SEO & Google Ads', 'Social Media Management'], sampleBusinessName: 'GrowthPixel Digital' },

  // H. Education & Coaching
  { id: 'preschool_daycare', name: 'Preschool & Daycare', typeId: 'type_schools_early', archetype: 'education_coaching', legacyCategory: 'Other Businesses', badgeText: 'Preschool & Early Care', servicesSuggestions: ['Playgroup & Nursery', 'Safe Full-Day Care', 'Activity & Phonics Learning', 'CCTV & Parent Updates'], seoPrimaryPatterns: ['preschool and daycare in {locality}', 'safe playgroup near {city}'], aiInstructions: 'Focus on warm teachers, child-safe hygiene, joyful activities, and parent communication.', sampleBusinessName: 'BrightBlossom Preschool' },
  { id: 'coaching_classes', name: 'Coaching Classes', typeId: 'type_coaching_prep', archetype: 'education_coaching', legacyCategory: 'Other Businesses', sampleBusinessName: 'Apex Scholars Academy' },
  { id: 'competitive_exam_institute', name: 'Competitive Exam Institute (JEE / NEET / UPSC)', typeId: 'type_coaching_prep', archetype: 'education_coaching', legacyCategory: 'Other Businesses', servicesSuggestions: ['Concept Lectures', 'All-India Mock Test Series', '1-on-1 Doubt Solving', 'Printed Study Modules'], sampleBusinessName: 'Vanguard Rankers Academy' },
  { id: 'ielts_spoken_english', name: 'IELTS & Spoken English Centre', typeId: 'type_coaching_prep', archetype: 'education_coaching', legacyCategory: 'Other Businesses', servicesSuggestions: ['IELTS Band 8+ Coaching', 'Speaking Confidence Batches', 'Visa Interview Prep'], sampleBusinessName: 'FluentEdge Language Hub' },
  { id: 'tuition_centre', name: 'Home & School Tuition Centre', typeId: 'type_coaching_prep', archetype: 'education_coaching', legacyCategory: 'Other Businesses', servicesSuggestions: ['Small-Batch Board Prep', 'Math & Science Concept Focus', 'Weekly Progress Reports'], sampleBusinessName: 'vidya Concept Tutorials' },
  { id: 'coding_institute', name: 'Coding & Tech Institute', typeId: 'type_skills_creative', archetype: 'education_coaching', legacyCategory: 'Other Businesses', badgeText: 'Coding & Career Bootcamp', servicesSuggestions: ['Full-Stack Web Development', 'Data Analytics & Python', 'Live Project Mentorship', 'Mock Interviews & Placement Prep'], seoPrimaryPatterns: ['coding institute in {locality}', 'python full stack classes in {city}'], sampleBusinessName: 'CodeForge Tech Academy' },
  { id: 'music_dance_academy', name: 'Music & Dance Academy', typeId: 'type_skills_creative', archetype: 'education_coaching', legacyCategory: 'Other Businesses', servicesSuggestions: ['Guitar & Vocal Training', 'Classical & Contemporary Dance', 'Annual Stage Showcase'], sampleBusinessName: 'SwarTaal Arts Academy' },
  { id: 'art_design_school', name: 'Art & Craft School', typeId: 'type_skills_creative', archetype: 'education_coaching', legacyCategory: 'Other Businesses', servicesSuggestions: ['Sketching & Painting Batches', 'NIFT/NID Portfolio Prep', 'Kids Weekend Art'], sampleBusinessName: 'Canvas & Clay Studio' },

  // I. Hospitality & Stays
  { id: 'budget_hotel', name: 'Budget Hotel', typeId: 'type_hotels_resorts', archetype: 'hotels_stays', legacyCategory: 'Hotels', sampleBusinessName: 'Comfort Inn Express' },
  { id: 'business_hotel', name: 'Business Hotel', typeId: 'type_hotels_resorts', archetype: 'hotels_stays', legacyCategory: 'Hotels', servicesSuggestions: ['Fast Express Check-In', 'High-Speed Room Wi-Fi', 'Conference Room', 'Breakfast Buffet'], sampleBusinessName: 'Crestline Executive Hotel' },
  { id: 'boutique_hotel', name: 'Boutique Hotel', typeId: 'type_hotels_resorts', archetype: 'hotels_stays', legacyCategory: 'Hotels', sampleBusinessName: 'The Heritage Courtyard' },
  { id: 'resort', name: 'Resort', typeId: 'type_hotels_resorts', archetype: 'hotels_stays', legacyCategory: 'Hotels', badgeText: 'Resort & Getaway Stay', productsLabel: 'Villas, Cottages & Getaway Packages', productsSuggestions: ['Pool-View Villa', 'Family Weekend Package', 'Bonfire & Nature Walk'], servicesSuggestions: ['Swimming Pool & Lawn', 'In-House Multi-Cuisine Kitchen', 'Kids Play Zone'], seoPrimaryPatterns: ['weekend resort near {locality}', 'family resort in {city}'], sampleBusinessName: 'GreenMist Valley Resort' },
  { id: 'homestay_villa', name: 'Homestay & Vacation Villa', typeId: 'type_homestays_pg', archetype: 'hotels_stays', legacyCategory: 'Hotels', servicesSuggestions: ['Whole-Villa Privacy', 'Home-Cooked Local Meals', 'Caretaker Support'], sampleBusinessName: 'MeadowView Homestay' },
  { id: 'service_apartment', name: 'Service Apartment', typeId: 'type_homestays_pg', archetype: 'hotels_stays', legacyCategory: 'Hotels', servicesSuggestions: ['Equipped Kitchenette', 'Weekly Housekeeping', 'Corporate Long-Stay Rates'], sampleBusinessName: 'UrbanNest Suites' },
  { id: 'pg_hostel', name: 'PG & Student Hostel', typeId: 'type_homestays_pg', archetype: 'hotels_stays', legacyCategory: 'Hotels', productsLabel: 'Sharing Rooms & Meal Plans', productsSuggestions: ['Single AC Room', 'Twin Sharing Room', '3-Time Homestyle Tiffin'], servicesSuggestions: ['Biometric Entry Safety', 'High-Speed Wi-Fi', 'Laundry & Daily Cleaning'], seoPrimaryPatterns: ['clean pg accommodation in {locality}', 'student hostel near {city}'], sampleBusinessName: 'SafeHaven Coliving PG' },

  // J. Events, Travel & Lifestyle
  { id: 'wedding_planner', name: 'Wedding & Event Planner', typeId: 'type_events_media', archetype: 'events_entertainment', legacyCategory: 'Other Businesses', sampleBusinessName: 'Utsav Celebrations' },
  { id: 'banquet_hall', name: 'Banquet Hall & Lawn', typeId: 'type_events_media', archetype: 'events_entertainment', legacyCategory: 'Other Businesses', productsLabel: 'Halls, Lawns & Veg/Non-Veg Per-Plate Packs', productsSuggestions: ['Grand AC Banquet (400 Guests)', 'Open Lawn Setup', 'Wedding Catering & Decor Pack'], sampleBusinessName: 'Royal Orchid Banquets' },
  { id: 'photography_studio', name: 'Photography & Videography Studio', typeId: 'type_events_media', archetype: 'events_entertainment', legacyCategory: 'Other Businesses', badgeText: 'Photo & Film Studio', servicesSuggestions: ['Candid Wedding Photography', 'Pre-Wedding Shoot', 'Baby & Maternity Portraits', 'Passport & Corporate Headshots'], productsSuggestions: ['Full Wedding Photo + Cinema Film', 'Hardbound Storybook Album'], seoPrimaryPatterns: ['wedding photographer in {locality}', 'photo studio near {city}'], aiInstructions: 'Mention relaxed posing guidance, crisp natural lighting, candid moments, and timely album delivery.', sampleBusinessName: 'FrameStory Studio' },
  { id: 'catering_service', name: 'Catering Service', typeId: 'type_events_media', archetype: 'events_entertainment', legacyCategory: 'Restaurants', servicesSuggestions: ['Wedding & Engagement Buffets', 'House Party Live Chaat', 'Corporate Lunch Boxes'], sampleBusinessName: 'Annapurna Royal Caterers' },
  { id: 'travel_agency', name: 'Travel Agency & Tour Operator', typeId: 'type_travel_logistics_pets', archetype: 'travel_lifestyle', legacyCategory: 'Other Businesses', sampleBusinessName: 'Compass Holidays' },
  { id: 'car_rental_cab', name: 'Car Rental & Outstation Cab', typeId: 'type_travel_logistics_pets', archetype: 'travel_lifestyle', legacyCategory: 'Other Businesses', servicesSuggestions: ['Airport Pick & Drop', 'Clean Innova / Sedan Outstation', 'Weekend Pilgrimage Cabs'], sampleBusinessName: 'SwiftMile Cabs' },
  { id: 'courier_logistics', name: 'Courier & Parcel Hub', typeId: 'type_travel_logistics_pets', archetype: 'travel_lifestyle', legacyCategory: 'Other Businesses', servicesSuggestions: ['Same-Day Domestic Air Courier', 'Fragile Item Packing', 'Live Tracking & Door Pickup'], sampleBusinessName: 'QuickTrack Express' },
  { id: 'laundry_dry_cleaning', name: 'Laundry & Dry Cleaning', typeId: 'type_travel_logistics_pets', archetype: 'travel_lifestyle', legacyCategory: 'Local Shops & Stores', servicesSuggestions: ['Delicate Saree & Suit Dry Clean', 'Steam Ironing', 'Wash & Fold Pickup-Drop'], sampleBusinessName: 'CrispFold Dry Cleaners' },
  { id: 'pet_grooming_centre', name: 'Pet Grooming & Boarding Centre', typeId: 'type_travel_logistics_pets', archetype: 'travel_lifestyle', legacyCategory: 'Other Businesses', badgeText: 'Pet Grooming & Boarding', servicesSuggestions: ['Full Dog Bath & Haircut', 'Nail Clip & Ear Cleaning', 'Cage-Free Daycare & Boarding'], productsSuggestions: ['Hypoallergenic Shampoo Spa', 'Pet Treats & Accessories'], seoPrimaryPatterns: ['dog grooming centre in {locality}', 'pet boarding near {city}'], aiInstructions: 'Emphasize gentle patient groomers, happy stress-free pets, clean coat smell, and photo updates.', sampleBusinessName: 'FluffyPaws Grooming Spa' },
  { id: 'other_general_business', name: 'Other Local Business', typeId: 'type_professional_services', archetype: 'home_professional', legacyCategory: 'Other Businesses', sampleBusinessName: 'Neighborhood Service Hub' },
];

const TYPE_MAP = new Map<string, BusinessTypeSeed>(DEFAULT_TYPE_SEEDS.map((t) => [t.typeId, t]));
const CATEGORY_MAP = new Map<string, BusinessMainCategoryRecord>(
  DEFAULT_BUSINESS_CATEGORIES.map((c) => [c.categoryId, c]),
);

function buildTemplateFromSpec(spec: SubcategoryOverrideSpec): BusinessSubcategoryTemplate {
  const base: SubcategoryArchetypePreset = SUBCATEGORY_ARCHETYPE_PRESETS[spec.archetype];
  const typeSeed = TYPE_MAP.get(spec.typeId)!;
  const catRecord = CATEGORY_MAP.get(typeSeed.categoryId)!;

  const uiConfiguration: BusinessSubcategoryUiConfig = {
    ...base.uiConfiguration,
    ...(spec.icon ? { icon: spec.icon } : {}),
    ...(spec.badgeText ? { badgeText: spec.badgeText } : {}),
    ...(spec.nameLabel ? { nameLabel: spec.nameLabel } : {}),
    ...(spec.typeLabel ? { typeLabel: spec.typeLabel } : {}),
    ...(typeof spec.showProductsFirst === 'boolean' ? { showProductsFirst: spec.showProductsFirst } : {}),
    ...(spec.highlightsLabel ? { highlightsLabel: spec.highlightsLabel } : {}),
    ...(spec.highlightsPlaceholder ? { highlightsPlaceholder: spec.highlightsPlaceholder } : {}),
  };

  const productsSchema: BusinessCatalogItemSchema = {
    ...base.productsSchema,
    ...(spec.productsLabel ? { label: spec.productsLabel } : {}),
    ...(spec.productsHint ? { hint: spec.productsHint } : {}),
    ...(spec.productsPlaceholder ? { placeholder: spec.productsPlaceholder } : {}),
    ...(spec.productsEmptyState ? { emptyState: spec.productsEmptyState } : {}),
    ...(spec.productsSuggestions ? { suggestions: spec.productsSuggestions } : {}),
  };

  const servicesSchema: BusinessCatalogItemSchema = {
    ...base.servicesSchema,
    ...(spec.servicesLabel ? { label: spec.servicesLabel } : {}),
    ...(spec.servicesHint ? { hint: spec.servicesHint } : {}),
    ...(spec.servicesPlaceholder ? { placeholder: spec.servicesPlaceholder } : {}),
    ...(spec.servicesEmptyState ? { emptyState: spec.servicesEmptyState } : {}),
    ...(spec.servicesSuggestions ? { suggestions: spec.servicesSuggestions } : {}),
  };

  const seoConfiguration: BusinessSubcategorySeoConfig = {
    ...base.seoConfiguration,
    ...(spec.seoPrimaryPatterns ? { primaryPatterns: spec.seoPrimaryPatterns } : {}),
    ...(spec.seoSecondaryKeywords ? { secondaryKeywords: spec.seoSecondaryKeywords } : {}),
    ...(spec.seoLocationPatterns ? { locationPatterns: spec.seoLocationPatterns } : {}),
    ...(spec.seoHinglishPhrases ? { hinglishPhrases: spec.seoHinglishPhrases } : {}),
  };

  const customFields = (spec.customFields ?? base.customFields).map((field) => ({ ...field }));
  const questionBank: FeedbackQuestion[] = base.questionBank.map((item) => ({
    ...item,
    options: [...item.options],
    translations: item.translations ? { ...item.translations } : undefined,
  }));
  if (spec.extraQuestion) {
    questionBank.push(spec.extraQuestion);
  }

  return {
    templateId: `tpl_${spec.id}`,
    categoryId: catRecord.categoryId,
    categoryName: catRecord.name,
    typeId: typeSeed.typeId,
    typeName: typeSeed.name,
    subcategoryId: spec.id,
    subcategoryName: spec.name,
    legacyCategory: spec.legacyCategory ?? base.legacyCategory,
    active: true,
    version: 1,
    productsSchema,
    servicesSchema,
    customFields,
    uiConfiguration,
    questionBank,
    seoConfiguration,
    aiInstructions: spec.aiInstructions ?? base.aiInstructions,
    supportedLanguages: DEFAULT_SUPPORTED_LANGUAGES,
    sampleBusinessName: spec.sampleBusinessName ?? base.sampleBusinessName,
    sampleDescription: spec.sampleDescription ?? base.sampleDescription,
  };
}

export const DEFAULT_SUBCATEGORY_TEMPLATES: BusinessSubcategoryTemplate[] =
  SUBCATEGORY_SPECS.map(buildTemplateFromSpec);

export const DEFAULT_BUSINESS_TYPES: BusinessTypeRecord[] = DEFAULT_TYPE_SEEDS.map((seed) => {
  const subcategories: BusinessSubcategorySummary[] = SUBCATEGORY_SPECS.filter(
    (s) => s.typeId === seed.typeId,
  ).map((s, idx) => {
    const base = SUBCATEGORY_ARCHETYPE_PRESETS[s.archetype];
    return {
      subcategoryId: s.id,
      name: s.name,
      slug: s.id.replace(/_/g, '-'),
      icon: s.icon ?? base.uiConfiguration.icon,
      legacyCategory: s.legacyCategory ?? base.legacyCategory,
      active: true,
      order: idx + 1,
    };
  });

  return {
    typeId: seed.typeId,
    categoryId: seed.categoryId,
    name: seed.name,
    description: seed.description,
    active: true,
    order: seed.order,
    subcategories,
  };
});

export const DEFAULT_FEEDBACK_TEMPLATES: FeedbackTemplateRecord[] = DEFAULT_SUBCATEGORY_TEMPLATES.map(
  (tpl) => ({
    templateId: `fb_${tpl.subcategoryId}`,
    subcategoryId: tpl.subcategoryId,
    questions: tpl.questionBank,
    version: tpl.version,
  }),
);

export function getDefaultCategoryCatalog(): CategoryCatalogSnapshot {
  return {
    categories: DEFAULT_BUSINESS_CATEGORIES,
    types: DEFAULT_BUSINESS_TYPES,
    templates: DEFAULT_SUBCATEGORY_TEMPLATES,
    feedbackTemplates: DEFAULT_FEEDBACK_TEMPLATES,
  };
}

const DEFAULT_TEMPLATE_BY_ID = new Map<string, BusinessSubcategoryTemplate>(
  DEFAULT_SUBCATEGORY_TEMPLATES.map((t) => [t.subcategoryId, t]),
);

const LEGACY_CATEGORY_DEFAULT_SUBCATEGORY: Record<BusinessCategory, string> = {
  'Fast Food & Street Food': 'small_fast_food_outlet',
  Restaurants: 'small_restaurant',
  'Cafes & Bakeries': 'coffee_shop',
  'Hair Salons': 'small_hair_salon',
  'Beauty Salons': 'beauty_parlour',
  Hotels: 'budget_hotel',
  Spas: 'spa',
  Gyms: 'gym',
  Healthcare: 'general_clinic',
  'Retail Stores': 'clothing_store',
  'Clothing & Apparel': 'clothing_store',
  'Jewelry & Gold Shops': 'jewellery_store',
  'Local Shops & Stores': 'grocery_kirana_store',
  'Sports Shops': 'sports_goods_store',
  'Automobile Services': 'car_service_centre',
  'Other Businesses': 'other_general_business',
};

const SUBCATEGORY_ALIASES: Record<string, string> = {
  'shawarma shop': 'shawarma_shop',
  shawarma: 'shawarma_shop',
  'small restaurant': 'small_restaurant',
  restaurant: 'small_restaurant',
  'coffee shop': 'coffee_shop',
  cafe: 'small_cafe',
  'hair salon': 'small_hair_salon',
  salon: 'unisex_salon',
  gym: 'gym',
  fitness: 'gym',
  'sports shop': 'sports_goods_store',
  'sports shop & gear store': 'sports_goods_store',
  'sports store': 'sports_goods_store',
  'sports goods': 'sports_goods_store',
  'sports goods store': 'sports_goods_store',
  sportswear: 'sportswear_footwear_store',
  'sportswear store': 'sportswear_footwear_store',
  'sportswear & sneaker store': 'sportswear_footwear_store',
  'cricket shop': 'cricket_badminton_store',
  'badminton shop': 'cricket_badminton_store',
  'cake shop': 'cake_shop',
  bakery: 'bakery',
  'clothing store': 'clothing_store',
  'car service centre': 'car_service_centre',
  'car service center': 'car_service_centre',
  'dental clinic': 'dental_clinic',
  hotel: 'budget_hotel',
  'budget hotel': 'budget_hotel',
  'coaching institute': 'coaching_classes',
  'coaching classes': 'coaching_classes',
};

export function resolveLegacyDefaultSubcategoryId(category?: string): string {
  if (category && category in LEGACY_CATEGORY_DEFAULT_SUBCATEGORY) {
    return LEGACY_CATEGORY_DEFAULT_SUBCATEGORY[category as BusinessCategory];
  }
  return 'other_general_business';
}

export function getResolvedSubcategoryTemplate(
  subcategoryIdOrName?: string,
  fallbackLegacyCategory?: string,
  liveTemplates?: BusinessSubcategoryTemplate[],
): BusinessSubcategoryTemplate {
  const pool = liveTemplates && liveTemplates.length > 0 ? liveTemplates : DEFAULT_SUBCATEGORY_TEMPLATES;
  const poolById = new Map(pool.map((t) => [t.subcategoryId, t]));

  const raw = (subcategoryIdOrName || '').trim();
  const normalized = raw.toLowerCase();

  if (raw) {
    const direct = poolById.get(raw) ?? DEFAULT_TEMPLATE_BY_ID.get(raw);
    if (direct) return direct;

    const aliasId = SUBCATEGORY_ALIASES[normalized];
    if (aliasId) {
      const aliased = poolById.get(aliasId) ?? DEFAULT_TEMPLATE_BY_ID.get(aliasId);
      if (aliased) return aliased;
    }

    const byName = pool.find((t) => t.subcategoryName.toLowerCase() === normalized);
    if (byName) return byName;
  }

  const inferredId = resolveLegacyDefaultSubcategoryId(fallbackLegacyCategory);
  return poolById.get(inferredId) ?? DEFAULT_TEMPLATE_BY_ID.get(inferredId) ?? DEFAULT_SUBCATEGORY_TEMPLATES[0];
}

export function searchSubcategories(
  query: string,
  catalog?: Partial<CategoryCatalogSnapshot>,
): BusinessSubcategoryTemplate[] {
  const templates = catalog?.templates && catalog.templates.length > 0
    ? catalog.templates
    : DEFAULT_SUBCATEGORY_TEMPLATES;
  const q = query.trim().toLowerCase();
  if (!q) return templates.filter((t) => t.active !== false);

  return templates.filter((t) => {
    if (t.active === false) return false;
    return (
      t.subcategoryName.toLowerCase().includes(q) ||
      t.typeName.toLowerCase().includes(q) ||
      t.categoryName.toLowerCase().includes(q) ||
      t.legacyCategory.toLowerCase().includes(q) ||
      t.productsSchema.suggestions.some((s) => s.toLowerCase().includes(q)) ||
      t.servicesSchema.suggestions.some((s) => s.toLowerCase().includes(q))
    );
  });
}

export function inferSubcategoryForLegacyBusiness(input: {
  category?: string;
  subcategoryId?: string;
  name?: string;
  servicesOffered?: string[];
  productsOffered?: string[];
}): BusinessSubcategoryTemplate {
  if (input.subcategoryId) {
    return getResolvedSubcategoryTemplate(input.subcategoryId, input.category);
  }

  const haystack = [
    input.name || '',
    ...(input.servicesOffered || []),
    ...(input.productsOffered || []),
  ]
    .join(' ')
    .toLowerCase();

  const keywordRules: Array<{ keywords: string[]; subcategoryId: string }> = [
    { keywords: ['shawarma', 'al faham', 'kuboos', 'garlic toum'], subcategoryId: 'shawarma_shop' },
    { keywords: ['burger', 'smash patty', 'fries'], subcategoryId: 'burger_joint' },
    { keywords: ['pizza', 'margherita', 'garlic bread'], subcategoryId: 'pizza_outlet' },
    { keywords: ['momo', 'momos', 'dimsum'], subcategoryId: 'momos_shop' },
    { keywords: ['coffee', 'espresso', 'latte', 'cold brew', 'cappuccino'], subcategoryId: 'coffee_shop' },
    { keywords: ['chai', 'tea stall', 'kulhad'], subcategoryId: 'tea_shop' },
    { keywords: ['cake', 'truffle cake', 'birthday cake', 'red velvet'], subcategoryId: 'cake_shop' },
    { keywords: ['bakery', 'bread', 'puff', 'khari', 'croissant', 'rusk', 'biscuit'], subcategoryId: 'bakery' },
    { keywords: ['pastry', 'tart', 'macaron'], subcategoryId: 'pastry_shop' },
    { keywords: ['mithai', 'laddu', 'barfi', 'kaju katli', 'jalebi'], subcategoryId: 'sweet_shop' },
    { keywords: ['nike', 'puma', 'adidas', 'reebok', 'asics', 'skechers', 'sportswear', 'tracksuit', 'jersey', 'running shoe'], subcategoryId: 'sportswear_footwear_store' },
    { keywords: ['cricket bat', 'english willow', 'yonex', 'badminton racket', 'racket stringing', 'shuttlecock'], subcategoryId: 'cricket_badminton_store' },
    { keywords: ['sports shop', 'sports store', 'sports goods', 'sports gear', 'sports equipment', 'football boots'], subcategoryId: 'sports_goods_store' },
    { keywords: ['dental', 'dentist', 'root canal', 'aligner', 'scaling', 'tooth'], subcategoryId: 'dental_clinic' },
    { keywords: ['eye clinic', 'cataract', 'lasik', 'ophthalmology'], subcategoryId: 'eye_clinic' },
    { keywords: ['pathology', 'blood test', 'diagnostic', 'cbc'], subcategoryId: 'pathology_lab' },
    { keywords: ['pharmacy', 'chemist', 'medical store'], subcategoryId: 'pharmacy_medical_store' },
    { keywords: ['vet', 'veterinary', 'pet clinic'], subcategoryId: 'veterinary_clinic' },
    { keywords: ['physio', 'physiotherapy'], subcategoryId: 'physiotherapy_centre' },
    { keywords: ['bridal', 'makeup', 'airbrush'], subcategoryId: 'bridal_makeup_studio' },
    { keywords: ['nail', 'manicure', 'pedicure'], subcategoryId: 'nail_studio' },
    { keywords: ['tattoo', 'piercing'], subcategoryId: 'tattoo_studio' },
    { keywords: ['yoga', 'pranayama', 'asana'], subcategoryId: 'yoga_studio' },
    { keywords: ['gym', 'crossfit', 'dumbbell', 'strength', 'personal training'], subcategoryId: 'gym' },
    { keywords: ['bike service', 'two wheeler', 'scooter'], subcategoryId: 'bike_service_centre' },
    { keywords: ['ceramic coating', 'ppf', 'car detailing', 'foam wash'], subcategoryId: 'car_detailing_wash' },
    { keywords: ['car service', 'garage', 'wheel alignment', 'car ac'], subcategoryId: 'car_service_centre' },
    { keywords: ['jewel', 'gold', 'hallmark', '22k', 'diamond'], subcategoryId: 'jewellery_store' },
    { keywords: ['mobile', 'iphone', 'smartphone'], subcategoryId: 'mobile_shop' },
    { keywords: ['laptop', 'computer', 'ssd'], subcategoryId: 'laptop_computer_store' },
    { keywords: ['saree', 'kurti', 'boutique', 'lehenga', 'apparel', 'clothing'], subcategoryId: 'clothing_store' },
    { keywords: ['coaching', 'jee', 'neet', 'upsc', 'classes', 'tuition'], subcategoryId: 'coaching_classes' },
    { keywords: ['coding', 'python', 'full stack', 'bootcamp'], subcategoryId: 'coding_institute' },
    { keywords: ['preschool', 'daycare', 'nursery', 'playgroup'], subcategoryId: 'preschool_daycare' },
    { keywords: ['resort', 'villa'], subcategoryId: 'resort' },
    { keywords: ['hotel', 'rooms', 'check-in', 'suite'], subcategoryId: 'budget_hotel' },
    { keywords: ['ac repair', 'split ac', 'jet service'], subcategoryId: 'ac_repair_service' },
    { keywords: ['plumb', 'pipe', 'tap'], subcategoryId: 'plumbing_service' },
    { keywords: ['interior', 'modular kitchen', 'turnkey'], subcategoryId: 'interior_designer' },
    { keywords: ['photography', 'wedding shoot', 'candid'], subcategoryId: 'photography_studio' },
    { keywords: ['travel', 'tour', 'visa', 'holiday'], subcategoryId: 'travel_agency' },
    { keywords: ['pet grooming', 'dog grooming'], subcategoryId: 'pet_grooming_centre' },
  ];

  for (const rule of keywordRules) {
    if (rule.keywords.some((kw) => haystack.includes(kw))) {
      return getResolvedSubcategoryTemplate(rule.subcategoryId, input.category);
    }
  }

  return getResolvedSubcategoryTemplate(undefined, input.category);
}
