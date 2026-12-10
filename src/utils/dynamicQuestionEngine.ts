import type {
  BusinessKnowledgeProfile,
  FeedbackQuestion,
  LocalizedQuestionContent,
  ReviewLanguage,
} from '../types';
import { sanitizePublicStaffOptions } from './knowledgeProfilePure';

const COMMON_RATING_OPTIONS = ['Excellent', 'Very Good', 'Good', 'Average', 'Okay'];

const RATING_OPTION_TRANSLATIONS: Record<'hi' | 'mr' | 'hinglish', string[]> = {
  hi: ['उत्कृष्ट', 'बहुत अच्छा', 'अच्छा', 'ठीक-ठाक', 'सामान्य'],
  mr: ['उत्कृष्ट', 'खूप छान', 'चांगले', 'ठीकठाक', 'सामान्य'],
  hinglish: ['Bahut Badhiya', 'Kaafi Accha', 'Accha', 'Theek-Thak', 'Chalta Hai'],
};

const BOOLEAN_OPTIONS = ['Yes', 'Maybe', 'No'];

const BOOLEAN_OPTION_TRANSLATIONS: Record<'hi' | 'mr' | 'hinglish', string[]> = {
  hi: ['हाँ', 'शायद', 'नहीं'],
  mr: ['होय', 'कदाचित', 'नाही'],
  hinglish: ['Haan Bilkul', 'Shayad', 'Nahi'],
};

