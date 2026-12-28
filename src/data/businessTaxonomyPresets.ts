import type {
  BusinessCatalogItemSchema,
  BusinessCategory,
  BusinessCustomFieldSchema,
  BusinessSubcategorySeoConfig,
  BusinessSubcategoryUiConfig,
  FeedbackQuestion,
} from '../types';

export interface SubcategoryArchetypePreset {
  legacyCategory: BusinessCategory;
  uiConfiguration: BusinessSubcategoryUiConfig;
  productsSchema: BusinessCatalogItemSchema;
  servicesSchema: BusinessCatalogItemSchema;
  customFields: BusinessCustomFieldSchema[];
  questionBank: FeedbackQuestion[];
  seoConfiguration: BusinessSubcategorySeoConfig;
  aiInstructions: string;
  sampleBusinessName?: string;
  sampleDescription?: string;
}

function q(
  id: string,
  prompt: string,
  type: FeedbackQuestion['type'],
  options: string[],
  required: boolean,
  translations: FeedbackQuestion['translations'],
  placeholder?: string,
): FeedbackQuestion {
  return {
    id,
    prompt,
    type,
    options,
    required,
    enabled: true,
    ...(placeholder ? { placeholder } : {}),
    translations,
  };
}

const COMMON_RATING_OPTIONS = ['Excellent', 'Very Good', 'Good', 'Average', 'Okay'];
const COMMON_RATING_TRANSLATIONS = {
  hi: { prompt: '', options: ['उत्कृष्ट', 'बहुत अच्छा', 'अच्छा', 'ठीक-ठाक', 'सामान्य'] },
  mr: { prompt: '', options: ['उत्कृष्ट', 'खूप छान', 'चांगले', 'ठीकठाक', 'सामान्य'] },
  hinglish: { prompt: '', options: ['Bahut Badhiya', 'Kaafi Accha', 'Accha', 'Theek-Thak', 'Chalta Hai'] },
};

function makeRatingQ(
  id: string,
  prompt: string,
  hiPrompt: string,
  mrPrompt: string,
  hinglishPrompt: string,
): FeedbackQuestion {
  return q(id, prompt, 'rating', COMMON_RATING_OPTIONS, true, {
    hi: { prompt: hiPrompt, options: COMMON_RATING_TRANSLATIONS.hi.options },
    mr: { prompt: mrPrompt, options: COMMON_RATING_TRANSLATIONS.mr.options },
    hinglish: { prompt: hinglishPrompt, options: COMMON_RATING_TRANSLATIONS.hinglish.options },
  });
}

function makeBoolQ(
  id: string,
  prompt: string,
  hiPrompt: string,
  mrPrompt: string,
  hinglishPrompt: string,
  required = false,
): FeedbackQuestion {
  return q(id, prompt, 'boolean', ['Yes', 'Maybe', 'No'], required, {
    hi: { prompt: hiPrompt, options: ['हाँ', 'शायद', 'नहीं'] },
    mr: { prompt: mrPrompt, options: ['होय', 'कदाचित', 'नाही'] },
    hinglish: { prompt: hinglishPrompt, options: ['Haan Bilkul', 'Shayad', 'Nahi'] },
  });
}

