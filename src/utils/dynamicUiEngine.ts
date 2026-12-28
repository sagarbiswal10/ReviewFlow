import type {
  BusinessCategory,
  DynamicDashboardConfig,
  DynamicModuleId,
  KnowledgeProductItem,
  KnowledgeServiceItem,
  StaffMemberProfile,
} from '../types';

export interface DynamicUiResolverInput {
  businessName?: string;
  mainCategory?: string;
  customBusinessType?: string;
  secondaryActivities?: string[];
  businessDescription?: string;
  products?: Array<Pick<KnowledgeProductItem, 'name' | 'category'>>;
  services?: Array<Pick<KnowledgeServiceItem, 'name' | 'category'>>;
  staffMembers?: Array<Pick<StaffMemberProfile, 'fullName' | 'designation'>>;
}

export function mapToClosestLegacyCategory(input: {
  mainCategory?: string;
  customBusinessType?: string;
  businessDescription?: string;
}): BusinessCategory {
  const resolveText = (text: string): BusinessCategory | null => {
    if (/sports?\s*(shop|store|goods|gear|equipment|mart|zone|house|emporium|centre|center)|sportswear|activewear|athletic\s*(footwear|wear|store|shop)|cricket\s*(shop|store|gear|bat)|badminton\s*(shop|store|racket)|\b(nike|puma|adidas|reebok|asics|yonex)\b/.test(text)) {
      return 'Sports Shops';
    }
    if (/shawarma|burger|pizza|momo|fast\s*food|street\s*food|qsr|rolls|fries|chaat/.test(text)) {
      return 'Fast Food & Street Food';
    }
    if (/cafe|coffee|bakery|cake|pastry|sweet|mithai|tea\s*shop|dessert|ice\s*cream/.test(text)) {
      return 'Cafes & Bakeries';
    }
    if (/restaurant|dining|bistro|dhaba|kitchen|biryani|thali|catering/.test(text)) {
      return 'Restaurants';
    }
    if (/hair\s*salon|barber|mens?\s*salon|unisex\s*salon|hair\s*studio|haircut/.test(text)) {
      return 'Hair Salons';
    }
    if (/beauty|makeup|bridal|nail|lash|brow|skincare|facial|tattoo/.test(text)) {
      return 'Beauty Salons';
    }
    if (/spa|massage|reflexology|wellness\s*retreat/.test(text)) {
      return 'Spas';
    }
    if (/gym|fitness|crossfit|yoga|pilates|zumba|martial|workout|sports?\s*academy|turf/.test(text)) {
      return 'Gyms';
    }
    if (/dental|dentist|clinic|hospital|doctor|medical|physio|pathology|diagnostic|eye|pharmacy|vet/.test(text)) {
      return 'Healthcare';
    }
    if (/hotel|resort|homestay|hostel|villa|stay|guest\s*house|lodge/.test(text)) {
      return 'Hotels';
    }
    if (/jewel|gold|diamond|silver|ornament/.test(text)) {
      return 'Jewelry & Gold Shops';
    }
    if (/clothing|apparel|boutique|fashion|saree|kurti|menswear|womenswear|footwear|tailor/.test(text)) {
      return 'Clothing & Apparel';
    }
    if (/car\s*service|bike\s*service|garage|mechanic|auto|tyre|detailing|ppf|vehicle|ev\s*showroom/.test(text)) {
      return 'Automobile Services';
    }
    if (/computer|laptop|mobile|electronics|appliance|supermarket|retail|hardware|furniture|book|gift|store|shop/.test(text)) {
      return 'Retail Stores';
    }
    return null;
  };

  // Explicit customBusinessType takes top priority so stale defaults never override it.
  const customMatch = input.customBusinessType
    ? resolveText(input.customBusinessType.toLowerCase())
    : null;
  if (customMatch) return customMatch;

  const mainMatch = input.mainCategory
    ? resolveText(input.mainCategory.toLowerCase())
    : null;
  if (mainMatch) return mainMatch;

  const descMatch = input.businessDescription
    ? resolveText(input.businessDescription.toLowerCase())
    : null;
  return descMatch ?? 'Other Businesses';
}