function resolveDomainQuestionFlavor(customTypeRaw: string): {
  ratingPrompt: Record<ReviewLanguage, string>;
  productsPrompt: Record<ReviewLanguage, string>;
  servicesPrompt: Record<ReviewLanguage, string>;
  highlightsPrompt: Record<ReviewLanguage, string>;
  defaultHighlights: Record<ReviewLanguage, string[]>;
} {
  const lower = customTypeRaw.toLowerCase();

  if (
    lower.includes('shawarma') ||
    lower.includes('restaurant') ||
    lower.includes('cafe') ||
    lower.includes('bakery') ||
    lower.includes('food') ||
    lower.includes('sweet') ||
    lower.includes('pizza') ||
    lower.includes('burger')
  ) {
    return {
      ratingPrompt: {
        en: 'How was the taste and freshness of your order today?',
        hi: 'आज आपके ऑर्डर का स्वाद और ताज़गी कैसी रही?',
        mr: 'आज तुमच्या ऑर्डरची चव आणि ताजेपणा कसा होता?',
        hinglish: 'Aaj khane ka taste aur freshness kaisa laga?',
      },
      productsPrompt: {
        en: 'Which dishes, wraps, or items did you try today?',
        hi: 'आज आपने कौन-से व्यंजन या आइटम ट्राई किए?',
        mr: 'आज तुम्ही कोणते पदार्थ ट्राय केले?',
        hinglish: 'Aaj aapne kaunse items ya dishes try kiye?',
      },
      servicesPrompt: {
        en: 'How did you order with us today?',
        hi: 'आज आपने किस प्रकार की सेवा ली?',
        mr: 'आज तुम्ही कोणती सेवा निवडली?',
        hinglish: 'Aaj aapne dine-in kiya ya takeaway/parcel liya?',
      },
      highlightsPrompt: {
        en: 'What stood out most during your visit?',
        hi: 'आपको सबसे ज़्यादा क्या पसंद आया?',
        mr: 'तुम्हाला सर्वाधिक काय आवडले?',
        hinglish: 'Sabse zyada accha kya laga aapko?',
      },
      defaultHighlights: {
        en: ['Fresh & flavourful taste', 'Generous portion size', 'Quick service', 'Clean & hygienic setup', 'Value for money'],
        hi: ['ताज़ा और बढ़िया स्वाद', 'अच्छी मात्रा', 'तेज़ सर्विस', 'साफ़-सुथरी व्यवस्था', 'सही कीमत'],
        mr: ['ताजी आणि उत्तम चव', 'पुरेशी क्वांटिटी', 'वेगवान सेवा', 'स्वच्छ वातावरण', 'योग्य दर'],
        hinglish: ['Taaza aur mast taste', 'Acchi quantity', 'Quick service', 'Saaf-suthra counter', 'Paisa vasool daam'],
      },
    };
  }

  if (
    lower.includes('salon') ||
    lower.includes('spa') ||
    lower.includes('beauty') ||
    lower.includes('barber') ||
    lower.includes('grooming')
  ) {
    return {
      ratingPrompt: {
        en: 'How happy are you with your salon / grooming session today?',
        hi: 'आज के सैलून / ग्रूमिंग सेशन से आप कितने संतुष्ट हैं?',
        mr: 'आजच्या सलून / ग्रुमिंग सेवेबद्दल तुम्ही किती समाधानी आहात?',
        hinglish: 'Aaj ke salon aur grooming session se aap kitne khush hain?',
      },
      productsPrompt: {
        en: 'Which hair or skincare products did you pick up or try?',
        hi: 'आपने कौन-से हेयर या स्किनकेयर प्रोडक्ट्स लिए?',
        mr: 'तुम्ही कोणती हेअर किंवा स्किनकेअर उत्पादने निवडली?',
        hinglish: 'Kaunse hair ya skincare products aapne use ya purchase kiye?',
      },
      servicesPrompt: {
        en: 'Which treatments or services did you get today?',
        hi: 'आज आपने कौन-सी सेवाएं या ट्रीटमेंट लिए?',
        mr: 'आज तुम्ही कोणत्या सेवा किंवा ट्रीटमेंट घेतल्या?',
        hinglish: 'Aaj aapne kaunsi salon service ya treatment liya?',
      },
      highlightsPrompt: {
        en: 'What did you appreciate most about your appointment?',
        hi: 'अपॉइंटमेंट में आपको सबसे अच्छा क्या लगा?',
        mr: 'आजच्या भेटीत तुम्हाला कोणती गोष्ट विशेष आवडली?',
        hinglish: 'Session mein sabse badhiya baat kya lagi?',
      },
      defaultHighlights: {
        en: ['Attentive consultation', 'Neat & hygienic tools', 'Relaxing ambience', 'Great final look', 'Fair pricing'],
        hi: ['ध्यान से सलाह', 'साफ़ और सुरक्षित टूल्स', 'आरामदायक माहौल', 'शानदार रिज़ल्ट', 'उचित कीमत'],
        mr: ['योग्य सल्ला', 'स्वच्छ साधने', 'शांत वातावरण', 'उत्तम रिझल्ट', 'योग्य दर'],
        hinglish: ['Sahi salah aur consultation', 'Saaf tools aur hygiene', 'Relaxing mahaul', 'Badhiya final look', 'Sahi daam'],
      },
    };
  }

  if (lower.includes('gym') || lower.includes('fitness') || lower.includes('yoga') || lower.includes('pilates')) {
    return {
      ratingPrompt: {
        en: 'How is your training and workout experience with us?',
        hi: 'हमारे साथ आपका वर्कआउट और ट्रेनिंग अनुभव कैसा है?',
        mr: 'आमच्यासोबत तुमचा वर्कआउट आणि ट्रेनिंग अनुभव कसा आहे?',
        hinglish: 'Yahan workout aur training ka experience kaisa chal raha hai?',
      },
      productsPrompt: {
        en: 'Which membership plan or nutrition items did you choose?',
        hi: 'आपने कौन-सा मेंबरशिप प्लान या सप्लीमेंट चुना?',
        mr: 'तुम्ही कोणता मेंबरशिप प्लॅन किंवा न्यूट्रिशन निवडले?',
        hinglish: 'Aapne kaunsa plan ya nutrition item liya?',
      },
      servicesPrompt: {
        en: 'Which training programs or classes do you attend?',
        hi: 'आप कौन-से ट्रेनिंग प्रोग्राम या क्लास करते हैं?',
        mr: 'तुम्ही कोणत्या ट्रेनिंग प्रोग्राम किंवा क्लासला येता?',
        hinglish: 'Aap kaunsa workout program ya session karte hain?',
      },
      highlightsPrompt: {
        en: 'What makes working out here great for you?',
        hi: 'यहाँ वर्कआउट करने में आपको सबसे अच्छा क्या लगता है?',
        mr: 'येथे व्यायाम करताना तुम्हाला सर्वाधिक काय आवडते?',
        hinglish: 'Gym mein sabse acchi cheez kya lagti hai?',
      },
      defaultHighlights: {
        en: ['Well-maintained equipment', 'Supportive trainers', 'Clean workout floor', 'Motivating energy', 'Flexible timings'],
        hi: ['अच्छी मशीनें', 'मददगार ट्रेनर्स', 'साफ़ जिम फ्लोर', 'अच्छा माहौल', 'सुविधाजनक समय'],
        mr: ['चांगली उपकरणे', 'मदतशील ट्रेनर्स', 'स्वच्छ फ्लोअर', 'उत्साही वातावरण', 'सोयीस्कर वेळ'],
        hinglish: ['Maintained machines', 'Supportive trainers', 'Saaf workout floor', 'Motivating vibe', 'Flexible timing'],
      },
    };
  }

  if (
    lower.includes('computer') ||
    lower.includes('laptop') ||
    lower.includes('repair') ||
    lower.includes('car service') ||
    lower.includes('auto') ||
    lower.includes('garage') ||
    lower.includes('workshop')
  ) {
    return {
      ratingPrompt: {
        en: 'How satisfied are you with the purchase or repair work today?',
        hi: 'आज की खरीदारी या रिपेयर सर्विस से आप कितने संतुष्ट हैं?',
        mr: 'आजच्या खरेदी किंवा दुरुस्ती सेवेबद्दल तुम्ही किती समाधानी आहात?',
        hinglish: 'Aaj ke kaam, purchase ya servicing se aap kitne satisfied hain?',
      },
      productsPrompt: {
        en: 'Which products, parts, or accessories did you buy?',
        hi: 'आपने कौन-से प्रोडक्ट्स, पार्ट्स या एक्सेसरीज़ खरीदे?',
        mr: 'तुम्ही कोणते प्रॉडक्ट्स, पार्ट्स किंवा अ‍ॅक्सेसरीज घेतल्या?',
        hinglish: 'Aapne kaunsa product, part ya accessory liya?',
      },
      servicesPrompt: {
        en: 'Which repair, servicing, or setup work was completed?',
        hi: 'कौन-सी रिपेयर, सर्विसिंग या सेटअप सेवा पूरी हुई?',
        mr: 'कोणती दुरुस्ती, सर्व्हिसिंग किंवा सेटअप सेवा केली गेली?',
        hinglish: 'Kaunsa repair, servicing ya setup kaam karwaya?',
      },
      highlightsPrompt: {
        en: 'What impressed you most about our technical service?',
        hi: 'हमारी सर्विस में आपको सबसे अच्छा क्या लगा?',
        mr: 'आमच्या तांत्रिक सेवेत तुम्हाला काय विशेष आवडले?',
        hinglish: 'Hamare kaam aur service mein sabse accha kya laga?',
      },
      defaultHighlights: {
        en: ['Genuine parts & products', 'Clear diagnosis & explanation', 'On-time delivery', 'Transparent billing', 'Helpful technical guidance'],
        hi: ['असली पार्ट्स और प्रोडक्ट्स', 'साफ़ जानकारी', 'समय पर डिलीवरी', 'पारदर्शी बिलिंग', 'सही तकनीकी सलाह'],
        mr: ['मूळ पार्ट्स आणि उत्पादने', 'स्पष्ट माहिती', 'वेळेवर डिलिव्हरी', 'पारदर्शक बिलिंग', 'योग्य तांत्रिक मार्गदर्शन'],
        hinglish: ['Genuine parts aur samaan', 'Saaf diagnosis aur salah', 'Time par delivery', 'Transparent hisab', 'Helpful technical support'],
      },
    };
  }

  if (
    lower.includes('dental') ||
    lower.includes('clinic') ||
    lower.includes('hospital') ||
    lower.includes('doctor') ||
    lower.includes('physio') ||
    lower.includes('diagnostic')
  ) {
    return {
      ratingPrompt: {
        en: 'How comfortable was your consultation and treatment today?',
        hi: 'आज आपका परामर्श और इलाज का अनुभव कैसा रहा?',
        mr: 'आज तुमचा सल्ला आणि उपचाराचा अनुभव कसा होता?',
        hinglish: 'Aaj doctor consultation aur treatment ka experience kaisa raha?',
      },
      productsPrompt: {
        en: 'Which care kits, aligners, or health products did you opt for?',
        hi: 'आपने कौन-से हेल्थ केयर प्रोडक्ट्स लिए?',
        mr: 'तुम्ही कोणती आरोग्य उत्पादने निवडली?',
        hinglish: 'Aapne kaunse care products ya kits liye?',
      },
      servicesPrompt: {
        en: 'Which consultation or treatment did you visit us for?',
        hi: 'आज आप किस जाँच या इलाज के लिए आए थे?',
        mr: 'आज तुम्ही कोणत्या तपासणी किंवा उपचारासाठी भेट दिली?',
        hinglish: 'Aaj aap kis checkup ya treatment ke liye aaye the?',
      },
      highlightsPrompt: {
        en: 'What gave you the most confidence during your visit?',
        hi: 'क्लिनिक विज़िट के दौरान आपको सबसे अच्छा क्या लगा?',
        mr: 'क्लिनिक भेटीत तुम्हाला सर्वाधिक दिलासा कशाने मिळाला?',
        hinglish: 'Clinic visit mein sabse acchi aur comforting baat kya lagi?',
      },
      defaultHighlights: {
        en: ['Gentle & patient explanation', 'Hygienic clinic setup', 'Minimal waiting time', 'Clear treatment plan', 'Polite reception team'],
        hi: ['धैर्यपूर्वक समझाने का तरीका', 'स्वच्छ क्लिनिक', 'कम प्रतीक्षा समय', 'स्पष्ट इलाज जानकारी', 'विनम्र स्टाफ'],
        mr: ['शांतपणे समजावून सांगणे', 'स्वच्छ क्लिनिक', 'कमी प्रतीक्षा वेळ', 'स्पष्ट उपचार योजना', 'नम्र स्टाफ'],
        hinglish: ['Pyar se samjhaya', 'Saaf-suthra clinic', 'Kam waiting time', 'Clear treatment salah', 'Polite staff'],
      },
    };
  }

  if (lower.includes('hotel') || lower.includes('resort') || lower.includes('stay') || lower.includes('homestay')) {
    return {
      ratingPrompt: {
        en: 'How comfortable and pleasant was your stay with us?',
        hi: 'हमारे यहाँ आपका ठहरना कैसा रहा?',
        mr: 'आमच्याकडील तुमचा मुक्काम कसा होता?',
        hinglish: 'Hamare yahan rukne aur stay ka experience kaisa raha?',
      },
      productsPrompt: {
        en: 'Which room category or dining package did you book?',
        hi: 'आपने कौन-सा रूम या पैकेज बुक किया था?',
        mr: 'तुम्ही कोणती रूम किंवा पॅकेज बुक केले होते?',
        hinglish: 'Aapne kaunsa room type ya package book kiya tha?',
      },
      servicesPrompt: {
        en: 'Which hospitality services did you use during your stay?',
        hi: 'ठहरने के दौरान आपने किन सेवाओं का उपयोग किया?',
        mr: 'मुक्कामादरम्यान तुम्ही कोणत्या सेवा वापरल्या?',
        hinglish: 'Stay ke dauran aapne kaunsi hotel services use ki?',
      },
      highlightsPrompt: {
        en: 'What made your stay memorable?',
        hi: 'आपके ठहरने में सबसे यादगार क्या रहा?',
        mr: 'तुमचा मुक्काम कशामुळे विशेष ठरला?',
        hinglish: 'Stay mein sabse accha kya laga aapko?',
      },
      defaultHighlights: {
        en: ['Spotless rooms & bedding', 'Smooth check-in', 'Courteous housekeeping', 'Peaceful location', 'Prompt room service'],
        hi: ['साफ़ कमरे और बेडिंग', 'आसान चेक-इन', 'विनम्र हाउसकीपिंग', 'शांत लोकेशन', 'तेज़ रूम सर्विस'],
        mr: ['स्वच्छ खोल्या', 'सोपे चेक-इन', 'नम्र हाऊसकीपिंग', 'शांत परिसर', 'जलद रूम सर्व्हिस'],
        hinglish: ['Saaf rooms aur bed', 'Smooth check-in', 'Polite housekeeping', 'Peaceful jagah', 'Quick room service'],
      },
    };
  }

  return {
    ratingPrompt: {
      en: 'How was your overall experience with us today?',
      hi: 'आज हमारे साथ आपका कुल अनुभव कैसा रहा?',
      mr: 'आज आमच्यासोबत तुमचा एकूण अनुभव कसा होता?',
      hinglish: 'Aaj hamare saath aapka overall experience kaisa raha?',
    },
    productsPrompt: {
      en: 'Which products or items did you choose today?',
      hi: 'आज आपने कौन-से प्रोडक्ट्स या आइटम चुने?',
      mr: 'आज तुम्ही कोणती उत्पादने किंवा वस्तू निवडल्या?',
      hinglish: 'Aaj aapne kaunse products ya items liye?',
    },
    servicesPrompt: {
      en: 'Which services or solutions did you use today?',
      hi: 'आज आपने किन सेवाओं का लाभ लिया?',
      mr: 'आज तुम्ही कोणत्या सेवा घेतल्या?',
      hinglish: 'Aaj aapne kaunsi service ya kaam karwaya?',
    },
    highlightsPrompt: {
      en: 'What stood out most about your experience?',
      hi: 'आपके अनुभव में सबसे खास बात क्या रही?',
      mr: 'तुमच्या अनुभवात कोणती गोष्ट विशेष आवडली?',
      hinglish: 'Aapko sabse acchi baat kya lagi?',
    },
    defaultHighlights: {
      en: ['Attentive & helpful team', 'Great quality & finish', 'Fair & transparent pricing', 'Smooth & timely process', 'Clean & welcoming space'],
      hi: ['मददगार टीम', 'शानदार क्वालिटी', 'पारदर्शी और उचित कीमत', 'समय पर काम', 'साफ़ और अच्छा माहौल'],
      mr: ['मदतशील टीम', 'उत्तम दर्जा', 'योग्य व पारदर्शक दर', 'वेळेवर काम', 'स्वच्छ आणि चांगले वातावरण'],
      hinglish: ['Helpful staff aur bartaav', 'Badhiya quality', 'Sahi aur saaf hisab', 'Time par kaam', 'Saaf-suthri jagah'],
    },
  };
}