export const SUBCATEGORY_ARCHETYPE_PRESETS: Record<string, SubcategoryArchetypePreset> = {
  shawarma_shop: {
    legacyCategory: 'Fast Food & Street Food',
    sampleBusinessName: "Let's Shawarma",
    sampleDescription: 'Freshly grilled Arabic shawarma wraps, loaded platters, fries, and chilled mojitos.',
    uiConfiguration: {
      icon: 'flame',
      badgeText: 'Shawarma & Wraps Counter',
      nameLabel: 'Outlet Name',
      typeLabel: 'Restaurant Type',
      showProductsFirst: true,
      highlightsLabel: 'Grill Taste & Counter Highlights',
      highlightsPlaceholder: 'Freshly roasted chicken, generous garlic toum & mayo filling, clean prep counter, quick parcel packing',
    },
    productsSchema: {
      enabled: true,
      label: 'Shawarma Varieties, Combos & Add-ons',
      hint: 'Your top-selling shawarmas and sides are automatically highlighted in customer reviews and SEO phrases.',
      placeholder: 'e.g., Chicken Shawarma, Cheese Shawarma, Peri Peri Shawarma, Loaded Fries',
      emptyState: 'Add your bestselling shawarma varieties & combos so AI recommends them naturally.',
      suggestions: [
        'Chicken Shawarma',
        'Cheese Shawarma',
        'Peri Peri Shawarma',
        'Tandoori Shawarma',
        'Mexican Shawarma',
        'Sandwiches',
        'Fries',
        'Burrito Bowls',
        'Platters',
        'Beverages',
        'Mojitos',
      ],
    },
    servicesSchema: {
      enabled: true,
      label: 'Ordering & Service Modes',
      hint: 'Ways customers enjoy or order food from your shawarma outlet.',
      placeholder: 'e.g., Dine-in, Takeaway, Food Delivery, Online Ordering',
      emptyState: 'Add dine-in, takeaway, delivery, or group order options.',
      suggestions: ['Dine-in', 'Takeaway', 'Food Delivery', 'Online Ordering', 'Group Orders'],
    },
    customFields: [
      { key: 'operatingHours', label: 'Operating Hours', placeholder: 'e.g., 12:00 PM – 11:30 PM', type: 'text' },
      {
        key: 'restaurantType',
        label: 'Outlet Format',
        placeholder: 'Quick Counter & Takeaway',
        type: 'select',
        options: ['Quick Counter & Takeaway', 'Casual Dine-In & Delivery', 'Cloud Kitchen & Pickup', 'Late-Night Stall'],
      },
      { key: 'specialtySauce', label: 'Signature Sauce / USP (Optional)', placeholder: 'e.g., Authentic Garlic Toum, Charcoal Grill', type: 'text' },
    ],
    seoConfiguration: {
      primaryPatterns: ['Shawarma in {locality}', 'Chicken Shawarma {locality}', 'Shawarma Restaurant {locality}', 'Shawarma Shop {city}'],
      secondaryKeywords: ['Peri Peri Shawarma', 'Tandoori Shawarma', 'Arabian Food', 'Chicken Sandwich', 'Loaded Fries', 'Mexican Shawarma'],
      locationPatterns: ['Shawarma Near {locality}', 'Fast Food in {locality}', 'Chicken Shawarma Near Me', 'Fast Food Restaurant in {city}'],
      hinglishPhrases: ['{locality} mein shawarma aur rolls', 'garam aur taaza chicken shawarma', 'shaam ke snacks aur parcel'],
      hindiNouns: ['शॉर्मा और रैप्स', 'ताज़ा चिकन शॉर्मा कॉर्नर'],
      marathiNouns: ['शॉर्मा आणि रॅप्स कॉर्नर', 'ताजा चिकन शॉर्मा'],
    },
    aiInstructions:
      'Focus authentically on hot fresh grilling, balanced juicy sauces/garlic mayo, generous filling, clean prep counter, and crisp packing. When positive, suggest trying a configured signature shawarma (e.g., "if you are coming for the first time, you must try Chicken Shawarma"). Never invent prices or unmentioned items.',
    questionBank: [
      q(
        'q-order',
        'What did you order during your visit?',
        'multiple',
        ['Chicken Shawarma', 'Cheese / Peri Peri Shawarma', 'Platters & Bowls', 'Fries & Sandwiches', 'Mojitos & Drinks'],
        true,
        {
          hi: { prompt: 'आज आपने क्या ऑर्डर किया?', options: ['चिकन शॉर्मा', 'चीज़ / पेरी-पेरी शॉर्मा', 'प्लैटर और बाउल', 'फ्राइज़ और सैंडविच', 'मोजितो और ड्रिंक्स'] },
          mr: { prompt: 'आज तुम्ही काय ऑर्डर केलं?', options: ['चिकन शॉर्मा', 'चीझ / पेरी-पेरी शॉर्मा', 'प्लॅटर आणि बाउल्स', 'फ्राईज आणि सँडविच', 'मोजितो आणि ड्रिंक्स'] },
          hinglish: { prompt: 'Aaj aapne kya order kiya?', options: ['Chicken Shawarma', 'Cheese / Peri Peri Shawarma', 'Platters aur Bowls', 'Fries aur Sandwich', 'Mojito aur Drinks'] },
        },
      ),
      makeRatingQ(
        'q-experience',
        'How was the taste and quality of the food?',
        'खाने का स्वाद और ताज़गी कैसी लगी?',
        'पदार्थांची चव आणि ताजेपणा कसा होता?',
        'Swaad aur freshness kaisi lagi?',
      ),
      q(
        'q-highlights',
        'How was the service speed, staff and ambience?',
        'multiple',
        ['Fresh & Piping Hot', 'Generous Filling', 'Quick Service', 'Clean Prep Counter', 'Friendly Staff', 'Service Was Slightly Slow'],
        false,
        {
          hi: { prompt: 'सर्विस स्पीड, स्टाफ और सफाई कैसी रही?', options: ['ताज़ा और गरमा-गरम', 'भरपूर फिलिंग', 'तेज़ सर्विस', 'साफ-सुथरा काउंटर', 'मिलनसार स्टाफ', 'सर्विस थोड़ी धीमी थी'] },
          mr: { prompt: 'सर्व्हिसचा वेग, स्टाफ आणि स्वच्छता कशी होती?', options: ['ताजं आणि गरमागरम', 'भरपूर फिलिंग', 'जलद सर्व्हिस', 'स्वच्छ काउंटर', 'मनमिळाऊ स्टाफ', 'सर्व्हिस थोडी धीमी होती'] },
          hinglish: { prompt: 'Kaam ki raftar, staff aur safai kaisi lagi?', options: ['Taaza aur Garam', 'Bharpoor Filling', 'Tez Kaam', 'Saaf Counter', 'Milansaar Staff', 'Thoda Intezaar Raha'] },
        },
      ),
      q(
        'q-enjoyed',
        'What did you enjoy the most?',
        'single',
        ['Signature Shawarma Taste', 'Garlic Sauce & Flavours', 'Portion Size & Value', 'Quick Takeaway Packing'],
        false,
        {
          hi: { prompt: 'आपको सबसे बढ़िया क्या लगा?', options: ['शॉर्मा का स्वाद', 'सॉस और मसाले', 'क्वांटिटी और दाम', 'बढ़िया पैकिंग'] },
          mr: { prompt: 'तुम्हाला सर्वात जास्त काय आवडलं?', options: ['शॉर्माची चव', 'सॉस आणि फ्लेवर्स', 'क्वांटिटी आणि दर', 'नीटनेटकी पॅकिंग'] },
          hinglish: { prompt: 'Sabse zyada kya pasand aaya?', options: ['Shawarma ka Swaad', 'Sauce aur Masale', 'Acchi Quantity', 'Sahi Packing'] },
        },
      ),
      makeBoolQ('q-return', 'Would you visit or order again?', 'क्या आप फिर से ऑर्डर करना चाहेंगे?', 'तुम्ही पुन्हा भेट द्याल किंवा ऑर्डर कराल का?', 'Kya aap dobara aayenge ya order karenge?'),
      q('q-comments', 'Any favourite shawarma or quick note? (Optional)', 'text', [], false, {
        hi: { prompt: 'पसंदीदा शॉर्मा या कोई छोटा अनुभव? (वैकल्पिक)', options: [], placeholder: 'जैसे: चीज़ शॉर्मा बहुत मस्त था...' },
        mr: { prompt: 'आवडलेला शॉर्मा किंवा काही खास अनुभव? (ऐच्छिक)', options: [], placeholder: 'उदा: चिकन शॉर्मा खूप छान होता...' },
        hinglish: { prompt: 'Koi pasandida shawarma ya chhota note? (Optional)', options: [], placeholder: 'Jaise: Cheese shawarma bhot kadak tha...' },
      }, 'Optional: mention the exact shawarma, wrap, or side you loved...'),
    ],
  },

  fast_food_general: {
    legacyCategory: 'Fast Food & Street Food',
    sampleBusinessName: 'CrunchBox Quick Bites',
    sampleDescription: 'Freshly prepared burgers, crispy fries, wraps, momos, and chilled coolers.',
    uiConfiguration: {
      icon: 'utensils',
      badgeText: 'Fast Food & Quick Service',
      nameLabel: 'Outlet Name',
      typeLabel: 'Outlet Style',
      showProductsFirst: true,
      highlightsLabel: 'Counter Speed & Taste Highlights',
      highlightsPlaceholder: 'Freshly cooked to order, crunchy sides, hygienic counter, easy takeaway boxes',
    },
    productsSchema: {
      enabled: true,
      label: 'Most-Selling Menu Items & Combos',
      hint: 'Signature burgers, rolls, momos, pizzas, or chaats highlighted in generated reviews.',
      placeholder: 'e.g., Crispy Chicken Burger, Peri-Peri Fries, Steamed Momos, Cold Coffee',
      emptyState: 'Add your bestselling quick bites, combos, and beverages.',
      suggestions: ['Classic Burger', 'Crispy Fries', 'Paneer Wrap', 'Steam Momos', 'Club Sandwich', 'Combo Meal', 'Iced Tea'],
    },
    servicesSchema: {
      enabled: true,
      label: 'Ordering & Counter Services',
      hint: 'Dine-in, takeaway, parcel, or group order modes.',
      placeholder: 'e.g., Quick Takeaway, Counter Dine-In, Combo Meals, Late-Night Service',
      emptyState: 'Add your service options (Takeaway, Dine-In, Delivery).',
      suggestions: ['Quick Takeaway', 'Counter Dine-In', 'Food Delivery', 'Combo Meals', 'Party Orders'],
    },
    customFields: [
      { key: 'operatingHours', label: 'Operating Hours', placeholder: 'e.g., 11:00 AM – 11:00 PM', type: 'text' },
      { key: 'restaurantType', label: 'Service Style', placeholder: 'QSR / Counter Service', type: 'select', options: ['Quick Service Counter', 'Food Truck / Stall', 'Takeaway Only', 'Casual Seating + Parcel'] },
    ],
    seoConfiguration: {
      primaryPatterns: ['{subcategory} in {locality}', 'Fresh Snacks in {locality}', '{subcategory} Near Me'],
      secondaryKeywords: ['Quick Bites', 'Crispy Fries', 'Combo Meals', 'Hot Fresh Snacks', 'Evening Hangout Food'],
      locationPatterns: ['Fast Food in {locality}', '{subcategory} Near {locality}', 'Quick Bites in {city}'],
      hinglishPhrases: ['{locality} mein garam aur taaza snacks', 'doston ke sath khane ki jagah', 'jaldi parcel aur nashta'],
    },
    aiInstructions:
      'Highlight piping hot preparation, crispy freshness, clean counter hygiene, pocket-friendly portions, and quick service speed. Recommend a configured bestselling menu item naturally on positive visits.',
    questionBank: [
      q('q-visit-type', 'What did you try today?', 'multiple', ['Signature Specials', 'Burgers / Wraps / Rolls', 'Fries & Sides', 'Combos & Meals', 'Drinks & Coolers', 'Takeaway'], true, {
        hi: { prompt: 'आज आपने क्या ट्राई किया?', options: ['स्पेशल आइटम', 'बर्गर / रैप्स / रोल्स', 'फ्राइज़ और साइड्स', 'कॉम्बो और मील्स', 'ड्रिंक्स', 'पार्सल / टेकअवे'] },
        mr: { prompt: 'आज तुम्ही काय ट्राय केलं?', options: ['स्पेशल आयटम्स', 'बर्गर / रॅप्स / रोल्स', 'फ्राईज आणि साईड्स', 'कॉम्बो आणि मील्स', 'ड्रिंक्स', 'पार्सल / टेकअवे'] },
        hinglish: { prompt: 'Aaj aapne kya try kiya?', options: ['Special Items', 'Burger aur Rolls', 'Fries aur Sides', 'Combo Meals', 'Drinks', 'Parcel / Takeaway'] },
      }),
      makeRatingQ('q-experience', 'How was the taste & freshness?', 'स्वाद और ताज़गी कैसी थी?', 'चव आणि ताजेपणा कसा होता?', 'Swaad aur freshness kaisi thi?'),
      q('q-highlights', 'What stood out about your order?', 'multiple', ['Fresh & Hot Food', 'Crispy & Tasty', 'Generous Portion', 'Quick Service', 'Clean Counter', 'Service Was Slightly Slow'], false, {
        hi: { prompt: 'ऑर्डर में सबसे बढ़िया क्या लगा?', options: ['ताज़ा और गरमा-गरम', 'क्रिस्पी और स्वादिष्ट', 'अच्छी क्वांटिटी', 'तेज़ सर्विस', 'साफ काउंटर', 'सर्विस थोड़ी धीमी थी'] },
        mr: { prompt: 'तुमच्या ऑर्डरमध्ये खास काय वाटलं?', options: ['ताजं आणि गरमागरम', 'कुरकुरीत आणि चविष्ट', 'भरपूर क्वांटिटी', 'जलद सर्व्हिस', 'स्वच्छ काउंटर', 'सर्व्हिस थोडी धीमी होती'] },
        hinglish: { prompt: 'Order mein sabse badhiya kya laga?', options: ['Taaza aur Garam', 'Crispy aur Lazeez', 'Acchi Quantity', 'Tez Kaam', 'Saaf Counter', 'Thoda Intezaar Raha'] },
      }),
      makeBoolQ('q-return', 'Would you visit or order again?', 'क्या आप फिर से ऑर्डर करेंगे?', 'तुम्ही पुन्हा भेट द्याल का?', 'Kya aap dobara aayenge?'),
      q('q-comments', 'Favourite item or quick note? (Optional)', 'text', [], false, {
        hi: { prompt: 'पसंदीदा आइटम या कोई छोटा अनुभव?', options: [], placeholder: 'जैसे: बर्गर और फ्राइज़ बहुत बढ़िया थे...' },
        mr: { prompt: 'आवडलेला पदार्थ किंवा काही अनुभव?', options: [], placeholder: 'उदा: चव खूप छान होती...' },
        hinglish: { prompt: 'Favourite item ya koi note? (Optional)', options: [], placeholder: 'Apne shabdon mein likhein...' },
      }),
    ],
  },

  restaurant_dining: {
    legacyCategory: 'Restaurants',
    sampleBusinessName: 'Saffron Courtyard Kitchen',
    sampleDescription: 'Warm family dining serving freshly cooked Indian, Mughlai, tandoor, and signature curries.',
    uiConfiguration: {
      icon: 'utensils-crossed',
      badgeText: 'Dining & Kitchen Profile',
      nameLabel: 'Restaurant Name',
      typeLabel: 'Dining Cuisine & Format',
      showProductsFirst: true,
      highlightsLabel: 'Kitchen Taste & Dining Highlights',
      highlightsPlaceholder: 'Spacious family seating, freshly prepared curries, warm attentive hospitality',
    },
    productsSchema: {
      enabled: true,
      label: 'Signature Dishes, Thalis & Beverages',
      hint: 'Must-try dishes and chef specials featured naturally in guest reviews and local search SEO.',
      placeholder: 'e.g., Butter Chicken, Paneer Tikka, Dal Makhani, Garlic Naan, Biryani',
      emptyState: 'Add your chef specials, starters, main courses, or thalis.',
      suggestions: ['Butter Chicken', 'Paneer Tikka Masala', 'Veg Dum Biryani', 'Garlic Naan', 'Masala Dosa', 'Family Thali', 'Tandoori Platter'],
    },
    servicesSchema: {
      enabled: true,
      label: 'Dining & Hospitality Services',
      hint: 'Family dining, table reservations, takeaway, and catering services.',
      placeholder: 'e.g., Family Dine-In, Table Booking, Takeaway Packing, Party Catering',
      emptyState: 'Add dine-in, takeaway, or group catering options.',
      suggestions: ['Family Dine-In', 'Takeaway Packing', 'Home Delivery', 'Group Table Booking', 'Party Catering'],
    },
    customFields: [
      { key: 'operatingHours', label: 'Dining Hours', placeholder: 'e.g., 12:00 PM – 3:30 PM, 7:00 PM – 11:30 PM', type: 'text' },
      { key: 'restaurantType', label: 'Cuisine / Dietary Focus', placeholder: 'Veg & Non-Veg Family Dining', type: 'select', options: ['Pure Vegetarian', 'Veg & Non-Veg', 'Fine Dining', 'Buffet & Family', 'Multi-Cuisine'] },
    ],
    seoConfiguration: {
      primaryPatterns: ['{subcategory} in {locality}', 'Family Dining in {locality}', '{subcategory} {city}'],
      secondaryKeywords: ['Fresh Dine-In', 'Signature Main Course', 'Starters and Tandoor', 'Family Restaurant Ambience'],
      locationPatterns: ['{subcategory} Near {locality}', 'Dinner Spot in {locality}', 'Family Restaurant in {city}'],
      hinglishPhrases: ['{locality} mein parivar ke sath khana', 'taaza aur swadisht khana', 'shandar dining aur mahaul'],
    },
    aiInstructions:
      'Focus on food flavour, fresh preparation, presentation, table service warmth, and dining ambience (calm/fine/family/rooftop matching subcategory). Recommend a configured signature dish gently when positive.',
    questionBank: [
      q('q-order', 'What did you have during your dining experience?', 'multiple', ['Dine-In', 'Starters & Appetizers', 'Main Course & Breads', 'Biryani / Thali', 'Desserts & Drinks', 'Takeaway'], true, {
        hi: { prompt: 'आज आपने डाइनिंग में क्या ऑर्डर किया?', options: ['डाइन-इन', 'स्टार्टर्स', 'मेन कोर्स और रोटी', 'बिरयानी / थाली', 'डेज़र्ट और ड्रिंक्स', 'टेकअवे'] },
        mr: { prompt: 'आज तुम्ही जेवणात काय घेतलं?', options: ['डाइन-इन', 'स्टार्टर्स', 'मेन कोर्स', 'बिर्याणी / थाळी', 'गोड पदार्थ आणि ड्रिंक्स', 'पार्सल'] },
        hinglish: { prompt: 'Aaj aapne kya khaya?', options: ['Dine-In', 'Starters', 'Main Khana', 'Biryani / Thali', 'Meetha aur Drinks', 'Parcel'] },
      }),
      makeRatingQ('q-experience', 'How was the food taste, presentation & quality?', 'खाने का स्वाद, प्रेजेंटेशन और क्वालिटी कैसी थी?', 'जेवणाची चव, मांडणी आणि दर्जा कसा होता?', 'Khane ka swaad aur quality kaisi lagi?'),
      q('q-highlights', 'How were the staff hospitality, speed & ambience?', 'multiple', ['Attentive Table Staff', 'Warm Ambience', 'Fresh & Hot Dishes', 'Comfortable Family Seating', 'Service Was Slightly Slow', 'Ambience Was Average'], false, {
        hi: { prompt: 'स्टाफ का व्यवहार, स्पीड और माहौल कैसा था?', options: ['ध्यान रखने वाला स्टाफ', 'बढ़िया माहौल', 'ताज़ा और गरमा-गरम खाना', 'फैमिली के लिए आरामदायक', 'सर्विस थोड़ी धीमी थी', 'माहौल सामान्य था'] },
        mr: { prompt: 'स्टाफची वागणूक, वेग आणि वातावरण कसे होते?', options: ['तत्पर आणि नम्र स्टाफ', 'छान वातावरण', 'ताजे आणि गरम जेवण', 'फॅमिलीसाठी उत्तम सोय', 'सर्व्हिस थोडी धीमी होती', 'वातावरण सामान्य होते'] },
        hinglish: { prompt: 'Staff ka bartaav, speed aur mahol kaisa tha?', options: ['Accha Table Staff', 'Badiya Mahol', 'Taaza aur Garam', 'Family Seating', 'Thodi Dheemi Seva', 'Mahol Theek-Thak'] },
      }),
      makeBoolQ('q-return', 'Would you visit with family or friends again?', 'क्या आप परिवार या दोस्तों के साथ फिर आना चाहेंगे?', 'तुम्ही कुटुंबासोबत पुन्हा भेट द्याल का?', 'Kya aap family ya doston ke sath dobara aayenge?'),
      q('q-comments', 'Any signature dish you loved or note? (Optional)', 'text', [], false, {
        hi: { prompt: 'कोई खास डिश जो आपको बहुत पसंद आई? (वैकल्पिक)', options: [], placeholder: 'डिश का नाम या छोटा अनुभव लिखें...' },
        mr: { prompt: 'कोणती डिश सर्वात आवडली ते लिहा (ऐच्छिक)', options: [], placeholder: 'आवडलेल्या डिशचे नाव लिहा...' },
        hinglish: { prompt: 'Koi signature dish ya note likhna chahenge? (Optional)', options: [], placeholder: 'Dish ka naam ya chhota note likhein...' },
      }),
    ],
  },

  cafe_beverages: {
    legacyCategory: 'Cafes & Bakeries',
    sampleBusinessName: 'Roast & Bean Coffee Bar',
    sampleDescription: 'Specialty pour-overs, cold brews, shakes, artisanal toasties, and cozy work-friendly seating.',
    uiConfiguration: {
      icon: 'coffee',
      badgeText: 'Café & Beverage Bar',
      nameLabel: 'Café Name',
      typeLabel: 'Café Concept',
      showProductsFirst: true,
      highlightsLabel: 'Vibe, Brew & Seating Highlights',
      highlightsPlaceholder: 'Freshly roasted aroma, cozy acoustic playlist, charging sockets & Wi-Fi, calm hangout vibe',
    },
    productsSchema: {
      enabled: true,
      label: 'Signature Drinks, Coffees & Snacks',
      hint: 'Your signature beverages, shakes, teas, or cafe bites woven cleanly into reviews.',
      placeholder: 'e.g., Iced Vietnamese Coffee, Hazelnut Latte, Belgian Chocolate Shake, Cheese Toast',
      emptyState: 'Add signature coffees, teas, shakes, juices, or cafe snacks.',
      suggestions: ['Cappuccino', 'Cold Brew', 'Hazelnut Latte', 'Iced Mocha', 'Masala Chai', 'Belgian Shake', 'Grilled Cheese Sandwich', 'Lotus Biscoff Cheesecake'],
    },
    servicesSchema: {
      enabled: true,
      label: 'Café Seating & Counter Services',
      hint: 'Work-friendly seating, outdoor patio, or quick takeaway.',
      placeholder: 'e.g., Cozy Dine-In, Free Wi-Fi Seating, Quick Beverage Takeaway',
      emptyState: 'Add seating & takeaway options available to guests.',
      suggestions: ['Cozy Dine-In', 'Quick Beverage Pickup', 'Work-Friendly Wi-Fi', 'Outdoor Seating'],
    },
    customFields: [
      { key: 'operatingHours', label: 'Café Hours', placeholder: 'e.g., 8:30 AM – 11:00 PM', type: 'text' },
      { key: 'restaurantType', label: 'Hangout Vibe', placeholder: 'Work & Chill Café', type: 'select', options: ['Specialty Coffee Bar', 'Work & Study Friendly', 'Dessert & Ice Cream Spot', 'Quick Tea / Juice Counter'] },
    ],
    seoConfiguration: {
      primaryPatterns: ['{subcategory} in {locality}', 'Coffee and Snacks in {locality}', '{subcategory} {city}'],
      secondaryKeywords: ['Specialty Coffee', 'Cold Coffee & Shakes', 'Cozy Hangout Vibe', 'Fresh Cafe Snacks'],
      locationPatterns: ['{subcategory} Near {locality}', 'Hangout Spot in {locality}', 'Cafe in {city}'],
      hinglishPhrases: ['{locality} mein coffee aur snacks', 'doston ke sath baithne ki shaant jagah', 'garam chai aur taaza snacks'],
    },
    aiInstructions:
      'Capture beverage aroma, sweetness balance, chill music/seating comfort, power sockets/Wi-Fi (only if relevant), and welcoming barista warmth. Suggest a configured drink or dessert when positive.',
    questionBank: [
      q('q-visit-type', 'What did you order at the café?', 'multiple', ['Hot Coffee / Tea', 'Cold Coffee / Shakes / Juices', 'Sandwiches & Bites', 'Cakes / Desserts / Ice Cream', 'Quick Pickup'], true, {
        hi: { prompt: 'आज आपने कैफे में क्या लिया?', options: ['हॉट कॉफी / चाय', 'कोल्ड कॉफी / शेक / जूस', 'सैंडविच और स्नैक्स', 'केक / डेज़र्ट / आइसक्रीम', 'टेकअवे'] },
        mr: { prompt: 'आज तुम्ही कॅफेमध्ये काय घेतलं?', options: ['हॉट कॉफी / चहा', 'कोल्ड कॉफी / शेक / ज्यूस', 'सँडविच आणि स्नॅक्स', 'केक / आईस्क्रीम', 'पार्सल'] },
        hinglish: { prompt: 'Aaj aapne kya liya?', options: ['Garam Coffee ya Chai', 'Cold Coffee aur Shakes', 'Snacks aur Sandwich', 'Cake aur Meetha', 'Parcel'] },
      }),
      makeRatingQ('q-experience', 'How was the taste, freshness & vibe?', 'स्वाद, ताज़गी और माहौल कैसा लगा?', 'चव, ताजेपणा आणि वातावरण कसे होते?', 'Swaad aur mahol kaisa laga?'),
      q('q-highlights', 'What stood out about your time here?', 'multiple', ['Rich Taste & Aroma', 'Cozy Seating & Vibe', 'Friendly Barista Staff', 'Calm Ambience', 'Clean & Hygienic', 'Seating Was Slightly Full'], false, {
        hi: { prompt: 'यहाँ की कौन सी बात सबसे अच्छी लगी?', options: ['बढ़िया स्वाद और खुशबू', 'आरामदायक सीटिंग और वाइब', 'मिलनसार स्टाफ', 'शांत माहौल', 'साफ-सफाई', 'थोड़ी भीड़ थी'] },
        mr: { prompt: 'इथली कोणती गोष्ट तुम्हाला आवडली?', options: ['छान चव आणि सुगंध', 'आरामदायी सीटिंग', 'मनमिळाऊ स्टाफ', 'शांत वातावरण', 'स्वच्छता', 'थोडं गर्दीचं वाटलं'] },
        hinglish: { prompt: 'Yahan sabse accha kya laga?', options: ['Badiya Swaad', 'Aaramdayak Seating', 'Milansaar Staff', 'Shaant Mahol', 'Saaf Jagah', 'Thodi Bheed Thi'] },
      }),
      makeBoolQ('q-return', 'Would you drop in again?', 'क्या आप फिर से आना पसंद करेंगे?', 'तुम्ही पुन्हा भेट द्याल का?', 'Kya aap dobara aana chahenge?'),
      q('q-comments', 'Favourite drink or quick note? (Optional)', 'text', [], false, {
        hi: { prompt: 'पसंदीदा ड्रिंक या कोई अनुभव? (वैकल्पिक)', options: [], placeholder: 'जैसे: हेज़लनट कोल्ड कॉफी बहुत अच्छी थी...' },
        mr: { prompt: 'आवडलेलं पेय किंवा अनुभव? (ऐच्छिक)', options: [], placeholder: 'उदा: कोल्ड कॉफी खूप मस्त होती...' },
        hinglish: { prompt: 'Favourite coffee ya chhota note? (Optional)', options: [], placeholder: 'Likhein aapko kya accha laga...' },
      }),
    ],
  },

  bakery_sweets: {
    legacyCategory: 'Cafes & Bakeries',
    sampleBusinessName: 'Velvet Crumb Bakeshop',
    sampleDescription: 'Freshly baked eggless celebration cakes, pastries, brownies, and festive mithai boxes.',
    uiConfiguration: {
      icon: 'cake-slice',
      badgeText: 'Bakery, Cakes & Sweets',
      nameLabel: 'Bakery / Sweet Shop Name',
      typeLabel: 'Baking Specialty',
      showProductsFirst: true,
      highlightsLabel: 'Freshness & Packaging Highlights',
      highlightsPlaceholder: 'Soft fresh sponge, balanced sweetness, custom theme cake lettering, sturdy spill-proof boxes',
    },
    productsSchema: {
      enabled: true,
      label: 'Signature Cakes, Pastries & Sweets',
      hint: 'Popular celebration cakes, pastries, brownies, or traditional mithai featured in customer drafts.',
      placeholder: 'e.g., Chocolate Truffle Cake, Rasmalai Pastry, Kaju Katli, Walnut Brownie',
      emptyState: 'Add your bestselling cakes, pastries, breads, or sweets.',
      suggestions: ['Chocolate Truffle Cake', 'Pineapple Eggless Cake', 'Custom Theme Cakes', 'Walnut Brownie', 'Butter Croissant', 'Kaju Katli', 'Festival Gift Box'],
    },
    servicesSchema: {
      enabled: true,
      label: 'Custom Order & Bakery Services',
      hint: 'Pre-booked theme cakes, same-day pickup, eggless options, or bulk festive boxes.',
      placeholder: 'e.g., Custom Birthday Cakes, Same-Day Pickup, Eggless Baking, Festive Gifting',
      emptyState: 'Add custom ordering or gifting options.',
      suggestions: ['Custom Photo & Theme Cakes', 'Same-Day Express Cake', '100% Eggless Options', 'Bulk Party & Festive Boxes', 'Home Delivery'],
    },
    customFields: [
      { key: 'operatingHours', label: 'Shop Hours', placeholder: 'e.g., 9:00 AM – 10:30 PM', type: 'text' },
      { key: 'dietarySpecialty', label: 'Baking Type', placeholder: 'Eggless & Regular Available', type: 'select', options: ['100% Eggless Bakery', 'Pure Ghee Sweets & Mithai', 'Both Eggless & Classic', 'Artisanal Dessert Bar'] },
    ],
    seoConfiguration: {
      primaryPatterns: ['{subcategory} in {locality}', 'Custom Cakes in {locality}', 'Eggless Cake Shop {locality}'],
      secondaryKeywords: ['Chocolate Truffle Cake', 'Fresh Pastries', 'Birthday Cake Customization', 'Festive Gift Sweets'],
      locationPatterns: ['{subcategory} Near {locality}', 'Cake Delivery in {locality}', 'Bakery in {city}'],
      hinglishPhrases: ['{locality} mein taaza cake aur pastry', 'birthday ke liye custom cake', 'shuddh aur taazi mithai'],
    },
    aiInstructions:
      'Focus on sponge softness, fresh aroma, balanced sweetness, accurate custom decoration/name lettering, clean box packaging, and timely pickup/delivery. Suggest a signature cake or sweet when positive.',
    questionBank: [
      q('q-visit-type', 'What did you pick up or order today?', 'multiple', ['Birthday / Celebration Cake', 'Custom Theme Cake', 'Pastries & Brownies', 'Breads & Savouries', 'Mithai & Gift Boxes'], true, {
        hi: { prompt: 'आज आपने बेकरी से क्या लिया?', options: ['बर्थडे / सेलिब्रेशन केक', 'कस्टम थीम केक', 'पेस्ट्री और ब्राउनी', 'ब्रेड और स्नैक्स', 'मिठाई और गिफ्ट बॉक्स'] },
        mr: { prompt: 'आज तुम्ही इथून काय ऑर्डर केलं?', options: ['वाढदिवसाचा / सेलिब्रेशन केक', 'कस्टम थीम केक', 'पेस्ट्री आणि ब्राऊनी', 'ब्रेड आणि स्नॅक्स', 'मिठाई आणि गिफ्ट बॉक्स'] },
        hinglish: { prompt: 'Aaj aapne kya liya?', options: ['Birthday / Party Cake', 'Custom Design Cake', 'Pastry aur Brownie', 'Bread aur Snacks', 'Mithai aur Gift Box'] },
      }),
      makeRatingQ('q-experience', 'How were freshness, softness & sweetness?', 'ताज़गी, सॉफ्टनेस और मिठास कैसी लगी?', 'ताजेपणा, मऊपणा आणि गोडवा कसा होता?', 'Taazgi aur swaad kaisa laga?'),
      q('q-highlights', 'What did you appreciate most?', 'multiple', ['Soft Fresh Sponge', 'Clean Custom Design', 'Neat Sturdy Packing', 'Ready On Time', 'Hygienic Counter Display', 'Delay in Pickup'], false, {
        hi: { prompt: 'सबसे अच्छा क्या लगा?', options: ['ताज़ा और नरम स्पंज', 'सटीक डिज़ाइन और फिनिशिंग', 'मजबूत पैकिंग', 'समय पर तैयार', 'साफ काउंटर', 'थोड़ी देरी हुई'] },
        mr: { prompt: 'तुम्हाला सर्वात जास्त काय आवडलं?', options: ['ताजा आणि मऊ स्पंज', 'सुबक डिझाइन आणि फिनिशिंग', 'मजबूत पॅकिंग', 'वेळेवर ऑर्डर', 'स्वच्छ काउंटर', 'थोडं उशीर झाला'] },
        hinglish: { prompt: 'Sabse badiya kya laga?', options: ['Taaza aur Naram Cake', 'Sahi Design Finish', 'Majboot Packing', 'Waqt Par Ready', 'Saaf Counter', 'Thoda Intezaar Raha'] },
      }),
      makeBoolQ('q-return', 'Would you order here for your next celebration?', 'क्या आप अगले सेलिब्रेशन के लिए फिर यहाँ से ऑर्डर करेंगे?', 'पुढच्या कार्यक्रमासाठी तुम्ही पुन्हा इथून ऑर्डर कराल का?', 'Kya aap agle function ke liye dobara yahin se mangwayenge?'),
      q('q-comments', 'Any flavour or cake detail to mention? (Optional)', 'text', [], false, {
        hi: { prompt: 'कोई फ्लेवर या खास बात बताएं (वैकल्पिक)', options: [], placeholder: 'जैसे: चॉकलेट ट्रफल केक सबको बहुत भाया...' },
        mr: { prompt: 'केकचा फ्लेवर किंवा खास अनुभव लिहा (ऐच्छिक)', options: [], placeholder: 'उदा: रसमलाई केक खूप छान होता...' },
        hinglish: { prompt: 'Koi flavour ya note likhein (Optional)', options: [], placeholder: 'Flavour ya celebration ke baare mein likhein...' },
      }),
    ],
  },

  hair_salon: {
    legacyCategory: 'Hair Salons',
    sampleBusinessName: 'Studio19 Unisex Salon',
    sampleDescription: 'Precision haircuts, keratin & nanoplastia treatments, grooming, and hygienic salon care.',
    uiConfiguration: {
      icon: 'scissors',
      badgeText: 'Hair & Grooming Salon',
      nameLabel: 'Salon Name',
      typeLabel: 'Salon Type',
      showProductsFirst: false,
      highlightsLabel: 'Stylist Care & Hygiene Highlights',
      highlightsPlaceholder: 'Sanitized combs & tools, detailed pre-cut consultation, relaxed vibe, zero pushy upselling',
    },
    servicesSchema: {
      enabled: true,
      label: 'Hair & Grooming Services Offered',
      hint: 'Core styling, chemical treatments, beard grooming, and scalp therapies used in questions & SEO.',
      placeholder: 'e.g., Haircut, Hair Coloring, Keratin Treatment, Hair Botox, Beard Styling',
      emptyState: 'Add your core haircuts, colour, spa, and keratin/botox treatments.',
      suggestions: [
        'Haircut',
        'Hair Styling',
        'Hair Coloring',
        'Hair Spa',
        'Keratin Treatment',
        'Hair Botox',
        'Nanoplastia',
        'Hair Smoothening',
        'Dandruff Treatment',
        'Beard Styling',
        'Facial',
        'Hydra Facial',
      ],
    },
    productsSchema: {
      enabled: true,
      label: 'Hair Care Products & Retail Add-ons',
      hint: 'Optional salon serums, shampoos, or home-care kits recommended if tried.',
      placeholder: 'e.g., Argan Hair Serum, Keratin Repair Mask, Sulfate-Free Shampoo',
      emptyState: 'Add retail hair serums, masks, or treatment kits.',
      suggestions: ['Argan Hair Serum', 'Keratin Repair Mask', 'Sulfate-Free Shampoo Kit', 'Beard Care Oil'],
    },
    customFields: [
      { key: 'operatingHours', label: 'Salon Hours', placeholder: 'e.g., 10:00 AM – 9:30 PM', type: 'text' },
      {
        key: 'genderPreference',
        label: 'Gender Preference',
        placeholder: 'Unisex',
        type: 'select',
        options: ['Unisex', "Men's Grooming", "Women's Only", 'Kids & Family'],
      },
    ],
    seoConfiguration: {
      primaryPatterns: ['{subcategory} in {locality}', 'Haircut in {locality}', '{subcategory} {city}'],
      secondaryKeywords: ["Men's Haircut", "Women's Haircut", 'Hair Coloring', 'Hair Spa', 'Keratin Treatment', 'Hair Smoothening'],
      locationPatterns: ['Hair Salon Near {locality}', 'Haircut and Styling in {locality}', 'Unisex Salon in {city}'],
      hinglishPhrases: ['{locality} mein baal katwane ki jagah', 'saaf-suthra salon aur stylist', 'sahi daam mein haircut aur styling'],
    },
    aiInstructions:
      'Highlight attentive consultation before picking scissors, clean tools/towels, natural flattering result, and transparent pricing without pushing extra packages. Never invent stylist names or products not chosen by the customer.',
    questionBank: [
      q('q-service', 'Which service did you get today?', 'multiple', ['Haircut & Styling', 'Beard Grooming', 'Hair Coloring', 'Hair Spa / Keratin / Botox', 'Facial & Cleanup'], true, {
        hi: { prompt: 'आज आपने कौन सी सर्विस ली?', options: ['हेयरकट और स्टाइलिंग', 'बियर्ड ग्रूमिंग', 'हेयर कलर', 'हेयर स्पा / केराटिन / बोटॉक्स', 'फेशियल और क्लीनअप'] },
        mr: { prompt: 'आज तुम्ही कोणती सर्व्हिस घेतली?', options: ['हेअरकट आणि स्टायलिंग', 'दाढी ग्रूमिंग', 'हेअर कलर', 'हेअर स्पा / केराटिन / बोटॉक्स', 'फेशियल आणि क्लीनअप'] },
        hinglish: { prompt: 'Aaj aapne kaun si service li?', options: ['Haircut aur Styling', 'Daadhi Grooming', 'Hair Colour', 'Hair Spa / Keratin', 'Facial aur Cleanup'] },
      }),
      makeRatingQ('q-experience', 'How satisfied are you with your new look?', 'नए लुक और फिनिश से आप कितने खुश हैं?', 'तुमचा नवीन लूक आणि फिनिश कसा वाटला?', 'Naya look aur kaam kaisa laga?'),
      q('q-highlights', 'How were your stylist, hygiene and wait time?', 'multiple', ['Skilled & Polite Stylist', 'Listened to Preferences', 'Clean & Sanitized Tools', 'No Pushy Upselling', 'Minimal Wait Time', 'Wait Was Slightly Long'], false, {
        hi: { prompt: 'स्टायलिस्ट का व्यवहार, सफाई और प्रतीक्षा समय कैसा रहा?', options: ['कुशल और मिलनसार स्टायलिस्ट', 'पसंद को ध्यान से सुना', 'साफ औजार और तौलिए', 'फालतू पैकेज नहीं थोपे', 'कम इंतजार समय', 'थोड़ा इंतजार करना पड़ा'] },
        mr: { prompt: 'स्टायलिस्ट, स्वच्छता आणि प्रतीक्षा वेळ कशी होती?', options: ['कुशल आणि नम्र स्टायलिस्ट', 'पसंती नीट ऐकून घेतली', 'स्वच्छ सामान आणि टॉवेल', 'उगाच पॅकेजची सक्ती नाही', 'कमी प्रतीक्षा वेळ', 'थोडा वेळ थांबावे लागले'] },
        hinglish: { prompt: 'Stylist, safai aur intezar kaisa rha?', options: ['Anubhavi Stylist', 'Pasand Dhyaan Se Suni', 'Saaf Auzaar', 'No Faltu Kharch', 'Kam Intezaar', 'Thoda Zyada Intezaar'] },
      }),
      makeBoolQ('q-return', 'Would you visit us again?', 'क्या आप फिर से आना चाहेंगे?', 'तुम्ही पुन्हा भेट द्याल का?', 'Kya aap dobara aana chahenge?'),
      q('q-comments', 'Anything specific about your haircut or treatment? (Optional)', 'text', [], false, {
        hi: { prompt: 'कोई खास अनुभव बताना चाहेंगे? (वैकल्पिक)', options: [], placeholder: 'जैसे: जैसा लुक मांगा था बिल्कुल वैसा ही बना...' },
        mr: { prompt: 'काही विशेष अनुभव सांगायचा का? (ऐच्छिक)', options: [], placeholder: 'उदा: हेअरकट खूप व्यवस्थित झाला...' },
        hinglish: { prompt: 'Koi special baat share karni hai? (Optional)', options: [], placeholder: 'Apna anubhav yahan likhein...' },
      }),
    ],
  },

  beauty_wellness: {
    legacyCategory: 'Beauty Salons',
    sampleBusinessName: 'Aura Skin & Bridal Studio',
    sampleDescription: 'Bridal makeup artistry, hydra & Korean facials, nail extensions, and soothing skincare.',
    uiConfiguration: {
      icon: 'sparkles',
      badgeText: 'Beauty, Skin & Wellness Studio',
      nameLabel: 'Studio / Parlour Name',
      typeLabel: 'Beauty Specialization',
      showProductsFirst: false,
      highlightsLabel: 'Hygiene & Comfort Highlights',
      highlightsPlaceholder: 'Fresh disposable sheets, gentle skin prep, natural bridal finish, calm private rooms',
    },
    servicesSchema: {
      enabled: true,
      label: 'Beauty, Makeup & Wellness Treatments',
      hint: 'Your core beauty, skincare, nail, tattoo, lash, or spa services.',
      placeholder: 'e.g., Bridal Makeup, Hydra Facial, Gel Nails, Deep Tissue Massage',
      emptyState: 'Add your facial, makeup, nail, spa, or studio services.',
      suggestions: ['Hydra Facial', 'Bridal Makeup', 'Party Makeup', 'Gel Nail Extensions', 'Manicure & Pedicure', 'Eyelash Extensions', 'Deep Tissue Massage', 'Waxing & Threading'],
    },
    productsSchema: {
      enabled: true,
      label: 'Skincare Kits & Aftercare Products',
      hint: 'Optional skincare or aftercare kits available at the studio.',
      placeholder: 'e.g., Vitamin C Glow Serum, Bridal Prep Kit, Soothing Aftercare Balm',
      emptyState: 'Add optional skincare kits or aftercare products.',
      suggestions: ['Pre-Bridal Glow Kit', 'Hydrating Serum', 'Nail Care Cuticle Oil', 'Aromatherapy Oil Blend'],
    },
    customFields: [
      { key: 'operatingHours', label: 'Studio Hours', placeholder: 'e.g., 10:30 AM – 8:30 PM', type: 'text' },
      { key: 'genderPreference', label: 'Clientele Focus', placeholder: 'Women & Bridal', type: 'select', options: ['Women Only', 'Unisex Wellness', 'Bridal & Events', 'Private Suites'] },
    ],
    seoConfiguration: {
      primaryPatterns: ['{subcategory} in {locality}', 'Skin and Beauty Care in {locality}', '{subcategory} {city}'],
      secondaryKeywords: ['Bridal Makeup Look', 'Hydra Facial', 'Nail Art Studio', 'Hygienic Beauty Parlour'],
      locationPatterns: ['{subcategory} Near {locality}', 'Makeup Artist in {locality}', 'Beauty Studio in {city}'],
      hinglishPhrases: ['{locality} mein facial aur makeup', 'saaf-suthra beauty studio', 'natural bridal makeup aur glow'],
    },
    aiInstructions:
      'Focus on gentleness, skin comfort, disposable hygiene standards, natural finish without looking cakey, and calm privacy. Never exaggerate medical outcomes or invent unused treatments.',
    questionBank: [
      q('q-service', 'Which treatment did you visit for today?', 'multiple', ['Facial & Skin Care', 'Bridal / Party Makeup', 'Nails / Brows & Lashes', 'Spa / Massage Therapy', 'Waxing / Grooming'], true, {
        hi: { prompt: 'आज आपने कौन सा ट्रीटमेंट लिया?', options: ['फेशियल और स्किन केयर', 'ब्राइडल / पार्टी मेकअप', 'नेल्स / ब्रो और लैशेज', 'स्पा / मसाज', 'वैक्सिंग / ग्रूमिंग'] },
        mr: { prompt: 'आज तुम्ही कोणती ट्रीटमेंट घेतली?', options: ['फेशियल आणि स्किन केअर', 'ब्रायडल / पार्टी मेकअप', 'नेल्स / आयब्रो', 'स्पा / मसाज', 'वॅक्सिंग / ग्रूमिंग'] },
        hinglish: { prompt: 'Aaj aapne kaun sa treatment liya?', options: ['Facial aur Skin Care', 'Bridal / Party Makeup', 'Nails aur Brows', 'Spa aur Massage', 'Waxing / Grooming'] },
      }),
      makeRatingQ('q-experience', 'How satisfied were you with the result & comfort?', 'रिज़ल्ट और आराम से आप कितनी संतुष्ट रहीं?', 'रिझल्ट आणि आरामाबद्दल तुम्हाला कसं वाटलं?', 'Result aur aaram kaisa laga?'),
      q('q-highlights', 'What stood out during your session?', 'multiple', ['Gentle Technique', 'Clean & Hygienic Room', 'Natural Long-Lasting Finish', 'Warm Polite Staff', 'Started On Time', 'Slight Wait Time'], false, {
        hi: { prompt: 'सेशन के दौरान क्या सबसे अच्छा लगा?', options: ['हल्का और सुरक्षित हाथ', 'साफ-सुथरा कमरा', 'नेचुरल फिनिश', 'विनम्र स्टाफ', 'समय पर शुरुआत', 'थोड़ा इंतजार रहा'] },
        mr: { prompt: 'सेशनमध्ये तुम्हाला काय आवडलं?', options: ['सौम्य आणि सुरक्षित काम', 'स्वच्छ आणि शांत रूम', 'नॅचरल फिनिश', 'नम्र स्टाफ', 'वेळेवर सुरुवात', 'थोडं थांबावं लागलं'] },
        hinglish: { prompt: 'Session mein sabse accha kya laga?', options: ['Halke Haath se Kaam', 'Saaf Suthra Room', 'Natural Finish', 'Pyar se Baat ki', 'Time par Shuru', 'Thoda Intezaar'] },
      }),
      makeBoolQ('q-return', 'Would you book with us again?', 'क्या आप फिर से बुकिंग करना चाहेंगी?', 'तुम्ही पुन्हा अपॉइंटमेंट घ्याल का?', 'Kya aap dobara booking karenge?'),
      q('q-comments', 'Any skincare/makeup highlight you want to share? (Optional)', 'text', [], false, {
        hi: { prompt: 'कोई खास अनुभव शेयर करना चाहेंगी? (वैकल्पिक)', options: [], placeholder: 'जैसे: मेकअप बहुत नेचुरल और हल्का था...' },
        mr: { prompt: 'काही खास अनुभव सांगायचा का? (ऐच्छिक)', options: [], placeholder: 'उदा: फेशियल नंतर छान ग्लो आला...' },
        hinglish: { prompt: 'Koi khas baat share karni hai? (Optional)', options: [], placeholder: 'Apne shabdon mein likhein...' },
      }),
    ],
  },

  clothing_fashion: {
    legacyCategory: 'Clothing & Apparel',
    sampleBusinessName: 'Vastra Heritage & Trends',
    sampleDescription: 'Curated ethnic, festive bridal, casual men’s & women’s collections with in-house fitting.',
    uiConfiguration: {
      icon: 'shirt',
      badgeText: 'Fashion, Apparel & Accessories',
      nameLabel: 'Store / Boutique Name',
      typeLabel: 'Apparel Segment',
      showProductsFirst: true,
      highlightsLabel: 'Fabric, Fitting & Display Highlights',
      highlightsPlaceholder: 'Fresh festive collection, comfortable fabric, trial rooms, transparent fair pricing',
    },
    productsSchema: {
      enabled: true,
      label: 'Collections, Outfits & Accessories',
      hint: 'Your popular categories and outfits that shoppers buy and recommend.',
      placeholder: "e.g., Men's Clothing, Women's Clothing, Ethnic Wear, Jeans, Shirts, Dresses",
      emptyState: 'Add your clothing lines, ethnic wear, footwear, or accessories.',
      suggestions: [
        "Men's Clothing",
        "Women's Clothing",
        'Casual Wear',
        'Formal Wear',
        'Ethnic Wear',
        'Jeans',
        'Shirts',
        'Dresses',
        'Footwear',
        'Accessories',
      ],
    },
    servicesSchema: {
      enabled: true,
      label: 'Boutique & Store Services',
      hint: 'Alterations, bridal styling, size exchange, or gift wrapping.',
      placeholder: 'e.g., Custom Alterations, Styling Help, Easy Size Exchange',
      emptyState: 'Add tailoring, fitting, or shopping assistance services.',
      suggestions: ['Custom Alterations', 'Personal Styling Advice', 'Easy Size Exchange', 'Trial Room Service', 'Festive Gift Packing'],
    },
    customFields: [
      { key: 'operatingHours', label: 'Store Hours', placeholder: 'e.g., 10:30 AM – 9:30 PM', type: 'text' },
      { key: 'apparelSegment', label: 'Store Focus', placeholder: 'Family Apparel & Ethnic', type: 'select', options: ['Family Fashion', 'Boutique & Designer', "Men's Wear", "Women's & Bridal", 'Footwear & Accessories', 'Jewellery & Watches'] },
    ],
    seoConfiguration: {
      primaryPatterns: ['{subcategory} in {locality}', 'Ethnic & Casual Wear in {locality}', '{subcategory} {city}'],
      secondaryKeywords: ['Quality Fabric', 'Latest Festive Collection', 'Custom Fitting & Alterations', 'Mens & Womens Wear'],
      locationPatterns: ['{subcategory} Near {locality}', 'Fashion Shopping in {locality}', 'Clothing Store in {city}'],
      hinglishPhrases: ['{locality} mein kapde ki dukaan', 'sahi daam mein naye kapde', 'accha kapda aur sahi fitting'],
    },
    aiInstructions:
      'Focus on fabric feel, fitting accuracy, variety of latest designs, trial room comfort, and helpful size suggestions without hovering. Mention purchased clothing categories only when confirmed.',
    questionBank: [
      q('q-products', 'What type of products did you shop for?', 'multiple', ["Men's / Formal Wear", "Women's / Dresses", 'Ethnic & Festive Wear', 'Casual / Jeans & Shirts', 'Footwear / Accessories'], true, {
        hi: { prompt: 'आज आपने किस तरह की खरीदारी की?', options: ['मेन्स / फॉर्मल वियर', 'वुमेन्स / ड्रेसेस', 'एथनिक और फेस्टिव वियर', 'कैजुअल / जींस और शर्ट्स', 'फुटवियर / एक्सेसरीज़'] },
        mr: { prompt: 'आज तुम्ही कोणत्या प्रकारची खरेदी केली?', options: ['मेन्स / फॉर्मल वेअर', 'वुमेन्स / ड्रेसेस', 'एथनिक आणि सणासुदीचे कपडे', 'कॅज्युअल / जीन्स आणि शर्ट्स', 'फुटवेअर / ॲक्सेसरीज'] },
        hinglish: { prompt: 'Aaj aapne kis type ke kapde ya saman liya?', options: ['Mens aur Formal Wear', 'Womens aur Dresses', 'Shaadi aur Tyohar ke Kapde', 'Casual Jeans aur Shirts', 'Footwear / Accessories'] },
      }),
      makeRatingQ('q-experience', 'How was the quality, fabric & fitting?', 'कपड़ों की क्वालिटी, फैब्रिक और फिटिंग कैसी लगी?', 'कपड्यांचा दर्जा आणि फिटिंग कशी वाटली?', 'Kapde ki quality aur fitting kaisi lagi?'),
      q('q-highlights', 'How were the collection variety and staff assistance?', 'multiple', ['Fresh Variety & Designs', 'Comfortable Fabric Quality', 'Helpful Size Guidance', 'Easy Trial & Alterations', 'Fair Transparent Pricing', 'Limited Sizes Available'], false, {
        hi: { prompt: 'कलेक्शन और स्टाफ की मदद कैसी लगी?', options: ['नए डिज़ाइन और वैरायटी', 'बढ़िया कपड़ा क्वालिटी', 'सही साइज़ की मदद', 'आसान ट्रायल और ऑल्टरेशन', 'सही दाम', 'कुछ साइज़ कम थे'] },
        mr: { prompt: 'कलेक्शन आणि स्टाफची मदत कशी होती?', options: ['नवीन डिझाइन आणि व्हरायटी', 'उत्तम कापड दर्जा', 'योग्य साईज मार्गदर्शन', 'सोयीस्कर ट्रायल व अल्टरेशन', 'योग्य दर', 'काही साईज उपलब्ध नव्हते'] },
        hinglish: { prompt: 'Collection aur staff ki madad kaisi lagi?', options: ['Naya Collection', 'Accha Kapda', 'Sahi Size Bataya', 'Easy Fitting', 'Sahi Daam', 'Kuch Size Kam The'] },
      }),
      makeBoolQ('q-return', 'Would you shop here again?', 'क्या आप दोबारा यहाँ शॉपिंग करना चाहेंगे?', 'तुम्ही पुन्हा खरेदीसाठी याल का?', 'Kya aap dobara yahin se kharidari karenge?'),
      q('q-comments', 'Anything special about the collection or service? (Optional)', 'text', [], false, {
        hi: { prompt: 'कोई खास बात जो आपको पसंद आई? (वैकल्पिक)', options: [], placeholder: 'जैसे: फेस्टिव कलेक्शन बहुत बढ़िया था...' },
        mr: { prompt: 'कलेक्शनबद्दल काही खास सांगायचे का? (ऐच्छिक)', options: [], placeholder: 'उदा: फिटिंग आणि कापड खूप छान होतं...' },
        hinglish: { prompt: 'Collection ya service ke baare mein kuch likhein (Optional)', options: [], placeholder: 'Apne shabdon mein likhein...' },
      }),
    ],
  },

  jewellery_store: {
    legacyCategory: 'Jewelry & Gold Shops',
    sampleBusinessName: 'Swarna Mahal Jewellers',
    sampleDescription: 'BIS 916 hallmarked gold, certified diamond jewellery, bridal chokers, and transparent billing.',
    uiConfiguration: {
      icon: 'gem',
      badgeText: 'Jewellery & Gold Showroom',
      nameLabel: 'Showroom Name',
      typeLabel: 'Purity & Craft Focus',
      showProductsFirst: true,
      highlightsLabel: 'Purity & Billing Trust Highlights',
      highlightsPlaceholder: 'BIS 916 hallmarking, transparent making charges, patient staff, bridal custom orders',
    },
    productsSchema: {
      enabled: true,
      label: 'Signature Jewellery Collections',
      hint: 'Hallmarked gold, bridal ornaments, silver, or diamond pieces shoppers seek.',
      placeholder: 'e.g., 22K Hallmarked Gold Necklaces, Bridal Chokers, Diamond Rings, Silver Coins',
      emptyState: 'Add your core gold, diamond, silver, or bridal collections.',
      suggestions: ['22K Hallmarked Gold', 'Bridal Jewellery Sets', 'Diamond Rings', 'Lightweight Daily Wear', 'Silver Coins & Articles'],
    },
    servicesSchema: {
      enabled: true,
      label: 'Showroom Purity & Exchange Services',
      hint: 'Caratmeter checks, old gold exchange, or custom design crafting.',
      placeholder: 'e.g., BIS Hallmark Purity Check, Old Gold Exchange, Custom Design Orders',
      emptyState: 'Add showroom trust and custom services.',
      suggestions: ['BIS Hallmark Verification', 'Transparent Making Charges', 'Old Gold Exchange', 'Custom Jewellery Design', 'Polishing & Repair'],
    },
    customFields: [
      { key: 'operatingHours', label: 'Showroom Hours', placeholder: 'e.g., 10:30 AM – 8:30 PM', type: 'text' },
      { key: 'certification', label: 'Hallmark Standard', placeholder: 'BIS 916 HUID Certified', type: 'text' },
    ],
    seoConfiguration: {
      primaryPatterns: ['Jewellery Store in {locality}', 'Hallmarked Gold in {locality}', 'Gold Jewellery {city}'],
      secondaryKeywords: ['22K Gold Jewellery', 'Bridal Gold Necklaces', 'Diamond Rings', 'Transparent Making Charges'],
      locationPatterns: ['Jeweller Near {locality}', 'Gold Shop in {locality}', 'Jewellery Showroom in {city}'],
      hinglishPhrases: ['{locality} mein hallmark sone ke gehne', 'saaf hisaab aur bharosemand jeweller', 'shaadi ke naye gold design'],
    },
    aiInstructions:
      'Emphasize purity assurance, clear weight & making charge transparency, calm patient staff (never rushing big family decisions), and variety of traditional & lightweight designs.',
    questionBank: [
      q('q-order', 'Which collection did you explore today?', 'multiple', ['Gold Jewellery', 'Bridal & Festive Designs', 'Diamond / Solitaire', 'Silver & Gift Items', 'Exchange / Custom Order'], true, {
        hi: { prompt: 'आज आपने किस कलेक्शन की खरीदारी की?', options: ['गोल्ड ज्वेलरी', 'ब्राइडल और फेस्टिव डिज़ाइन', 'डायमंड कलेक्शन', 'चांदी और गिफ्ट आइटम', 'एक्सचेंज / कस्टम ऑर्डर'] },
        mr: { prompt: 'आज तुम्ही कोणते दागिने पाहिले किंवा घेतले?', options: ['सोन्याचे दागिने', 'लग्नसराई आणि सणांचे डिझाइन', 'डायमंड कलेक्शन', 'चांदीच्या भेटवस्तू', 'एक्सचेंज / कस्टम ऑर्डर'] },
        hinglish: { prompt: 'Aaj aapne kya dekha ya kharida?', options: ['Sone ke Gehne', 'Shaadi ke Design', 'Diamond Collection', 'Chandi aur Gifts', 'Purana Sona / Order'] },
      }),
      makeRatingQ('q-experience', 'How satisfied are you with the designs & trust?', 'डिज़ाइन और भरोसे से आप कितने संतुष्ट हैं?', 'डिझाइन आणि विश्वासाबाबत तुम्हाला कसं वाटलं?', 'Design aur bharose se kitne khush hain?'),
      q('q-highlights', 'What gave you confidence at the showroom?', 'multiple', ['Hallmarked Purity Check', 'Transparent Making Charges', 'Patient & Polite Staff', 'Wide Design Variety', 'Calm Safe Ambience'], false, {
        hi: { prompt: 'शोरूम में आपको क्या सबसे भरोसेमंद लगा?', options: ['हॉलमार्क शुद्धता जांच', 'साफ वज़न और मेकिंग चार्ज', 'विनम्र और धैर्यवान स्टाफ', 'डिज़ाइन की भरपूर वैरायटी', 'सुरक्षित माहौल'] },
        mr: { prompt: 'शोरूममध्ये तुम्हाला सर्वात जास्त काय आवडलं?', options: ['हॉलमार्क शुद्धता तपासणी', 'वजन व घडणावळीत पारदर्शकता', 'संयमी आणि नम्र स्टाफ', 'डिझाइनची भरपूर विविधता', 'सुरक्षित वातावरण'] },
        hinglish: { prompt: 'Showroom mein sabse accha kya laga?', options: ['Hallmark Shuddhata', 'Banawai ka Saaf Hisaab', 'Vinamra Staff', 'Design ki Variety', 'Surakshit Mahol'] },
      }),
      makeBoolQ('q-return', 'Would you choose this showroom again for family occasions?', 'क्या आप भविष्य में फिर यहाँ से खरीदारी करेंगे?', 'तुम्ही पुन्हा या शोरूमला भेट द्याल का?', 'Kya aap agle mauke par dobara yahan aayenge?'),
      q('q-comments', 'Share any note on the designs or billing clarity (Optional)', 'text', [], false, {
        hi: { prompt: 'डिज़ाइन या पारदर्शिता के बारे में कुछ लिखें (वैकल्पिक)', options: [], placeholder: 'जैसे: हर डिज़ाइन बहुत साफ और नया था...' },
        mr: { prompt: 'डिझाइन किंवा पारदर्शकतेबद्दल काही लिहा (ऐच्छिक)', options: [], placeholder: 'उदा: दर आणि वजन खूप स्पष्ट सांगितले...' },
        hinglish: { prompt: 'Design ya hisaab ke baare mein kuch likhein (Optional)', options: [], placeholder: 'Apna anubhav yahan likhein...' },
      }),
    ],
  },

  electronics_gadgets: {
    legacyCategory: 'Retail Stores',
    sampleBusinessName: 'GizmoZone Mobiles & Tech',
    sampleDescription: 'Genuine smartphones, laptops, accessories, and fast chip-level mobile repair.',
    uiConfiguration: {
      icon: 'smartphone',
      badgeText: 'Electronics, Mobiles & Tech',
      nameLabel: 'Shop Name',
      typeLabel: 'Store Category',
      showProductsFirst: true,
      highlightsLabel: 'Authenticity & Tech Support Highlights',
      highlightsPlaceholder: 'Sealed-box genuine warranty, quick data transfer setup, transparent repair estimates',
    },
    productsSchema: {
      enabled: true,
      label: 'Gadgets, Devices & Accessories',
      hint: 'Smartphones, laptops, appliances, or accessories highlighted in reviews.',
      placeholder: 'e.g., Smartphones, Laptops, Tempered Glass, Fast Chargers, Home Appliances',
      emptyState: 'Add devices, brands, or accessories you sell or repair.',
      suggestions: ['Smartphones', 'Laptops & Accessories', 'Audio & Smartwatches', 'Original Chargers & Cases', 'Home Appliances'],
    },
    servicesSchema: {
      enabled: true,
      label: 'Tech Repair, Exchange & Support Services',
      hint: 'Screen replacement, software setup, EMI options, or old-device exchange.',
      placeholder: 'e.g., Screen Replacement, Data Transfer, Zero-Cost EMI Help, Warranty Support',
      emptyState: 'Add repair, exchange, or setup services.',
      suggestions: ['Quick Screen & Battery Repair', 'Data Transfer & Setup', 'Old Device Exchange', 'Zero-Down EMI Assistance', 'Software Diagnosis'],
    },
    customFields: [
      { key: 'operatingHours', label: 'Store Hours', placeholder: 'e.g., 10:00 AM – 9:30 PM', type: 'text' },
      { key: 'repairTurnaround', label: 'Typical Repair / Service Note', placeholder: 'e.g., Same-Day Mobile Repairs', type: 'text' },
    ],
    seoConfiguration: {
      primaryPatterns: ['{subcategory} in {locality}', 'Mobile & Tech Store in {locality}', '{subcategory} {city}'],
      secondaryKeywords: ['Genuine Electronics', 'Same-Day Mobile Repair', 'Original Accessories', 'Transparent Repair Quote'],
      locationPatterns: ['{subcategory} Near {locality}', 'Tech Store in {locality}', 'Electronics Shop in {city}'],
      hinglishPhrases: ['{locality} mein mobile aur gadget shop', 'asli saman aur sahi rate', 'jaldi aur bharosemand repair'],
    },
    aiInstructions:
      'Focus on genuine sealed products or honest repair diagnosis, transparent cost before repair, careful data safety, and helpful setup advice without pushy upselling.',
    questionBank: [
      q('q-service', 'What did you visit the store for?', 'multiple', ['New Smartphone / Laptop', 'Home Appliance / Audio', 'Mobile / Gadget Repair', 'Covers, Chargers & Accessories', 'Exchange / Setup Help'], true, {
        hi: { prompt: 'आप स्टोर पर किस काम से आए थे?', options: ['नया फोन / लैपटॉप', 'होम अप्लायंस / ऑडियो', 'मोबाइल / गैजेट रिपेयर', 'कवर, चार्जर और एक्सेसरीज़', 'एक्सचेंज / सेटअप मदद'] },
        mr: { prompt: 'तुम्ही आज स्टोअरमध्ये कशासाठी आला होता?', options: ['नवीन फोन / लॅपटॉप', 'होम अप्लायन्स / ऑडिओ', 'मोबाईल / गॅजेट रिपेअर', 'कव्हर, चार्जर व ॲक्सेसरीज', 'एक्सचेंज / सेटअप मदत'] },
        hinglish: { prompt: 'Aaj aap store kis kaam se aaye the?', options: ['Naya Phone ya Laptop', 'Ghar ka Saman / Audio', 'Phone / Gadget Repair', 'Charger aur Accessories', 'Exchange / Setup Help'] },
      }),
      makeRatingQ('q-experience', 'How satisfied are you with the product/repair quality?', 'प्रोडक्ट या रिपेयर क्वालिटी से आप कितने संतुष्ट हैं?', 'प्रॉडक्ट किंवा रिपेअरच्या दर्जाबद्दल तुम्हाला कसं वाटलं?', 'Saman ya repair ka kaam kaisa laga?'),
      q('q-highlights', 'What stood out about the service?', 'multiple', ['Genuine Original Stock', 'Clear Price Before Work', 'Quick Setup / Repair', 'Honest Tech Guidance', 'Polite Counter Team'], false, {
        hi: { prompt: 'सर्विस में सबसे अच्छा क्या लगा?', options: ['असली और ओरिजिनल सामान', 'काम से पहले साफ रेट', 'तेज़ सेटअप / रिपेयर', 'ईमानदार सलाह', 'विनम्र स्टाफ'] },
        mr: { prompt: 'सर्व्हिसमध्ये तुम्हाला काय आवडलं?', options: ['ओरिजिनल आणि अस्सल सामान', 'आधीच स्पष्ट दर', 'जलद सेटअप / रिपेअर', 'प्रामाणिक तांत्रिक सल्ला', 'नम्र स्टाफ'] },
        hinglish: { prompt: 'Store mein sabse badhiya kya laga?', options: ['Original Saman', 'Kaam se Pehle Sahi Rate', 'Jaldi Repair / Setup', 'Sahi Salah', 'Accha Staff'] },
      }),
      makeBoolQ('q-return', 'Would you visit us again for tech needs?', 'क्या आप दोबारा यहाँ आना चाहेंगे?', 'तुम्ही पुन्हा या दुकानाला भेट द्याल का?', 'Kya aap agle kaam ke liye dobara yahan aayenge?'),
      q('q-comments', 'Model, issue, or helpful note? (Optional)', 'text', [], false, {
        hi: { prompt: 'कोई मॉडल या छोटा अनुभव लिखें (वैकल्पिक)', options: [], placeholder: 'जैसे: स्क्रीन रिपेयर आधे घंटे में कर दिया...' },
        mr: { prompt: 'कोणते मॉडेल किंवा अनुभव लिहायचा का? (ऐच्छिक)', options: [], placeholder: 'उदा: डेटा ट्रान्सफर नीट करून दिलं...' },
        hinglish: { prompt: 'Model ya chhota note likhein (Optional)', options: [], placeholder: 'Apna anubhav yahan likhein...' },
      }),
    ],
  },

  car_bike_automotive: {
    legacyCategory: 'Automobile Services',
    sampleBusinessName: 'Apex Auto Care & Service',
    sampleDescription: 'Complete periodic vehicle servicing, engine & brake diagnostics, AC repair, and foam detailing.',
    uiConfiguration: {
      icon: 'car',
      badgeText: 'Auto Workshop & Vehicle Care',
      nameLabel: 'Service Centre / Garage Name',
      typeLabel: 'Vehicle Specialization',
      showProductsFirst: false,
      highlightsLabel: 'Workshop Transparency & Delivery Highlights',
      highlightsPlaceholder: 'Clear upfront job-card estimate, genuine OEM parts shown, on-time vehicle handover',
    },
    servicesSchema: {
      enabled: true,
      label: 'Vehicle Services & Repair Packages',
      hint: 'Routine maintenance, mechanical repairs, washing, detailing, or alignment.',
      placeholder: 'e.g., General Car Servicing, Engine Repair, Brake Repair, AC Repair, Wheel Alignment',
      emptyState: 'Add your periodic servicing, repair, wash, and detailing offerings.',
      suggestions: [
        'General Car Servicing',
        'Engine Repair',
        'Brake Repair',
        'AC Repair',
        'Car Washing',
        'Interior Cleaning',
        'Exterior Detailing',
        'Denting and Painting',
        'Wheel Alignment',
        'Battery Replacement',
      ],
    },
    productsSchema: {
      enabled: true,
      label: 'Genuine Parts, Tyres & Care Packages',
      hint: 'Optional oils, batteries, tyres, accessories, or detailing coats stocked.',
      placeholder: 'e.g., Synthetic Engine Oil Pack, Ceramic Coat, Tubeless Tyres, Seat Covers',
      emptyState: 'Add tyres, batteries, spare kits, or accessories stocked.',
      suggestions: ['Full Synthetic Oil Service Pack', 'Ceramic Coating Package', 'Tubeless Tyre Replacement', 'Car & Bike Accessories'],
    },
    customFields: [
      { key: 'operatingHours', label: 'Workshop Hours', placeholder: 'e.g., 9:00 AM – 8:00 PM', type: 'text' },
      { key: 'vehicleFocus', label: 'Vehicle Types Serviced', placeholder: 'All Multi-Brand Cars / Bikes', type: 'select', options: ['Multi-Brand Cars', 'Two-Wheelers & Bikes', 'Car Wash & Detailing Studio', 'EV & Hybrid Ready', 'Authorized Dealership'] },
    ],
    seoConfiguration: {
      primaryPatterns: ['{subcategory} in {locality}', 'Vehicle Servicing in {locality}', '{subcategory} {city}'],
      secondaryKeywords: ['Periodic Servicing', 'AC and Brake Repair', 'Wheel Alignment', 'Foam Wash and Detailing', 'On-Time Delivery'],
      locationPatterns: ['{subcategory} Near {locality}', 'Auto Mechanic in {locality}', 'Garage in {city}'],
      hinglishPhrases: ['{locality} mein gaadi servicing', 'waqt par gaadi delivery', 'asli parts aur saaf hisaab'],
    },
    aiInstructions:
      'Highlight clear diagnostic communication before work begins, honest job-card estimates without surprise charges, smooth mechanical performance afterward, and timely vehicle delivery.',
    questionBank: [
      q('q-service', 'Which service did you get for your vehicle?', 'multiple', ['General Servicing / Oil Change', 'Engine / Brake / Mechanical Repair', 'AC Check & Cooling', 'Car / Bike Wash & Detailing', 'Tyres / Alignment / Battery'], true, {
        hi: { prompt: 'आपने गाड़ी की कौन सी सर्विस करवाई?', options: ['जनरल सर्विसिंग / ऑयल चेंज', 'इंजन / ब्रेक / रिपेयर', 'एसी जांच और कूलिंग', 'वॉशिंग और डिटेलिंग', 'टायर / अलाइनमेंट / बैटरी'] },
        mr: { prompt: 'तुम्ही वाहनासाठी कोणती सर्व्हिस घेतली?', options: ['जनरल सर्व्हिसिंग / ऑईल चेंज', 'इंजिन / ब्रेक / रिपेअर', 'एसी तपासणी', 'वॉशिंग आणि डिटेलिंग', 'टायर / अलाइनमेंट / बॅटरी'] },
        hinglish: { prompt: 'Aapne gaadi ka kaun sa kaam karwaya?', options: ['General Servicing', 'Engine / Brake Repair', 'AC Kaam', 'Wash aur Detailing', 'Tyre / Alignment / Battery'] },
      }),
      makeRatingQ('q-experience', 'How was the quality of the service?', 'सर्विस की क्वालिटी और गाड़ी की परफॉर्मेंस कैसी लगी?', 'सर्व्हिसचा दर्जा आणि गाडीची कामगिरी कशी वाटली?', 'Gaadi ka kaam aur chalne mein farak kaisa laga?'),
      q('q-highlights', 'Was your vehicle delivered cleanly and on time?', 'multiple', ['Delivered On Time', 'Clear Estimate Before Work', 'Genuine Parts Explained', 'Friendly Mechanic Communication', 'Clean Handover', 'Delivery Took Slightly Longer'], false, {
        hi: { prompt: 'गाड़ी समय पर मिली और बातचीत कैसी रही?', options: ['समय पर डिलीवरी', 'काम से पहले साफ एस्टिमेट', 'असली पार्ट्स की जानकारी', 'मैकेनिक का अच्छा व्यवहार', 'साफ-सुथरी गाड़ी मिली', 'थोड़ा ज्यादा समय लगा'] },
        mr: { prompt: 'गाडी वेळेत मिळाली का आणि संवाद कसा होता?', options: ['वेळेवर डिलिव्हरी', 'आधीच स्पष्ट अंदाजपत्रक', 'ओरिजिनल पार्ट्सची माहिती', 'मेकॅनिकचा नम्र संवाद', 'स्वच्छ गाडी दिली', 'थोडा जास्त वेळ लागला'] },
        hinglish: { prompt: 'Gaadi waqt par mili aur baat-cheet kaisi thi?', options: ['Waqt par Delivery', 'Pehle Se Sahi Rate', 'Asli Parts Bataye', 'Mechanic ka Accha Bartaav', 'Saaf Gaadi Mili', 'Thoda Zyada Waqt Laga'] },
      }),
      makeBoolQ('q-return', 'Would you bring your vehicle back here next time?', 'क्या आप अगली सर्विसिंग यहीं करवाना चाहेंगे?', 'पुढच्या सर्व्हिसिंगसाठी तुम्ही पुन्हा इथे याल का?', 'Kya aap agli servicing ke liye dobara yahan aayenge?'),
      q('q-comments', 'Any specific issue fixed or note? (Optional)', 'text', [], false, {
        hi: { prompt: 'कोई खास काम जो बहुत अच्छे से ठीक हुआ? (वैकल्पिक)', options: [], placeholder: 'जैसे: एसी कूलिंग और ब्रेक एकदम बढ़िया हो गए...' },
        mr: { prompt: 'कोणत्या कामाबद्दल विशेष सांगायचे का? (ऐच्छिक)', options: [], placeholder: 'उदा: गाडी एकदम स्मूथ चालतेय आणि वेळेत दिली...' },
        hinglish: { prompt: 'Koi khas kaam ya note likhein (Optional)', options: [], placeholder: 'Gaadi ke kaam ke baare mein likhein...' },
      }),
    ],
  },

  healthcare_clinic: {
    legacyCategory: 'Healthcare',
    sampleBusinessName: 'SmileCare Dental & Implant Clinic',
    sampleDescription: 'Gentle dental consultations, painless scaling, root canals, and sterilized clinical care.',
    uiConfiguration: {
      icon: 'stethoscope',
      badgeText: 'Healthcare & Clinical Care',
      nameLabel: 'Clinic / Lab Name',
      typeLabel: 'Medical Specialty',
      showProductsFirst: false,
      highlightsLabel: 'Patient Comfort & Hygiene Highlights',
      highlightsPlaceholder: 'Clear calm explanation, minimal wait time, sanitized equipment, attentive follow-up',
    },
    servicesSchema: {
      enabled: true,
      label: 'Clinical Consultations & Procedures',
      hint: 'Core medical, dental, physiotherapy, eye, vet, or diagnostic procedures.',
      placeholder: 'e.g., Consultation, Dental Scaling, Root Canal, Physiotherapy, Blood Test',
      emptyState: 'Add treatments, tests, or consultation types offered.',
      suggestions: ['Doctor Consultation', 'Dental Scaling & Cleaning', 'Root Canal Treatment', 'Physiotherapy Session', 'Blood Panel & Diagnostics', 'Eye Check-Up'],
    },
    productsSchema: {
      enabled: true,
      label: 'Health Packages & Care Plans',
      hint: 'Preventive checkup packages or recovery plans available at the clinic.',
      placeholder: 'e.g., Full Body Health Package, Preventive Dental Checkup, Rehab Plan',
      emptyState: 'Add preventive checkup packages or therapy plans.',
      suggestions: ['Full Body Check-Up Package', 'Preventive Oral Care Plan', 'Post-Injury Rehab Plan'],
    },
    customFields: [
      { key: 'operatingHours', label: 'Clinic / OPD Hours', placeholder: 'e.g., 9:30 AM – 8:30 PM', type: 'text' },
      { key: 'appointmentMode', label: 'Visit / Booking Mode', placeholder: 'Walk-in & Scheduled Appointments', type: 'select', options: ['Scheduled Appointments', 'Walk-In & Appointments', '24x7 Emergency & Pharmacy', 'Home Sample Collection'] },
    ],
    seoConfiguration: {
      primaryPatterns: ['{subcategory} in {locality}', 'Medical Care in {locality}', '{subcategory} {city}'],
      secondaryKeywords: ['Clear Diagnosis', 'Hygienic Clinic', 'Painless Procedure', 'Short Wait Time'],
      locationPatterns: ['{subcategory} Near {locality}', 'Doctor Care in {locality}', 'Clinic in {city}'],
      hinglishPhrases: ['{locality} mein bharosemand clinic', 'dhyan se jaanch aur samjhana', 'saaf clinic aur kam intezar'],
    },
    aiInstructions:
      'Strictly avoid fabricating clinical outcomes or cures. Focus only on patient communication clarity, gentle reassuring bedside manner, hygienic clinic environment, and appointment punctuality.',
    questionBank: [
      q('q-service', 'What type of consultation or care did you visit for?', 'multiple', ['Doctor / Specialist Consultation', 'Treatment / Procedure', 'Routine Check-Up / Follow-Up', 'Lab Test / Reports', 'Pharmacy / Care Advice'], true, {
        hi: { prompt: 'आप किस परामर्श या जांच के लिए आए थे?', options: ['डॉक्टर परामर्श', 'ट्रीटमेंट / प्रक्रिया', 'रूटीन चेकअप / फॉलो-अप', 'लैब टेस्ट / रिपोर्ट्स', 'फार्मेसी / दवा'] },
        mr: { prompt: 'तुम्ही कोणत्या तपासणी किंवा उपचारासाठी आला होता?', options: ['डॉक्टर सल्ला', 'उपचार / प्रक्रिया', 'नियमित तपासणी', 'लॅब टेस्ट / रिपोर्ट्स', 'फार्मेसी / औषधे'] },
        hinglish: { prompt: 'Aaj aap kis jaanch ya ilaaj ke liye aaye the?', options: ['Doctor Salah', 'Treatment / Upchar', 'Routine Checkup', 'Test aur Report', 'Dawai / Pharmacy'] },
      }),
      makeRatingQ('q-experience', 'How was your overall care & comfort experience?', 'पूरा अनुभव और देखभाल कैसी लगी?', 'एकूण उपचार आणि काळजी कशी वाटली?', 'Ilaaj aur dekhbhal ka anubhav kaisa rha?'),
      q('q-highlights', 'How were the appointment timing, cleanliness & explanations?', 'multiple', ['Explained Clearly Without Rushing', 'Gentle & Reassuring Care', 'Clean & Hygienic Clinic', 'Minimal Wait Time', 'Helpful Reception Staff', 'Wait Was Slightly Long'], false, {
        hi: { prompt: 'समय, सफाई और डॉक्टर की समझाने की शैली कैसी रही?', options: ['बिना जल्दी किए अच्छे से समझाया', 'हल्का और आरामदायक इलाज', 'साफ-सुथरा क्लिनिक', 'कम इंतजार समय', 'मददगार रिसेप्शन स्टाफ', 'थोड़ा इंतजार करना पड़ा'] },
        mr: { prompt: 'वेळ, स्वच्छता आणि डॉक्टरचे समजावणे कसे होते?', options: ['शांतपणे नीट समजावून सांगितले', 'काळजीपूर्वक आणि सौम्य उपचार', 'स्वच्छ क्लिनिक', 'कमी प्रतीक्षा वेळ', 'मदतगार रिसेप्शन', 'थोडा वेळ थांबावे लागले'] },
        hinglish: { prompt: 'Doctor ka samjhana, safai aur waqt kaisa rha?', options: ['Aaram Se Samjhaya', 'Bina Dard ke Kaam', 'Saaf Clinic', 'Kam Intezaar', 'Madadgaar Staff', 'Thoda Zyada Intezaar'] },
      }),
      makeBoolQ('q-return', 'Would you recommend this clinic to family for routine care?', 'क्या आप परिवार को यहाँ आने की सलाह देंगे?', 'तुम्ही कुटुंबाला इथे येण्याचा सल्ला द्याल का?', 'Kya aap parivar ko yahan aane ki salah denge?'),
      q('q-comments', 'Anything about the doctor or clinic staff you noticed? (Optional)', 'text', [], false, {
        hi: { prompt: 'डॉक्टर या स्टाफ के बारे में कोई बात लिखें (वैकल्पिक)', options: [], placeholder: 'जैसे: हर स्टेप आराम से समझाया...' },
        mr: { prompt: 'डॉक्टर किंवा स्टाफबद्दल काही सांगायचे का? (ऐच्छिक)', options: [], placeholder: 'उदा: तपासणी अत्यंत काळजीपूर्वक केली...' },
        hinglish: { prompt: 'Doctor ya staff ke baare mein kuch likhein (Optional)', options: [], placeholder: 'Apne shabdon mein likhein...' },
      }),
    ],
  },

  fitness_gym: {
    legacyCategory: 'Gyms',
    sampleBusinessName: 'IronForge Fitness Studio',
    sampleDescription: 'Modern strength machines, functional turf, certified personal trainers, and guided nutrition.',
    uiConfiguration: {
      icon: 'dumbbell',
      badgeText: 'Gym & Fitness Coaching',
      nameLabel: 'Gym / Studio Name',
      typeLabel: 'Training Focus',
      showProductsFirst: false,
      highlightsLabel: 'Floor Equipment & Coaching Highlights',
      highlightsPlaceholder: 'Well-maintained strength racks, spotless locker rooms, attentive trainers checking form',
    },
    servicesSchema: {
      enabled: true,
      label: 'Workouts, Training & Coaching Services',
      hint: 'Personal training, cardio, strength, yoga, zumba, or nutrition counseling.',
      placeholder: 'e.g., Personal Training, Weight Training, Cardio Training, Zumba, Yoga',
      emptyState: 'Add your workout formats and trainer programs.',
      suggestions: [
        'Personal Training',
        'Weight Training',
        'Cardio Training',
        'Strength Training',
        'Group Fitness',
        'Zumba',
        'Yoga',
        'CrossFit',
        'Nutrition Guidance',
      ],
    },
    productsSchema: {
      enabled: true,
      label: 'Membership Plans & Transformation Packs',
      hint: 'Quarterly, annual, or personal transformation coaching plans.',
      placeholder: 'e.g., Quarterly Membership, 90-Day Transformation Plan, Diet Plan',
      emptyState: 'Add optional membership or transformation plans.',
      suggestions: ['Monthly Unlimited Access', 'Annual Transformation Plan', 'Personal Training 12-Session Pack', 'Custom Diet Consultation'],
    },
    customFields: [
      { key: 'operatingHours', label: 'Gym Timings', placeholder: 'e.g., 5:30 AM – 10:30 PM', type: 'text' },
      { key: 'trainingFocus', label: 'Facility Type', placeholder: 'Strength, Cardio & Functional', type: 'select', options: ['Full Strength & Cardio Gym', 'Personal Training Studio', 'Yoga / Meditation Studio', 'Zumba & Group Fitness'] },
    ],
    seoConfiguration: {
      primaryPatterns: ['{subcategory} in {locality}', 'Fitness and Training in {locality}', '{subcategory} {city}'],
      secondaryKeywords: ['Personal Training', 'Strength Equipment', 'Weight Training', 'Yoga and Zumba', 'Clean Locker Rooms'],
      locationPatterns: ['{subcategory} Near {locality}', 'Workout Centre in {locality}', 'Fitness Studio in {city}'],
      hinglishPhrases: ['{locality} mein gym aur kasrat jagah', 'madadgaar trainer aur saaf gym', 'acche machines aur fitness mahaul'],
    },
    aiInstructions:
      'Emphasize well-maintained clean equipment, supportive trainers correcting posture/form, motivating non-intimidating atmosphere, and ventilation/hygiene.',
    questionBank: [
      q('q-service', 'Which workout or training session did you attend?', 'multiple', ['Weight & Strength Training', 'Cardio / CrossFit', 'Personal Training Session', 'Group Class / Zumba / Yoga', 'Trial / Facility Tour'], true, {
        hi: { prompt: 'आपने कौन सा वर्कआउट या ट्रेनिंग सेशन किया?', options: ['वेट और स्ट्रेंथ ट्रेनिंग', 'कार्डियो / क्रॉसफिट', 'पर्सनल ट्रेनिंग', 'ग्रुप क्लास / जुम्बा / योग', 'ट्रायल / विजिट'] },
        mr: { prompt: 'तुम्ही कोणतं वर्कआउट किंवा ट्रेनिंग सेशन केलं?', options: ['वेट आणि स्ट्रेंथ ट्रेनिंग', 'कार्डिओ / क्रॉसफिट', 'पर्सनल ट्रेनिंग', 'ग्रुप क्लास / झुंबा / योग', 'ट्रायल व्हिजिट'] },
        hinglish: { prompt: 'Aapne kaun sa workout ya training ki?', options: ['Weight aur Strength', 'Cardio / CrossFit', 'Personal Training', 'Group Class / Yoga / Zumba', 'Trial Visit'] },
      }),
      makeRatingQ('q-experience', 'How was your overall workout experience?', 'आपका पूरा वर्कआउट अनुभव कैसा रहा?', 'तुमचा एकूण वर्कआउटचा अनुभव कसा होता?', 'Aaj ka workout anubhav kaisa rha?'),
      q('q-highlights', 'How were the gym equipment, trainers & cleanliness?', 'multiple', ['Clean & Well-Kept Equipment', 'Helpful Trainers Checking Form', 'Motivating Atmosphere', 'Clean Locker & Floor', 'Spacious During Peak Hours', 'Crowded at Peak Hour'], false, {
        hi: { prompt: 'मशीनें, ट्रेनर्स और साफ-सफाई कैसी लगी?', options: ['साफ और बढ़िया मशीनें', 'मददगार ट्रेनर्स', 'बढ़िया मोटिवेशन वाला माहौल', 'साफ लॉकर और फ्लोर', 'अच्छी जगह', 'पीक टाइम पर थोड़ी भीड़'] },
        mr: { prompt: 'मशीन्स, ट्रेनर्स आणि स्वच्छता कशी होती?', options: ['स्वच्छ व सुस्थितीतील उपकरणे', 'मदतगार ट्रेनर्स', 'उत्साही वातावरण', 'स्वच्छ लॉकर व फ्लोअर', 'भरपूर जागा', 'गर्दीच्या वेळी थोडी गर्दी'] },
        hinglish: { prompt: 'Machines, trainers aur safai kaisi lagi?', options: ['Saaf aur Acchi Machines', 'Madadgaar Trainers', 'Mast Mahol', 'Saaf Floor aur Locker', 'Khuli Jagah', 'Shaam ko Bheed Thi'] },
      }),
      makeBoolQ('q-return', 'Would you recommend this fitness space to workout partners?', 'क्या आप दोस्तों को यहाँ जॉइन करने की सलाह देंगे?', 'तुम्ही मित्रांना इथे येण्याचा सल्ला द्याल का?', 'Kya aap doston ko yahan workout ki salah denge?'),
      q('q-comments', 'Anything helpful about your trainer or equipment? (Optional)', 'text', [], false, {
        hi: { prompt: 'ट्रेनर या इक्विपमेंट के बारे में कुछ लिखें (वैकल्पिक)', options: [], placeholder: 'जैसे: ट्रेनर ने फॉर्म सुधारने में बहुत मदद की...' },
        mr: { prompt: 'ट्रेनर किंवा सुविधांबद्दल काही सांगायचे का? (ऐच्छिक)', options: [], placeholder: 'उदा: ट्रेनर्स खूप मदत करतात...' },
        hinglish: { prompt: 'Trainer ya gym ke baare mein kuch likhein (Optional)', options: [], placeholder: 'Apna anubhav yahan likhein...' },
      }),
    ],
  },

  home_professional: {
    legacyCategory: 'Other Businesses',
    sampleBusinessName: 'urbanCraft Interior & Repair',
    sampleDescription: 'Verified home technicians, AC & appliance repair, deep cleaning, interiors, and transparent quotes.',
    uiConfiguration: {
      icon: 'wrench',
      badgeText: 'Home & Professional Services',
      nameLabel: 'Business / Agency Name',
      typeLabel: 'Service Specialization',
      showProductsFirst: false,
      highlightsLabel: 'Workmanship & Punctuality Highlights',
      highlightsPlaceholder: 'Punctual technician arrival, neat work area cleanup, clear upfront rate card, warranty support',
    },
    servicesSchema: {
      enabled: true,
      label: 'Core Services & Visits Offered',
      hint: 'Inspections, repairs, installations, design consultations, or maintenance packages.',
      placeholder: 'e.g., AC Repair & Gas Refill, Deep Home Cleaning, Plumbing Fix, Interior Consultation',
      emptyState: 'Add the exact home or professional services you deliver.',
      suggestions: ['Inspection & Diagnosis', 'Repair & Maintenance', 'Installation Setup', 'Annual Care Plan', 'Consultation & Design'],
    },
    productsSchema: {
      enabled: true,
      label: 'Packages, Materials & Plans',
      hint: 'Optional AMC plans, genuine spare kits, or project packages.',
      placeholder: 'e.g., 1-BHK Deep Clean Package, Yearly AC AMC Plan',
      emptyState: 'Add optional service packages or AMC plans.',
      suggestions: ['Annual Maintenance Plan (AMC)', 'Complete Home Inspection Pack', 'Genuine Spare Replacement Kit'],
    },
    customFields: [
      { key: 'operatingHours', label: 'Working Hours', placeholder: 'e.g., 8:00 AM – 8:00 PM', type: 'text' },
      { key: 'serviceArea', label: 'Service Coverage', placeholder: 'Home Visits Across Locality & Nearby Areas', type: 'text' },
    ],
    seoConfiguration: {
      primaryPatterns: ['{subcategory} in {locality}', 'Reliable {subcategory} Near {locality}', '{subcategory} {city}'],
      secondaryKeywords: ['Punctual Visit', 'Clear Upfront Estimate', 'Neat Workmanship', 'Trusted Home Service'],
      locationPatterns: ['{subcategory} Near Me', 'Home Services in {locality}', '{subcategory} in {city}'],
      hinglishPhrases: ['{locality} mein bharosemand kaam', 'waqt par aakar saaf kaam', 'sahi daam mein home service'],
    },
    aiInstructions:
      'Focus on punctuality, polite technician/consultant behaviour, explaining the problem & cost upfront before starting work, neat cleanup after finishing, and reliability.',
    questionBank: [
      q('q-service', 'Which service did you book or use?', 'multiple', ['Consultation / Inspection', 'Repair / Maintenance Work', 'Fresh Installation / Setup', 'Cleaning / Pest Control', 'Design / Project Planning'], true, {
        hi: { prompt: 'आपने कौन सी सर्विस बुक की थी?', options: ['कंसल्टेशन / जांच', 'रिपेयर / मेंटेनेंस', 'नया इंस्टॉलेशन', 'सफाई / पेस्ट कंट्रोल', 'डिज़ाइन / प्रोजेक्ट प्लानिंग'] },
        mr: { prompt: 'तुम्ही कोणती सर्व्हिस घेतली?', options: ['तपासणी / सल्ला', 'रिपेअर / दुरुस्ती', 'नवीन इन्स्टॉलेशन', 'सफाई / पेस्ट कंट्रोल', 'डिझाइन / प्रोजेक्ट काम'] },
        hinglish: { prompt: 'Aapne kaun sa kaam karwaya?', options: ['Jaanch / Salah', 'Repair ka Kaam', 'Naya Setup', 'Safai / Pest Control', 'Design / Project'] },
      }),
      makeRatingQ('q-experience', 'How satisfied are you with the work quality?', 'काम की क्वालिटी और फिनिश से आप कितने खुश हैं?', 'कामाच्या दर्जाबाबत तुम्हाला कसं वाटलं?', 'Kaam ki quality aur nateeja kaisa rha?'),
      q('q-highlights', 'What stood out about the team?', 'multiple', ['Arrived On Time', 'Clear Rate Before Starting', 'Neat Work Without Mess', 'Polite & Knowledgeable', 'Problem Fixed Properly', 'Took Longer Than Expected'], false, {
        hi: { prompt: 'टीम के काम में क्या सबसे अच्छा लगा?', options: ['समय पर पहुंचे', 'पहले से साफ रेट बताया', 'साफ-सुथरा काम किया', 'विनम्र और जानकार स्टाफ', 'समस्या सही से ठीक हुई', 'थोड़ा ज्यादा समय लगा'] },
        mr: { prompt: 'टीमच्या कामात तुम्हाला काय आवडलं?', options: ['वेळेवर आले', 'आधीच स्पष्ट दर सांगितले', 'पसारा न करता नीट काम', 'नम्र आणि अनुभवी', 'समस्या नीट सुटली', 'अपेक्षेपेक्षा जास्त वेळ लागला'] },
        hinglish: { prompt: 'Team ke kaam mein sabse accha kya laga?', options: ['Waqt Par Aaye', 'Pehle Se Sahi Rate', 'Saaf Suthra Kaam', 'Anubhavi aur Vinamra', 'Dikkat Puri Theek Hui', 'Thoda Zyada Waqt Laga'] },
      }),
      makeBoolQ('q-return', 'Would you call or book them again?', 'क्या आप अगली बार फिर इनकी सेवा लेंगे?', 'तुम्ही पुढेही यांची सर्व्हिस घ्याल का?', 'Kya aap agli baar bhi inhe bulayenge?'),
      q('q-comments', 'Anything helpful to share about the work? (Optional)', 'text', [], false, {
        hi: { prompt: 'काम के बारे में कोई खास बात लिखें (वैकल्पिक)', options: [], placeholder: 'जैसे: समय पर आकर साफ काम कर दिया...' },
        mr: { prompt: 'कामाबद्दल काही अनुभव सांगायचा का? (ऐच्छिक)', options: [], placeholder: 'उदा: काम वेळेत आणि स्वच्छ झालं...' },
        hinglish: { prompt: 'Kaam ke baare mein kuch likhein (Optional)', options: [], placeholder: 'Apne shabdon mein likhein...' },
      }),
    ],
  },

  education_coaching: {
    legacyCategory: 'Other Businesses',
    sampleBusinessName: 'BrightMinds Academy',
    sampleDescription: 'Concept-focused classroom coaching, small doubt-clearing batches, and regular parent updates.',
    uiConfiguration: {
      icon: 'graduation-cap',
      badgeText: 'Education, Classes & Training',
      nameLabel: 'Institute / Academy Name',
      typeLabel: 'Academic / Skill Focus',
      showProductsFirst: false,
      highlightsLabel: 'Teaching & Environment Highlights',
      highlightsPlaceholder: 'Personal doubt-solving attention, structured notes, supportive faculty, safe calm classrooms',
    },
    servicesSchema: {
      enabled: true,
      label: 'Courses, Batches & Training Programs',
      hint: 'Classroom batches, one-on-one mentoring, workshops, or test series.',
      placeholder: 'e.g., Foundation Batch, Full-Stack Coding, Spoken English, Classical Dance',
      emptyState: 'Add courses, classes, or training programs offered.',
      suggestions: ['Concept Foundation Batch', 'Personal Doubt Clearing', 'Weekly Mock Tests & Feedback', 'Hands-On Practical Labs', 'Parent Progress Updates'],
    },
    productsSchema: {
      enabled: true,
      label: 'Study Materials & Course Tracks',
      hint: 'Optional workbooks, certification tracks, or practice kits.',
      placeholder: 'e.g., Printed Study Modules, Online Test Portal, Certification Track',
      emptyState: 'Add study kits, tracks, or modules included.',
      suggestions: ['Printed Practice Modules', 'Certification Course Track', 'Beginner-to-Pro Workshop'],
    },
    customFields: [
      { key: 'operatingHours', label: 'Batch Timings', placeholder: 'e.g., 7:30 AM – 8:30 PM', type: 'text' },
      { key: 'ageOrLevel', label: 'Student Age / Level', placeholder: 'School, College & Working Learners', type: 'text' },
    ],
    seoConfiguration: {
      primaryPatterns: ['{subcategory} in {locality}', 'Classes and Training in {locality}', '{subcategory} {city}'],
      secondaryKeywords: ['Experienced Faculty', 'Small Batch Attention', 'Concept Clarity', 'Doubt Solving Sessions'],
      locationPatterns: ['{subcategory} Near {locality}', 'Academy in {locality}', 'Training Institute in {city}'],
      hinglishPhrases: ['{locality} mein padhai aur coaching', 'concept clarity aur doubt solving', 'samajhdaar teachers aur accha mahaul'],
    },
    aiInstructions:
      'Focus on faculty patience, clear concept explanations, supportive non-pressurized learning environment, safe/clean classrooms, and consistent progress guidance.',
    questionBank: [
      q('q-service', 'Which program or batch did you / your child join?', 'multiple', ['Academic / Coaching Classes', 'Coding / Computer Course', 'Language / Skill Workshop', 'Dance / Music / Art Class', 'Preschool / Daycare Care'], true, {
        hi: { prompt: 'आपने या बच्चे ने कौन सा बैच ज्वाइन किया?', options: ['अकादमिक / कोचिंग क्लास', 'कोडिंग / कंप्यूटर कोर्स', 'लैंग्वेज / स्किल वर्कशॉप', 'डांस / म्यूज़िक / आर्ट क्लास', 'प्रीस्कूल / डेकेयर'] },
        mr: { prompt: 'तुम्ही किंवा मुलांनी कोणता क्लास जॉईन केला?', options: ['अकादमिक / कोचिंग क्लास', 'कोडिंग / कॉम्प्युटर कोर्स', 'लँग्वेज / स्किल वर्कशॉप', 'डान्स / संगीत / आर्ट क्लास', 'प्रीस्कूल / डेकेअर'] },
        hinglish: { prompt: 'Aapne kaun sa batch ya class join kiya?', options: ['School / Coaching Class', 'Coding / Computer Course', 'Language / Skill Class', 'Dance / Music / Art', 'Preschool / Daycare'] },
      }),
      makeRatingQ('q-experience', 'How was the teaching quality & learning vibe?', 'पढ़ाने का तरीका और माहौल कैसा लगा?', 'शिकवण्याची पद्धत आणि वातावरण कसं वाटलं?', 'Padhane ka tareeka aur mahaul kaisa laga?'),
      q('q-highlights', 'What stood out about the faculty & institute?', 'multiple', ['Patient Concept Clarity', 'Personal Doubt Attention', 'Warm Supportive Teachers', 'Safe Clean Classrooms', 'Regular Progress Updates', 'Batch Felt Slightly Crowded'], false, {
        hi: { prompt: 'टीचर्स और इंस्टिट्यूट की कौन सी बात अच्छी लगी?', options: ['आसानी से कॉन्सेप्ट समझाना', 'डाउट क्लियरिंग पर ध्यान', 'सपोर्टिव टीचर्स', 'साफ और सुरक्षित क्लासरूम', 'नियमित प्रोग्रेस अपडेट', 'बैच थोड़ा भरा था'] },
        mr: { prompt: 'शिक्षक आणि संस्थेची कोणती गोष्ट आवडली?', options: ['सोप्या भाषेत संकल्पना स्पष्ट', 'शंका निरसनावर लक्ष', 'मदतगार शिक्षक', 'स्वच्छ व सुरक्षित वर्ग', 'नियमित प्रगती माहिती', 'बॅच थोडी मोठी होती'] },
        hinglish: { prompt: 'Teachers aur class mein sabse accha kya laga?', options: ['Aasani Se Samjhaya', 'Doubt Clear Kiye', 'Accha Guidance', 'Saaf aur Surakshit Class', 'Regular Update', 'Batch Thoda Bada Tha'] },
      }),
      makeBoolQ('q-return', 'Would you recommend this institute to other parents or learners?', 'क्या आप दूसरों को यहाँ जुड़ने की सलाह देंगे?', 'तुम्ही इतरांना या क्लासचा सल्ला द्याल का?', 'Kya aap doosron ko yahan judne ki salah denge?'),
      q('q-comments', 'Any helpful detail about teaching or faculty? (Optional)', 'text', [], false, {
        hi: { prompt: 'टीचिंग या स्टाफ के बारे में कोई बात लिखें (वैकल्पिक)', options: [], placeholder: 'जैसे: हर डाउट आराम से समझाया जाता है...' },
        mr: { prompt: 'शिक्षण किंवा शिक्षकांबद्दल काही लिहा (ऐच्छिक)', options: [], placeholder: 'उदा: मुले आवडीने क्लासला जातात...' },
        hinglish: { prompt: 'Padhai ya teachers ke baare mein kuch likhein (Optional)', options: [], placeholder: 'Apna anubhav yahan likhein...' },
      }),
    ],
  },

  hotels_stays: {
    legacyCategory: 'Hotels',
    sampleBusinessName: 'Olive Grove Residency',
    sampleDescription: 'Spotless AC rooms, smooth check-in, warm 24/7 front desk, and homely morning breakfast.',
    uiConfiguration: {
      icon: 'bed-double',
      badgeText: 'Hotels & Guest Stays',
      nameLabel: 'Property / Hotel Name',
      typeLabel: 'Accommodation Type',
      showProductsFirst: false,
      highlightsLabel: 'Cleanliness & Hospitality Highlights',
      highlightsPlaceholder: 'Fresh crisp linen, quiet restful sleep, quick check-in, homely breakfast spread',
    },
    servicesSchema: {
      enabled: true,
      label: 'Stay & Guest Hospitality Services',
      hint: 'Check-in desk, housekeeping, room service, Wi-Fi, and breakfast dining.',
      placeholder: 'e.g., 24/7 Front Desk, Housekeeping, Breakfast Buffet, Room Service',
      emptyState: 'Add guest check-in, dining, and property services.',
      suggestions: ['Smooth Check-In', 'Daily Housekeeping', 'Complimentary Breakfast', 'Room Service', 'Airport / Station Pickup'],
    },
    productsSchema: {
      enabled: true,
      label: 'Room Categories & Stay Packages',
      hint: 'Room tiers or family/weekend stay packages.',
      placeholder: 'e.g., Deluxe AC Room, Family Suite, Long-Stay Studio',
      emptyState: 'Add room types or stay packages offered.',
      suggestions: ['Deluxe AC Room', 'Executive Room', 'Family Suite', 'PG / Monthly Sharing Room'],
    },
    customFields: [
      { key: 'checkInOut', label: 'Check-In / Check-Out', placeholder: 'e.g., 12:00 PM In · 11:00 AM Out', type: 'text' },
      { key: 'propertyStyle', label: 'Stay Category', placeholder: 'Hotel / Homestay / PG', type: 'select', options: ['Family & Business Hotel', 'Boutique / Resort Stay', 'Guest House / Homestay', 'Hostel / PG Accommodation'] },
    ],
    seoConfiguration: {
      primaryPatterns: ['{subcategory} in {locality}', 'Clean Comfortable Stay in {locality}', '{subcategory} {city}'],
      secondaryKeywords: ['Clean Linen & Rooms', 'Smooth Check-In', 'Helpful Front Desk', 'Family Stay'],
      locationPatterns: ['{subcategory} Near {locality}', 'Stay Near {locality}', 'Hotel in {city}'],
      hinglishPhrases: ['{locality} mein saaf hotel aur kamra', 'aaramdayak thikana aur nashta', 'parivar ke rehne ki acchi jagah'],
    },
    aiInstructions:
      'Focus on room & bathroom cleanliness, fresh bedding, quiet sleep quality, warm front-desk check-in, and helpful housekeeping without inventing resort amenities not confirmed by the guest.',
    questionBank: [
      q('q-service', 'Which part of your stay stood out?', 'multiple', ['Room & Bed Comfort', 'Check-In & Reception', 'Housekeeping & Hygiene', 'Food & Breakfast', 'Wi-Fi & Amenities'], true, {
        hi: { prompt: 'आपके स्टे के दौरान क्या सबसे अच्छा रहा?', options: ['कमरा और आराम', 'चेक-इन और रिसेप्शन', 'साफ-सफाई और हाउसकीपिंग', 'खाना और नाश्ता', 'वाईफाई और सुविधाएं'] },
        mr: { prompt: 'तुमच्या मुक्कामादरम्यान काय सर्वात जास्त आवडलं?', options: ['रूम आणि आराम', 'चेक-इन आणि रिसेप्शन', 'स्वच्छता व हाऊसकीपिंग', 'जेवण आणि नाश्ता', 'वायफाय व सोयी'] },
        hinglish: { prompt: 'Aapke stay mein kaun si baat sabse acchi rahi?', options: ['Kamra aur Aaram', 'Aasan Reception Madad', 'Safai aur Dekhbhal', 'Khana aur Nashta', 'Wifi aur Suvidha'] },
      }),
      makeRatingQ('q-experience', 'How was your overall stay experience?', 'आपका पूरा ठहरने का अनुभव कैसा रहा?', 'तुमचा एकूण राहण्याचा अनुभव कसा होता?', 'Poore stay ka anubhav kaisa rha?'),
      q('q-highlights', 'What stood out about hospitality & cleanliness?', 'multiple', ['Spotless Linen & Bathroom', 'Warm Helpful Reception', 'Peaceful Restful Night', 'Convenient Location', 'Good Morning Breakfast', 'Minor Room Maintenance Issue'], false, {
        hi: { prompt: 'साफ-सफाई और मेहमाननवाजी कैसी लगी?', options: ['साफ चादर और बाथरूम', 'मिलनसार रिसेप्शन', 'शांत और आरामदायक नींद', 'अच्छी लोकेशन', 'बढ़िया सुबह का नाश्ता', 'थोड़ी मेंटेनेंस की जरूरत'] },
        mr: { prompt: 'स्वच्छता आणि आतिथ्य कसं वाटलं?', options: ['स्वच्छ चादरी आणि बाथरूम', 'मदतगार रिसेप्शन', 'शांत झोप आणि वातावरण', 'सोयीची लोकेशन', 'छान सकाळचा नाश्ता', 'थोडी देखभाल आवश्यक'] },
        hinglish: { prompt: 'Safai aur dekhbhal kaisi lagi?', options: ['Saaf Kamra aur Chadar', 'Madadgaar Log', 'Shaant Neend', 'Sahi Jagah', 'Accha Nashta', 'Thoda Sudhaar Chahiye'] },
      }),
      makeBoolQ('q-return', 'Would you stay here again on your next trip?', 'क्या आप अगली बार फिर यहीं रुकना चाहेंगे?', 'पुढच्या ट्रिपला तुम्ही पुन्हा इथे राहताल का?', 'Kya aap agli baar bhi yahin rukna chahenge?'),
      q('q-comments', 'Anything memorable about your room or hospitality? (Optional)', 'text', [], false, {
        hi: { prompt: 'कमरे या स्टाफ के बारे में कुछ लिखें (वैकल्पिक)', options: [], placeholder: 'जैसे: कमरा एकदम साफ और शांत था...' },
        mr: { prompt: 'रूम किंवा स्टाफबद्दल काही सांगायचे का? (ऐच्छिक)', options: [], placeholder: 'उदा: सर्व्हिस खूप आपुलकीची होती...' },
        hinglish: { prompt: 'Kamre ya mahaul ke baare mein likhein (Optional)', options: [], placeholder: 'Apne shabdon mein likhein...' },
      }),
    ],
  },

  events_entertainment: {
    legacyCategory: 'Other Businesses',
    sampleBusinessName: 'Lumiere Candid Studio & Events',
    sampleDescription: 'Candid wedding photography, pre-wedding films, banquet décor, and joyful celebration coordination.',
    uiConfiguration: {
      icon: 'camera',
      badgeText: 'Events, Studios & Venues',
      nameLabel: 'Studio / Venue Name',
      typeLabel: 'Event Specialization',
      showProductsFirst: false,
      highlightsLabel: 'Coordination & Creative Highlights',
      highlightsPlaceholder: 'Punctual crew, natural candid shots, seamless banquet flow, vibrant lighting & sound',
    },
    servicesSchema: {
      enabled: true,
      label: 'Event, Venue & Production Services',
      hint: 'Wedding planning, candid photography, banquet catering, DJ sound, or gaming sessions.',
      placeholder: 'e.g., Candid Photography, Wedding Planning, Banquet Setup, DJ Sound & Lighting',
      emptyState: 'Add your event, studio, hall, or entertainment offerings.',
      suggestions: ['Candid Photography & Films', 'End-to-End Event Coordination', 'Stage Decor & Lighting', 'DJ & Sound Setup', 'Guest Catering & Hosting'],
    },
    productsSchema: {
      enabled: true,
      label: 'Packages, Albums & Pass Tiers',
      hint: 'Wedding packages, photo albums, party packages, or arcade passes.',
      placeholder: 'e.g., Full Wedding Photo+Video Package, Birthday Hall Package',
      emptyState: 'Add standard celebration or studio packages.',
      suggestions: ['Wedding Celebration Package', 'Pre-Wedding Film + Album', 'Birthday Party Hall Pack', 'Weekend Fun Pass'],
    },
    customFields: [
      { key: 'operatingHours', label: 'Hours / Booking Window', placeholder: 'e.g., 10:00 AM – 10:00 PM', type: 'text' },
      { key: 'eventCapacity', label: 'Capacity / Team Size', placeholder: 'e.g., Up to 350 Guests / 4-Member Crew', type: 'text' },
    ],
    seoConfiguration: {
      primaryPatterns: ['{subcategory} in {locality}', 'Wedding and Events in {locality}', '{subcategory} {city}'],
      secondaryKeywords: ['Candid Photography', 'Event Coordination', 'Spacious Party Venue', 'Timely Photo Delivery'],
      locationPatterns: ['{subcategory} Near {locality}', 'Celebration Venue in {locality}', 'Event Studio in {city}'],
      hinglishPhrases: ['{locality} mein shaadi aur party ka kaam', 'badiya photos aur timing', 'saaf banquet aur mahaul'],
    },
    aiInstructions:
      'Capture joyful milestone emotions cleanly: crew patience with families, creative shots/ambience, smooth timeline without stress, and on-time album/venue delivery.',
    questionBank: [
      q('q-service', 'What occasion or activity brought you here?', 'multiple', ['Wedding / Pre-Wedding Event', 'Birthday / Family Party', 'Photo / Video Shoot', 'Corporate / Group Event', 'Gaming / Weekend Hangout'], true, {
        hi: { prompt: 'आप किस इवेंट या एक्टिविटी के लिए आए थे?', options: ['शादी / प्री-वेडिंग', 'बर्थडे / फैमिली पार्टी', 'फोटो / वीडियो शूट', 'कॉर्पोरेट इवेंट', 'गेमिंग / वीकेंड हैंगआउट'] },
        mr: { prompt: 'तुम्ही कोणत्या कार्यक्रमासाठी किंवा भेटीसाठी आला होता?', options: ['लग्न / प्री-वेडिंग', 'वाढदिवस / कौटुंबिक पार्टी', 'फोटो / व्हिडिओ शूट', 'कॉर्पोरेट इव्हेंट', 'गेमिंग / वीकेंड'] },
        hinglish: { prompt: 'Aaj aap kis function ya kaam se aaye the?', options: ['Shaadi / Pre-Wedding', 'Birthday / Family Party', 'Photo / Video Shoot', 'Group Event', 'Weekend Masti'] },
      }),
      makeRatingQ('q-experience', 'How happy were you with the coordination & output?', 'टीम के तालमेल और नतीजे से आप कितने खुश रहे?', 'नियोजन आणि निकालाबद्दल तुम्हाला कसं वाटलं?', 'Taiyari aur nateeja kaisa rha?'),
      q('q-highlights', 'What stood out about the team or venue?', 'multiple', ['Patient & Friendly Team', 'Smooth Timely Execution', 'Creative Quality & Vibe', 'Clean Spacious Setup', 'Great With Guests & Kids', 'Minor Delay in Delivery'], false, {
        hi: { prompt: 'टीम या वेन्यू में सबसे बढ़िया क्या लगा?', options: ['धैर्यवान और मिलनसार टीम', 'समय पर बेहतरीन इंतज़ाम', 'क्रिएटिव क्वालिटी', 'साफ और खुला वेन्यू', 'मेहमानों का अच्छा ध्यान', 'डिलीवरी में थोड़ी देरी'] },
        mr: { prompt: 'टीम किंवा जागेत तुम्हाला काय आवडलं?', options: ['संयमी आणि मनमिळाऊ टीम', 'वेळेवर आणि नीट नियोजन', 'क्रिएटिव्ह दर्जा', 'स्वच्छ व मोकळी जागा', 'पाहुण्यांची उत्तम सोय', 'थोडा उशीर झाला'] },
        hinglish: { prompt: 'Team ya jagah mein sabse badiya kya laga?', options: ['Pyar se Samjhaya', 'Waqt Par Kaam', 'Kadak Quality', 'Saaf Khuli Jagah', 'Mehmano ka Khayal', 'Thoda Intezaar'] },
      }),
      makeBoolQ('q-return', 'Would you book again for future celebrations?', 'क्या आप आगे के फंक्शन के लिए फिर बुकिंग करेंगे?', 'पुढच्या कार्यक्रमासाठी तुम्ही पुन्हा बुक कराल का?', 'Kya aap agle function ke liye dobara book karenge?'),
      q('q-comments', 'Share any special moment or note (Optional)', 'text', [], false, {
        hi: { prompt: 'कोई खास पल या अनुभव लिखें (वैकल्पिक)', options: [], placeholder: 'जैसे: टीम ने हर मोमेंट बहुत अच्छे से संभाला...' },
        mr: { prompt: 'काही खास क्षण किंवा अनुभव लिहा (ऐच्छिक)', options: [], placeholder: 'उदा: फोटो आणि डेकोरेशन खूप आवडलं...' },
        hinglish: { prompt: 'Koi khas baat share karein (Optional)', options: [], placeholder: 'Apne shabdon mein likhein...' },
      }),
    ],
  },

  travel_lifestyle: {
    legacyCategory: 'Other Businesses',
    sampleBusinessName: 'Horizon Travels & Lifestyle Care',
    sampleDescription: 'Custom family holiday packages, smooth bookings, quick courier/print turnaround, and loving pet care.',
    uiConfiguration: {
      icon: 'compass',
      badgeText: 'Travel, Courier, Gifting & Pet Care',
      nameLabel: 'Business Name',
      typeLabel: 'Service Line',
      showProductsFirst: false,
      highlightsLabel: 'Care & Reliability Highlights',
      highlightsPlaceholder: 'Prompt updates, careful handling, curated options, warm caring staff',
    },
    servicesSchema: {
      enabled: true,
      label: 'Travel, Delivery & Care Services',
      hint: 'Trip planning, ticket booking, parcel dispatch, custom printing, bouquet crafting, or pet grooming.',
      placeholder: 'e.g., Custom Holiday Planning, Express Parcel Delivery, Full Pet Grooming Bath & Trim',
      emptyState: 'Add core services your customers book.',
      suggestions: ['Custom Planning & Guidance', 'Fast Express Turnaround', 'Gentle Careful Handling', 'Custom Personalization'],
    },
    productsSchema: {
      enabled: true,
      label: 'Packages, Hampers & Supplies',
      hint: 'Optional holiday packages, gift hampers, floral arrangements, or pet food.',
      placeholder: 'e.g., Goa 3N/4D Package, Fresh Rose Bouquet, Pet Spa Grooming Pack',
      emptyState: 'Add popular packages, gifts, or products.',
      suggestions: ['Family Holiday Package', 'Custom Gift Hamper', 'Fresh Floral Bouquet', 'Pet Grooming & Spa Kit'],
    },
    customFields: [
      { key: 'operatingHours', label: 'Working Hours', placeholder: 'e.g., 9:30 AM – 8:30 PM', type: 'text' },
      { key: 'specialtyNote', label: 'Service USP', placeholder: 'e.g., Domestic/International Trips · Same-Day Delivery · Gentle Pet Handling', type: 'text' },
    ],
    seoConfiguration: {
      primaryPatterns: ['{subcategory} in {locality}', 'Trusted {subcategory} Near {locality}', '{subcategory} {city}'],
      secondaryKeywords: ['Helpful Staff', 'Timely Delivery', 'Personal Attention', 'Fair Clear Rates'],
      locationPatterns: ['{subcategory} Near {locality}', 'Local Services in {locality}', '{subcategory} in {city}'],
      hinglishPhrases: ['{locality} mein bharosemand madad', 'waqt par delivery aur sahi rate', 'pyaar aur dhyan se kaam'],
    },
    aiInstructions:
      'Focus on reliability, timely delivery/response updates, gentle care (for pets/flowers/gifts), clear pricing without hidden fees, and friendly guidance.',
    questionBank: [
      q('q-service', 'Which service did you use today?', 'multiple', ['Holiday / Ticket Booking', 'Courier / Printing Work', 'Gift Hamper / Bouquet', 'Pet Supplies / Grooming', 'General Inquiry & Help'], true, {
        hi: { prompt: 'आज आपने कौन सी सर्विस ली?', options: ['हॉलिडे / टिकट बुकिंग', 'कूरियर / प्रिंटिंग काम', 'गिफ्ट हैम्पर / बुके', 'पेट सप्लाई / ग्रूमिंग', 'जानकारी और मदद'] },
        mr: { prompt: 'आज तुम्ही कोणती सर्व्हिस घेतली?', options: ['ट्रिप / तिकीट बुकिंग', 'कुरिअर / प्रिंटिंग काम', 'गिफ्ट हॅम्पर / पुष्पगुच्छ', 'पेट केअर / ग्रूमिंग', 'माहिती व मदत'] },
        hinglish: { prompt: 'Aaj aapne kaun si seva li?', options: ['Trip / Ticket Booking', 'Courier / Printing Kaam', 'Gift / Phoolon ka Bouquet', 'Pet Saman / Grooming', 'Madad aur Salah'] },
      }),
      makeRatingQ('q-experience', 'How satisfied were you with the overall experience?', 'पूरे अनुभव से आप कितने संतुष्ट हैं?', 'एकूण अनुभवाबद्दल तुम्हाला कसं वाटलं?', 'Poora tajurba kaisa rha?'),
      q('q-highlights', 'What stood out about their handling & care?', 'multiple', ['Prompt Communication', 'Gentle & Careful Handling', 'On-Time Delivery / Ready', 'Clear Fair Pricing', 'Helpful Personal Attention', 'Slight Delay'], false, {
        hi: { prompt: 'काम और देखभाल में क्या सबसे अच्छा लगा?', options: ['सही और तेज जानकारी', 'ध्यान और प्यार से संभाला', 'समय पर डिलीवरी', 'साफ और सही दाम', 'अच्छा व्यक्तिगत ध्यान', 'थोड़ी देरी हुई'] },
        mr: { prompt: 'काम आणि काळजीबाबत काय आवडलं?', options: ['वेळेवर माहिती दिली', 'काळजीपूर्वक हाताळणी', 'वेळेवर डिलिव्हरी', 'स्पष्ट आणि योग्य दर', 'वैयक्तिक लक्ष दिलं', 'थोडा उशीर झाला'] },
        hinglish: { prompt: 'Kaam mein sabse badhiya kya laga?', options: ['Waqt par Update', 'Pyaar aur Dhyaan se Sambhala', 'Time par Mila', 'Sahi Daam', 'Acchi Madad', 'Thodi Deri Hui'] },
      }),
      makeBoolQ('q-return', 'Would you use this service again?', 'क्या आप दोबारा यहाँ आना पसंद करेंगे?', 'तुम्ही पुन्हा ही सर्व्हिस घ्याल का?', 'Kya aap agli baar bhi yahin aayenge?'),
      q('q-comments', 'Any quick note to add? (Optional)', 'text', [], false, {
        hi: { prompt: 'कोई छोटा अनुभव लिखें (वैकल्पिक)', options: [], placeholder: 'अपने शब्दों में अनुभव लिखें...' },
        mr: { prompt: 'काही अनुभव लिहायचा का? (ऐच्छिक)', options: [], placeholder: 'तुमच्या शब्दांत लिहा...' },
        hinglish: { prompt: 'Koi chhota note likhein (Optional)', options: [], placeholder: 'Apne shabdon mein likhein...' },
      }),
    ],
  },

  sports_retail: {
    legacyCategory: 'Sports Shops',
    sampleBusinessName: 'ProPlay Sports & Footwear',
    sampleDescription: 'Multi-brand sports shop offering Nike, Puma, Adidas running shoes, jerseys, tracksuits, cricket bats, badminton rackets, and athletic gear.',
    uiConfiguration: {
      icon: 'ShoppingBag',
      badgeText: 'Sports Shop & Athletic Retail',
      nameLabel: 'Sports Shop Name',
      typeLabel: 'Store Focus',
      showProductsFirst: true,
      highlightsLabel: 'Authenticity & Fitting Highlights',
      highlightsPlaceholder: '100% original branded stock (Nike, Puma, Adidas), honest shoe sizing & bat balance guidance, racket stringing, fair pricing',
    },
    productsSchema: {
      enabled: true,
      label: 'Sports Gear, Footwear, Apparel & Brands',
      hint: 'Add brands and sports items you sell (e.g., Nike shoes, Puma tracksuits, jerseys, cricket bats, Yonex rackets).',
      placeholder: 'e.g., Nike Running Shoes, Puma Jerseys, Adidas Football Boots, English Willow Bats, Yonex Rackets',
      emptyState: 'Add your core sports brands, footwear, jerseys, and equipment.',
      suggestions: [
        'Running & Training Shoes',
        'Sports Jerseys & Tracksuits',
        'Cricket Bats & Kits',
        'Badminton Rackets & Shuttles',
        'Footballs & Turf Boots',
        'Gym Bags & Accessories',
        'Activewear & Shorts',
        'Grip, Guards & Socks',
      ],
    },
    servicesSchema: {
      enabled: true,
      label: 'In-Store Sports Services',
      hint: 'Sizing advice, racket stringing, bat knocking, team jersey printing, or easy exchange.',
      placeholder: 'e.g., Shoe Fit Guidance, Racket Stringing & Gripping, Bat Knocking, Team Jersey Printing',
      emptyState: 'Add fitting, repair, or customization services offered in your store.',
      suggestions: [
        'Shoe & Apparel Sizing Guidance',
        'Racket Stringing & Gripping',
        'Bat Knocking & Repair',
        'Team Jersey Printing',
        'Easy Size Exchange',
      ],
    },
    customFields: [
      { key: 'operatingHours', label: 'Store Hours', placeholder: 'e.g., 10:30 AM – 9:30 PM', type: 'text' },
      { key: 'brandsCarried', label: 'Brands Carried', placeholder: 'e.g., Nike, Puma, Adidas, Asics, Yonex, SG, SS', type: 'text' },
    ],
    seoConfiguration: {
      primaryPatterns: ['{subcategory} in {locality}', 'Sports Shop in {locality}', 'Branded Sportswear in {city}'],
      secondaryKeywords: ['Sports Shoes & Sneakers', 'Branded Sportswear', 'Cricket & Badminton Gear', 'Original Sports Apparel'],
      locationPatterns: ['Sports Shop Near {locality}', 'Athletic Footwear in {locality}', 'Sports Goods Store in {city}'],
      hinglishPhrases: ['{locality} mein original sports shoes aur gear', 'sahi rate mein branded sportswear', 'cricket aur badminton ka asli saman'],
    },
    aiInstructions:
      'Focus strictly on sports retail shopping — original branded footwear/apparel/equipment (only mention brands the business carries or customer chose), true sizing & comfort guidance, neat display, fair pricing, and helpful staff. NEVER describe it as a gym workout, yoga class, or coaching turf session.',
    questionBank: [
      q('q-products', 'What did you shop for today?', 'multiple', ['Sports Shoes / Sneakers', 'Jerseys / Activewear / Tracksuits', 'Cricket / Football Gear', 'Badminton / Racket Gear', 'Gym Bags / Accessories'], true, {
        hi: { prompt: 'आज आपने किस तरह का स्पोर्ट्स सामान खरीदा?', options: ['स्पोर्ट्स शूज़ / स्नीकर्स', 'जर्सी / एक्टिववियर / ट्रैकसूट', 'क्रिकेट / फुटबॉल गियर', 'बैडमिंटन / रैकेट गियर', 'जिम बैग / एक्सेसरीज़'] },
        mr: { prompt: 'आज तुम्ही कोणते स्पोर्ट्स साहित्य घेतले?', options: ['स्पोर्ट्स शूज / स्नीकर्स', 'जर्सी / ट्रॅकसूट / कपडे', 'क्रिकेट / फुटबॉल साहित्य', 'बॅडमिंटन / रॅकेट साहित्य', 'जिम बॅग / ॲक्सेसरीज'] },
        hinglish: { prompt: 'Aaj aapne kya sports saman liya?', options: ['Sports Shoes / Sneakers', 'Jersey / Tracksuit / Clothes', 'Cricket / Football Gear', 'Badminton / Racket Saman', 'Gym Bag / Accessories'] },
      }),
      makeRatingQ('q-experience', 'How were the product quality, variety & fit?', 'प्रोडक्ट की क्वालिटी, वैरायटी और फिटिंग कैसी लगी?', 'प्रॉडक्टचा दर्जा, व्हरायटी आणि फिटिंग कशी वाटली?', 'Quality, variety aur fitting kaisi lagi?'),
      q('q-highlights', 'What stood out about your shopping experience?', 'multiple', ['Original Branded Stock', 'Great Size & Model Variety', 'Helpful Sizing Guidance', 'Fair Transparent Pricing', 'Quick Stringing / Exchange', 'Limited Sizes Available'], false, {
        hi: { prompt: 'शॉपिंग के दौरान सबसे अच्छा क्या लगा?', options: ['ओरिजिनल ब्रांडेड सामान', 'बढ़िया साइज़ और मॉडल वैरायटी', 'सही साइज़ की मदद', 'सही और साफ दाम', 'तेज़ स्ट्रिंगिंग / एक्सचेंज', 'कुछ साइज़ कम थे'] },
        mr: { prompt: 'खरेदीदरम्यान तुम्हाला सर्वात जास्त काय आवडलं?', options: ['ओरिजिनल ब्रँडेड माल', 'भरपूर साईज आणि मॉडेल्स', 'योग्य साईजचे मार्गदर्शन', 'योग्य आणि पारदर्शक दर', 'जलद एक्सचेंज / सर्व्हिस', 'काही साईज उपलब्ध नव्हते'] },
        hinglish: { prompt: 'Shopping mein sabse badhiya kya laga?', options: ['Original Branded Stock', 'Acchi Size aur Variety', 'Sahi Size Bataya', 'Sahi Daam', 'Jaldi Exchange / Service', 'Kuch Size Kam The'] },
      }),
      makeBoolQ('q-return', 'Would you shop here again for sports gear or shoes?', 'क्या आप स्पोर्ट्स सामान या शूज़ के लिए दोबारा यहाँ आएंगे?', 'स्पोर्ट्स साहित्य किंवा शूजसाठी तुम्ही पुन्हा इथे याल का?', 'Kya aap sports gear ya shoes ke liye dobara yahan aayenge?'),
      q('q-comments', 'Any brand, shoe, or gear detail to mention? (Optional)', 'text', [], false, {
        hi: { prompt: 'कोई ब्रांड, शूज़ या गियर के बारे में लिखें (वैकल्पिक)', options: [], placeholder: 'जैसे: रनिंग शूज़ की फिटिंग और क्वालिटी बहुत बढ़िया लगी...' },
        mr: { prompt: 'कोणता ब्रँड, शूज किंवा गियरबद्दल लिहा (ऐच्छिक)', options: [], placeholder: 'उदा: शूजची फिटिंग आणि दर्जा खूप छान आहे...' },
        hinglish: { prompt: 'Brand, shoes ya gear ke baare mein kuch likhein (Optional)', options: [], placeholder: 'Apna anubhav yahan likhein...' },
      }),
    ],
  },
};