export function buildDynamicDashboardConfig(
  input: DynamicUiResolverInput,
): DynamicDashboardConfig {
  const haystack = [
    input.customBusinessType || '',
    input.mainCategory || '',
    ...(input.secondaryActivities || []),
    input.businessDescription || '',
    ...(input.products || []).map((p) => `${p.name} ${p.category}`),
    ...(input.services || []).map((s) => `${s.name} ${s.category}`),
  ]
    .join(' ')
    .toLowerCase();

  const defaultModules: DynamicModuleId[] = [
    'products',
    'services',
    'staff',
    'specialties',
    'amenities',
    'seo',
    'questions',
  ];

  // 1. Computer / Laptop / Electronics Sales + Repair
  if (/computer|pc\s*build|gaming\s*pc|laptop|hardware\s*upgrade|motherboard|tech\s*support|it\s*hardware/.test(haystack)) {
    return {
      archetypeLabel: input.customBusinessType?.trim() || 'Computer Store & Tech Support',
      iconKey: 'Cpu',
      visibleModules: defaultModules,
      productsSectionTitle: 'Product Catalogue & Hardware',
      productsCategoryPresets: [
        'Laptops',
        'Gaming PCs',
        'Monitors & Displays',
        'Keyboards & Mice',
        'Components & GPUs',
        'Storage & Accessories',
      ],
      productsEmptyState: 'Add laptops, custom PC builds, monitors, or accessories sold in-store.',
      servicesSectionTitle: 'Repair, Assembly & Technical Support',
      servicesCategoryPresets: [
        'Repair Services',
        'Custom PC Assembly',
        'Hardware Upgrades',
        'Data Recovery & OS Setup',
        'Diagnostics & Support',
      ],
      servicesEmptyState: 'Add repair, assembly, upgrade, or technical support services.',
      staffSectionTitle: 'Technicians & Sales Specialists',
      staffRoleLabel: 'Technician / Specialist',
      staffQuestionPrompt: 'Who assisted you with your purchase or technical service?',
      specialtiesSectionTitle: 'Technical Specialties & Builds',
      amenitiesSectionTitle: 'Store & Service Bench Facilities',
      dashboardWidgets: ['product_catalogue', 'repair_services', 'tech_staff', 'seo_intelligence', 'feedback_pulse'],
    };
  }

  // 2. Interior Design / Architecture / Turnkey Home
  if (/interior\s*design|modular\s*kitchen|architect|turnkey|wardrobe\s*design|home\s*renovation|space\s*planning/.test(haystack)) {
    return {
      archetypeLabel: input.customBusinessType?.trim() || 'Interior Design & Turnkey Studio',
      iconKey: 'Layers',
      visibleModules: defaultModules,
      productsSectionTitle: 'Project Types & Modular Units',
      productsCategoryPresets: [
        'Modular Kitchens',
        'Custom Wardrobes',
        '2BHK / 3BHK Turnkey Packages',
        'Bespoke Furniture',
        'Lighting & Wall Finishes',
      ],
      productsEmptyState: 'Add modular units, room packages, or turnkey project deliverables.',
      servicesSectionTitle: 'Design & Execution Services',
      servicesCategoryPresets: [
        'Design Consultation',
        '3D Visualization',
        'Space Planning',
        'Turnkey Site Execution',
        'Commercial Interiors',
      ],
      servicesEmptyState: 'Add design consultations, 3D renders, or turnkey execution services.',
      staffSectionTitle: 'Designers & Site Leads',
      staffRoleLabel: 'Interior Designer / Lead',
      staffQuestionPrompt: 'Which designer or project manager worked with you?',
      specialtiesSectionTitle: 'Design Styles & Craft Specialties',
      amenitiesSectionTitle: 'Experience Centre & Studio Facilities',
      dashboardWidgets: ['design_services', 'project_types', 'design_team', 'seo_intelligence', 'feedback_pulse'],
    };
  }

  // 3. Food, Shawarma, Restaurants, Cafes & Bakeries
  if (/shawarma|restaurant|fast\s*food|cafe|coffee|bakery|cake|pizza|burger|biryani|dining|bistro|food|mithai|sweet/.test(haystack)) {
    const specificFoodText = [
      input.customBusinessType || '',
      ...(input.secondaryActivities || []),
      input.businessDescription || '',
      ...(input.products || []).map((p) => `${p.name} ${p.category}`),
      ...(input.services || []).map((s) => `${s.name} ${s.category}`),
    ]
      .join(' ')
      .toLowerCase();
    const cakeBakeryText = /\bcake\b|\bcakes\b|\bbakery\b|\bbakeries\b|\bbread\b|\bpuff\b|\bkhari\b|\bcroissant\b|pastry|mithai|sweet|dessert/.test(specificFoodText)
      ? specificFoodText
      : haystack;
    const hasCake = /\bcake\b|\bcakes\b/.test(cakeBakeryText);
    const hasBakery = /\bbakery\b|\bbakeries\b|\bbread\b|\bpuff\b|\bkhari\b|\bcroissant\b/.test(cakeBakeryText);
    const isBakery = hasCake || hasBakery || /pastry|mithai|sweet|dessert/.test(cakeBakeryText);
    const cakeAndBakery = hasCake && hasBakery;
    const cakeOnly = hasCake && !hasBakery;
    return {
      archetypeLabel:
        input.customBusinessType?.trim() ||
        (cakeAndBakery
          ? 'Cake Shop & Bakery'
          : cakeOnly
            ? 'Cake Shop'
            : isBakery
              ? 'Bakery & Fresh Bakes'
              : 'Menu & Dining Experience'),
      iconKey: 'Utensils',
      visibleModules: defaultModules,
      productsSectionTitle: cakeAndBakery
        ? 'Cakes, Breads & Bakery Items'
        : cakeOnly
          ? 'Signature & Custom Cakes'
          : isBakery
            ? 'Breads, Puffs & Bakery Items'
            : 'Menu Management & Dishes',
      productsCategoryPresets: cakeAndBakery
        ? ['Birthday & Custom Cakes', 'Pastries & Desserts', 'Fresh Breads', 'Puffs & Savouries', 'Cookies & Rusks']
        : cakeOnly
          ? ['Birthday Cakes', 'Custom Theme Cakes', 'Eggless Cakes', 'Anniversary Cakes', 'Pastries']
          : isBakery
            ? ['Fresh Breads', 'Puffs & Savouries', 'Cookies & Rusks', 'Croissants & Buns', 'Toast & Khari']
            : ['Signature Dishes', 'Starters & Snacks', 'Beverages', 'Combos', 'Add-ons', 'Desserts'],
      productsEmptyState: cakeOnly
        ? 'Add your bestselling celebration cakes, custom flavours, and eggless options.'
        : 'Add your bestselling dishes, drinks, combos, and add-ons.',
      servicesSectionTitle: 'Dining & Ordering Services',
      servicesCategoryPresets: ['Dine-In', 'Takeaway', 'Delivery', 'Party & Catering Orders', 'Custom Orders'],
      servicesEmptyState: 'Add dine-in, takeaway, delivery, or catering formats.',
      staffSectionTitle: 'Kitchen & Hospitality Team',
      staffRoleLabel: 'Team Member',
      staffQuestionPrompt: 'Who served or assisted you during your visit?',
      specialtiesSectionTitle: 'Culinary Specialties & Signature Prep',
      amenitiesSectionTitle: 'Dining Facilities & Seating Amenities',
      dashboardWidgets: ['menu_management', 'dining_services', 'hospitality_team', 'seo_intelligence', 'feedback_pulse'],
    };
  }

  // 4. Salon, Barber, Bridal, Spa & Beauty
  if (/salon|barber|stylist|haircut|keratin|makeup|bridal|nail|spa|facial|massage|grooming/.test(haystack)) {
    return {
      archetypeLabel: input.customBusinessType?.trim() || 'Salon, Styling & Wellness Studio',
      iconKey: 'Scissors',
      visibleModules: defaultModules,
      productsSectionTitle: 'Retail Care Products & Kits',
      productsCategoryPresets: ['Haircare Products', 'Shampoos & Masks', 'Skincare Kits', 'Styling Serums', 'Bridal Packages'],
      productsEmptyState: 'Add aftercare shampoos, serums, or treatment kits sold at your studio.',
      servicesSectionTitle: 'Hair, Beauty & Wellness Treatments',
      servicesCategoryPresets: ['Hair Services', 'Chemical & Keratin Treatments', 'Skin & Facials', 'Bridal & Makeup', 'Grooming & Spa'],
      servicesEmptyState: 'Add haircuts, colouring, keratin, facials, or spa therapies.',
      staffSectionTitle: 'Stylists & Beauty Specialists',
      staffRoleLabel: 'Stylist / Therapist',
      staffQuestionPrompt: 'Which stylist or specialist attended to you?',
      specialtiesSectionTitle: 'Styling & Treatment Specialties',
      amenitiesSectionTitle: 'Salon Hygiene & Comfort Facilities',
      dashboardWidgets: ['treatment_menu', 'stylist_roster', 'retail_care', 'seo_intelligence', 'feedback_pulse'],
    };
  }

  // 4b. Sports Shops, Sportswear & Athletic Gear Retail (MUST run BEFORE Gym/Fitness!)
  if (/sports?\s*(shop|store|goods|gear|equipment|mart|zone|house|emporium)|sportswear|activewear|athletic\s*(footwear|wear)|\b(nike|puma|adidas|reebok|asics|yonex)\b|cricket\s*(bat|shop|kit|gear)|badminton\s*(racket|shop|stringing)|sports?\s*shoes?|jerseys?|tracksuits?/.test(haystack)) {
    return {
      archetypeLabel: input.customBusinessType?.trim() || 'Sports Shop & Athletic Retail',
      iconKey: 'ShoppingBag',
      visibleModules: defaultModules,
      productsSectionTitle: 'Sports Gear, Footwear, Apparel & Brands',
      productsCategoryPresets: [
        'Running & Sports Shoes',
        'Jerseys & Tracksuits',
        'Activewear & Shorts',
        'Cricket & Football Gear',
        'Badminton & Racket Gear',
        'Bags & Accessories',
      ],
      productsEmptyState: 'Add brands (e.g., Nike, Puma, Adidas), shoes, jerseys, and sports equipment stocked in your store.',
      servicesSectionTitle: 'In-Store Sports Services',
      servicesCategoryPresets: [
        'Shoe & Apparel Sizing Help',
        'Racket Stringing & Gripping',
        'Bat Knocking & Repair',
        'Team Jersey Printing',
        'Easy Size Exchange',
      ],
      servicesEmptyState: 'Add fitting help, stringing, bat knocking, jersey printing, or exchange services.',
      staffSectionTitle: 'Store Advisors & Gear Specialists',
      staffRoleLabel: 'Store Advisor',
      staffQuestionPrompt: 'Who helped you choose your shoes, apparel, or sports gear?',
      specialtiesSectionTitle: 'Brands Carried & Equipment Specialties',
      amenitiesSectionTitle: 'Trial Area & Store Facilities',
      dashboardWidgets: ['sports_inventory', 'in_store_services', 'store_team', 'seo_intelligence', 'feedback_pulse'],
    };
  }

  // 5. Gym, Yoga & Personal Training (non-retail coaching/workouts)
  if (/gym|fitness|workout|crossfit|yoga|pilates|zumba|trainer|strength|cardio/.test(haystack)) {
    return {
      archetypeLabel: input.customBusinessType?.trim() || 'Fitness, Coaching & Training Club',
      iconKey: 'Dumbbell',
      visibleModules: defaultModules,
      productsSectionTitle: 'Memberships, Plans & Supplements',
      productsCategoryPresets: ['Memberships', 'Transformation Packages', 'Personal Training Packs', 'Nutrition & Supplements', 'Merchandise'],
      productsEmptyState: 'Add monthly/annual memberships, transformation plans, or nutrition items.',
      servicesSectionTitle: 'Workouts & Training Programs',
      servicesCategoryPresets: ['Strength & Conditioning', 'Personal Training', 'Group Classes', 'Yoga & Mobility', 'Assessment & Diet'],
      servicesEmptyState: 'Add workout programs, group batches, and coaching sessions.',
      staffSectionTitle: 'Trainers & Fitness Coaches',
      staffRoleLabel: 'Trainer / Coach',
      staffQuestionPrompt: 'Which trainer conducted or assisted your session?',
      specialtiesSectionTitle: 'Training & Transformation Specialties',
      amenitiesSectionTitle: 'Gym Equipment & Locker Facilities',
      dashboardWidgets: ['workout_programs', 'memberships', 'coach_roster', 'seo_intelligence', 'feedback_pulse'],
    };
  }

  // 6. Car / Bike Service, Detailing & Automotive
  if (/car\s*service|bike\s*service|garage|mechanic|detailing|ceramic|tyre|wheel|denting|painting|vehicle|automotive/.test(haystack)) {
    return {
      archetypeLabel: input.customBusinessType?.trim() || 'Automotive Workshop & Vehicle Care',
      iconKey: 'Car',
      visibleModules: defaultModules,
      productsSectionTitle: 'Spares, Oils & Protection Packages',
      productsCategoryPresets: ['Service Packages', 'Engine Oils & Fluids', 'Genuine Spare Parts', 'Tyres & Batteries', 'Accessories'],
      productsEmptyState: 'Add genuine spare kits, synthetic oils, or ceramic/PPF packages.',
      servicesSectionTitle: 'Workshop, Repair & Detailing Services',
      servicesCategoryPresets: ['General Servicing', 'Engine & Mechanical Repair', 'AC & Electrical', 'Car Wash & Detailing', 'Denting & Painting'],
      servicesEmptyState: 'Add periodic servicing, AC repair, denting/painting, or washing services.',
      staffSectionTitle: 'Mechanics & Service Advisors',
      staffRoleLabel: 'Service Advisor / Technician',
      staffQuestionPrompt: 'Who helped you with your vehicle servicing?',
      specialtiesSectionTitle: 'Diagnostic & Brand Specialties',
      amenitiesSectionTitle: 'Customer Lounge & Workshop Facilities',
      dashboardWidgets: ['workshop_services', 'spares_packages', 'advisor_team', 'seo_intelligence', 'feedback_pulse'],
    };
  }

  // 7. Dental, Clinic, Diagnostics & Healthcare
  if (/dental|dentist|root\s*canal|clinic|doctor|medical|physio|orthopaedic|eye\s*clinic|pathology|diagnostic|vet/.test(haystack)) {
    return {
      archetypeLabel: input.customBusinessType?.trim() || 'Clinical Care & Medical Practice',
      iconKey: 'Stethoscope',
      visibleModules: defaultModules,
      productsSectionTitle: 'Health Panels & Care Kits',
      productsCategoryPresets: ['Preventive Checkups', 'Aligners & Crowns', 'Optical / Ortho Aids', 'Wellness Kits'],
      productsEmptyState: 'Add preventive health panels, aligner kits, or prescribed care packs.',
      servicesSectionTitle: 'Consultations, Procedures & Treatments',
      servicesCategoryPresets: ['Consultations', 'Procedures & Treatments', 'Diagnostics & Scans', 'Rehab & Follow-Up'],
      servicesEmptyState: 'Add consultations, clinical treatments, or diagnostic procedures.',
      staffSectionTitle: 'Doctors, Clinicians & Care Team',
      staffRoleLabel: 'Doctor / Clinician',
      staffQuestionPrompt: 'Which doctor or care specialist attended to you?',
      specialtiesSectionTitle: 'Clinical Specializations',
      amenitiesSectionTitle: 'Clinic Hygiene & Patient Facilities',
      dashboardWidgets: ['clinical_services', 'doctors_team', 'care_packages', 'seo_intelligence', 'feedback_pulse'],
    };
  }

  // 8. Clothing, Fashion, Jewellery & Retail
  if (/clothing|apparel|shirt|jeans|dress|boutique|saree|footwear|jewel|retail|supermarket|store/.test(haystack)) {
    return {
      archetypeLabel: input.customBusinessType?.trim() || 'Retail Showroom & Collections',
      iconKey: 'ShoppingBag',
      visibleModules: defaultModules,
      productsSectionTitle: 'Store Collections & Products',
      productsCategoryPresets: ['Shirts & Tops', 'Jeans & Trousers', 'Dresses & Ethnic Wear', 'Footwear', 'Accessories', 'Seasonal Arrivals'],
      productsEmptyState: 'Add your bestselling collections, outfits, footwear, or retail products.',
      servicesSectionTitle: 'In-Store & Custom Services',
      servicesCategoryPresets: ['Custom Alterations', 'Personal Styling', 'Gift Wrapping', 'Exchange & Delivery'],
      servicesEmptyState: 'Add fitting, custom tailoring, styling, or delivery services.',
      staffSectionTitle: 'Store Advisors & Tailoring Team',
      staffRoleLabel: 'Store Advisor',
      staffQuestionPrompt: 'Who assisted you during your shopping visit?',
      specialtiesSectionTitle: 'Collection & Fabric Specialties',
      amenitiesSectionTitle: 'Trial Rooms & Showroom Amenities',
      dashboardWidgets: ['store_collections', 'in_store_services', 'store_team', 'seo_intelligence', 'feedback_pulse'],
    };
  }

  // 9. Hotels, Resorts & Stays
  if (/hotel|resort|homestay|villa|room|suite|hospitality|hostel|stay/.test(haystack)) {
    return {
      archetypeLabel: input.customBusinessType?.trim() || 'Hospitality & Guest Stay Property',
      iconKey: 'Building2',
      visibleModules: defaultModules,
      productsSectionTitle: 'Rooms, Suites & Stay Packages',
      productsCategoryPresets: ['Deluxe Rooms', 'Suites & Family Rooms', 'Weekend Packages', 'Dining Add-ons'],
      productsEmptyState: 'Add room categories, villas, and stay packages.',
      servicesSectionTitle: 'Guest & Property Services',
      servicesCategoryPresets: ['Front Desk & Check-In', 'Room Service', 'In-House Dining', 'Travel & Concierge'],
      servicesEmptyState: 'Add check-in, housekeeping, room service, and guest experiences.',
      staffSectionTitle: 'Front Desk & Hospitality Team',
      staffRoleLabel: 'Host / Staff Member',
      staffQuestionPrompt: 'Who assisted you during your stay?',
      specialtiesSectionTitle: 'Property Highlights & Experiences',
      amenitiesSectionTitle: 'Property Amenities & Guest Facilities',
      dashboardWidgets: ['room_categories', 'guest_services', 'hospitality_team', 'seo_intelligence', 'feedback_pulse'],
    };
  }

  // 10. Universal Adaptive Profile for ANY Custom / Niche Business
  const customLabel =
    input.customBusinessType?.trim() ||
    input.mainCategory?.trim() ||
    'Custom Business Workspace';

  const inferredProdCategories = Array.from(
    new Set(
      (input.products || [])
        .map((p) => p.category?.trim())
        .filter((c): c is string => Boolean(c && c.length > 1)),
    ),
  );
  const inferredSvcCategories = Array.from(
    new Set(
      (input.services || [])
        .map((s) => s.category?.trim())
        .filter((c): c is string => Boolean(c && c.length > 1)),
    ),
  );

  return {
    archetypeLabel: customLabel,
    iconKey: 'Sparkles',
    visibleModules: defaultModules,
    productsSectionTitle: `${customLabel} — Products & Deliverables`,
    productsCategoryPresets:
      inferredProdCategories.length > 0
        ? inferredProdCategories
        : ['Core Products', 'Custom Orders', 'Packages & Bundles', 'Accessories & Add-ons'],
    productsEmptyState: `Add products, deliverables, or packages offered by this ${customLabel.toLowerCase()}.`,
    servicesSectionTitle: `${customLabel} — Services & Solutions`,
    servicesCategoryPresets:
      inferredSvcCategories.length > 0
        ? inferredSvcCategories
        : ['Core Services', 'Consultation', 'Custom Execution', 'Support & Maintenance'],
    servicesEmptyState: `Add services, consultations, or workflows offered by this ${customLabel.toLowerCase()}.`,
    staffSectionTitle: 'Staff & Team Members',
    staffRoleLabel: 'Team Specialist',
    staffQuestionPrompt: 'Who assisted you during your visit or project?',
    specialtiesSectionTitle: 'Specialties & Domain Expertise',
    amenitiesSectionTitle: 'Amenities & Customer Facilities',
    dashboardWidgets: ['custom_services', 'custom_products', 'team_roster', 'seo_intelligence', 'feedback_pulse'],
  };
}