function buildStaffQuestionTranslations(
  staffPromptEn: string,
  staffOptionsEn: string[],
): Partial<Record<ReviewLanguage, LocalizedQuestionContent>> {
  const replaceSkipOption = (opts: string[], localizedSkip: string) =>
    opts.map((opt) => (opt === 'Whole team / Not sure' ? localizedSkip : opt));

  return {
    hi: {
      prompt: 'आज आपकी सहायता किस स्टाफ सदस्य ने की? (वैकल्पिक)',
      options: replaceSkipOption(staffOptionsEn, 'पूरी टीम / याद नहीं'),
    },
    mr: {
      prompt: 'आज तुम्हाला कोणत्या स्टाफ सदस्याने मदत केली? (पर्यायी)',
      options: replaceSkipOption(staffOptionsEn, 'संपूर्ण टीम / आठवत नाही'),
    },
    hinglish: {
      prompt: `${staffPromptEn.replace(/\?$/, '')} (Optional)?`,
      options: replaceSkipOption(staffOptionsEn, 'Poori team / Yaad nahi'),
    },
  };
}

/**
 * Dynamically generates business-specific feedback questions & options from an
 * owner-verified `BusinessKnowledgeProfile` (Products, Services, active customer-facing
 * Staff, Specialties, and Amenities) across EN / HI / MR / Hinglish.
 */
