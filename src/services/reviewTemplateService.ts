import type {
  BusinessCategory,
  DynamicComposerCustomization,
  FeedbackQuestion,
  ReviewLanguage,
} from '../types';
import { extractDynamicComposerConfig } from '../utils/dynamicComposerConfig';

export type ComposerDomainKey =
  | 'food'
  | 'salon'
  | 'fitness'
  | 'hospitality'
  | 'healthcare'
  | 'retail'
  | 'automotive'
  | 'general';

export type BlankSentiment = 'positive' | 'neutral' | 'negative';

export type ComposerFieldId =
  | 'item'
  | 'itemExperience'
  | 'quality'
  | 'staff'
  | 'environment'
  | 'pricing'
  | 'overall';

export interface ComposerChoiceOption {
  id: string;
  sentiment: BlankSentiment;
  labels: Record<ReviewLanguage, string>;
  /** Conversational phrase used inside generated review sentences (never promotional). */
  clauses: Record<ReviewLanguage, string>;
}

export interface ComposerBlankField {
  id: ComposerFieldId;
  placeholder: Record<ReviewLanguage, string>;
  /** Category-adaptive label shown in screen-reader/tooltip accessibility */
  ariaLabel: Record<ReviewLanguage, string>;
  options?: ComposerChoiceOption[];
}

export interface ComposerSentenceStep {
  id: string;
  /** Template string with tokens like {{item}}, {{biz}}, {{itemExperience}} */
  sentenceTemplate: Record<ReviewLanguage, string>;
  fields: ComposerFieldId[];
}

export interface ComposerTemplateConfig {
  domain: ComposerDomainKey;
  heading: Record<ReviewLanguage, string>;
  subtitle: Record<ReviewLanguage, string>;
  itemLabel: Record<ReviewLanguage, string>;
  steps: ComposerSentenceStep[];
  fieldsById: Record<ComposerFieldId, ComposerBlankField>;
}

const COMMON_STAFF_OPTIONS: ComposerChoiceOption[] = [
  {
    id: 'staff_helpful',
    sentiment: 'positive',
    labels: {
      en: 'Very polite and helpful',
      hi: 'बहुत विनम्र और मददगार',
      mr: 'खूप विनम्र आणि मदतशीर',
      hinglish: 'bhot polite aur helpful',
    },
    clauses: {
      en: 'the staff were very polite and helpful',
      hi: 'स्टाफ बहुत विनम्र और मददगार था',
      mr: 'स्टाफ खूप विनम्र आणि मदत करणारा होता',
      hinglish: 'staff bhot polite aur helpful tha',
    },
  },
  {
    id: 'staff_friendly',
    sentiment: 'positive',
    labels: {
      en: 'Friendly',
      hi: 'मिलनसार',
      mr: 'मनमिळाऊ',
      hinglish: 'friendly aur ache',
    },
    clauses: {
      en: 'the staff were friendly',
      hi: 'स्टाफ का व्यवहार मिलनसार था',
      mr: 'स्टाफ खूप मनमिळाऊ होता',
      hinglish: 'staff ka behaviour friendly tha',
    },
  },
  {
    id: 'staff_professional',
    sentiment: 'positive',
    labels: {
      en: 'Calm and attentive',
      hi: 'शांत और ध्यान देने वाले',
      mr: 'शांत आणि लक्ष देणारे',
      hinglish: 'shaant aur attentive',
    },
    clauses: {
      en: 'the staff were calm and attentive',
      hi: 'स्टाफ शांत और पूरा ध्यान दे रहा था',
      mr: 'स्टाफ शांत होता आणि नीट लक्ष देत होता',
      hinglish: 'staff ne dhyan se baat suni',
    },
  },
  {
    id: 'staff_average',
    sentiment: 'neutral',
    labels: {
      en: 'Average',
      hi: 'ठीक-ठाक',
      mr: 'ठीकठाक',
      hinglish: 'theek-thaak',
    },
    clauses: {
      en: 'the staff interaction felt average',
      hi: 'स्टाफ का व्यवहार ठीक-ठाक था',
      mr: 'स्टाफची वागणूक सर्वसाधारण होती',
      hinglish: 'staff interaction theek-thaak tha',
    },
  },
  {
    id: 'staff_poor',
    sentiment: 'negative',
    labels: {
      en: 'Not very helpful',
      hi: 'ज़्यादा मददगार नहीं थे',
      mr: 'फारसे मदतशीर नव्हते',
      hinglish: 'zyada helpful nahi the',
    },
    clauses: {
      en: 'the staff did not seem very helpful',
      hi: 'स्टाफ ज़्यादा मददगार नहीं लगा',
      mr: 'स्टाफ फारसा मदतशीर वाटला नाही',
      hinglish: 'staff utna helpful nahi laga',
    },
  },
];

