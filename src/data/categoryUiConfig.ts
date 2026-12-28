import type {
  BusinessCategory,
  BusinessCustomFieldSchema,
  BusinessSubcategoryTemplate,
} from '../types';
import { getResolvedSubcategoryTemplate } from './businessTaxonomy';

export interface CategoryFieldConfig {
  categoryLabel: string;
  showProductsFirst: boolean;
  servicesLabel: string;
  servicesHint: string;
  servicesPlaceholder: string;
  servicesEmptyState?: string;
  servicesQuickAdd: string[];
  productsLabel: string;
  productsHint: string;
  productsPlaceholder: string;
  productsEmptyState?: string;
  productsQuickAdd: string[];
  highlightsLabel: string;
  highlightsPlaceholder: string;
  icon?: string;
  nameLabel?: string;
  typeLabel?: string;
  customFields?: BusinessCustomFieldSchema[];
  aiInstructions?: string;
  subcategoryId?: string;
  subcategoryName?: string;
  typeName?: string;
  categoryName?: string;
}

const DEFAULT_CONFIG: CategoryFieldConfig = {
  categoryLabel: 'Service & Business Offering',
  showProductsFirst: false,
  servicesLabel: 'Services Offered',
  servicesHint: 'Used directly in customer review options and SEO phrases.',
  servicesPlaceholder: 'e.g., Quick Consultation, Home Service, Custom Work',
  servicesQuickAdd: ['Quick Consultation', 'Custom Orders', 'On-Time Delivery'],
  productsLabel: 'Featured Products / Packages',
  productsHint: 'AI automatically weaves your top offerings into authentic first-time recommendations.',
  productsPlaceholder: 'e.g., Signature Pack, Starter Kit, Annual Plan',
  productsQuickAdd: ['Signature Pack', 'Starter Kit'],
  highlightsLabel: 'Standout Highlights',
  highlightsPlaceholder: 'Friendly staff, Transparent pricing, Clean workspace',
};