export function generateDynamicQuestionsFromProfile(
  profile: BusinessKnowledgeProfile,
): FeedbackQuestion[] {
  const customType =
    profile.businessIdentity.customBusinessType ||
    profile.businessIdentity.mainCategory ||
    'Local Business';
  const flavor = resolveDomainQuestionFlavor(customType);

  const confirmedProducts = (profile.products || [])
    .filter((p) => p.active && p.verificationStatus === 'owner_confirmed')
    .map((p) => p.name.trim())
    .filter(Boolean)
    .slice(0, 12);

  const confirmedServices = (profile.services || [])
    .filter((s) => s.active && s.verificationStatus === 'owner_confirmed')
    .map((s) => s.name.trim())
    .filter(Boolean)
    .slice(0, 12);

  const publicStaff = sanitizePublicStaffOptions(profile.staffMembers || []);
  const includeStaffQuestion =
    profile.feedbackConfiguration?.autoIncludeStaffQuestion !== false && publicStaff.length > 0;

  const knownOfferingKeys = new Set(
    [...confirmedProducts, ...confirmedServices].map((item) => item.toLowerCase()),
  );
  const cleanBizLower = (profile.businessIdentity.businessName || '').trim().toLowerCase();

  const sanitizeHighlightOption = (raw: string): string | null => {
    const text = raw.replace(/\s+/g, ' ').trim();
    if (text.length < 3 || text.length > 44) return null;
    const words = text.split(/\s+/).filter(Boolean);
    if (words.length > 6) return null;
    if (/\.\s+\S|[.…]$/.test(text)) return null;
    if (
      /\b(is a|are a|offering|provides?|we offer|with experienced|modern salon|located in|dedicated to|committed to)\b/i.test(
        text,
      )
    ) {
      return null;
    }
    if (cleanBizLower && text.toLowerCase().includes(cleanBizLower) && words.length > 2) {
      return null;
    }
    if (knownOfferingKeys.has(text.toLowerCase())) {
      return null;
    }
    return text.charAt(0).toUpperCase() + text.slice(1);
  };

  const confirmedSpecialties = (profile.specialties || [])
    .filter((sp) => sp.active && sp.verificationStatus === 'owner_confirmed')
    .map((sp) => sanitizeHighlightOption(sp.name))
    .filter((v): v is string => Boolean(v))
    .slice(0, 4);

  const confirmedAmenities = (profile.amenities || [])
    .filter((am) => am.active && am.verificationStatus === 'owner_confirmed')
    .map((am) => sanitizeHighlightOption(am.name))
    .filter((v): v is string => Boolean(v))
    .slice(0, 3);

  const questions: FeedbackQuestion[] = [];

  // 1. Overall Rating (Required)
  questions.push({
    id: 'q-overall-rating',
    prompt: flavor.ratingPrompt.en,
    type: 'rating',
    options: COMMON_RATING_OPTIONS,
    required: true,
    enabled: true,
    translations: {
      hi: { prompt: flavor.ratingPrompt.hi, options: RATING_OPTION_TRANSLATIONS.hi },
      mr: { prompt: flavor.ratingPrompt.mr, options: RATING_OPTION_TRANSLATIONS.mr },
      hinglish: { prompt: flavor.ratingPrompt.hinglish, options: RATING_OPTION_TRANSLATIONS.hinglish },
    },
  });

  // 2. Specific Products Tried/Purchased (when confirmed active products exist)
  if (confirmedProducts.length > 0) {
    questions.push({
      id: 'q-products-tried',
      prompt: flavor.productsPrompt.en,
      type: 'multiple',
      options: confirmedProducts,
      required: false,
      enabled: true,
      translations: {
        hi: { prompt: flavor.productsPrompt.hi, options: confirmedProducts },
        mr: { prompt: flavor.productsPrompt.mr, options: confirmedProducts },
        hinglish: { prompt: flavor.productsPrompt.hinglish, options: confirmedProducts },
      },
    });
  }

  // 3. Specific Services Availed (when confirmed active services exist)
  if (confirmedServices.length > 0) {
    questions.push({
      id: 'q-services-availed',
      prompt: flavor.servicesPrompt.en,
      type: 'multiple',
      options: confirmedServices,
      required: false,
      enabled: true,
      translations: {
        hi: { prompt: flavor.servicesPrompt.hi, options: confirmedServices },
        mr: { prompt: flavor.servicesPrompt.mr, options: confirmedServices },
        hinglish: { prompt: flavor.servicesPrompt.hinglish, options: confirmedServices },
      },
    });
  }

  // 4. Optional Staff-Assisted Question (ONLY when active owner_confirmed customer-facing staff exist)
  if (includeStaffQuestion) {
    const staffOptionsEn = [
      ...publicStaff.slice(0, 12).map((st) =>
        st.designation ? `${st.fullName} — ${st.designation}` : st.fullName,
      ),
      'Whole team / Not sure',
    ];
    const staffPromptEn =
      profile.uiConfiguration?.staffQuestionPrompt || 'Who assisted you during your visit?';

    questions.push({
      id: 'q-staff-assisted',
      prompt: staffPromptEn,
      type: 'single',
      options: staffOptionsEn,
      required: Boolean(profile.feedbackConfiguration?.staffQuestionRequired),
      enabled: true,
      translations: buildStaffQuestionTranslations(staffPromptEn, staffOptionsEn),
    });
  }

  // 5. Experience Highlights (Specialties + Amenities + Domain Attributes)
  const combinedHighlightsEn = Array.from(
    new Set([
      ...confirmedSpecialties,
      ...confirmedAmenities,
      ...flavor.defaultHighlights.en,
    ]),
  ).slice(0, 8);

  const buildLocalizedHighlights = (lang: 'hi' | 'mr' | 'hinglish'): string[] =>
    Array.from(
      new Set([
        ...confirmedSpecialties,
        ...confirmedAmenities,
        ...flavor.defaultHighlights[lang],
      ]),
    ).slice(0, 8);

  questions.push({
    id: 'q-experience-highlights',
    prompt: flavor.highlightsPrompt.en,
    type: 'multiple',
    options: combinedHighlightsEn,
    required: false,
    enabled: true,
    translations: {
      hi: { prompt: flavor.highlightsPrompt.hi, options: buildLocalizedHighlights('hi') },
      mr: { prompt: flavor.highlightsPrompt.mr, options: buildLocalizedHighlights('mr') },
      hinglish: { prompt: flavor.highlightsPrompt.hinglish, options: buildLocalizedHighlights('hinglish') },
    },
  });

  // 6. Recommendation Boolean Question
  questions.push({
    id: 'q-would-recommend',
    prompt: 'Would you recommend us to friends and family?',
    type: 'boolean',
    options: BOOLEAN_OPTIONS,
    required: false,
    enabled: true,
    translations: {
      hi: { prompt: 'क्या आप अपने दोस्तों और परिवार को हमारी सलाह देंगे?', options: BOOLEAN_OPTION_TRANSLATIONS.hi },
      mr: { prompt: 'तुम्ही मित्र आणि कुटुंबीयांना आमची शिफारस कराल का?', options: BOOLEAN_OPTION_TRANSLATIONS.mr },
      hinglish: { prompt: 'Kya aap friends aur family ko yahan aane ki salah denge?', options: BOOLEAN_OPTION_TRANSLATIONS.hinglish },
    },
  });

  // 7. Optional Open Written Note
  questions.push({
    id: 'q-open-feedback',
    prompt: 'Anything specific that stood out or made your visit memorable? (Optional)',
    type: 'text',
    options: [],
    required: false,
    enabled: true,
    placeholder: 'Share a quick note in your own words...',
    translations: {
      hi: {
        prompt: 'कोई खास बात जो आपको बहुत पसंद आई हो? (वैकल्पिक)',
        options: [],
        placeholder: 'अपने शब्दों में छोटा नोट लिखें...',
      },
      mr: {
        prompt: 'तुम्हाला विशेष आवडलेली एखादी गोष्ट सांगू इच्छिता? (पर्यायी)',
        options: [],
        placeholder: 'तुमच्या शब्दात थोडक्यात लिहा...',
      },
      hinglish: {
        prompt: 'Koi khaas baat jo aapko sabse acchi lagi ho? (Optional)',
        options: [],
        placeholder: 'Apne shabdon mein ek chhota note likhein...',
      },
    },
  });

  return questions;
}