const COMMON_PRICING_OPTIONS: ComposerChoiceOption[] = [
  {
    id: 'price_value',
    sentiment: 'positive',
    labels: {
      en: 'Good value for money',
      hi: 'पैसे के हिसाब से बढ़िया',
      mr: 'पैशांच्या मानाने योग्य',
      hinglish: 'paisa vasool',
    },
    clauses: {
      en: 'the pricing felt like good value for money',
      hi: 'कीमत पैसे के हिसाब से बिल्कुल सही लगी',
      mr: 'दर पैशांच्या मानाने योग्य वाटले',
      hinglish: 'pricing paisa vasool lagi',
    },
  },
  {
    id: 'price_reasonable',
    sentiment: 'positive',
    labels: {
      en: 'Reasonably priced',
      hi: 'उचित दाम',
      mr: 'योग्य दर',
      hinglish: 'reasonable rate',
    },
    clauses: {
      en: 'the pricing was reasonable',
      hi: 'दाम काफी वाजिब थे',
      mr: 'दर बऱ्यापैकी योग्य होते',
      hinglish: 'pricing reasonable lagi',
    },
  },
  {
    id: 'price_slightly_high',
    sentiment: 'neutral',
    labels: {
      en: 'A little expensive',
      hi: 'थोड़ा महंगा लगा',
      mr: 'थोडं महाग वाटलं',
      hinglish: 'thoda mehenga laga',
    },
    clauses: {
      en: 'it felt a little on the expensive side',
      hi: 'दाम थोड़े ज़्यादा लगे',
      mr: 'किंमत थोडी महाग वाटली',
      hinglish: 'rate thoda mehenga laga',
    },
  },
  {
    id: 'price_worth',
    sentiment: 'positive',
    labels: {
      en: 'Worth the price',
      hi: 'दाम के लायक',
      mr: 'किंमतीला साजेशी',
      hinglish: 'worth the price',
    },
    clauses: {
      en: 'it felt worth the price',
      hi: 'जो दाम दिया उसके लायक अनुभव रहा',
      mr: 'किंमतीनुसार अनुभव समाधानकारक होता',
      hinglish: 'jo price dia us hisaab se sahi tha',
    },
  },
  {
    id: 'price_dissatisfied',
    sentiment: 'negative',
    labels: {
      en: 'Not satisfied with the pricing',
      hi: 'दाम से संतुष्ट नहीं',
      mr: 'दरांबाबत समाधानी नाही',
      hinglish: 'pricing sahi nahi lagi',
    },
    clauses: {
      en: 'I was not satisfied with the pricing',
      hi: 'मैं इसकी कीमत से संतुष्ट नहीं था',
      mr: 'दरांबाबत मी समाधानी नव्हतो',
      hinglish: 'pricing se zyada satisfied nahi tha',
    },
  },
];

const COMMON_OVERALL_OPTIONS: ComposerChoiceOption[] = [
  {
    id: 'overall_great',
    sentiment: 'positive',
    labels: {
      en: 'Had a great experience',
      hi: 'बहुत अच्छा अनुभव रहा',
      mr: 'खूप छान अनुभव आला',
      hinglish: 'bhot bhari experience rha',
    },
    clauses: {
      en: 'Overall, I had a great experience',
      hi: 'कुल मिलाकर मेरा अनुभव काफी अच्छा रहा',
      mr: 'एकंदरीत माझा अनुभव खूप छान होता',
      hinglish: 'Overall experience bhot acha rha',
    },
  },
  {
    id: 'overall_visit_again',
    sentiment: 'positive',
    labels: {
      en: 'Would visit again',
      hi: 'दोबारा आना चाहूँगा',
      mr: 'पुन्हा भेट द्यायला आवडेल',
      hinglish: 'dobara visit karunga',
    },
    clauses: {
      en: 'I would consider visiting again',
      hi: 'दोबारा फिर से यहाँ आना चाहूँगा',
      mr: 'पुन्हा इथे यायला नक्की आवडेल',
      hinglish: 'dobara aana pasand karunga',
    },
  },
  {
    id: 'overall_average',
    sentiment: 'neutral',
    labels: {
      en: 'Had an average experience',
      hi: 'औसत अनुभव रहा',
      mr: 'साधारण अनुभव होता',
      hinglish: 'average experience rha',
    },
    clauses: {
      en: 'Overall, it was an average experience',
      hi: 'कुल मिलाकर अनुभव ठीक-ठाक रहा',
      mr: 'एकंदरीत अनुभव सर्वसाधारण होता',
      hinglish: 'Overall experience average rha',
    },
  },
  {
    id: 'overall_might_visit',
    sentiment: 'neutral',
    labels: {
      en: 'Might visit again',
      hi: 'शायद दोबारा आऊँ',
      mr: 'कदाचित पुन्हा येईन',
      hinglish: 'shayad fir aau',
    },
    clauses: {
      en: 'I might consider visiting again',
      hi: 'हो सकता है आगे फिर आऊँ',
      mr: 'पुढे कदाचित पुन्हा भेट देईन',
      hinglish: 'shayad aage fir visit karu',
    },
  },
  {
    id: 'overall_not_satisfied',
    sentiment: 'negative',
    labels: {
      en: 'Was not fully satisfied',
      hi: 'पूरी तरह संतुष्ट नहीं था',
      mr: 'पूर्णपणे समाधानी नव्हतो',
      hinglish: 'poora satisfied nahi tha',
    },
    clauses: {
      en: 'Overall, I was not fully satisfied with this visit',
      hi: 'कुल मिलाकर मैं इस विजिट से पूरी तरह संतुष्ट नहीं था',
      mr: 'एकंदरीत या भेटीबद्दल मी पूर्ण समाधानी नव्हतो',
      hinglish: 'Overall is visit se poora satisfied nahi tha',
    },
  },
];