const CONFIG_BY_CATEGORY: Record<BusinessCategory, CategoryFieldConfig> = {
  'Fast Food & Street Food': {
    categoryLabel: 'Menu & Counter Experience',
    showProductsFirst: true,
    productsLabel: 'Most-Selling Menu Items / Signature Dishes',
    productsHint:
      'Add your bestsellers (e.g., Chicken Shawarma, Cheese Roll). AI automatically picks these for "must try if visiting for the first time" style reviews + SEO.',
    productsPlaceholder: 'e.g., Classic Chicken Shawarma, Cheese Burst Shawarma, Tandoori Fries',
    productsQuickAdd: [
      'Classic Chicken Shawarma',
      'Cheese Burst Shawarma',
      'Peri-Peri Fries',
      'Paneer Tikka Roll',
      'Loaded Momos',
      'Cold Coffee',
    ],
    servicesLabel: 'Ordering & Service Formats',
    servicesHint: 'How customers order or enjoy food at your outlet.',
    servicesPlaceholder: 'e.g., Quick Counter Takeaway, Combo Meals, Late-Night Service',
    servicesQuickAdd: ['Counter Takeaway', 'Quick Dine-In', 'Combo Meals', 'Party Packing', 'Late-Night Service'],
    highlightsLabel: 'Taste & Hygiene Highlights',
    highlightsPlaceholder: 'Freshly grilled on order, Generous filling, Quick parcel packing, Open late',
  },
  Restaurants: {
    categoryLabel: 'Kitchen & Dining Profile',
    showProductsFirst: true,
    productsLabel: 'Most-Selling Dishes, Thalis & Drinks',
    productsHint:
      'Customers see & AI recommends these signature dishes naturally inside Instant and Guided reviews.',
    productsPlaceholder: 'e.g., Butter Chicken, Paneer Tikka, Dal Makhani, Garlic Naan',
    productsQuickAdd: [
      'Butter Chicken',
      'Paneer Tikka',
      'Veg Dum Biryani',
      'Masala Dosa',
      'Cold Coffee',
      'Deluxe Thali',
    ],
    servicesLabel: 'Dining & Kitchen Services',
    servicesHint: 'Seating and ordering options available to guests.',
    servicesPlaceholder: 'e.g., Family Dine-In, Quick Lunch Combos, Takeaway Packing, Catering',
    servicesQuickAdd: ['Family Dine-In', 'Takeaway Packing', 'Quick Lunch Combos', 'Party Catering'],
    highlightsLabel: 'Dining Highlights',
    highlightsPlaceholder: 'Freshly cooked meals, Comfortable family seating, Warm hospitality',
  },
  'Cafes & Bakeries': {
    categoryLabel: 'Bakery Counter & Cafe Menu',
    showProductsFirst: true,
    productsLabel: 'Signature Drinks, Cakes & Bakes',
    productsHint:
      'Bestselling coffees, pastries, or cakes automatically featured in customer reviews and SEO phrases.',
    productsPlaceholder: 'e.g., Chocolate Truffle Cake, Cold Brew, Lotus Biscoff Cheesecake, Croissant',
    productsQuickAdd: [
      'Chocolate Truffle Cake',
      'Iced Vietnamese Coffee',
      'Cold Coffee',
      'Brownie Fudge',
      'Custom Birthday Cakes',
      'Garlic Bread',
    ],
    servicesLabel: 'Cafe & Bakery Services',
    servicesHint: 'Custom orders, dine-in hangout, or quick counter pickup.',
    servicesPlaceholder: 'e.g., Custom Cake Orders, Work-Friendly Seating, Same-Day Pickup',
    servicesQuickAdd: ['Custom Cake Orders', 'Cozy Dine-In', 'Eggless Options', 'Same-Day Pickup'],
    highlightsLabel: 'Cafe & Bakery Highlights',
    highlightsPlaceholder: 'Freshly baked sponge, Rich coffee aroma, Aesthetic seating, Careful cake boxing',
  },
  'Hair Salons': {
    categoryLabel: 'Salon Services & Care',
    showProductsFirst: false,
    servicesLabel: 'Key Hair & Grooming Services',
    servicesHint: 'Core services featured in review prompts and local SEO phrases.',
    servicesPlaceholder: 'e.g., Haircut & Styling, Kerasmooth, Beard Grooming, Hair Spa',
    servicesQuickAdd: [
      'Haircut and Styling',
      'Kerasmooth Treatment',
      'Hair Coloring',
      'Hair Botox Treatment',
      "Men's Grooming",
    ],
    productsLabel: 'Signature Treatments & Care Products',
    productsHint: 'Highlighted treatments or home-care products AI recommends cleanly in reviews.',
    productsPlaceholder: 'e.g., Hydra Facial, Korean Facial, Keratin Serum',
    servicesQuickAddExtra: undefined,
    productsQuickAdd: ['Hydra Facial', 'Korean Facial', 'Hair Spa Mask', 'Sulfate-Free Hair Care'],
    highlightsLabel: 'Studio Highlights',
    highlightsPlaceholder: 'Sanitized tools, Consultation before cutting, No pushy upselling',
  } as CategoryFieldConfig,
  'Beauty Salons': {
    categoryLabel: 'Beauty & Skin Menu',
    showProductsFirst: false,
    servicesLabel: 'Key Beauty & Makeup Services',
    servicesHint: 'Treatments most clients book and talk about in reviews.',
    servicesPlaceholder: 'e.g., Bridal Makeup, Hydra Facial, Manicure & Pedicure, Threading',
    servicesQuickAdd: ['Hydra Facial', 'Bridal / Party Makeup', 'Manicure & Pedicure', 'Cleanup & Glow Facial'],
    productsLabel: 'Popular Skin Packages & Products',
    productsHint: 'Signature packages or skincare kits recommended inside AI reviews.',
    productsPlaceholder: 'e.g., Pre-Bridal Package, Korean Glass-Skin Kit, Gel Nail Extensions',
    productsQuickAdd: ['Pre-Bridal Package', 'Korean Glow Facial', 'Gel Nail Extensions'],
    highlightsLabel: 'Hygiene & Care Highlights',
    highlightsPlaceholder: 'Fresh disposable sheets, Gentle hands, Natural makeup finish',
  },
  Hotels: {
    categoryLabel: 'Rooms & Hospitality',
    showProductsFirst: false,
    servicesLabel: 'Stay & Guest Services',
    servicesHint: 'Guest touchpoints such as check-in, housekeeping, and dining.',
    servicesPlaceholder: 'e.g., Family Rooms, 24/7 Front Desk, Breakfast Buffet, Room Service',
    servicesQuickAdd: ['Smooth Check-In', 'Room Service', 'Breakfast Buffet', 'Airport Pickup'],
    productsLabel: 'Room Categories & Stay Packages',
    productsHint: 'Popular room types or weekend packages highlighted in guest reviews.',
    productsPlaceholder: 'e.g., Deluxe AC Room, Executive Suite, Weekend Staycation Package',
    productsQuickAdd: ['Deluxe Room', 'Family Suite', 'Executive Room'],
    highlightsLabel: 'Property Highlights',
    highlightsPlaceholder: 'Spotless linen, Quiet rooms, Helpful front desk, Easy parking',
  },
  Spas: {
    categoryLabel: 'Wellness & Therapy Menu',
    showProductsFirst: false,
    servicesLabel: 'Massage & Spa Therapies',
    servicesHint: 'Core therapies clients book and review.',
    servicesPlaceholder: 'e.g., Deep Tissue Massage, Aromatherapy, Steam & Sauna, Foot Reflexology',
    servicesQuickAdd: ['Deep Tissue Massage', 'Aromatherapy Massage', 'Foot Reflexology', 'Couple Spa'],
    productsLabel: 'Signature Wellness Packages & Oils',
    productsHint: 'Popular packages or essential oil blends recommended in reviews.',
    servicesQuickAddExtra: undefined,
    productsQuickAdd: ['Full-Body De-Stress Ritual', 'Herbal Compress Therapy', 'Ayurvedic Abhyanga'],
    productsPlaceholder: 'e.g., Full-Body De-Stress Ritual, Herbal Compress, Aromatherapy Kit',
    highlightsLabel: 'Ambience Highlights',
    highlightsPlaceholder: 'Calming aroma, Trained therapists, Clean private rooms',
  } as CategoryFieldConfig,
  Gyms: {
    categoryLabel: 'Fitness Programs & Equipment',
    showProductsFirst: false,
    servicesLabel: 'Training & Fitness Programs',
    servicesHint: 'Coaching and workout programs offered.',
    servicesPlaceholder: 'e.g., Personal Training, Strength Conditioning, Fat Loss Coaching, Zumba',
    servicesQuickAdd: ['Personal Training', 'Strength & Conditioning', 'Fat Loss Coaching', 'Functional Training'],
    productsLabel: 'Popular Membership Plans & Programs',
    productsHint: 'Featured transformation plans or memberships mentioned naturally in reviews.',
    productsQuickAdd: ['Quarterly Transformation Plan', 'Annual Membership', 'Diet & Workout Plan'],
    productsPlaceholder: 'e.g., Annual Membership, 90-Day Transformation Plan, Diet Guidance',
    highlightsLabel: 'Gym Floor Highlights',
    highlightsPlaceholder: 'Well-maintained machines, Supportive trainers, Clean locker rooms',
  },
  Healthcare: {
    categoryLabel: 'Clinical Care & Treatments',
    showProductsFirst: false,
    servicesLabel: 'Medical & Dental Services',
    servicesHint: 'Consultations and procedures patients visit for.',
    servicesPlaceholder: 'e.g., General Consultation, Dental Cleaning, Root Canal, Physiotherapy',
    servicesQuickAdd: ['Specialist Consultation', 'Health Checkup', 'Physiotherapy', 'Follow-Up Care'],
    productsLabel: 'Diagnostic & Wellness Packages',
    productsHint: 'Key checkup packages or treatments patients frequently recommend.',
    productsQuickAdd: ['Full Body Checkup', 'Preventive Health Panel', 'Posture Recovery Plan'],
    productsPlaceholder: 'e.g., Full Body Health Checkup, Dental Scaling Package, Rehab Plan',
    highlightsLabel: 'Clinic Highlights',
    highlightsPlaceholder: 'Patient listening, Clear diagnosis, Minimal wait time, Hygienic clinic',
  },
  'Retail Stores': {
    categoryLabel: 'Store Catalogue & Service',
    showProductsFirst: true,
    productsLabel: 'Most-Selling Products & Brands',
    productsHint: 'Bestselling items customers buy and recommend to first-time shoppers.',
    productsPlaceholder: 'e.g., Daily Essentials, Home Appliances, Electronics Accessories, Gift Sets',
    productsQuickAdd: ['Gift Hampers', 'Daily Essentials', 'Smart Accessories', 'Seasonal Picks'],
    servicesLabel: 'In-Store Shopping Services',
    servicesHint: 'Billing, warranty support, exchange, or home delivery perks.',
    servicesPlaceholder: 'e.g., Guided Product Help, Easy Exchange, Home Delivery, Quick Billing',
    servicesQuickAdd: ['Guided Assistance', 'Easy Exchange', 'Quick Billing', 'Local Delivery'],
    highlightsLabel: 'Store Highlights',
    highlightsPlaceholder: 'Genuine stock, Transparent pricing, Neat aisle display',
  },
  'Clothing & Apparel': {
    categoryLabel: 'Apparel Collections & Tailoring',
    showProductsFirst: true,
    productsLabel: 'Most-Selling Collections & Outfits',
    productsHint: 'Popular ethnic, festive, or casual wear featured in customer recommendations.',
    productsPlaceholder: 'e.g., Bridal Lehengas, Festive Kurtis, Linen Shirts, Men Ethnic Sherwani',
    productsQuickAdd: ['Festive Kurtas', 'Bridal Collection', 'Casual Linen Shirts', 'Designer Sarees'],
    servicesLabel: 'Boutique & Fitting Services',
    servicesHint: 'Custom alterations, styling advice, and trial room comfort.',
    servicesPlaceholder: 'e.g., Custom Alterations, Styling Help, Bridal Trousseau Fitting',
    servicesQuickAdd: ['Custom Alterations', 'Styling Assistance', 'Same-Day Fitting'],
    highlightsLabel: 'Showroom Highlights',
    highlightsPlaceholder: 'Comfortable fabric quality, Latest designs, Honest size advice',
  },
  'Jewelry & Gold Shops': {
    categoryLabel: 'Jewellery Collections & Trust',
    showProductsFirst: true,
    productsLabel: 'Signature Jewellery & Gold Designs',
    productsHint: 'Popular ornaments or hallmark collections AI highlights authentically.',
    productsPlaceholder: 'e.g., 22K Hallmarked Gold Necklaces, Bridal Chokers, Diamond Rings, Silver Coins',
    productsQuickAdd: ['22K Hallmarked Gold', 'Bridal Jewellery', 'Diamond Rings', 'Lightweight Daily Wear'],
    servicesLabel: 'Showroom & Purity Services',
    servicesHint: 'BIS hallmark checks, custom design orders, and transparent making charges.',
    servicesPlaceholder: 'e.g., BIS Hallmark Verification, Custom Design Orders, Old Gold Exchange',
    servicesQuickAdd: ['BIS Hallmark Purity', 'Custom Jewellery Order', 'Transparent Making Charges'],
    highlightsLabel: 'Showroom Trust Highlights',
    highlightsPlaceholder: 'No hidden charges, Latest temple & modern designs, Patient staff',
  },
  'Local Shops & Stores': {
    categoryLabel: 'Shop Inventory & Convenience',
    showProductsFirst: true,
    productsLabel: 'Most-Selling Items & Stock',
    productsHint: 'Popular daily-use or specialty items neighborhood buyers mention.',
    productsPlaceholder: 'e.g., Fresh Groceries, Stationery Kits, Puja Samagri, Household Supplies',
    productsQuickAdd: ['Fresh Groceries', 'Daily Staples', 'Gift Packs', 'Home Essentials'],
    servicesLabel: 'Customer Convenience Services',
    servicesHint: 'Fast packing, WhatsApp ordering, or nearby delivery.',
    servicesPlaceholder: 'e.g., Quick Counter Service, Phone/WhatsApp Order, Nearby Delivery',
    servicesQuickAdd: ['Quick Billing', 'WhatsApp Orders', 'Nearby Delivery'],
    highlightsLabel: 'Neighborhood Highlights',
    highlightsPlaceholder: 'Fair rates, Fresh stock, Friendly counter staff',
  },
  'Sports Shops': {
    categoryLabel: 'Sports Gear & Equipment',
    showProductsFirst: true,
    productsLabel: 'Most-Selling Sports Gear & Brands',
    productsHint: 'Popular bats, rackets, footwear, jerseys, or fitness gear customers buy.',
    productsPlaceholder: 'e.g., English Willow Cricket Bats, Badminton Rackets, Footballs, Gym Dumbbells',
    productsQuickAdd: ['Cricket Bats & Kits', 'Badminton Rackets', 'Footballs & Turf Shoes', 'Sports Jerseys', 'Gym Equipment'],
    servicesLabel: 'Custom Gear & Fitting Services',
    servicesHint: 'Racket gutting/stringing, bat knocking, or sizing guidance.',
    servicesPlaceholder: 'e.g., Racket Stringing, Bat Knocking & Gripping, Kit Sizing Advice',
    servicesQuickAdd: ['Racket Stringing', 'Bat Knocking & Grip', 'Team Jersey Printing', 'Sizing Guidance'],
    highlightsLabel: 'Sports Shop Highlights',
    highlightsPlaceholder: 'Original branded gear, Fair pricing, Expert player advice, Good stock variety',
  },
  'Automobile Services': {
    categoryLabel: 'Workshop Services & Care',
    showProductsFirst: false,
    servicesLabel: 'Workshop & Repair Services',
    servicesHint: 'Core servicing, detailing, and diagnostics.',
    servicesPlaceholder: 'e.g., Periodic Car Service, Ceramic Coating, Wheel Alignment, AC Repair',
    servicesQuickAdd: ['Periodic Service', 'AC Check & Repair', 'Wheel Alignment', 'Foam Wash & Detailing'],
    productsLabel: 'Popular Care Packages & Parts',
    productsHint: 'Featured service packages or genuine spare kits mentioned in reviews.',
    productsQuickAdd: ['3M Interior Detailing', 'Ceramic Protection Pack', 'Comprehensive Inspection'],
    productsPlaceholder: 'e.g., Comprehensive Service Pack, Ceramic Coating Pack, Genuine Oil Change',
    highlightsLabel: 'Garage Highlights',
    highlightsPlaceholder: 'Honest job card estimate, Genuine parts shown, On-time delivery',
  },
  'Other Businesses': DEFAULT_CONFIG,
};