const FOOD_EXPERIENCE_OPTIONS: ComposerChoiceOption[] = [
  {
    id: 'exp_really_enjoyed',
    sentiment: 'positive',
    labels: {
      en: 'Really enjoyed it',
      hi: 'काफी पसंद आया',
      mr: 'खूप आवडलं',
      hinglish: 'bhot pasand aaya',
    },
    clauses: {
      en: 'I really enjoyed it',
      hi: 'मुझे यह काफी पसंद आया',
      mr: 'मला ते खूप आवडलं',
      hinglish: 'muje woh bhot pasand aaya',
    },
  },
  {
    id: 'exp_loved_taste',
    sentiment: 'positive',
    labels: {
      en: 'Loved the taste',
      hi: 'स्वाद बहुत अच्छा लगा',
      mr: 'चव खूप आवडली',
      hinglish: 'taste ekdm mast tha',
    },
    clauses: {
      en: 'I liked the taste',
      hi: 'इसका स्वाद मुझे बहुत अच्छा लगा',
      mr: 'त्याची चव मनापासून आवडली',
      hinglish: 'uska taste bhot acha laga',
    },
  },
  {
    id: 'exp_average',
    sentiment: 'neutral',
    labels: {
      en: 'Found it average',
      hi: 'स्वाद औसत लगा',
      mr: 'चव ठीकठाक वाटली',
      hinglish: 'taste average laga',
    },
    clauses: {
      en: 'I found it fairly average',
      hi: 'मुझे यह औसत लगा',
      mr: 'ते मला सर्वसाधारण वाटलं',
      hinglish: 'woh muje average laga',
    },
  },
  {
    id: 'exp_not_satisfied',
    sentiment: 'negative',
    labels: {
      en: 'Was not satisfied with it',
      hi: 'संतुष्ट नहीं था',
      mr: 'समाधानी नव्हतो',
      hinglish: 'satisfied nahi tha',
    },
    clauses: {
      en: 'I was not satisfied with it',
      hi: 'मैं इससे संतुष्ट नहीं था',
      mr: 'त्याबद्दल मी समाधानी नव्हतो',
      hinglish: 'ussey zyada satisfied nahi tha',
    },
  },
  {
    id: 'exp_prefer_different',
    sentiment: 'negative',
    labels: {
      en: 'Would have preferred something different',
      hi: 'कुछ और चुनना बेहतर रहता',
      mr: 'दुसरं काहीतरी घेतलं असतं तर बरं झालं असतं',
      hinglish: 'kuch aur try karta toh acha hota',
    },
    clauses: {
      en: 'I would have preferred something different',
      hi: 'मुझे लगा कुछ और ट्राई करना बेहतर रहता',
      mr: 'मला वाटलं दुसरं काहीतरी घेतलं असतं तर बरं झालं असतं',
      hinglish: 'lagta hai kuch aur lena better hota',
    },
  },
];

const FOOD_QUALITY_OPTIONS: ComposerChoiceOption[] = [
  {
    id: 'qual_fresh_tasty',
    sentiment: 'positive',
    labels: {
      en: 'Fresh and flavorful',
      hi: 'ताज़ा और स्वादिष्ट',
      mr: 'ताजं आणि चविष्ट',
      hinglish: 'taaza aur tasty',
    },
    clauses: {
      en: 'it tasted fresh and flavorful',
      hi: 'यह बिल्कुल ताज़ा और स्वादिष्ट लगा',
      mr: 'ते ताजं आणि चविष्ट लागलं',
      hinglish: 'taaza aur tasty laga',
    },
  },
  {
    id: 'qual_good_portion',
    sentiment: 'positive',
    labels: {
      en: 'Good portion and well made',
      hi: 'अच्छी मात्रा और सही तैयारी',
      mr: 'चांगलं प्रमाण आणि नीट बनवलेलं',
      hinglish: 'portion acha tha aur sahi bana tha',
    },
    clauses: {
      en: 'the portion was filling and well made',
      hi: 'मात्रा अच्छी थी और ठीक से तैयार किया गया था',
      mr: 'प्रमाण चांगलं होतं आणि नीट बनवलं होतं',
      hinglish: 'quantity achi thi aur sahi bana tha',
    },
  },
  {
    id: 'qual_okay',
    sentiment: 'neutral',
    labels: {
      en: 'Okay, nothing standout',
      hi: 'ठीक था, कुछ खास नहीं',
      mr: 'ठीक होतं, फार विशेष नाही',
      hinglish: 'theek tha, kuch khaas nahi',
    },
    clauses: {
      en: 'the quality was okay',
      hi: 'क्वालिटी ठीक-ठाक रही',
      mr: 'दर्जा सर्वसाधारण होता',
      hinglish: 'quality okay-okay thi',
    },
  },
  {
    id: 'qual_not_fresh',
    sentiment: 'negative',
    labels: {
      en: 'Could be fresher / tastier',
      hi: 'ज़्यादा ताज़ा या बेहतर हो सकता था',
      mr: 'अधिक ताजं किंवा चविष्ट असायला हवं होतं',
      hinglish: 'thoda aur fresh/tasty ho sakta tha',
    },
    clauses: {
      en: 'the taste and freshness could have been better',
      hi: 'ताज़गी और स्वाद थोड़ा और बेहतर हो सकता था',
      mr: 'चव आणि ताजेपणा अधिक चांगला असायला हवा होता',
      hinglish: 'taste aur freshness thodi aur better ho sakti thi',
    },
  },
];

const SERVICE_EXPERIENCE_OPTIONS: ComposerChoiceOption[] = [
  {
    id: 'svc_exp_very_happy',
    sentiment: 'positive',
    labels: {
      en: 'Really happy with the result',
      hi: 'नतीजे से बहुत खुश हूँ',
      mr: 'रिझल्टमुळे खूप समाधानी आहे',
      hinglish: 'result bhot pasand aaya',
    },
    clauses: {
      en: 'I was really happy with how it turned out',
      hi: 'मैं इसके नतीजे से काफी खुश हूँ',
      mr: 'याच्या रिझल्टमुळे मी खूप खूश आहे',
      hinglish: 'result bhot acha laga',
    },
  },
  {
    id: 'svc_exp_matched',
    sentiment: 'positive',
    labels: {
      en: 'Done just as I asked',
      hi: 'जैसा बोला वैसा ही किया',
      mr: 'मी सांगितल्याप्रमाणेच झालं',
      hinglish: 'jaisa bola waisa hi kia',
    },
    clauses: {
      en: 'it was done just the way I asked',
      hi: 'जैसा मैंने बताया था वैसा ही काम हुआ',
      mr: 'मी जसं सांगितलं होतं तसंच काम झालं',
      hinglish: 'jaisa maine bola tha waisa hi kia',
    },
  },
  {
    id: 'svc_exp_average',
    sentiment: 'neutral',
    labels: {
      en: 'Turned out average',
      hi: 'औसत रहा',
      mr: 'सर्वसाधारण झालं',
      hinglish: 'average rha',
    },
    clauses: {
      en: 'it turned out average overall',
      hi: 'काम ठीक-ठाक रहा',
      mr: 'एकंदरीत काम ठीकठाक झालं',
      hinglish: 'kaam average rha',
    },
  },
  {
    id: 'svc_exp_not_happy',
    sentiment: 'negative',
    labels: {
      en: 'Was not satisfied with it',
      hi: 'संतुष्ट नहीं था',
      mr: 'समाधानी नव्हतो',
      hinglish: 'satisfied nahi tha',
    },
    clauses: {
      en: 'I was not satisfied with the outcome',
      hi: 'मैं इसके नतीजे से संतुष्ट नहीं था',
      mr: 'या परिणामाबाबत मी समाधानी नव्हतो',
      hinglish: 'result se satisfied nahi tha',
    },
  },
];

const ENVIRONMENT_OPTIONS: Record<'food' | 'salon' | 'fitness' | 'hospitality' | 'general', ComposerChoiceOption[]> = {
  food: [
    {
      id: 'env_clean_cozy',
      sentiment: 'positive',
      labels: { en: 'Clean and comfortable', hi: 'साफ और आरामदायक', mr: 'स्वच्छ आणि आरामदायी', hinglish: 'saaf aur comfortable' },
      clauses: { en: 'the seating and prep space looked clean and comfortable', hi: 'जगह साफ-सुथरी और आरामदायक थी', mr: 'जागा स्वच्छ आणि आरामदायी होती', hinglish: 'jagah saaf aur comfortable thi' },
    },
    {
      id: 'env_okay',
      sentiment: 'neutral',
      labels: { en: 'Okay', hi: 'ठीक-ठाक', mr: 'ठीकठाक', hinglish: 'theek-thaak' },
      clauses: { en: 'the ambience was okay', hi: 'माहौल ठीक-ठाक था', mr: 'वातावरण ठीक होतं', hinglish: 'ambience theek-thaak tha' },
    },
    {
      id: 'env_crowded',
      sentiment: 'negative',
      labels: { en: 'A bit messy / cramped', hi: 'थोड़ी अव्यवस्थित', mr: 'थोडी गोंधळलेली / अस्वच्छ', hinglish: 'thodi messy lagi' },
      clauses: { en: 'the space could have been cleaner and better managed', hi: 'सफाई और व्यवस्था बेहतर हो सकती थी', mr: 'स्वच्छता आणि व्यवस्था अधिक चांगली हवी होती', hinglish: 'safai aur management thoda better ho sakta tha' },
    },
  ],
  salon: [
    {
      id: 'env_hygienic',
      sentiment: 'positive',
      labels: { en: 'Clean and hygienic', hi: 'साफ और स्वच्छ', mr: 'स्वच्छ आणि नीटनेटके', hinglish: 'saaf aur hygienic' },
      clauses: { en: 'the studio was clean and hygienic', hi: 'स्टूडियो काफी साफ और स्वच्छ लगा', mr: 'स्टुडिओ स्वच्छ आणि नीटनेटका होता', hinglish: 'studio ekdm saaf aur hygienic tha' },
    },
    {
      id: 'env_okay',
      sentiment: 'neutral',
      labels: { en: 'Acceptable', hi: 'ठीक था', mr: 'ठीक होतं', hinglish: 'theek tha' },
      clauses: { en: 'cleanliness was acceptable', hi: 'सफाई ठीक थी', mr: 'स्वच्छता ठीक होती', hinglish: 'safai theek thi' },
    },
    {
      id: 'env_needs_care',
      sentiment: 'negative',
      labels: { en: 'Needs better cleanliness', hi: 'सफाई में सुधार की ज़रूरत', mr: 'स्वच्छतेकडे लक्ष देण्याची गरज', hinglish: 'safai aur achi ho sakti thi' },
      clauses: { en: 'cleanliness needed more attention', hi: 'सफाई पर थोड़ा और ध्यान दिया जाना चाहिए था', mr: 'स्वच्छतेकडे अधिक लक्ष द्यायला हवे होते', hinglish: 'safai pe aur dhyan chahiye tha' },
    },
  ],
  fitness: [
    {
      id: 'env_well_maintained',
      sentiment: 'positive',
      labels: { en: 'Clean floor and solid equipment', hi: 'साफ जगह और बढ़िया उपकरण', mr: 'स्वच्छ जागा आणि चांगली उपकरणे', hinglish: 'clean space aur achi machines' },
      clauses: { en: 'the equipment and workout area were well kept', hi: 'जिम के उपकरण और जगह अच्छी तरह से रखे थे', mr: 'उपकरणे आणि वर्कआऊट एरिया स्वच्छ होता', hinglish: 'equipment aur floor clean tha' },
    },
    {
      id: 'env_okay',
      sentiment: 'neutral',
      labels: { en: 'Usable, nothing special', hi: 'कामचलाऊ, ठीक-ठाक', mr: 'वापरण्यायोग्य, साधारण', hinglish: 'theek-thaak' },
      clauses: { en: 'the facility was okay overall', hi: 'सुविधा ठीक-ठाक थी', mr: 'सुविधा सर्वसाधारण होत्या', hinglish: 'facility okay thi' },
    },
    {
      id: 'env_maintenance',
      sentiment: 'negative',
      labels: { en: 'Equipment / hygiene needed work', hi: 'उपकरण या सफाई ठीक नहीं लगी', mr: 'उपकरणे किंवा स्वच्छता कमी पडली', hinglish: 'machines/safai theek nahi lagi' },
      clauses: { en: 'equipment maintenance and cleanliness needed work', hi: 'उपकरणों के रखरखाव और सफाई में सुधार की जरूरत लगी', mr: 'उपकरणांची देखभाल आणि स्वच्छता सुधारायला हवी', hinglish: 'equipment maintenance aur safai better honi chahiye' },
    },
  ],
  hospitality: [
    {
      id: 'env_clean_rooms',
      sentiment: 'positive',
      labels: { en: 'Clean rooms and convenient location', hi: 'साफ कमरे और अच्छी लोकेशन', mr: 'स्वच्छ खोल्या आणि सोयीची जागा', hinglish: 'clean rooms aur achi location' },
      clauses: { en: 'the rooms were clean and the location was convenient', hi: 'कमरे साफ थे और लोकेशन सुविधाजनक थी', mr: 'खोल्या स्वच्छ होत्या आणि लोकेशन सोयीचे होते', hinglish: 'rooms clean the aur location bhi convenient thi' },
    },
    {
      id: 'env_okay',
      sentiment: 'neutral',
      labels: { en: 'Standard stay', hi: 'सामान्य रहा', mr: 'सर्वसाधारण होतं', hinglish: 'standard rha' },
      clauses: { en: 'the rooms and setup were standard', hi: 'कमरे और सुविधाएं ठीक-ठाक थीं', mr: 'खोल्या आणि सुविधा ठीक होत्या', hinglish: 'rooms aur setup theek-thaak tha' },
    },
    {
      id: 'env_subpar',
      sentiment: 'negative',
      labels: { en: 'Cleanliness or upkeep lacked', hi: 'सफाई या रखरखाव कमज़ोर था', mr: 'स्वच्छता किंवा देखभाल कमी होती', hinglish: 'safai/upkeep kam laga' },
      clauses: { en: 'cleanliness and room upkeep fell short', hi: 'सफाई और कमरों के रखरखाव में कमी दिखी', mr: 'स्वच्छता आणि खोलीच्या देखभालीत कमतरता जाणवली', hinglish: 'cleanliness aur room upkeep weak laga' },
    },
  ],
  general: [
    {
      id: 'env_clean',
      sentiment: 'positive',
      labels: { en: 'Clean and well organized', hi: 'साफ और व्यवस्थित', mr: 'स्वच्छ आणि सुव्यवस्थित', hinglish: 'saaf aur organized' },
      clauses: { en: 'the place was clean and organized', hi: 'जगह साफ और व्यवस्थित थी', mr: 'जागा स्वच्छ आणि सुव्यवस्थित होती', hinglish: 'jagah saaf aur organized thi' },
    },
    {
      id: 'env_okay',
      sentiment: 'neutral',
      labels: { en: 'Okay', hi: 'ठीक-ठाक', mr: 'ठीकठाक', hinglish: 'theek-thaak' },
      clauses: { en: 'the setup felt average', hi: 'व्यवस्था ठीक-ठाक थी', mr: 'व्यवस्था सर्वसाधारण होती', hinglish: 'setup theek-thaak tha' },
    },
    {
      id: 'env_needs_improvement',
      sentiment: 'negative',
      labels: { en: 'Could be better maintained', hi: 'बेहतर रखरखाव की ज़रूरत', mr: 'अधिक चांगल्या देखभालीची गरज', hinglish: 'better maintain ho sakta tha' },
      clauses: { en: 'the space needed better upkeep', hi: 'रखरखाव थोड़ा और बेहतर हो सकता था', mr: 'जागेची देखभाल अधिक चांगली असायला हवी होती', hinglish: 'upkeep aur better ho sakta tha' },
    },
  ],
};