export function getCategoryFieldConfig(
  category?: string,
  subcategoryId?: string,
  liveTemplates?: BusinessSubcategoryTemplate[],
): CategoryFieldConfig {
  const hasExplicitSubcategory = Boolean(subcategoryId && subcategoryId.trim());
  const tpl = getResolvedSubcategoryTemplate(subcategoryId, category, liveTemplates);

  if (hasExplicitSubcategory) {
    return {
      categoryLabel: tpl.uiConfiguration.badgeText || tpl.subcategoryName,
      showProductsFirst: tpl.uiConfiguration.showProductsFirst,
      servicesLabel: tpl.servicesSchema.label,
      servicesHint: tpl.servicesSchema.hint,
      servicesPlaceholder: tpl.servicesSchema.placeholder,
      servicesEmptyState: tpl.servicesSchema.emptyState,
      servicesQuickAdd: tpl.servicesSchema.suggestions,
      productsLabel: tpl.productsSchema.label,
      productsHint: tpl.productsSchema.hint,
      productsPlaceholder: tpl.productsSchema.placeholder,
      productsEmptyState: tpl.productsSchema.emptyState,
      productsQuickAdd: tpl.productsSchema.suggestions,
      highlightsLabel: tpl.uiConfiguration.highlightsLabel,
      highlightsPlaceholder: tpl.uiConfiguration.highlightsPlaceholder,
      icon: tpl.uiConfiguration.icon,
      nameLabel: tpl.uiConfiguration.nameLabel,
      typeLabel: tpl.uiConfiguration.typeLabel,
      customFields: tpl.customFields,
      aiInstructions: tpl.aiInstructions,
      subcategoryId: tpl.subcategoryId,
      subcategoryName: tpl.subcategoryName,
      typeName: tpl.typeName,
      categoryName: tpl.categoryName,
    };
  }

  const base =
    category && category in CONFIG_BY_CATEGORY
      ? CONFIG_BY_CATEGORY[category as BusinessCategory]
      : DEFAULT_CONFIG;

  return {
    ...base,
    icon: tpl.uiConfiguration.icon,
    nameLabel: tpl.uiConfiguration.nameLabel,
    typeLabel: tpl.uiConfiguration.typeLabel,
    productsEmptyState: tpl.productsSchema.emptyState,
    servicesEmptyState: tpl.servicesSchema.emptyState,
    customFields: tpl.customFields,
    aiInstructions: tpl.aiInstructions,
    subcategoryId: tpl.subcategoryId,
    subcategoryName: tpl.subcategoryName,
    typeName: tpl.typeName,
    categoryName: tpl.categoryName,
  };
}