export function mapCategoryToComposerDomain(
  category?: BusinessCategory | string,
  subcategoryName?: string,
): ComposerDomainKey {
  const hay = `${category || ''} ${subcategoryName || ''}`.toLowerCase();
  if (/restaurant|fast food|street food|cafe|café|bakery|shawarma|pizza|burger|food|sweet|dhaba/.test(hay)) {
    return 'food';
  }
  if (/hair salon|beauty salon|spa|salon|parlour|parlor|barber|skin|wellness/.test(hay)) {
    return 'salon';
  }
  if (/gym|fitness|yoga|crossfit|pilates/.test(hay)) {
    return 'fitness';
  }
  if (/hotel|resort|residency|hostel|homestay|lodge|stay/.test(hay)) {
    return 'hospitality';
  }
  if (/health|clinic|dental|hospital|diagnostic|physio|pharmacy/.test(hay)) {
    return 'healthcare';
  }
  if (/auto|car|bike|garage|detailing|mechanic|motor/.test(hay)) {
    return 'automotive';
  }
  if (/retail|clothing|apparel|jewelry|jewellery|gold|shop|store|mart|boutique/.test(hay)) {
    return 'retail';
  }
  return 'general';
}

const HEADING_STRINGS: Record<ReviewLanguage, string> = {
  en: 'Share Your Experience',
  hi: 'अपना अनुभव साझा करें',
  mr: 'तुमचा अनुभव शेअर करा',
  hinglish: 'Apna Experience Share Karein',
};

const SUBTITLE_STRINGS: Record<ReviewLanguage, string> = {
  en: 'A few quick selections will help you put your experience into words.',
  hi: 'बस कुछ विकल्प चुनें और आपका रिव्यू अपने आप तैयार हो जाएगा।',
  mr: 'काही सोपे पर्याय निवडा आणि तुमचा रिव्ह्यू सहज तयार होईल.',
  hinglish: 'Bas kuch quick options select karein aur aapka review words me ready ho jayega.',
};

function makeFields(domain: ComposerDomainKey): Record<ComposerFieldId, ComposerBlankField> {
  const isFood = domain === 'food';
  const envGroup: keyof typeof ENVIRONMENT_OPTIONS =
    domain === 'food'
      ? 'food'
      : domain === 'salon'
        ? 'salon'
        : domain === 'fitness'
          ? 'fitness'
          : domain === 'hospitality'
            ? 'hospitality'
            : 'general';

  return {
    item: {
      id: 'item',
      placeholder: {
        en: isFood ? 'Select a product' : 'Select a service / item',
        hi: isFood ? 'आइटम चुनें' : 'सेवा / आइटम चुनें',
        mr: isFood ? 'पदार्थ निवडा' : 'सेवा / वस्तू निवडा',
        hinglish: isFood ? 'Item select karein' : 'Service / item select karein',
      },
      ariaLabel: {
        en: 'Product or service experienced',
        hi: 'उत्पाद या सेवा चुनें',
        mr: 'उत्पादन किंवा सेवा निवडा',
        hinglish: 'Product ya service chunein',
      },
    },
    itemExperience: {
      id: 'itemExperience',
      placeholder: {
        en: 'Select your experience',
        hi: 'अनुभव चुनें',
        mr: 'अनुभव निवडा',
        hinglish: 'Experience chunein',
      },
      ariaLabel: {
        en: 'Experience with selected item',
        hi: 'चुने हुए आइटम का अनुभव',
        mr: 'निवडलेल्या बाबीचा अनुभव',
        hinglish: 'Item ka experience',
      },
      options: isFood ? FOOD_EXPERIENCE_OPTIONS : SERVICE_EXPERIENCE_OPTIONS,
    },
    quality: {
      id: 'quality',
      placeholder: {
        en: 'Select your opinion',
        hi: 'अपनी राय चुनें',
        mr: 'तुमचे मत निवडा',
        hinglish: 'Apna opinion chunein',
      },
      ariaLabel: {
        en: 'Opinion on quality',
        hi: 'गुणवत्ता पर राय',
        mr: 'दर्जाबाबत मत',
        hinglish: 'Quality pe opinion',
      },
      options: isFood ? FOOD_QUALITY_OPTIONS : SERVICE_EXPERIENCE_OPTIONS,
    },
    staff: {
      id: 'staff',
      placeholder: {
        en: 'Select staff experience',
        hi: 'स्टाफ व्यवहार चुनें',
        mr: 'स्टाफ अनुभव निवडा',
        hinglish: 'Staff experience chunein',
      },
      ariaLabel: {
        en: 'Staff behaviour and helpfulness',
        hi: 'स्टाफ व्यवहार',
        mr: 'स्टाफ अनुभव',
        hinglish: 'Staff experience',
      },
      options: COMMON_STAFF_OPTIONS,
    },
    environment: {
      id: 'environment',
      placeholder: {
        en:
          domain === 'hospitality'
            ? 'Select room & location'
            : domain === 'fitness'
              ? 'Select equipment & cleanliness'
              : 'Select cleanliness & setup',
        hi: 'साफ-सफाई / माहौल चुनें',
        mr: 'स्वच्छता व वातावरण निवडा',
        hinglish: 'Safai / setup chunein',
      },
      ariaLabel: {
        en: 'Cleanliness and space setup',
        hi: 'सफाई और माहौल',
        mr: 'स्वच्छता आणि वातावरण',
        hinglish: 'Cleanliness aur setup',
      },
      options: ENVIRONMENT_OPTIONS[envGroup],
    },
    pricing: {
      id: 'pricing',
      placeholder: {
        en: 'Select pricing experience',
        hi: 'दाम का अनुभव चुनें',
        mr: 'दरांबाबत अनुभव निवडा',
        hinglish: 'Pricing experience chunein',
      },
      ariaLabel: {
        en: 'Pricing experience',
        hi: 'कीमत पर राय',
        mr: 'दरांबाबत मत',
        hinglish: 'Pricing opinion',
      },
      options: COMMON_PRICING_OPTIONS,
    },
    overall: {
      id: 'overall',
      placeholder: {
        en: 'Select overall impression',
        hi: 'कुल अनुभव चुनें',
        mr: 'एकूण अनुभव निवडा',
        hinglish: 'Overall impression chunein',
      },
      ariaLabel: {
        en: 'Overall impression',
        hi: 'कुल मिलाकर अनुभव',
        mr: 'एकंदरीत अनुभव',
        hinglish: 'Overall impression',
      },
      options: COMMON_OVERALL_OPTIONS,
    },
  };
}

function makeSteps(domain: ComposerDomainKey): ComposerSentenceStep[] {
  if (domain === 'food') {
    return [
      {
        id: 'step_lead',
        sentenceTemplate: {
          en: 'I recently tried {{item}} at {{biz}}, and {{itemExperience}}.',
          hi: 'मैंने हाल ही में {{biz}} में {{item}} ट्राई किया और {{itemExperience}}।',
          mr: 'मी नुकतंच {{biz}} मध्ये {{item}} घेतलं आणि {{itemExperience}}.',
          hinglish: 'Maine abhi {{biz}} pe {{item}} try kia aur {{itemExperience}}.',
        },
        fields: ['item', 'itemExperience'],
      },
      {
        id: 'step_quality',
        sentenceTemplate: {
          en: 'For the taste and quality, {{quality}}.',
          hi: 'स्वाद और क्वालिटी की बात करें तो {{quality}}।',
          mr: 'चव आणि दर्जाबद्दल बोलायचं तर {{quality}}.',
          hinglish: 'Taste aur quality ki baat karein toh {{quality}}.',
        },
        fields: ['quality'],
      },
      {
        id: 'step_staff_env',
        sentenceTemplate: {
          en: 'At the counter, {{staff}}, and {{environment}}.',
          hi: 'यहाँ {{staff}} और {{environment}}।',
          mr: 'इथे {{staff}}, आणि {{environment}}.',
          hinglish: 'Idhr {{staff}}, aur {{environment}}.',
        },
        fields: ['staff', 'environment'],
      },
      {
        id: 'step_pricing',
        sentenceTemplate: {
          en: 'Regarding value, {{pricing}}.',
          hi: 'दाम के लिहाज़ से {{pricing}}।',
          mr: 'किंमतीबद्दल सांगायचं तर {{pricing}}.',
          hinglish: 'Price ke hisaab se {{pricing}}.',
        },
        fields: ['pricing'],
      },
      {
        id: 'step_overall',
        sentenceTemplate: {
          en: '{{overall}}.',
          hi: '{{overall}}।',
          mr: '{{overall}}.',
          hinglish: '{{overall}}.',
        },
        fields: ['overall'],
      },
    ];
  }

  return [
    {
      id: 'step_lead',
      sentenceTemplate: {
        en: 'I visited {{biz}} for {{item}}, and {{itemExperience}}.',
        hi: 'मैं {{biz}} में {{item}} के लिए आया था और {{itemExperience}}।',
        mr: 'मी {{biz}} मध्ये {{item}} साठी आलो होतो आणि {{itemExperience}}.',
        hinglish: 'Main {{biz}} pe {{item}} ke liye gaya tha aur {{itemExperience}}.',
      },
      fields: ['item', 'itemExperience'],
    },
    {
      id: 'step_quality',
      sentenceTemplate: {
        en: 'When it came to the result, {{quality}}.',
        hi: 'काम के नतीजे की बात करें तो {{quality}}।',
        mr: 'कामाच्या दर्जाबाबत बोलायचं तर {{quality}}.',
        hinglish: 'Result ki baat karein toh {{quality}}.',
      },
      fields: ['quality'],
    },
    {
      id: 'step_staff_env',
      sentenceTemplate: {
        en: 'During the visit, {{staff}}, and {{environment}}.',
        hi: 'विजिट के दौरान {{staff}} और {{environment}}।',
        mr: 'भेटीदरम्यान {{staff}}, आणि {{environment}}.',
        hinglish: 'Visit ke time {{staff}}, aur {{environment}}.',
      },
      fields: ['staff', 'environment'],
    },
    {
      id: 'step_pricing',
      sentenceTemplate: {
        en: 'On pricing, {{pricing}}.',
        hi: 'दाम की बात करें तो {{pricing}}।',
        mr: 'दरांबाबत बोलायचं तर {{pricing}}.',
        hinglish: 'Pricing ke hisaab se {{pricing}}.',
      },
      fields: ['pricing'],
    },
    {
      id: 'step_overall',
      sentenceTemplate: {
        en: '{{overall}}.',
        hi: '{{overall}}।',
        mr: '{{overall}}.',
        hinglish: '{{overall}}.',
      },
      fields: ['overall'],
    },
  ];
}

const COMPOSER_LANGS: ReviewLanguage[] = ['en', 'hi', 'mr', 'hinglish'];
const COMPOSER_FIELD_IDS = new Set<ComposerFieldId>([
  'item',
  'itemExperience',
  'quality',
  'staff',
  'environment',
  'pricing',
  'overall',
]);

function fillLocalizedRecord(
  base: Record<ReviewLanguage, string>,
  override?: Partial<Record<ReviewLanguage, string>>,
): Record<ReviewLanguage, string> {
  if (!override) return { ...base };
  const enVal = (override.en || '').trim() || base.en;
  return {
    en: enVal,
    hi: (override.hi || '').trim() || (override.en ? enVal : base.hi),
    mr: (override.mr || '').trim() || (override.en ? enVal : base.mr),
    hinglish: (override.hinglish || '').trim() || (override.en ? enVal : base.hinglish),
  };
}

function synthesizeClauseFromLabel(
  label: string,
  fieldId: Exclude<ComposerFieldId, 'item'>,
  lang: ReviewLanguage,
): string {
  const clean = label.trim().replace(/[.!?।]+$/, '');
  if (!clean) return '';
  if (lang !== 'en') return clean;
  const startsWithSubjectOrVerb =
    /^(i |it |they |the |this |we |really |loved |enjoyed |found |had |would |might |was |were |did |didn't |not |couldn't |very |good |great |fair |okay |average )/i.test(
      clean,
    );
  if (startsWithSubjectOrVerb) return clean;
  if (fieldId === 'staff') return `the staff were ${clean.charAt(0).toLowerCase()}${clean.slice(1)}`;
  if (fieldId === 'overall') return `overall, ${clean.charAt(0).toLowerCase()}${clean.slice(1)}`;
  return `it was ${clean.charAt(0).toLowerCase()}${clean.slice(1)}`;
}

function extractStepFields(
  sentenceTemplate: Record<ReviewLanguage, string>,
  fallbackFields: ComposerFieldId[],
): ComposerFieldId[] {
  const found: ComposerFieldId[] = [];
  for (const tpl of Object.values(sentenceTemplate)) {
    const matches = tpl.matchAll(/\{\{([a-zA-Z]+)\}\}/g);
    for (const m of matches) {
      const token = m[1] as ComposerFieldId;
      if (COMPOSER_FIELD_IDS.has(token) && !found.includes(token)) {
        found.push(token);
      }
    }
  }
  return found.length > 0 ? found : fallbackFields;
}

export const ReviewTemplateService = {
  getTemplateForCategory(
    category?: BusinessCategory | string,
    subcategoryName?: string,
  ): ComposerTemplateConfig {
    const domain = mapCategoryToComposerDomain(category, subcategoryName);
    const isFood = domain === 'food';
    return {
      domain,
      heading: HEADING_STRINGS,
      subtitle: SUBTITLE_STRINGS,
      itemLabel: {
        en: isFood ? 'Item tried' : 'Service / item',
        hi: isFood ? 'ऑर्डर किया आइटम' : 'सेवा / आइटम',
        mr: isFood ? 'घेतलेला पदार्थ' : 'सेवा / वस्तू',
        hinglish: isFood ? 'Try kia item' : 'Service / item',
      },
      steps: makeSteps(domain),
      fieldsById: makeFields(domain),
    };
  },

  applyCustomization(
    baseTemplate: ComposerTemplateConfig,
    customization?: DynamicComposerCustomization,
  ): ComposerTemplateConfig {
    if (!customization) return baseTemplate;

    const heading = fillLocalizedRecord(baseTemplate.heading, customization.heading);
    const subtitle = fillLocalizedRecord(baseTemplate.subtitle, customization.subtitle);

    const stepOverrideMap = new Map(
      (customization.steps || []).map((step) => [step.id, step]),
    );
    const mergedSteps: ComposerSentenceStep[] = [];
    for (const baseStep of baseTemplate.steps) {
      const ov = stepOverrideMap.get(baseStep.id);
      if (ov?.enabled === false) continue;
      const sentenceTemplate = fillLocalizedRecord(baseStep.sentenceTemplate, ov?.sentenceTemplate);
      mergedSteps.push({
        id: baseStep.id,
        sentenceTemplate,
        fields: extractStepFields(sentenceTemplate, baseStep.fields),
      });
    }
    const finalSteps = mergedSteps.length > 0 ? mergedSteps : baseTemplate.steps;

    const fieldsById = { ...baseTemplate.fieldsById };
    if (customization.fields) {
      for (const fieldId of Object.keys(baseTemplate.fieldsById) as ComposerFieldId[]) {
        const baseField = baseTemplate.fieldsById[fieldId];
        const fieldOverride = customization.fields[fieldId];
        if (!fieldOverride) continue;

        const nextPlaceholder = fillLocalizedRecord(
          baseField.placeholder,
          fieldOverride.placeholder,
        );

        let nextOptions = baseField.options;
        if (fieldId !== 'item' && Array.isArray(fieldOverride.options) && fieldOverride.options.length > 0) {
          const baseOptMap = new Map((baseField.options || []).map((o) => [o.id, o]));
          nextOptions = fieldOverride.options.map((customOpt) => {
            const matchedBase = baseOptMap.get(customOpt.id);
            const fallbackLabelEn = customOpt.labels.en || matchedBase?.labels.en || customOpt.id;
            const labels: Record<ReviewLanguage, string> = {
              en: (customOpt.labels.en || '').trim() || matchedBase?.labels.en || fallbackLabelEn,
              hi:
                (customOpt.labels.hi || '').trim() ||
                (customOpt.labels.en && matchedBase?.labels.en !== customOpt.labels.en
                  ? fallbackLabelEn
                  : matchedBase?.labels.hi || fallbackLabelEn),
              mr:
                (customOpt.labels.mr || '').trim() ||
                (customOpt.labels.en && matchedBase?.labels.en !== customOpt.labels.en
                  ? fallbackLabelEn
                  : matchedBase?.labels.mr || fallbackLabelEn),
              hinglish:
                (customOpt.labels.hinglish || '').trim() ||
                (customOpt.labels.en && matchedBase?.labels.en !== customOpt.labels.en
                  ? fallbackLabelEn
                  : matchedBase?.labels.hinglish || fallbackLabelEn),
            };
            const clauses = {} as Record<ReviewLanguage, string>;
            for (const lang of COMPOSER_LANGS) {
              const explicitClause = (customOpt.clauses?.[lang] || '').trim();
              if (explicitClause) {
                clauses[lang] = explicitClause;
              } else if (
                matchedBase &&
                labels[lang].trim() === matchedBase.labels[lang].trim() &&
                customOpt.sentiment === matchedBase.sentiment
              ) {
                clauses[lang] = matchedBase.clauses[lang];
              } else {
                clauses[lang] = synthesizeClauseFromLabel(labels[lang], fieldId, lang);
              }
            }
            return {
              id: customOpt.id,
              sentiment: customOpt.sentiment,
              labels,
              clauses,
            };
          });
        }

        fieldsById[fieldId] = {
          ...baseField,
          placeholder: nextPlaceholder,
          ...(nextOptions ? { options: nextOptions } : {}),
        };
      }
    }

    return {
      ...baseTemplate,
      heading,
      subtitle,
      steps: finalSteps,
      fieldsById,
    };
  },

  getTemplateForBusiness(profile: {
    category?: BusinessCategory | string;
    subcategoryName?: string;
    questions?: FeedbackQuestion[];
  }): ComposerTemplateConfig {
    const base = this.getTemplateForCategory(profile.category, profile.subcategoryName);
    const customization = extractDynamicComposerConfig(profile.questions);
    return this.applyCustomization(base, customization);
  },
};
