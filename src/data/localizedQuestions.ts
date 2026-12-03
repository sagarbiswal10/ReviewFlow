import type { FeedbackQuestion, LocalizedQuestionContent, ReviewLanguage } from '../types';

export interface LocalizedOptionItem {
  canonicalValue: string;
  displayLabel: string;
}

export interface LocalizedFormUiStrings {
  languageSelectorLabel: string;
  languageSelectorHint: string;
  shareFeedbackHeading: string;
  quickCheckinBadge: string;
  quickFeedbackBadge: string;
  holo3dBadge: string;
  softTouchBadge: string;
  requiredLabel: string;
  optionalLabel: string;
  selectMultipleLabel: string;
  tapExpressionLabel: string;
  generateReviewButton: string;
  generatingReviewButton: string;
  writingProgressHint: string;
  textAreaPlaceholderDefault: string;
  answerCountLabel: (answered: number, total: number) => string;
  ratingLabels: [string, string, string, string, string];
  step2ReviewHeading: string;
  step2Subtitle: string;
  copyReviewButton: string;
  copiedButton: string;
  postOnGoogleButton: string;
  editReviewButton: string;
  doneEditingButton: string;
  regenerateButton: string;
  backButton: string;
  instantHeaderTitle: string;
  instantReadySubtitle: string;
  instantFooterHint: string;
  instantReviewCardLabel: (index: number) => string;
  instantOptionLabels: [string, string, string, string, string];
  instantRefreshButton: string;
  instantCopyAndOpenButton: string;
  instantOpenGoogleAgainButton: string;
}

type LangMap = Partial<Record<ReviewLanguage, string>>;

const PROMPT_TRANSLATIONS: Record<string, LangMap> = {
  // Hair Salons
  'Which service did you take today?': {
    mr: 'आज तुम्ही कोणती सेवा घेतली?',
    hi: 'आज आपने कौन सी सेवा ली?',
    hinglish: 'Aaj aapne kaun si service li?',
  },
  'How did your styling turn out?': {
    mr: 'तुमची हेअरस्टाईल आणि लूक कसा वाटला?',
    hi: 'आपकी स्टाइलिंग और लुक कैसा रहा?',
    hinglish: 'Aapki styling aur look kaisa raha?',
  },
  'How were your stylist, wait time, and hygiene?': {
    mr: 'स्टायलिस्ट, प्रतीक्षा वेळ आणि स्वच्छता कशी होती?',
    hi: 'स्टाइलिस्ट, प्रतीक्षा समय और स्वच्छता कैसी रही?',
    hinglish: 'Stylist, wait time aur cleanliness kaisi rahi?',
  },
  'Would you visit us again?': {
    mr: 'तुम्ही पुन्हा भेट द्याल का?',
    hi: 'क्या आप फिर से आना चाहेंगे?',
    hinglish: 'Kya aap dobara visit karna chahenge?',
  },
  'Any specific detail? (Optional)': {
    mr: 'काही विशेष अनुभव सांगायचा आहे का? (ऐच्छिक)',
    hi: 'कोई खास बात बताना चाहेंगे? (वैकल्पिक)',
    hinglish: 'Koi special baat share karni hai? (Optional)',
  },
  'What service did you visit us for?': {
    mr: 'आज तुम्ही कोणत्या सर्व्हिससाठी आला होता?',
    hi: 'आज आप किस सर्विस के लिए आए थे?',
    hinglish: 'Aaj aap kis service ke liye aaye the?',
  },
  'What services did you visit us for?': {
    mr: 'आज तुम्ही कोणत्या सर्व्हिसेससाठी आला होता?',
    hi: 'आज आप किन सर्विसेस के लिए आए थे?',
    hinglish: 'Aaj aap kin services ke liye aaye the?',
  },
  'Which service did you visit us for?': {
    mr: 'आज तुम्ही कोणत्या सर्व्हिससाठी आला होता?',
    hi: 'आज आप किस सर्विस के लिए आए थे?',
    hinglish: 'Aaj aap kis service ke liye aaye the?',
  },
  'How was the service?': {
    mr: 'तुम्हाला सर्व्हिस कशी वाटली?',
    hi: 'आपको सर्विस कैसी लगी?',
    hinglish: 'Aapko service kaisi lagi?',
  },
  'How was the staff behaviour?': {
    mr: 'स्टाफची वागणूक कशी वाटली?',
    hi: 'स्टाफ का व्यवहार कैसा लगा?',
    hinglish: 'Staff ka behaviour kaisa laga?',
  },
  'How were the staff & service?': {
    mr: 'स्टाफ आणि सर्व्हिस कशी होती?',
    hi: 'स्टाफ और सर्विस कैसी रही?',
    hinglish: 'Staff aur service kaisi rahi?',
  },
  'How was the cleanliness and hygiene?': {
    mr: 'स्वच्छता आणि हायजीन कशी वाटली?',
    hi: 'साफ-सफाई और हाइजीन कैसी लगी?',
    hinglish: 'Saaf-safai aur hygiene kaisi lagi?',
  },
  'What did you like the most?': {
    mr: 'तुम्हाला सर्वात जास्त काय आवडले?',
    hi: 'आपको सबसे ज्यादा क्या पसंद आया?',
    hinglish: 'Sabse zyada kya pasand aaya?',
  },
  'What did you like most?': {
    mr: 'तुम्हाला सर्वात जास्त काय आवडले?',
    hi: 'आपको सबसे ज्यादा क्या पसंद आया?',
    hinglish: 'Sabse accha kya laga?',
  },
  'How often do you visit us?': {
    mr: 'तुम्ही येथे किती वेळा येता?',
    hi: 'आप यहाँ कितनी बार आते हैं?',
    hinglish: 'Aap idhar kitni baar aate hain?',
  },

  // Restaurants
  'What did you have today?': {
    mr: 'आज तुम्ही काय ऑर्डर केले होते?',
    hi: 'आज आपने क्या ऑर्डर किया?',
    hinglish: 'Aaj aapne kya try kiya?',
  },
  'How was the food & taste?': {
    mr: 'जेवण आणि चव कशी होती?',
    hi: 'खाना और स्वाद कैसा था?',
    hinglish: 'Khana aur taste kaisa tha?',
  },
  'How were the service speed, staff & ambience?': {
    mr: 'सर्व्हिसची गती, कर्मचारी आणि वातावरण कसे होते?',
    hi: 'सर्विस की स्पीड, स्टाफ और माहौल कैसा था?',
    hinglish: 'Service speed, staff aur ambience kaisa tha?',
  },
  'Would you visit again?': {
    mr: 'तुम्ही पुन्हा भेट द्याल का?',
    hi: 'क्या आप फिर से आएंगे?',
    hinglish: 'Kya aap dobara aayenge?',
  },
  'Any dish or quick note? (Optional)': {
    mr: 'कोणत्या डिशबद्दल किंवा अनुभवाबद्दल काही लिहायचे आहे का? (ऐच्छिक)',
    hi: 'किसी डिश या अनुभव के बारे में कुछ लिखना चाहेंगे? (वैकल्पिक)',
    hinglish: 'Kisi dish ya experience ke baare mein kuch likhna hai? (Optional)',
  },

  // Fast Food & Cafes / Bakeries
  'What did you try today?': {
    mr: 'आज तुम्ही काय ट्राय केलं?',
    hi: 'आज आपने क्या ट्राई किया?',
    hinglish: 'Aaj aapne kya try kiya?',
  },
  'How was the taste & freshness?': {
    mr: 'चव आणि ताजेपणा कसा होता?',
    hi: 'स्वाद और ताज़गी कैसी थी?',
    hinglish: 'Taste aur freshness kaisi thi?',
  },
  'What stood out about your order?': {
    mr: 'तुमच्या ऑर्डरमध्ये सर्वात खास काय वाटलं?',
    hi: 'आपके ऑर्डर में सबसे बढ़िया क्या लगा?',
    hinglish: 'Order mein sabse accha kya laga?',
  },
  'Would you visit or order again?': {
    mr: 'तुम्ही पुन्हा भेट द्याल किंवा ऑर्डर कराल का?',
    hi: 'क्या आप फिर से आना या ऑर्डर करना चाहेंगे?',
    hinglish: 'Kya aap dobara aayenge ya order karenge?',
  },
  'Favourite item or quick note? (Optional)': {
    mr: 'आवडलेला पदार्थ किंवा काही खास अनुभव? (ऐच्छिक)',
    hi: 'पसंदीदा आइटम या कोई छोटा अनुभव? (वैकल्पिक)',
    hinglish: 'Favourite item ya koi chhota note? (Optional)',
  },
  'What did you enjoy today?': {
    mr: 'आज तुम्ही काय ऑर्डर केलं आणि कसं वाटलं?',
    hi: 'आज आपने क्या ऑर्डर किया?',
    hinglish: 'Aaj aapne kya liya?',
  },
  'How was the taste & quality?': {
    mr: 'चव आणि क्वालिटी कशी होती?',
    hi: 'स्वाद और क्वालिटी कैसी थी?',
    hinglish: 'Taste aur quality kaisi thi?',
  },
  'How were the vibe, freshness & service?': {
    mr: 'वातावरण, ताजेपणा आणि सर्व्हिस कशी होती?',
    hi: 'माहौल, ताज़गी और सर्विस कैसी थी?',
    hinglish: 'Mahol, freshness aur service kaisi thi?',
  },
  'Any favourite drink, cake, or note? (Optional)': {
    mr: 'आवडलेली कॉफी, केक किंवा अनुभव? (ऐच्छिक)',
    hi: 'पसंदीदा ड्रिंक, केक या कोई बात? (वैकल्पिक)',
    hinglish: 'Favourite coffee, cake ya koi note? (Optional)',
  },

  // Beauty Salons
  'Which treatments did you have today?': {
    mr: 'आज तुम्ही कोणती ब्युटी ट्रीटमेंट घेतली?',
    hi: 'आज आपने कौन सा ट्रीटमेंट लिया?',
    hinglish: 'Aaj aapne kaun sa beauty treatment liya?',
  },
  'How satisfied were you with the result?': {
    mr: 'तुम्हाला रिझल्टबद्दल किती समाधान वाटले?',
    hi: 'आप परिणाम से कितने संतुष्ट रहे?',
    hinglish: 'Aap result se kitne satisfied rahe?',
  },
  'How were the staff, hygiene & timing?': {
    mr: 'कर्मचारी, स्वच्छता आणि वेळेचे नियोजन कसे होते?',
    hi: 'स्टाफ, स्वच्छता और समय की व्यवस्था कैसी थी?',
    hinglish: 'Staff, hygiene aur timing kaisi rahi?',
  },
  'Would you book with us again?': {
    mr: 'तुम्ही पुन्हा अपॉइंटमेंट बुक कराल का?',
    hi: 'क्या आप फिर से हमारे साथ बुकिंग करेंगे?',
    hinglish: 'Kya aap dobara booking karenge?',
  },
  'Any specific note? (Optional)': {
    mr: 'काही खास सूचना किंवा अनुभव? (ऐच्छिक)',
    hi: 'कोई खास नोट या अनुभव? (वैकल्पिक)',
    hinglish: 'Koi special note share karna hai? (Optional)',
  },

  // Hotels
  'Which parts of your stay did you experience?': {
    mr: 'तुमच्या मुक्कामादरम्यान कोणती सेवा अनुभवली?',
    hi: 'अपने ठहराव के दौरान आपने कौन सी सुविधाएं लीं?',
    hinglish: 'Aapke stay ke dauran aapne kaun si suvidha li?',
  },
  'Which parts of your stay stood out?': {
    mr: 'तुमच्या मुक्कामादरम्यान कोणती गोष्ट विशेष आवडली?',
    hi: 'आपके ठहराव के दौरान क्या खास पसंद आया?',
    hinglish: 'Aapke stay ke dauran kya sabse accha laga?',
  },
  'How was your stay overall?': {
    mr: 'तुमचा एकूण मुक्काम कसा होता?',
    hi: 'आपका कुल मिलाकर ठहराव कैसा रहा?',
    hinglish: 'Aapka poora stay kaisa raha?',
  },
  'How was our hospitality team?': {
    mr: 'आमच्या कर्मचारी व आदरातिथ्याचा अनुभव कसा होता?',
    hi: 'हमारे स्टाफ और आतिथ्य का अनुभव कैसा रहा?',
    hinglish: 'Humare staff aur mehmaan-nawazi ka anubhav kaisa raha?',
  },
  'How were the staff & room upkeep?': {
    mr: 'कर्मचारी आणि रूमची स्वच्छता कशी होती?',
    hi: 'स्टाफ और कमरे की साफ-सफाई कैसी थी?',
    hinglish: 'Staff aur kamre ki safai kaisi rahi?',
  },
  'What did you appreciate most about our hotel?': {
    mr: 'आमच्या हॉटेलमधील कोणती गोष्ट तुम्हाला सर्वात जास्त आवडली?',
    hi: 'हमारे होटल की कौन सी बात आपको सबसे ज्यादा पसंद आई?',
    hinglish: 'Humare hotel ki kaun si baat aapko sabse acchi lagi?',
  },
  'How was the cleanliness and ambience?': {
    mr: 'स्वच्छता आणि वातावरण कसे होते?',
    hi: 'साफ-सफाई और माहौल कैसा था?',
    hinglish: 'Safai aur mahol kaisa tha?',
  },
  'Would you stay here again?': {
    mr: 'तुम्ही येथे पुन्हा राहणे पसंत कराल का?',
    hi: 'क्या आप यहां फिर से ठहरना चाहेंगे?',
    hinglish: 'Kya aap yahan dobara stay karna chahenge?',
  },
  'Any specific stay detail? (Optional)': {
    mr: 'मुक्कामाबद्दल काही खास लिहायचे आहे का? (ऐच्छिक)',
    hi: 'ठहराव से जुड़ी कोई खास बात? (वैकल्पिक)',
    hinglish: 'Stay ke baare mein koi khaas baat likhna chahenge? (Optional)',
  },

  // Spas
  'Which spa session did you take?': {
    mr: 'तुम्ही कोणते स्पा सेशन घेतले?',
    hi: 'आपने कौन सा स्पा सेशन लिया?',
    hinglish: 'Aaj aapne kaun sa spa session liya?',
  },
  'How relaxing was your session?': {
    mr: 'तुमचे सेशन किती आरामदायी होते?',
    hi: 'आपका सेशन कितना आरामदायक रहा?',
    hinglish: 'Aapka session kitna relaxing raha?',
  },
  'How were the therapist & ambience?': {
    mr: 'थेरपिस्ट आणि स्पाचे वातावरण कसे होते?',
    hi: 'थेरेपिस्ट और स्पा का माहौल कैसा था?',
    hinglish: 'Therapist aur ambience kaisa tha?',
  },

  // Gyms
  'What did you use today?': {
    mr: 'आज तुम्ही जिममधील कोणती सुविधा वापरली?',
    hi: 'आज आपने जिम की कौन सी सुविधा का उपयोग किया?',
    hinglish: 'Aaj aapne gym mein kya use kiya?',
  },
  'How was your workout experience?': {
    mr: 'तुमचा वर्कआऊट अनुभव कसा होता?',
    hi: 'आपका वर्कआउट अनुभव कैसा रहा?',
    hinglish: 'Aapka workout experience kaisa raha?',
  },
  'How were the equipment, cleanliness & trainers?': {
    mr: 'मशीनरी, स्वच्छता आणि ट्रेनर्स कसे होते?',
    hi: 'उपकरण, साफ-सफाई और ट्रेनर्स कैसे थे?',
    hinglish: 'Equipment, cleanliness aur trainers kaise the?',
  },
  'Would you recommend this gym?': {
    mr: 'तुम्ही इतरांना या जिमची शिफारस कराल का?',
    hi: 'क्या आप इस जिम की सिफारिश करेंगे?',
    hinglish: 'Kya aap is gym ko recommend karenge?',
  },

  // Healthcare
  'What was your visit for today?': {
    mr: 'आज तुमची भेट कशासाठी होती?',
    hi: 'आज आप किस परामर्श या जांच के लिए आए थे?',
    hinglish: 'Aaj aapki clinic visit kis liye thi?',
  },
  'How was your overall care?': {
    mr: 'तुम्हाला मिळालेली एकूण वैद्यकीय सेवा कशी होती?',
    hi: 'आपको मिली कुल देखभाल और इलाज कैसा रहा?',
    hinglish: 'Aapko mili overall care aur treatment kaisi rahi?',
  },
  'How were the doctor, staff & wait time?': {
    mr: 'डॉक्टर, कर्मचारी आणि प्रतीक्षा वेळ कसा होता?',
    hi: 'डॉक्टर, स्टाफ और इंतजार का समय कैसा था?',
    hinglish: 'Doctor, staff aur wait time kaisa raha?',
  },
  'Would you visit again if needed?': {
    mr: 'गरज पडल्यास तुम्ही पुन्हा येथे उपचारासाठी याल का?',
    hi: 'ज़रूरत पड़ने पर क्या आप फिर से यहां आना चाहेंगे?',
    hinglish: 'Zaroorat padne par kya aap dobara visit karenge?',
  },
  'Any appointment note? (Optional)': {
    mr: 'अपॉइंटमेंटबद्दल काही खास नोंद? (ऐच्छिक)',
    hi: 'अपॉइंटमेंट के बारे में कोई खास बात? (वैकल्पिक)',
    hinglish: 'Appointment ke baare mein koi note? (Optional)',
  },

  // Retail Stores
  'What did you visit the store for?': {
    mr: 'तुम्ही आज दुकानात कशासाठी आला होता?',
    hi: 'आज आप स्टोर में किस खरीदारी के लिए आए थे?',
    hinglish: 'Aaj aap store mein kis shopping ke liye aaye the?',
  },
  'How was your shopping experience?': {
    mr: 'तुमचा खरेदीचा अनुभव कसा होता?',
    hi: 'आपका खरीदारी का अनुभव कैसा रहा?',
    hinglish: 'Aapka shopping experience kaisa raha?',
  },
  'How were the stock, staff & checkout?': {
    mr: 'वस्तूंचा साठा, कर्मचारी आणि बिलिंग प्रक्रिया कशी होती?',
    hi: 'सामान की वैरायटी, स्टाफ और बिलिंग कैसी थी?',
    hinglish: 'Stock variety, staff aur billing kaisi rahi?',
  },
  'Would you shop here again?': {
    mr: 'तुम्ही येथून पुन्हा खरेदी कराल का?',
    hi: 'क्या आप यहां फिर से खरीदारी करेंगे?',
    hinglish: 'Kya aap yahan dobara shopping karenge?',
  },
  'Any item or note? (Optional)': {
    mr: 'एखाद्या वस्तूबद्दल किंवा अनुभवाबद्दल काही लिहायचे आहे का? (ऐच्छिक)',
    hi: 'किसी उत्पाद या अनुभव के बारे में कुछ लिखना चाहेंगे? (वैकल्पिक)',
    hinglish: 'Kisi item ya experience ke baare mein note? (Optional)',
  },

  // Automobile Services
  'Which service did your vehicle get?': {
    mr: 'तुमच्या वाहनासाठी कोणती सर्व्हिस केली गेली?',
    hi: 'आपके वाहन की कौन सी सर्विस की गई?',
    hinglish: 'Aapki gaadi ki kaun si service hui?',
  },
  'How was the work quality?': {
    mr: 'कामाची गुणवत्ता कशी होती?',
    hi: 'काम की गुणवत्ता कैसी थी?',
    hinglish: 'Kaam ki quality kaisi thi?',
  },
  'How were communication & delivery time?': {
    mr: 'माहिती देणे आणि गाडी डिलिव्हरीची वेळ कशी होती?',
    hi: 'जानकारी देने का तरीका और डिलीवरी टाइम कैसा था?',
    hinglish: 'Communication aur delivery timing kaisi rahi?',
  },
  'Would you bring your vehicle here again?': {
    mr: 'तुम्ही तुमचे वाहन पुन्हा येथे आणाल का?',
    hi: 'क्या आप अपना वाहन फिर से यहां लाएंगे?',
    hinglish: 'Kya aap apni vehicle dobara yahan layenge?',
  },
  'Any vehicle note? (Optional)': {
    mr: 'वाहनाबद्दल काही खास लिहायचे आहे का? (ऐच्छिक)',
    hi: 'वाहन से जुड़ी कोई खास बात? (वैकल्पिक)',
    hinglish: 'Vehicle service ke baare mein koi note? (Optional)',
  },

  // Clothing & Apparel
  'What did you shop for today?': {
    mr: 'आज तुम्ही कोणत्या कपड्यांची खरेदी केली?',
    hi: 'आज आपने किस तरह के कपड़ों की खरीदारी की?',
    hinglish: 'Aaj aapne kis type ke kapdon ki shopping ki?',
  },
  'How was the fitting, collection, and fabric quality?': {
    mr: 'फिटिंग, कलेक्शन आणि कापडाचा दर्जा कसा होता?',
    hi: 'फिटिंग, कलेक्शन और कपड़े की क्वालिटी कैसी थी?',
    hinglish: 'Fitting, collection aur fabric quality kaisi thi?',
  },
  'How were the staff assistance, trial room, and billing?': {
    mr: 'कर्मचाऱ्यांची मदत, ट्रायल रूम आणि बिलिंग कशी होती?',
    hi: 'स्टाफ की मदद, ट्रायल रूम और बिलिंग कैसी थी?',
    hinglish: 'Staff help, trial room aur billing kaisi rahi?',
  },
  'Would you shop with us again?': {
    mr: 'तुम्ही आमच्याकडून पुन्हा खरेदी कराल का?',
    hi: 'क्या आप हमारे साथ फिर से खरीदारी करेंगे?',
    hinglish: 'Kya aap humare saath dobara shopping karenge?',
  },
  'Any outfit or fitting note? (Optional)': {
    mr: 'कपडे किंवा फिटिंगबद्दल काही खास नोंद? (ऐच्छिक)',
    hi: 'कपड़ों या फिटिंग के बारे में कोई खास बात? (वैकल्पिक)',
    hinglish: 'Outfit ya fitting ke baare mein koi note? (Optional)',
  },

  // Jewelry & Gold Shops
  'What were you looking for today?': {
    mr: 'आज तुम्ही कोणत्या दागिन्यांची पाहणी किंवा खरेदी केली?',
    hi: 'आज आप किस प्रकार की ज्वेलरी देख या खरीद रहे थे?',
    hinglish: 'Aaj aap kis type ki jewellery dekh rahe the?',
  },
  'How was the design finish and purity explanation?': {
    mr: 'डिझाइनची फिनिशिंग आणि शुद्धतेची माहिती कशी होती?',
    hi: 'डिज़ाइन की फिनिशिंग और शुद्धता की जानकारी कैसी थी?',
    hinglish: 'Design finish aur purity explanation kaisi rahi?',
  },
  'What stood out about the showroom experience?': {
    mr: 'शोरूमच्या अनुभवात तुम्हाला सर्वात जास्त काय आवडले?',
    hi: 'शोरूम के अनुभव में आपको सबसे अच्छा क्या लगा?',
    hinglish: 'Showroom experience mein aapko kya sabse accha laga?',
  },
  'Would you recommend us to family and friends?': {
    mr: 'तुम्ही कुटुंब आणि मित्रांना आमची शिफारस कराल का?',
    hi: 'क्या आप परिवार और दोस्तों को हमारी सिफारिश करेंगे?',
    hinglish: 'Kya aap family aur friends ko recommend karenge?',
  },
  'Any specific detail about your visit? (Optional)': {
    mr: 'तुमच्या भेटीबद्दल काही खास लिहायचे आहे का? (ऐच्छिक)',
    hi: 'अपनी विज़िट के बारे में कोई खास बात लिखना चाहेंगे? (वैकल्पिक)',
    hinglish: 'Apni visit ke baare mein koi detail? (Optional)',
  },

  // Local Shops & Stores
  'What did you visit our shop for today?': {
    mr: 'आज तुम्ही आमच्या दुकानात कशासाठी आला होता?',
    hi: 'आज आप हमारी दुकान पर किस सामान के लिए आए थे?',
    hinglish: 'Aaj aap humari shop par kis liye aaye the?',
  },
  'What did you appreciate most at the shop?': {
    mr: 'दुकानातील कोणती गोष्ट तुम्हाला सर्वात जास्त आवडली?',
    hi: 'दुकान की कौन सी बात आपको सबसे ज्यादा पसंद आई?',
    hinglish: 'Shop ki kaun si baat aapko sabse acchi lagi?',
  },
  'Any feedback for our shop? (Optional)': {
    mr: 'आमच्या दुकानासाठी काही अभिप्राय आहे का? (ऐच्छिक)',
    hi: 'हमारी दुकान के लिए कोई सुझाव या प्रतिक्रिया? (वैकल्पिक)',
    hinglish: 'Humari shop ke liye koi feedback? (Optional)',
  },

  // Other Businesses
  'How was your overall experience?': {
    mr: 'तुमचा एकूण अनुभव कसा होता?',
    hi: 'आपका कुल अनुभव कैसा रहा?',
    hinglish: 'Aapka poora anubhav kaisa raha?',
  },
  'How was your experience?': {
    mr: 'तुमचा अनुभव कसा होता?',
    hi: 'आपका अनुभव कैसा रहा?',
    hinglish: 'Aapka anubhav kaisa raha?',
  },
  'How would you rate our service?': {
    mr: 'तुम्ही आमच्या सेवेला कसे मूल्यांकन द्याल?',
    hi: 'आप हमारी सेवा को कैसा आंकेंगे?',
    hinglish: 'Aap humari seva ko kaisa rate karenge?',
  },
  'What stood out during your visit?': {
    mr: 'तुमच्या भेटीदरम्यान तुम्हाला काय विशेष वाटले?',
    hi: 'आपकी विज़िट के दौरान आपको क्या खास लगा?',
    hinglish: 'Aapki visit ke dauran aapko kya khaas laga?',
  },
  'Any additional feedback? (Optional)': {
    mr: 'काही अतिरिक्त अभिप्राय द्यायचा आहे का? (ऐच्छिक)',
    hi: 'कोई अतिरिक्त सुझाव देना चाहेंगे? (वैकल्पिक)',
    hinglish: 'Koi aur baat share karni hai? (Optional)',
  },
  'Any additional comments? (Optional)': {
    mr: 'काही अतिरिक्त टिप्पण्या आहेत का? (ऐच्छिक)',
    hi: 'कोई अतिरिक्त टिप्पणी लिखना चाहेंगे? (वैकल्पिक)',
    hinglish: 'Koi aur comment likhna hai? (Optional)',
  },
  'Anything else you would like to share? (Optional)': {
    mr: 'आणखी काही सांगायचे आहे का? (ऐच्छिक)',
    hi: 'कुछ और साझा करना चाहेंगे? (वैकल्पिक)',
    hinglish: 'Kuch aur batana chahenge? (Optional)',
  },
};

const PLACEHOLDER_TRANSLATIONS: Record<string, LangMap> = {
  'Optional: mention what you liked or what could be smoother...': {
    mr: 'ऐच्छिक: तुम्हाला काय आवडले किंवा काय आणखी चांगले होऊ शकते ते लिहा...',
    hi: 'वैकल्पिक: आपको क्या पसंद आया या क्या और बेहतर हो सकता है, लिखें...',
    hinglish: 'Aapko kya pasand aaya ya kya behtar ho sakta hai, yahan likhein...',
  },
  'Optional: name a dish you tried or share a quick detail...': {
    mr: 'ऐच्छिक: तुम्ही खाल्लेल्या डिशचे नाव किंवा अनुभव लिहा...',
    hi: 'वैकल्पिक: आपने जो डिश ट्राई की उसका नाम या अनुभव लिखें...',
    hinglish: 'Jo dish aapne khayi uska naam ya apna anubhav likhein...',
  },
  'Optional: share how your treatment felt...': {
    mr: 'ऐच्छिक: तुमचा ट्रीटमेंटचा अनुभव कसा होता ते लिहा...',
    hi: 'वैकल्पिक: आपका ट्रीटमेंट अनुभव कैसा रहा, लिखें...',
    hinglish: 'Aapka treatment kaisa laga, yahan likhein...',
  },
  'Optional: share something specific from your stay...': {
    mr: 'ऐच्छिक: मुक्कामातील कोणतीही खास आठवण किंवा अनुभव लिहा...',
    hi: 'वैकल्पिक: अपने ठहराव से जुड़ी कोई खास बात लिखें...',
    hinglish: 'Stay ke dauran koi khaas baat rahi ho toh yahan likhein...',
  },
  'Optional: mention what helped you relax most...': {
    mr: 'ऐच्छिक: तुम्हाला सर्वात जास्त आराम कशामुळे वाटला ते लिहा...',
    hi: 'वैकल्पिक: आपको सबसे ज्यादा आराम किससे मिला, लिखें...',
    hinglish: 'Sabse zyada aaram kis cheez se mila, yahan likhein...',
  },
  'Optional: mention a trainer, class, or facility note...': {
    mr: 'ऐच्छिक: ट्रेनर, क्लास किंवा सुविधेबद्दल नोंद लिहा...',
    hi: 'वैकल्पिक: ट्रेनर, क्लास या सुविधा के बारे में लिखें...',
    hinglish: 'Trainer, class ya suvidha ke baare mein apna anubhav likhein...',
  },
  'Optional: share how the consultation or reception felt...': {
    mr: 'ऐच्छिक: तपासणी किंवा रिसेप्शनचा अनुभव कसा होता ते लिहा...',
    hi: 'वैकल्पिक: परामर्श या रिसेप्शन का अनुभव कैसा रहा, लिखें...',
    hinglish: 'Doctor jaanch ya reception ka anubhav kaisa raha, likhein...',
  },
  'Optional: mention what you bought or how staff helped...': {
    mr: 'ऐच्छिक: तुम्ही काय खरेदी केले किंवा कर्मचाऱ्यांनी कशी मदत केली ते लिहा...',
    hi: 'वैकल्पिक: आपने क्या खरीदा या स्टाफ ने कैसी मदद की, लिखें...',
    hinglish: 'Kya kharida ya staff ki madad kaisi rahi, yahan likhein...',
  },
  'Optional: share how the vehicle feels after service...': {
    mr: 'ऐच्छिक: सर्व्हिसनंतर वाहन कसे चालते ते लिहा...',
    hi: 'वैकल्पिक: सर्विस के बाद वाहन कैसा चल रहा है, लिखें...',
    hinglish: 'Service ke baad gaadi kaisi chal rahi hai, yahan likhein...',
  },
  'Optional: share what you liked about the collection or service...': {
    mr: 'ऐच्छिक: कलेक्शन किंवा सेवेबद्दल तुम्हाला काय आवडले ते लिहा...',
    hi: 'वैकल्पिक: कलेक्शन या सेवा में आपको क्या पसंद आया, लिखें...',
    hinglish: 'Collection ya seva mein kya pasand aaya, yahan likhein...',
  },
  'Optional: mention the design, transparency, or staff assistance...': {
    mr: 'ऐच्छिक: डिझाइन, पारदर्शक दर किंवा कर्मचाऱ्यांच्या मदतीबद्दल लिहा...',
    hi: 'वैकल्पिक: डिज़ाइन, पारदर्शिता या स्टाफ की मदद के बारे में लिखें...',
    hinglish: 'Design, saaf hisaab ya staff ki madad ke baare mein likhein...',
  },
  'Optional: share what you liked or any item you searched for...': {
    mr: 'ऐच्छिक: तुम्हाला काय आवडले किंवा तुम्ही कोणती वस्तू घेतली ते लिहा...',
    hi: 'वैकल्पिक: आपको क्या पसंद आया या आपने कौन सा सामान लिया, लिखें...',
    hinglish: 'Aapko kya accha laga ya kaun sa saman liya, likhein...',
  },
  'Optional: share a quick note in your own words...': {
    mr: 'ऐच्छिक: तुमच्या शब्दांत छोटा अभिप्राय लिहा...',
    hi: 'वैकल्पिक: अपने शब्दों में छोटा सा अनुभव लिखें...',
    hinglish: 'Apne shabdon mein chhota sa anubhav yahan likhein...',
  },
};

const OPTION_TRANSLATIONS: Record<string, LangMap> = {
  // Common scale & yes/no
  Excellent: { mr: 'उत्कृष्ट', hi: 'उत्कृष्ट', hinglish: 'Bahut Badhiya' },
  'Very Good': { mr: 'खूप छान', hi: 'बहुत अच्छा', hinglish: 'Kaafi Accha' },
  Good: { mr: 'चांगले', hi: 'अच्छा', hinglish: 'Accha' },
  Average: { mr: 'सामान्य', hi: 'ठीक-ठाक', hinglish: 'Theek-Thak' },
  Okay: { mr: 'ठीक', hi: 'ठीक', hinglish: 'Chalta Hai' },
  'Needs Improvement': { mr: 'सुधारणेची गरज', hi: 'सुधार की ज़रूरत', hinglish: 'Sudhaar Chahiye' },
  Yes: { mr: 'होय', hi: 'हाँ', hinglish: 'Haan Bilkul' },
  Maybe: { mr: 'कदाचित', hi: 'शायद', hinglish: 'Shayad' },
  No: { mr: 'नाही', hi: 'नहीं', hinglish: 'Nahi' },
  'Great Service': { mr: 'उत्तम सेवा', hi: 'बढ़िया सेवा', hinglish: 'Badhiya Seva' },
  'Friendly & Helpful Staff': { mr: 'मनमिळाऊ आणि मदतगार कर्मचारी', hi: 'मिलनसार और मददगार स्टाफ', hinglish: 'Milansaar aur Madadgaar Staff' },
  'Value for Money': { mr: 'पैशांचा योग्य मोबदला', hi: 'पैसे की पूरी कीमत', hinglish: 'Paisa Vasool' },
  'Fast & Efficient': { mr: 'जलद आणि कार्यक्षम', hi: 'तेज़ और कुशल', hinglish: 'Tez aur Badhiya Kaam' },
  'Worth Visiting': { mr: 'नक्की भेट देण्यासारखे', hi: 'ज़रूर जाने लायक', hinglish: 'Zaroor Aane Layak' },

  // Hair Salons
  Haircut: { mr: 'हेअरकट', hi: 'हेयरकट', hinglish: 'Baalon ki Cutting' },
  'Haircut and Styling': { mr: 'हेअरकट आणि स्टायलिंग', hi: 'हेयरकट और स्टाइलिंग', hinglish: 'Haircut aur Baalon ki Styling' },
  'Hair Styling': { mr: 'हेअर स्टायलिंग', hi: 'हेयर स्टाइलिंग', hinglish: 'Baalon ki Styling' },
  'Hair Colour': { mr: 'हेअर कलर', hi: 'हेयर कलर', hinglish: 'Baalon ka Colour' },
  'Hair Coloring': { mr: 'हेअर कलरिंग', hi: 'हेयर कलरिंग', hinglish: 'Baalon ka Colour (Hair Coloring)' },
  'Hair Wash and Care': { mr: 'हेअर वॉश आणि केअर', hi: 'हेयर वॉश और केअर', hinglish: 'Hair Wash aur Care' },
  'Hair Wash': { mr: 'हेअर वॉश', hi: 'हेयर वॉश', hinglish: 'Baal Wash' },
  "Men's Grooming": { mr: 'मेन्स ग्रूमिंग', hi: 'पुरुषों की ग्रूमिंग', hinglish: "Men's Grooming (Daadhi aur Baal)" },
  'Facial and Skin Care': { mr: 'फेशियल आणि स्किन केअर', hi: 'फेशियल और स्किन केयर', hinglish: 'Facial aur Skin Dekhbhal' },
  'NanoPlastia Treatment': { mr: 'नानोप्लास्टिया ट्रीटमेंट', hi: 'नानोप्लास्टिया ट्रीटमेंट', hinglish: 'NanoPlastia Hair Treatment' },
  'Hair Botox Treatment': { mr: 'हेअर बोटॉक्स ट्रीटमेंट', hi: 'हेयर बोटॉक्स ट्रीटमेंट', hinglish: 'Hair Botox Treatment (Baal Repair)' },
  'Kerasmooth Treatment': { mr: 'केरास्मूथ ट्रीटमेंट', hi: 'केरास्मूथ ट्रीटमेंट', hinglish: 'Kerasmooth Hair Treatment' },
  'Hair Protein Treatment': { mr: 'हेअर प्रोटीन ट्रीटमेंट', hi: 'हेयर प्रोटीन ट्रीटमेंट', hinglish: 'Baalon ka Protein Treatment' },
  'Dandruff Treatment': { mr: 'डँड्रफ ट्रीटमेंट', hi: 'डैंड्रफ ट्रीटमेंट', hinglish: 'Dandruff (Rusi) ka Ilaaj' },
  'Hydra Facial': { mr: 'हायड्रा फेशियल', hi: 'हाइड्रा फेशियल', hinglish: 'Hydra Facial (Deep Glow)' },
  'Korean Facial': { mr: 'कोरियन फेशियल', hi: 'कोरियन फेशियल', hinglish: 'Korean Glass-Skin Facial' },
  'Tightening and Brightening Facial': { mr: 'टायटनिंग आणि ब्राईटनिंग फेशियल', hi: 'टाइटनिंग और ब्राइटनिंग फेशियल', hinglish: 'Skin Tightening aur Glow Facial' },
  'Hair Treatment': { mr: 'हेअर ट्रीटमेंट', hi: 'हेयर ट्रीटमेंट', hinglish: 'Baalon ka Treatment' },
  'Hair Spa': { mr: 'हेअर स्पा', hi: 'हेयर स्पा', hinglish: 'Hair Spa Seva' },
  'Keratin Treatment': { mr: 'केराटिन ट्रीटमेंट', hi: 'केराटिन ट्रीटमेंट', hinglish: 'Keratin Treatment' },
  'Beard Styling': { mr: 'दाढी स्टायलिंग', hi: 'बियर्ड स्टाइलिंग', hinglish: 'Daadhi Styling' },
  Other: { mr: 'इतर', hi: 'अन्य', hinglish: 'Kuch Aur (Other)' },
  'First-time customer': { mr: 'पहिल्यांदा आलो आहे', hi: 'पहली बार आया हूँ', hinglish: 'Pehli Baar Aaya Hoon' },
  'Occasional customer': { mr: 'कधीतरी येतो', hi: 'कभी-कभार आता हूँ', hinglish: 'Kabhi-Kabhi Aata Hoon' },
  'Regular customer': { mr: 'नियमित ग्राहक', hi: 'रेगुलर ग्राहक', hinglish: 'Regular Aata Hoon' },
  'Long-time customer': { mr: 'बऱ्याच काळापासून येत आहे', hi: 'काफी समय से आ रहा हूँ', hinglish: 'Kaafi Time Se Aa Raha Hoon' },
  'Monthly visitor': { mr: 'दर महिन्याला येतो', hi: 'हर महीने आता हूँ', hinglish: 'Har Mahine Aata Hoon' },
  'Visits with friends or family': { mr: 'मित्र किंवा कुटुंबासोबत', hi: 'दोस्तों या परिवार के साथ', hinglish: 'Doston ya Family ke Saath' },
  'Skilled Stylist': { mr: 'कुशल स्टायलिस्ट', hi: 'कुशल स्टाइलिस्ट', hinglish: 'Anubhavi Stylist' },
  'Listened to Preferences': { mr: 'पसंती नीट ऐकून घेतली', hi: 'पसंद को ध्यान से सुना', hinglish: 'Pasand Dhyaan Se Suni' },
  'Clean & Hygienic': { mr: 'स्वच्छ आणि नीटनेटके', hi: 'साफ और स्वच्छ', hinglish: 'Saaf aur Suthra' },
  'Minimal Wait Time': { mr: 'कमी प्रतीक्षा वेळ', hi: 'कम इंतजार समय', hinglish: 'Bahut Kam Intezaar' },
  'Wait Was Slightly Long': { mr: 'थोड्या वेळ थांबावे लागले', hi: 'इंतजार थोड़ा लंबा था', hinglish: 'Thoda Zyada Intezaar Raha' },

  // Restaurants
  'Dine-In': { mr: 'रेस्टॉरंटमध्ये जेवण', hi: 'डाइन-इन (रेस्टोरेंट में खाना)', hinglish: 'Baith Kar Khana' },
  Takeaway: { mr: 'पार्सल / टेकअवे', hi: 'टेकअवे / पैकिंग', hinglish: 'Parcel / Ghar Le Jaana' },
  'Main Course': { mr: 'मेन कोर्स जेवण', hi: 'मेन कोर्स भोजन', hinglish: 'Main Khana' },
  'Starters & Snacks': { mr: 'स्टार्टर्स आणि स्नॅक्स', hi: 'स्टार्टर्स और स्नैक्स', hinglish: 'Nashta aur Starters' },
  Desserts: { mr: 'गोड पदार्थ / डेझर्ट', hi: 'मिठाई / डेज़र्ट', hinglish: 'Meetha / Dessert' },
  'Drinks & Coffee': { mr: 'ड्रिंक्स आणि कॉफी', hi: 'ड्रिंक्स और कॉफी', hinglish: 'Chai, Coffee aur Drinks' },
  'Quick Service': { mr: 'जलद सर्व्हिस', hi: 'तेज़ सर्विस', hinglish: 'Tez Seva' },
  'Service Was Slightly Slow': { mr: 'सर्व्हिस थोडी धीमी होती', hi: 'सर्विस थोड़ी धीमी थी', hinglish: 'Seva Thodi Dheemi Thi' },
  'Friendly Staff': { mr: 'मनमिळाऊ कर्मचारी', hi: 'मिलनसार स्टाफ', hinglish: 'Milansaar Staff' },
  'Good Ambience': { mr: 'छान वातावरण', hi: 'अच्छा माहौल', hinglish: 'Accha Mahol' },
  'Ambience Was Average': { mr: 'वातावरण सामान्य होते', hi: 'माहौल सामान्य था', hinglish: 'Mahol Theek-Thak Tha' },
  'Fresh & Hot Food': { mr: 'ताजे आणि गरम जेवण', hi: 'ताज़ा और गर्म खाना', hinglish: 'Taaza aur Garam Khana' },
  'Great Food': { mr: 'उत्कृष्ट जेवण', hi: 'बढ़िया खाना', hinglish: 'Lazeez Khana' },

  // Beauty Salons
  'Facial & Skincare': { mr: 'फेशियल आणि स्किनकेअर', hi: 'फेशियल और स्किनकेयर', hinglish: 'Facial aur Twacha Dekhbhal' },
  'Manicure & Pedicure': { mr: 'मॅनिक्युअर आणि पेडिक्युअर', hi: 'मैनीक्योर और पेडीक्योर', hinglish: 'Haath-Pair ki Sajavat' },
  'Bridal / Party Makeup': { mr: 'ब्रायडल / पार्टी मेकअप', hi: 'ब्राइडल / पार्टी मेकअप', hinglish: 'Shadi / Party Makeup' },
  'Brows & Lashes': { mr: 'आयब्रो आणि लॅशेस', hi: 'आइब्रो और लैशेज', hinglish: 'Eyebrow aur Lashes' },
  'Waxing & Threading': { mr: 'वॅक्सिंग आणि थ्रेडिंग', hi: 'वैक्सिंग और थ्रेडिंग', hinglish: 'Waxing aur Threading' },
  'Clean & Hygienic Studio': { mr: 'स्वच्छ आणि हायजिनिक स्टुडिओ', hi: 'साफ-सुथरा स्टूडियो', hinglish: 'Saaf-Suthra Studio' },
  'Gentle Technique': { mr: 'सौम्य आणि काळजीपूर्वक काम', hi: 'कोमल और सुरक्षित तरीका', hinglish: 'Aaram Se aur Dhyaan Se Kaam' },
  'Warm & Polite Staff': { mr: 'नम्र आणि आपुलकीचा स्टाफ', hi: 'विनम्र और सहयोगी स्टाफ', hinglish: 'Vinamra aur Madadgaar Staff' },
  'Started on Time': { mr: 'वेळेवर सुरुवात झाली', hi: 'समय पर शुरू हुआ', hinglish: 'Samay Par Shuru Hua' },
  'Slight Wait Time': { mr: 'थोड्या वेळ थांबावे लागले', hi: 'थोड़ा इंतजार करना पड़ा', hinglish: 'Thoda Intezaar Karna Pada' },

  // Hotels
  'Room Comfort & Cleanliness': { mr: 'रूमची स्वच्छता आणि आराम', hi: 'कमरे की सफाई और आराम', hinglish: 'Kamre ki Safai aur Aaram' },
  'Clean & Comfortable Room': { mr: 'स्वच्छ आणि आरामदायी रूम', hi: 'साफ और आरामदायक कमरा', hinglish: 'Saaf aur Aaramdayak Kamra' },
  'Check-In / Front Desk': { mr: 'चेक-इन आणि रिसेप्शन', hi: 'चेक-इन / रिसेप्शन', hinglish: 'Check-In aur Reception' },
  'Breakfast & Dining': { mr: 'नाश्ता आणि जेवण', hi: 'नाश्ता और भोजन', hinglish: 'Nashta aur Khana' },
  Housekeeping: { mr: 'हाऊसकीपिंग सेवा', hi: 'हाउसकीपिंग सेवा', hinglish: 'Kamre ki Safai Seva' },
  'Location & Convenience': { mr: 'सोयीस्कर ठिकाण', hi: 'सुविधाजनक लोकेशन', hinglish: 'Aane-Jaane ki Acchi Jagah' },
  'Convenient Location': { mr: 'सोयीस्कर ठिकाण', hi: 'सुविधाजनक लोकेशन', hinglish: 'Aasaan aur Acchi Jagah' },
  'Clean Rooms': { mr: 'स्वच्छ खोल्या', hi: 'साफ कमरे', hinglish: 'Saaf Kamre' },
  'Courteous Staff': { mr: 'विनम्र कर्मचारी', hi: 'विनम्र स्टाफ', hinglish: 'Vinamra aur Milansaar Staff' },
  'Smooth Check-In': { mr: 'सोपे आणि जलद चेक-इन', hi: 'आसान चेक-इन', hinglish: 'Aasaan Check-In' },
  'Quiet & Restful': { mr: 'शांत आणि आरामदायी', hi: 'शांत और आरामदायक', hinglish: 'Shaant aur Aaramdayak' },
  'Check-In Was Slightly Slow': { mr: 'चेक-इनला थोडा वेळ लागला', hi: 'चेक-इन में थोड़ा समय लगा', hinglish: 'Check-In Mein Thoda Samay Laga' },
  'Comfortable Stay': { mr: 'आरामदायी मुक्काम', hi: 'आरामदायक ठहराव', hinglish: 'Aaramdayak Rukna' },
  'Good Hospitality': { mr: 'उत्तम आदरातिथ्य', hi: 'अच्छा आतिथ्य', hinglish: 'Acchi Mehmaan-Nawazi' },

  // Spas
  'Deep Tissue Massage': { mr: 'डीप टिश्यू मसाज', hi: 'डीप टिश्यू मसाज', hinglish: 'Deep Tissue Malish' },
  Aromatherapy: { mr: 'अरोमाथेरपी', hi: 'अरोमाथेरपी', hinglish: 'Sugandhit Therapy' },
  'Hot Stone Therapy': { mr: 'हॉट स्टोन थेरपी', hi: 'हॉट स्टोन थेरेपी', hinglish: 'Hot Stone Therapy' },
  'Rejuvenating Facial': { mr: 'ताजेतवाने करणारे फेशियल', hi: 'ताज़गी भरा फेशियल', hinglish: 'Taazgi Bhara Facial' },
  'Steam / Hydrotherapy': { mr: 'स्टीम / हायड्रोथेरपी', hi: 'स्टीम / हाइड्रोथेरेपी', hinglish: 'Steam aur Bhaap Snan' },
  'Skilled Therapist': { mr: 'अनुभवी थेरपिस्ट', hi: 'कुशल थेरेपिस्ट', hinglish: 'Anubhavi Therapist' },
  'Calm Ambience': { mr: 'शांत आणि प्रसन्न वातावरण', hi: 'शांत वातावरण', hinglish: 'Shaant aur Sukoon Bhara Mahol' },
  'Clean Treatment Rooms': { mr: 'स्वच्छ थेरपी रूम्स', hi: 'साफ ट्रीटमेंट रूम', hinglish: 'Saaf Therapy Kamre' },
  'Good Pressure & Technique': { mr: 'योग्य दाब आणि मसाज तंत्र', hi: 'सही दबाव और तकनीक', hinglish: 'Sahi Dabaav aur Tareeka' },
  'Slight Wait Before Session': { mr: 'सेशनपूर्वी थोडा वेळ लागला', hi: 'सेशन से पहले थोड़ा इंतजार', hinglish: 'Session Se Pehle Thoda Intezaar' },

  // Gyms
  'Strength Equipment': { mr: 'स्ट्रेंथ मशीन्स / वेट्स', hi: 'स्ट्रेंथ उपकरण', hinglish: 'Wazan aur Kasrat ki Machine' },
  'Cardio Zone': { mr: 'कार्डिओ विभाग', hi: 'कार्डियो ज़ोन', hinglish: 'Cardio Hissa' },
  'Group Class': { mr: 'ग्रुप क्लास', hi: 'ग्रुप क्लास', hinglish: 'Saath Mein Kasrat Class' },
  'Personal Training': { mr: 'पर्सनल ट्रेनिंग', hi: 'पर्सनल ट्रेनिंग', hinglish: 'Niji Trainer Seva' },
  'Locker & Shower Area': { mr: 'लॉकर आणि शॉवर विभाग', hi: 'लॉकर और शॉवर क्षेत्र', hinglish: 'Locker aur Nahane ki Jagah' },
  'Well-Maintained Equipment': { mr: 'चांगल्या स्थितीत मशीन्स', hi: 'अच्छी हालत में उपकरण', hinglish: 'Acchi Haalat Mein Machines' },
  'Helpful Trainers': { mr: 'मदत करणारे ट्रेनर्स', hi: 'सहयोगी ट्रेनर्स', hinglish: 'Madadgaar Trainers' },
  'Clean Floor & Washrooms': { mr: 'स्वच्छ फ्लोअर आणि वॉशरूम्स', hi: 'साफ फ्लोर और वॉशरूम', hinglish: 'Saaf Farsh aur Washroom' },
  'Crowded at Peak Hours': { mr: 'गर्दीच्या वेळी थोडी गर्दी', hi: 'पीक आवर्स में भीड़', hinglish: 'Shaam Ko Thodi Bheed' },
  'Good Workout Vibe': { mr: 'उत्साहवर्धक वर्कआऊट वातावरण', hi: 'वर्कआउट का अच्छा माहौल', hinglish: 'Kasrat Ka Accha Mahol' },

  // Healthcare
  'Doctor Consultation': { mr: 'डॉक्टर सल्ला / तपासणी', hi: 'डॉक्टर परामर्श', hinglish: 'Doctor Se Salah' },
  'Routine Check-up': { mr: 'नियमित आरोग्य तपासणी', hi: 'नियमित जांच', hinglish: 'Niyamit Jaanch' },
  'Dental / Specialist Care': { mr: 'दंत / विशेष तज्ज्ञ उपचार', hi: 'दंत / विशेषज्ञ देखभाल', hinglish: 'Daant aur Vishesh Ilaaj' },
  'Diagnostics / Lab': { mr: 'डायग्नोस्टिक्स / लॅब चाचणी', hi: 'डायग्नोस्टिक्स / लैब', hinglish: 'Khoon aur Lab Jaanch' },
  'Follow-up Visit': { mr: 'फॉलो-अप भेट', hi: 'फॉलो-अप विज़िट', hinglish: 'Dobara Dikhane Aana' },
  'Clear Explanation': { mr: 'स्पष्ट आणि सोपी माहिती', hi: 'स्पष्ट जानकारी', hinglish: 'Saaf aur Aasaan Samjhana' },
  'Polite Front-Desk Staff': { mr: 'विनम्र रिसेप्शन कर्मचारी', hi: 'विनम्र रिसेप्शन स्टाफ', hinglish: 'Vinamra Reception Staff' },
  'Short Wait Time': { mr: 'कमी प्रतीक्षा वेळ', hi: 'कम इंतजार समय', hinglish: 'Kam Intezaar' },
  'Clean Clinic': { mr: 'स्वच्छ क्लिनिक', hi: 'साफ क्लिनिक', hinglish: 'Saaf-Suthra Clinic' },

  // Retail & Local Shops
  'Product Selection': { mr: 'वस्तूंची निवड', hi: 'सामान का चयन', hinglish: 'Saman ki Pasand' },
  'New Arrivals': { mr: 'नवीन आलेला माल', hi: 'नया कलेक्शन', hinglish: 'Naya Saman' },
  'Gift Shopping': { mr: 'भेटवस्तू खरेदी', hi: 'गिफ्ट खरीदारी', hinglish: 'Tohfe ki Kharidari' },
  'Pickup / Exchange': { mr: 'पिकअप / एक्सचेंज', hi: 'पिकअप / एक्सचेंज', hinglish: 'Saman Lena ya Badalna' },
  'Helpful Staff': { mr: 'मदतगार कर्मचारी', hi: 'मददगार स्टाफ', hinglish: 'Madadgaar Staff' },
  'Good Product Variety': { mr: 'वस्तूंची उत्तम विविधता', hi: 'उत्पादों की अच्छी वैरायटी', hinglish: 'Saman ki Acchi Variety' },
  'Quick Billing': { mr: 'जलद बिलिंग', hi: 'तेज़ बिलिंग', hinglish: 'Tez Billing' },
  'Billing Took Some Time': { mr: 'बिलिंगला थोडा वेळ लागला', hi: 'बिलिंग में थोड़ा समय लगा', hinglish: 'Billing Mein Thoda Samay Laga' },
  'Clean & Organized Store': { mr: 'स्वच्छ आणि व्यवस्थित दुकान', hi: 'साफ और व्यवस्थित स्टोर', hinglish: 'Saaf aur Sajaa Hua Store' },
  'Daily Essentials': { mr: 'दैनिक गरजेच्या वस्तू', hi: 'रोज़मर्रा का सामान', hinglish: 'Rozmarra ka Saman' },
  'Fresh Stock & Variety': { mr: 'ताजा माल आणि विविधता', hi: 'ताज़ा स्टॉक और वैरायटी', hinglish: 'Taaza Saman aur Variety' },
  'Home & Utility Items': { mr: 'घरगुती उपयोगी वस्तू', hi: 'घरेलू सामान', hinglish: 'Ghar ke Kaam ka Saman' },
  'Quick Pickup Order': { mr: 'पटकन ऑर्डर पिकअप', hi: 'जल्दी ऑर्डर पिकअप', hinglish: 'Jaldi Saman Milna' },
  'Bulk / Family Shopping': { mr: 'मोठी / कौटुंबिक खरेदी', hi: 'बल्क / पारिवारिक खरीदारी', hinglish: 'Poore Parivar ki Kharidari' },
  'Reasonable Prices': { mr: 'वाजवी दर', hi: 'उचित दाम', hinglish: 'Sahi aur Jaayaz Daam' },
  'Quality Products': { mr: 'दर्जेदार वस्तू', hi: 'अच्छी क्वालिटी का सामान', hinglish: 'Badhiya Quality ka Saman' },
  'Helpful & Friendly Behaviour': { mr: 'मदतगार आणि आपुलकीची वागणूक', hi: 'मददगार और अच्छा व्यवहार', hinglish: 'Madadgaar aur Accha Vyavhaar' },
  'Clean & Organized Shop': { mr: 'स्वच्छ आणि नीटनेटके दुकान', hi: 'साफ और व्यवस्थित दुकान', hinglish: 'Saaf aur Vyavasthit Dukaan' },

  // Automobile Services
  'Routine Service / Oil Change': { mr: 'नियमित सर्व्हिस / ऑईल चेंज', hi: 'नियमित सर्विस / ऑयल चेंज', hinglish: 'Gaadi ki Service / Oil Badalna' },
  'Diagnostics & Repair': { mr: 'तपासणी आणि दुरुस्ती', hi: 'जांच और मरम्मत', hinglish: 'Jaanch aur Marammat' },
  'Detailing & Wash': { mr: 'गाडी वॉश आणि डिटेलिंग', hi: 'डिटेलिंग और वॉश', hinglish: 'Gaadi Dhulai aur Safai' },
  'Tires & Alignment': { mr: 'टायर्स आणि अलाइनमेंट', hi: 'टायर और अलाइनमेंट', hinglish: 'Tyre aur Alignment' },
  Inspection: { mr: 'संपूर्ण तपासणी', hi: 'निरीक्षण / जांच', hinglish: 'Poori Jaanch' },
  'Clear Estimate': { mr: 'अंदाजे खर्चाची स्पष्ट माहिती', hi: 'खर्च की स्पष्ट जानकारी', hinglish: 'Kharch ki Saaf Jaankari' },
  'Delivered on Time': { mr: 'वेळेवर डिलिव्हरी मिळाली', hi: 'समय पर डिलीवरी', hinglish: 'Samay Par Gaadi Mili' },
  'Took Slightly Longer': { mr: 'कामाला थोडा जास्त वेळ लागला', hi: 'थोड़ा अधिक समय लगा', hinglish: 'Kaam Mein Thoda Samay Laga' },
  'Knowledgeable Technicians': { mr: 'अनुभवी मेकॅनिक / तंत्रज्ञ', hi: 'अनुभवी तकनीशियन', hinglish: 'Anubhavi Karigar' },

  // Clothing & Apparel
  'Ethnic & Festive Wear': { mr: 'पारंपारिक आणि सणासुदीचे कपडे', hi: 'एथनिक और फेस्टिव कपड़े', hinglish: 'Tyohar aur Paramparik Kapde' },
  'Casual Wear': { mr: 'कॅज्युअल कपडे', hi: 'कैज़ुअल कपड़े', hinglish: 'Roz Pehanne ke Kapde' },
  'Formal Outfits': { mr: 'फॉर्मल कपडे', hi: 'फॉर्मल कपड़े', hinglish: 'Office aur Formal Kapde' },
  'Fabric & Stitching Quality': { mr: 'कापड आणि शिलाईचा दर्जा', hi: 'कपड़े और सिलाई की गुणवत्ता', hinglish: 'Kapde aur Silai ki Quality' },
  'Kids & Family Wear': { mr: 'लहान मुले आणि कुटुंबाचे कपडे', hi: 'बच्चों और परिवार के कपड़े', hinglish: 'Bacchon aur Parivar ke Kapde' },
  'Custom Alterations': { mr: 'मापानुसार अल्टरेशन / फिटिंग', hi: 'कस्टम ऑल्टरेशन', hinglish: 'Naap ke Hisaab Se Fitting' },
  'Latest Collection': { mr: 'नवीनतम कलेक्शन', hi: 'लेटेस्ट कलेक्शन', hinglish: 'Naya aur Taaza Collection' },
  'Great Fitting & Quality': { mr: 'उत्तम फिटिंग आणि दर्जा', hi: 'बेहतरीन फिटिंग और क्वालिटी', hinglish: 'Badhiya Fitting aur Kapda' },
  'Fair Pricing': { mr: 'योग्य दर', hi: 'सही कीमत', hinglish: 'Sahi Daam' },

  // Jewelry & Gold Shops
  'Gold Jewellery': { mr: 'सोन्याचे दागिने', hi: 'सोने के आभूषण', hinglish: 'Sone ke Gehne' },
  'Bridal & Festive Designs': { mr: 'लग्नसराई आणि सणांचे दागिने', hi: 'ब्राइडल और फेस्टिव डिज़ाइन', hinglish: 'Shaadi aur Tyohar ke Design' },
  'Silver & Gift Articles': { mr: 'चांदीच्या आणि भेटवस्तू', hi: 'चांदी और गिफ्ट आइटम', hinglish: 'Chandi aur Tohfe ka Saman' },
  'Diamond Collection': { mr: 'डायमंड कलेक्शन', hi: 'डायमंड कलेक्शन', hinglish: 'Heere ke Gehne' },
  'Custom Order / Exchange': { mr: 'कस्टम ऑर्डर / जुने सोने बदलणे', hi: 'कस्टम ऑर्डर / एक्सचेंज', hinglish: 'Naya Order / Purana Sona Badalna' },
  'Hallmark Purity Check': { mr: 'हॉलमार्क शुद्धता तपासणी', hi: 'हॉलमार्क शुद्धता जांच', hinglish: 'Hallmark Shuddhata Jaanch' },
  'Transparent Weight & Making Charges': { mr: 'वजन आणि घडणावळीतील पारदर्शकता', hi: 'वज़न और मेकिंग चार्ज में पारदर्शिता', hinglish: 'Wazan aur Banawai ka Saaf Hisaab' },
  'Hallmarked Purity Assurance': { mr: 'हॉलमार्क शुद्धतेची खात्री', hi: 'हॉलमार्क शुद्धता का भरोसा', hinglish: 'Hallmark Shuddhata ka Bharosa' },
  'Polite & Patient Staff': { mr: 'नम्र आणि संयमी कर्मचारी', hi: 'विनम्र और धैर्यवान स्टाफ', hinglish: 'Vinamra aur Dheeraj Wala Staff' },
  'Wide Variety of Designs': { mr: 'डिझाइनची भरपूर विविधता', hi: 'डिज़ाइनों की भरपूर वैरायटी', hinglish: 'Designs ki Bharpoor Variety' },
  'Safe & Welcoming Ambience': { mr: 'सुरक्षित आणि प्रसन्न वातावरण', hi: 'सुरक्षित और सुखद माहौल', hinglish: 'Surakshit aur Accha Mahol' },

  // Other Businesses
  'Good Service Quality': { mr: 'सेवेचा उत्तम दर्जा', hi: 'सेवा की अच्छी गुणवत्ता', hinglish: 'Seva ka Accha Darja' },
  'Quick & Smooth': { mr: 'जलद आणि सुरळीत काम', hi: 'तेज़ और सहज सेवा', hinglish: 'Tez aur Aasaan Kaam' },
  'Clean Space': { mr: 'स्वच्छ परिसर', hi: 'साफ जगह', hinglish: 'Saaf Jagah' },

  // Fast Food & Cafes / Bakeries
  'Shawarma & Wraps': { mr: 'शॉर्मा आणि रॅप्स', hi: 'शॉर्मा और रैप्स', hinglish: 'Shawarma aur Rolls' },
  'Rolls & Burgers': { mr: 'रोल्स आणि बर्गर्स', hi: 'रोल्स और बर्गर', hinglish: 'Rolls aur Burgers' },
  'Combos & Meals': { mr: 'कॉम्बो आणि मील्स', hi: 'कॉम्बो और मील्स', hinglish: 'Combo aur Meals' },
  'Fries & Sides': { mr: 'फ्राईज आणि साईड्स', hi: 'फ्राइज़ और साइड्स', hinglish: 'Fries aur Snacks' },
  'Quick Bites & Chaats': { mr: 'क्विक बाईट्स आणि चाट', hi: 'क्विक बाइट्स और चाट', hinglish: 'Snacks aur Chaat' },
  'Generous Portion & Filling': { mr: 'भरपूर क्वांटिटी आणि फिलिंग', hi: 'अच्छी मात्रा और स्टफिंग', hinglish: 'Acchi Quantity aur Filling' },
  'Clean Counter & Hygiene': { mr: 'स्वच्छ काउंटर आणि हायजीन', hi: 'साफ काउंटर और हाइजीन', hinglish: 'Saaf Counter aur Safai' },
  'Cakes & Pastries': { mr: 'केक आणि पेस्ट्री', hi: 'केक और पेस्ट्री', hinglish: 'Cakes aur Pastries' },
  'Snacks & Bakes': { mr: 'स्नॅक्स आणि बेक आयटम्स', hi: 'स्नैक्स और बेक आइटम', hinglish: 'Snacks aur Bakes' },
  'Custom Cake Order': { mr: 'कस्टम केक ऑर्डर', hi: 'कस्टम केक ऑर्डर', hinglish: 'Custom Cake Order' },
  'Freshly Baked & Soft': { mr: 'ताजे आणि मऊ केक/बेक', hi: 'ताज़ा और नरम बेकिंग', hinglish: 'Taaza aur Soft Baking' },
  'Clean & Neat Packing': { mr: 'स्वच्छ आणि नीट पॅकिंग', hi: 'साफ और बढ़िया पैकिंग', hinglish: 'Saaf aur Sahi Packing' },
};

const WORD_TRANSLITERATION_MAP: Record<string, string> = {
  tumhala: 'तुम्हाला',
  tumcha: 'तुमचा',
  tumchi: 'तुमची',
  tumche: 'तुमचे',
  aapla: 'आपला',
  aapli: 'आपली',
  aaple: 'आपले',
  aapko: 'आपको',
  aapka: 'आपका',
  aapki: 'आपकी',
  aapke: 'आपके',
  aaj: 'आज',
  aajchi: 'आजची',
  aajcha: 'आजचा',
  seva: 'सेवा',
  service: 'सर्व्हिस',
  kashi: 'कशी',
  kasha: 'कशा',
  kasa: 'कसा',
  kase: 'कसे',
  kaisa: 'कैसा',
  kaisi: 'कैसी',
  kaise: 'कैसे',
  vatli: 'वाटली',
  vatla: 'वाटला',
  vatle: 'वाटले',
  hoti: 'होती',
  hota: 'होता',
  hote: 'होते',
  ahe: 'आहे',
  aahe: 'आहे',
  aahet: 'आहेत',
  nahi: 'नाही',
  naahi: 'नाही',
  ho: 'हो',
  hoy: 'होय',
  haan: 'हाँ',
  khup: 'खूप',
  khoop: 'खूप',
  chhan: 'छान',
  chan: 'छान',
  bahut: 'बहुत',
  accha: 'अच्छा',
  acchi: 'अच्छी',
  uttam: 'उत्तम',
  utkrusht: 'उत्कृष्ट',
  changli: 'चांगली',
  changla: 'चांगला',
  changale: 'चांगले',
  mast: 'मस्त',
  bhaari: 'भारी',
  theek: 'ठीक',
  thik: 'ठीक',
  anubhav: 'अनुभव',
  swachh: 'स्वच्छ',
  swachhata: 'स्वच्छता',
  karmachari: 'कर्मचारी',
  madat: 'मदत',
  dukan: 'दुकान',
  dukaan: 'दुकान',
  bhet: 'भेट',
  punha: 'पुन्हा',
  dobara: 'दोबारा',
  yenar: 'येणार',
  yaal: 'याल',
  ka: 'का',
  kya: 'क्या',
  kay: 'काय',
  kon: 'कोण',
  konti: 'कोणती',
  konta: 'कोणता',
  konte: 'कोणते',
  kaun: 'कौन',
  kharedi: 'खरेदी',
  kharidi: 'खरीदारी',
  jevan: 'जेवण',
  jevhan: 'जेवण',
  khana: 'खाना',
  chav: 'चव',
  swad: 'स्वाद',
  aavadle: 'आवडले',
  avadle: 'आवडले',
  avadli: 'आवडली',
  pasand: 'पसंद',
  gunvatta: 'गुणवत्ता',
  darja: 'दर्जा',
  kimmat: 'किंमत',
  dar: 'दर',
  vel: 'वेळ',
  samay: 'समय',
  vatavaran: 'वातावरण',
  mahaul: 'माहौल',
  upchar: 'उपचार',
  tapasni: 'तपासणी',
  dagina: 'दागिना',
  dagine: 'दागिने',
  kapde: 'कपडे',
  fitting: 'फिटिंग',
  collection: 'कलेक्शन',
  dhanyawad: 'धन्यवाद',
  dhanyavad: 'धन्यवाद',
  aabhar: 'आभार',
  kadachit: 'कदाचित',
  shayad: 'शायद',
  nakki: 'नक्की',
  jaroor: 'जरूर',
  zaroor: 'ज़रूर',
  ithe: 'इथे',
  yethe: 'येथे',
  yahan: 'यहाँ',
  parat: 'परत',
  ekun: 'एकूण',
  sagle: 'सगळे',
  sarva: 'सर्व',
  kahi: 'काही',
  kuch: 'कुछ',
  vishesh: 'विशेष',
  khas: 'खास',
  tumhi: 'तुम्ही',
  aap: 'आप',
  mi: 'मी',
  amhi: 'आम्ही',
  amchya: 'आमच्या',
  amcha: 'आमचा',
  amchi: 'आमची',
  humara: 'हमारा',
  humari: 'हमारी',
  humare: 'हमारे',
  mein: 'में',
  madhe: 'मध्ये',
  var: 'वर',
  la: 'ला',
  ani: 'आणि',
  aani: 'आणि',
  aur: 'और',
  tar: 'तर',
  pan: 'पण',
  par: 'पर',
  sathi: 'साठी',
  liye: 'लिए',
  baddal: 'बद्दल',
  baare: 'बारे',
  ghetli: 'घेतली',
  ghetle: 'घेतले',
  liya: 'लिया',
  diya: 'दिया',
  karal: 'कराल',
  karenge: 'करेंगे',
  samadhan: 'समाधान',
  shifaras: 'शिफारस',
};

const DEVANAGARI_INDEPENDENT_VOWELS: Array<[string, string]> = [
  ['aa', 'आ'],
  ['ee', 'ई'],
  ['ii', 'ई'],
  ['oo', 'ऊ'],
  ['uu', 'ऊ'],
  ['ai', 'ऐ'],
  ['au', 'औ'],
  ['a', 'अ'],
  ['i', 'इ'],
  ['u', 'उ'],
  ['e', 'ए'],
  ['o', 'ओ'],
];

const DEVANAGARI_MATRAS: Array<[string, string]> = [
  ['aa', 'ा'],
  ['ee', 'ी'],
  ['ii', 'ी'],
  ['oo', 'ू'],
  ['uu', 'ू'],
  ['ai', 'ै'],
  ['au', 'ौ'],
  ['a', ''],
  ['i', 'ि'],
  ['u', 'ु'],
  ['e', 'े'],
  ['o', 'ो'],
];

const DEVANAGARI_CONSONANTS: Array<[string, string]> = [
  ['ksh', 'क्ष'],
  ['gny', 'ज्ञ'],
  ['dny', 'ज्ञ'],
  ['chh', 'छ'],
  ['shh', 'ष'],
  ['kh', 'ख'],
  ['gh', 'घ'],
  ['ch', 'च'],
  ['jh', 'झ'],
  ['th', 'थ'],
  ['dh', 'ध'],
  ['ph', 'फ'],
  ['bh', 'भ'],
  ['sh', 'श'],
  ['k', 'क'],
  ['q', 'क'],
  ['g', 'ग'],
  ['c', 'क'],
  ['j', 'ज'],
  ['z', 'झ'],
  ['t', 'त'],
  ['d', 'द'],
  ['n', 'न'],
  ['p', 'प'],
  ['f', 'फ'],
  ['b', 'ब'],
  ['m', 'म'],
  ['y', 'य'],
  ['r', 'र'],
  ['l', 'ल'],
  ['v', 'व'],
  ['w', 'व'],
  ['s', 'स'],
  ['h', 'ह'],
];

function transliterateWordPhonetic(rawWord: string): string {
  const lower = rawWord.toLowerCase();
  if (WORD_TRANSLITERATION_MAP[lower]) {
    return WORD_TRANSLITERATION_MAP[lower];
  }
  let out = '';
  let i = 0;

  while (i < lower.length) {
    let matchedConsonant: [string, string] | undefined;
    for (const entry of DEVANAGARI_CONSONANTS) {
      if (lower.startsWith(entry[0], i)) {
        matchedConsonant = entry;
        break;
      }
    }

    if (matchedConsonant) {
      out += matchedConsonant[1];
      i += matchedConsonant[0].length;

      // Check following vowel for matra
      let matchedMatra: [string, string] | undefined;
      for (const vowel of DEVANAGARI_MATRAS) {
        if (lower.startsWith(vowel[0], i)) {
          matchedMatra = vowel;
          break;
        }
      }
      if (matchedMatra) {
        out += matchedMatra[1];
        i += matchedMatra[0].length;
      } else if (i < lower.length) {
        // Halant between consecutive consonants inside clusters when no vowel follows
        const nextIsConsonant = DEVANAGARI_CONSONANTS.some((c) => lower.startsWith(c[0], i));
        const isTrailingNasal =
          (lower[i] === 'n' || lower[i] === 'm') &&
          (i === lower.length - 1 ||
            DEVANAGARI_CONSONANTS.some((c) => lower.startsWith(c[0], i + 1)));
        if (isTrailingNasal && lower[i] === 'n' && i > 0) {
          out += 'ं';
          i += 1;
          continue;
        }
        if (nextIsConsonant && out.length > 0 && matchedConsonant[0] !== 'h') {
          out += '्';
        }
      }
      continue;
    }

    let matchedVowel: [string, string] | undefined;
    for (const vowel of DEVANAGARI_INDEPENDENT_VOWELS) {
      if (lower.startsWith(vowel[0], i)) {
        matchedVowel = vowel;
        break;
      }
    }
    if (matchedVowel) {
      out += matchedVowel[1];
      i += matchedVowel[0].length;
      continue;
    }

    // Fallback for digits/punctuation
    out += rawWord[i] ?? lower[i];
    i += 1;
  }

  return out;
}

/**
 * Deterministic Roman-to-Devanagari phonetic transliterator for Marathi/Hindi
 * question authoring without requiring an OS Devanagari keyboard.
 */
export function transliterateRomanToDevanagari(input: string): string {
  if (!input.trim()) return '';
  return input
    .split(/(\s+|[?,!.।()\/:-]+)/)
    .map((segment) => {
      if (!segment || /^\s+$/.test(segment) || /^[?,!.।()\/:-]+$/.test(segment)) {
        return segment === '?' ? '?' : segment;
      }
      if (/^[\u0900-\u097F]+$/.test(segment)) {
        return segment;
      }
      if (!/[a-zA-Z]/.test(segment)) {
        return segment;
      }
      return transliterateWordPhonetic(segment);
    })
    .join('');
}

export const PHONETIC_MARATHI_VOCAB_CHIPS = [
  { label: 'तुम्हाला सेवा कशी वाटली?', roman: 'tumhala seva kashi vatli?' },
  { label: 'पुन्हा भेट द्याल का?', roman: 'punha bhet dyal ka?' },
  { label: 'स्वच्छता व कर्मचारी', roman: 'swachhata va karmachari' },
  { label: 'खूप छान', roman: 'khup chhan' },
  { label: 'उत्कृष्ट', roman: 'uttam' },
  { label: 'चांगले', roman: 'changale' },
  { label: 'होय / नाही', roman: 'hoy / nahi' },
  { label: 'दर आणि गुणवत्ता', roman: 'dar ani gunvatta' },
];

export const PHONETIC_HINDI_VOCAB_CHIPS = [
  { label: 'आपको हमारी सेवा कैसी लगी?', roman: 'aapko humari seva kaisi lagi?' },
  { label: 'क्या आप फिर से आएंगे?', roman: 'kya aap dobara aayenge?' },
  { label: 'साफ-सफाई और स्टाफ', roman: 'swachhata aur staff' },
  { label: 'बहुत अच्छा', roman: 'bahut accha' },
  { label: 'उत्कृष्ट', roman: 'uttam' },
  { label: 'हाँ / नहीं', roman: 'haan / nahi' },
];

const UI_STRINGS_BY_LANGUAGE: Record<ReviewLanguage, LocalizedFormUiStrings> = {
  en: {
    languageSelectorLabel: 'Choose Review Language',
    languageSelectorHint: 'Questions & review adapt to your language',
    shareFeedbackHeading: 'Share your feedback',
    quickCheckinBadge: '15-Second Quick Check-In',
    quickFeedbackBadge: 'Quick Feedback',
    holo3dBadge: 'Holo 3D Experience',
    softTouchBadge: '3D Soft Touch',
    requiredLabel: 'Required',
    optionalLabel: 'Optional',
    selectMultipleLabel: 'Select multiple',
    tapExpressionLabel: 'Tap an expression to rate',
    generateReviewButton: 'Generate Review',
    generatingReviewButton: 'Writing your review...',
    writingProgressHint: 'Crafting natural words from your feedback...',
    textAreaPlaceholderDefault: 'Write your quick note here...',
    answerCountLabel: (answered, total) => `${answered}/${total} answered`,
    ratingLabels: ['Excellent', 'Very Good', 'Good', 'Average', 'Needs Care'],
    step2ReviewHeading: 'Your Review is Ready',
    step2Subtitle: 'Review or tweak it before posting on Google.',
    copyReviewButton: 'Copy Review',
    copiedButton: 'Copied!',
    postOnGoogleButton: 'Post on Google',
    editReviewButton: 'Edit Review',
    doneEditingButton: 'Done Editing',
    regenerateButton: 'Regenerate',
    backButton: 'Back to Questions',
    instantHeaderTitle: 'Choose & Post Your Review',
    instantReadySubtitle: 'Tap Copy & Post to share directly on Google.',
    instantFooterHint: "Tap Copy & Post on any card — we'll copy the review and open Google Reviews for you.",
    instantReviewCardLabel: (index: number) => `Review ${index}`,
    instantOptionLabels: ['Short', 'Professional', 'Detailed', 'Average', 'Poor'],
    instantRefreshButton: 'Refresh',
    instantCopyAndOpenButton: 'Copy & Post on Google',
    instantOpenGoogleAgainButton: 'Open Google Review',
  },
  mr: {
    languageSelectorLabel: 'भाषा निवडा (Language)',
    languageSelectorHint: 'प्रश्न आणि तुमचा रिव्ह्यू मराठीत तयार होईल',
    shareFeedbackHeading: 'तुमचा अनुभव शेअर करा',
    quickCheckinBadge: '१५-सेकंद झटपट अभिप्राय',
    quickFeedbackBadge: 'झटपट अभिप्राय',
    holo3dBadge: 'होलो ३डी अनुभव',
    softTouchBadge: '३डी सॉफ्ट टच',
    requiredLabel: 'आवश्यक',
    optionalLabel: 'ऐच्छिक',
    selectMultipleLabel: 'अनेक पर्याय निवडू शकता',
    tapExpressionLabel: 'तुमचा अनुभव निवडण्यासाठी टॅप करा',
    generateReviewButton: 'रिव्ह्यू तयार करा',
    generatingReviewButton: 'रिव्ह्यू तयार होत आहे...',
    writingProgressHint: 'तुमच्या उत्तरांनुसार नैसर्गिक रिव्ह्यू तयार करत आहोत...',
    textAreaPlaceholderDefault: 'तुमचा छोटा अभिप्राय येथे लिहा...',
    answerCountLabel: (answered, total) => `${answered}/${total} उत्तरे दिली`,
    ratingLabels: ['उत्कृष्ट', 'खूप छान', 'चांगले', 'सामान्य', 'सुधारणा हवी'],
    step2ReviewHeading: 'तुमचा रिव्ह्यू तयार आहे',
    step2Subtitle: 'Google वर पोस्ट करण्यापूर्वी तुम्ही यात बदल करू शकता.',
    copyReviewButton: 'रिव्ह्यू कॉपी करा',
    copiedButton: 'कॉपी झाले!',
    postOnGoogleButton: 'Google वर पोस्ट करा',
    editReviewButton: 'बदल करा',
    doneEditingButton: 'बदल पूर्ण झाले',
    regenerateButton: 'नवीन बनवा',
    backButton: 'प्रश्नांकडे परत जा',
    instantHeaderTitle: 'तुमचा रिव्ह्यू निवडा आणि पोस्ट करा',
    instantReadySubtitle: 'कॉपी करून थेट Google वर पोस्ट करा.',
    instantFooterHint: 'कोणत्याही कार्डवर कॉपी व पोस्ट दाबा — आम्ही रिव्ह्यू कॉपी करून Google उघडू.',
    instantReviewCardLabel: (index: number) => `रिव्ह्यू ${index}`,
    instantOptionLabels: ['संक्षिप्त', 'व्यावसायिक', 'सविस्तर', 'सामान्य', 'सुधारणा आवश्यक'],
    instantRefreshButton: 'रिफ्रेश करा',
    instantCopyAndOpenButton: 'कॉपी करून Google वर पोस्ट करा',
    instantOpenGoogleAgainButton: 'Google रिव्ह्यू उघडा',
  },
  hi: {
    languageSelectorLabel: 'भाषा चुनें (Language)',
    languageSelectorHint: 'प्रश्न और आपका रिव्यू हिंदी में तैयार होगा',
    shareFeedbackHeading: 'अपना अनुभव साझा करें',
    quickCheckinBadge: '15-सेकंड क्विक फ़ीडबैक',
    quickFeedbackBadge: 'झटपट फ़ीडबैक',
    holo3dBadge: 'होलो 3D अनुभव',
    softTouchBadge: '3D सॉफ्ट टच',
    requiredLabel: 'ज़रूरी',
    optionalLabel: 'वैकल्पिक',
    selectMultipleLabel: 'एक से ज़्यादा चुन सकते हैं',
    tapExpressionLabel: 'अपना अनुभव चुनने के लिए टैप करें',
    generateReviewButton: 'रिव्यू तैयार करें',
    generatingReviewButton: 'रिव्यू लिखा जा रहा है...',
    writingProgressHint: 'आपके जवाबों के आधार पर प्राकृतिक रिव्यू बना रहे हैं...',
    textAreaPlaceholderDefault: 'अपना संक्षिप्त अनुभव यहाँ लिखें...',
    answerCountLabel: (answered, total) => `${answered}/${total} उत्तर दिए`,
    ratingLabels: ['उत्कृष्ट', 'बहुत अच्छा', 'अच्छा', 'ठीक-ठाक', 'सुधार ज़रूरी'],
    step2ReviewHeading: 'आपका रिव्यू तैयार है',
    step2Subtitle: 'Google पर पोस्ट करने से पहले आप इसे देख या बदल सकते हैं।',
    copyReviewButton: 'रिव्यू कॉपी करें',
    copiedButton: 'कॉपी हो गया!',
    postOnGoogleButton: 'Google पर पोस्ट करें',
    editReviewButton: 'संपादित करें',
    doneEditingButton: 'संपादन पूर्ण',
    regenerateButton: 'नया बनाएं',
    backButton: 'प्रश्नों पर वापस जाएं',
    instantHeaderTitle: 'अपना रिव्यू चुनें और पोस्ट करें',
    instantReadySubtitle: 'कॉपी करें और सीधे Google पर पोस्ट करें।',
    instantFooterHint: 'किसी भी कार्ड पर कॉपी व पोस्ट दबाएं — रिव्यू कॉपी होकर Google खुल जाएगा।',
    instantReviewCardLabel: (index: number) => `रिव्यू ${index}`,
    instantOptionLabels: ['संक्षिप्त', 'प्रोफेशनल', 'विस्तृत', 'औसत', 'कमज़ोर / सुधार ज़रूरी'],
    instantRefreshButton: 'रिफ्रेश करें',
    instantCopyAndOpenButton: 'कॉपी और Google पर पोस्ट करें',
    instantOpenGoogleAgainButton: 'Google रिव्यू खोलें',
  },
  hinglish: {
    languageSelectorLabel: 'Bhasha Chunein',
    languageSelectorHint: 'Sawaal aur aapka review Hinglish mein dikhenge',
    shareFeedbackHeading: 'Apna Anubhav Batayein',
    quickCheckinBadge: '15-Second Mein Review',
    quickFeedbackBadge: 'Jhatpat Feedback',
    holo3dBadge: '3D Experience',
    softTouchBadge: 'Soft Touch',
    requiredLabel: 'Zaroori',
    optionalLabel: 'Zaroori Nahi',
    selectMultipleLabel: 'Ek se zyada chunein',
    tapExpressionLabel: 'Rating dene ke liye tap karein',
    generateReviewButton: 'Review Banayein',
    generatingReviewButton: 'Review likha ja raha hai...',
    writingProgressHint: 'Aapke jawabon se natural review ready ho raha hai...',
    textAreaPlaceholderDefault: 'Apni baat yahan likhein...',
    answerCountLabel: (answered, total) => `${answered}/${total} jawab diye`,
    ratingLabels: ['Bahut Badhiya', 'Kaafi Accha', 'Accha', 'Theek-Thak', 'Sudhaar Chahiye'],
    step2ReviewHeading: 'Aapka Review Ready Hai',
    step2Subtitle: 'Google par dalne se pehle padh lein ya badal lein.',
    copyReviewButton: 'Review Copy Karein',
    copiedButton: 'Copy Ho Gaya!',
    postOnGoogleButton: 'Google Par Post Karein',
    editReviewButton: 'Badlein',
    doneEditingButton: 'Ho Gaya',
    regenerateButton: 'Naya Banayein',
    backButton: 'Sawaalon Par Wapas',
    instantHeaderTitle: 'Apna Review Chunein aur Post Karein',
    instantReadySubtitle: 'Copy karein aur seedha Google par post karein.',
    instantFooterHint: 'Kisi bhi card par dabaiye — review copy hokar seedha Google khul jayega.',
    instantReviewCardLabel: (index: number) => `Review ${index}`,
    instantOptionLabels: ['Chhota', 'Sahi & Seedha', 'Lamba (Detailed)', 'Theek-Thak', 'Kamzor (Poor)'],
    instantRefreshButton: 'Refresh',
    instantCopyAndOpenButton: 'Copy & Google Par Post Karein',
    instantOpenGoogleAgainButton: 'Google Review Kholein',
  },
};

export function getLocalizedFormUiStrings(language: ReviewLanguage): LocalizedFormUiStrings {
  return UI_STRINGS_BY_LANGUAGE[language] || UI_STRINGS_BY_LANGUAGE.en;
}

export function localizeWelcomeMessage(
  welcomeMessage: string | undefined,
  businessName: string,
  language: ReviewLanguage,
): string {
  const safeName = businessName.trim() || 'our business';
  const raw = (welcomeMessage || '').trim();
  if (language === 'en') {
    return (
      raw ||
      `Thanks for visiting ${safeName}! Tap a few quick options to share your honest experience.`
    );
  }

  const containsDevanagari = /[\u0900-\u097F]/.test(raw);
  if (raw && containsDevanagari && (language === 'hi' || language === 'mr')) {
    return raw;
  }

  const lower = raw.toLowerCase();
  const isDefaultOrEnglishBoilerplate =
    !raw ||
    lower.includes('thanks for visiting') ||
    lower.includes('tap a few quick') ||
    lower.includes('share your honest experience') ||
    lower.includes('share your experience') ||
    lower.includes('tell us how') ||
    lower.includes('help us improve') ||
    lower.includes('quick feedback') ||
    /^[a-z0-9\s.,!?'"’&-]+$/i.test(raw);

  if (!isDefaultOrEnglishBoilerplate) {
    return raw;
  }

  if (language === 'mr') {
    return `${safeName} येथे भेट दिल्याबद्दल धन्यवाद! खालील सोप्या पर्यायांवर टॅप करून तुमचा प्रामाणिक अनुभव शेअर करा.`;
  }
  if (language === 'hi') {
    return `${safeName} में आने के लिए धन्यवाद! नीचे दिए गए आसान विकल्पों पर टैप करके अपना सच्चा अनुभव साझा करें।`;
  }
  return `${safeName} aane ke liye shukriya! Neeche kuch aasaan options chunein aur apna saccha anubhav share karein.`;
}

const PHRASE_WORD_TRANSLATIONS: Record<string, LangMap> = {
  'room comfort': { mr: 'रूमचा आराम', hi: 'कमरे का आराम', hinglish: 'Kamre ka Aaram' },
  'clean room': { mr: 'स्वच्छ रूम', hi: 'साफ कमरा', hinglish: 'Saaf Kamra' },
  'clean rooms': { mr: 'स्वच्छ खोल्या', hi: 'साफ कमरे', hinglish: 'Saaf Kamre' },
  'room service': { mr: 'रूम सर्व्हिस', hi: 'रूम सर्विस', hinglish: 'Room Seva' },
  'front desk': { mr: 'रिसेप्शन', hi: 'रिसेप्शन', hinglish: 'Reception' },
  'check-in': { mr: 'चेक-इन', hi: 'चेक-इन', hinglish: 'Check-In' },
  'check in': { mr: 'चेक-इन', hi: 'चेक-इन', hinglish: 'Check-In' },
  hospitality: { mr: 'आदरातिथ्य', hi: 'आतिथ्य', hinglish: 'Mehmaan-Nawazi' },
  ambience: { mr: 'वातावरण', hi: 'माहौल', hinglish: 'Mahol' },
  ambiance: { mr: 'वातावरण', hi: 'माहौल', hinglish: 'Mahol' },
  cleanliness: { mr: 'स्वच्छता', hi: 'साफ-सफाई', hinglish: 'Safai' },
  hygiene: { mr: 'स्वच्छता', hi: 'स्वच्छता', hinglish: 'Safai' },
  location: { mr: 'ठिकाण', hi: 'लोकेशन', hinglish: 'Jagah' },
  convenient: { mr: 'सोयीस्कर', hi: 'सुविधाजनक', hinglish: 'Aasaan' },
  comfortable: { mr: 'आरामदायी', hi: 'आरामदायक', hinglish: 'Aaramdayak' },
  comfort: { mr: 'आराम', hi: 'आराम', hinglish: 'Aaram' },
  friendly: { mr: 'मनमिळाऊ', hi: 'मिलनसार', hinglish: 'Milansaar' },
  helpful: { mr: 'मदतगार', hi: 'मददगार', hinglish: 'Madadgaar' },
  polite: { mr: 'विनम्र', hi: 'विनम्र', hinglish: 'Vinamra' },
  courteous: { mr: 'विनम्र', hi: 'विनम्र', hinglish: 'Vinamra' },
  staff: { mr: 'कर्मचारी', hi: 'स्टाफ', hinglish: 'Staff' },
  service: { mr: 'सेवा', hi: 'सेवा', hinglish: 'Seva' },
  food: { mr: 'जेवण', hi: 'खाना', hinglish: 'Khana' },
  breakfast: { mr: 'नाश्ता', hi: 'नाश्ता', hinglish: 'Nashta' },
  dining: { mr: 'भोजन', hi: 'भोजन', hinglish: 'Khana' },
  quality: { mr: 'गुणवत्ता', hi: 'गुणवत्ता', hinglish: 'Quality' },
  pricing: { mr: 'दर', hi: 'कीमत', hinglish: 'Daam' },
  price: { mr: 'दर', hi: 'कीमत', hinglish: 'Daam' },
  stay: { mr: 'मुक्काम', hi: 'ठहराव', hinglish: 'Stay' },
  visit: { mr: 'भेट', hi: 'विज़िट', hinglish: 'Visit' },
  clean: { mr: 'स्वच्छ', hi: 'साफ', hinglish: 'Saaf' },
  great: { mr: 'उत्कृष्ट', hi: 'बढ़िया', hinglish: 'Badhiya' },
  quick: { mr: 'जलद', hi: 'तेज़', hinglish: 'Tez' },
  fast: { mr: 'जलद', hi: 'तेज़', hinglish: 'Tez' },
  slow: { mr: 'धीमी', hi: 'धीमी', hinglish: 'Dheemi' },
  parking: { mr: 'पार्किंग', hi: 'पार्किंग', hinglish: 'Gaadi Khadi Karne ki Jagah' },
  wifi: { mr: 'वाय-फाय', hi: 'वाई-फाई', hinglish: 'Internet / WiFi' },
  team: { mr: 'टीम', hi: 'टीम', hinglish: 'Team' },
  experience: { mr: 'अनुभव', hi: 'अनुभव', hinglish: 'Anubhav' },
  taste: { mr: 'चव', hi: 'स्वाद', hinglish: 'Swaad' },
  rooms: { mr: 'खोल्या', hi: 'कमरे', hinglish: 'Kamre' },
  room: { mr: 'रूम', hi: 'कमरा', hinglish: 'Kamra' },
};

function findNormalizedTranslation(
  table: Record<string, LangMap>,
  raw: string,
  language: ReviewLanguage,
): string | undefined {
  const trimmed = raw.trim();
  const exact = table[trimmed]?.[language];
  if (exact) return exact;
  const normalizedTarget = trimmed.toLowerCase().replace(/\s+/g, ' ');
  for (const [key, map] of Object.entries(table)) {
    if (key.toLowerCase().replace(/\s+/g, ' ') === normalizedTarget && map[language]) {
      return map[language];
    }
  }
  return undefined;
}

function isAutoTranslationStaleOrEnglish(savedValue: string | undefined, englishBase: string): boolean {
  const cleanSaved = (savedValue || '').trim();
  if (!cleanSaved) return true;
  if (cleanSaved.toLowerCase() === englishBase.trim().toLowerCase()) return true;
  if (/^what\s+seva\s+did\s+you\b/i.test(cleanSaved)) return true;
  return false;
}

function translateViaVocabulary(text: string, language: Exclude<ReviewLanguage, 'en'>): string | null {
  let updated = text.trim();
  let matchCount = 0;
  const sortedEntries = Object.entries(PHRASE_WORD_TRANSLATIONS).sort((a, b) => b[0].length - a[0].length);
  for (const [eng, translations] of sortedEntries) {
    const replacement = translations[language];
    if (!replacement) continue;
    const escaped = eng.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`\\b${escaped}\\b`, 'gi');
    if (regex.test(updated)) {
      updated = updated.replace(regex, replacement);
      matchCount += 1;
    }
  }
  updated = updated
    .replace(/\s*(?:&|\band\b)\s*/gi, language === 'mr' ? ' आणि ' : language === 'hi' ? ' और ' : ' aur ')
    .replace(/\s+/g, ' ')
    .trim();
  const totalWords = text.trim().split(/\s+/).filter(Boolean).length;
  if (matchCount === 0) return null;
  // Prevent broken single-word hybrids like "What Seva did you Visit us for?" on long custom prompts
  if (totalWords >= 5 && matchCount / totalWords < 0.35) {
    return null;
  }
  return updated;
}

function smartFallbackTranslateOption(option: string, language: ReviewLanguage): string {
  if (language === 'en') return option;
  const mapped = findNormalizedTranslation(OPTION_TRANSLATIONS, option, language);
  if (mapped) return mapped;
  const vocabTranslated = translateViaVocabulary(option, language);
  if (vocabTranslated) return vocabTranslated;
  if (/\s+(?:&|and)\s+/i.test(option)) {
    return option
      .replace(/\s+(?:&|and)\s+/gi, language === 'mr' ? ' आणि ' : language === 'hi' ? ' और ' : ' aur ')
      .trim();
  }
  return option;
}

function smartFallbackTranslatePrompt(prompt: string, language: ReviewLanguage): string {
  if (language === 'en') return prompt;
  const trimmed = prompt.trim();
  const exact = findNormalizedTranslation(PROMPT_TRANSLATIONS, trimmed, language);
  if (exact) return exact;

  // Fallback pattern handling for common custom question templates
  const lower = trimmed.toLowerCase();
  if (/\b(?:what|which)\b.*\bservices?\b/.test(lower) && /\bvisit\b|\btake\b|\bget\b|\bchoose\b/.test(lower)) {
    return language === 'mr'
      ? 'आज तुम्ही कोणत्या सर्व्हिससाठी आला होता?'
      : language === 'hi'
        ? 'आज आप किस सर्विस के लिए आए थे?'
        : 'Aaj aap kis service ke liye aaye the?';
  }
  if (lower.startsWith('would you ') && lower.includes('again')) {
    return language === 'mr'
      ? 'तुम्ही पुन्हा भेट द्याल का?'
      : language === 'hi'
        ? 'क्या आप फिर से आना चाहेंगे?'
        : 'Kya aap dobara aana chahenge?';
  }
  if (lower.startsWith('would you recommend')) {
    return language === 'mr'
      ? 'तुम्ही इतरांना आमची शिफारस कराल का?'
      : language === 'hi'
        ? 'क्या आप दूसरों को हमारी सिफारिश करेंगे?'
        : 'Kya aap doosron ko humari sifarish karenge?';
  }
  if (lower.includes('overall experience')) {
    return PROMPT_TRANSLATIONS['How was your overall experience?']?.[language] || trimmed;
  }
  if (lower.includes('parts of your stay') || lower.includes('during your stay')) {
    return PROMPT_TRANSLATIONS['Which parts of your stay stood out?']?.[language] || trimmed;
  }
  if (lower.includes('hospitality') || (lower.includes('staff') && lower.includes('how'))) {
    return PROMPT_TRANSLATIONS['How was our hospitality team?']?.[language] || trimmed;
  }
  if (lower.includes('(optional)')) {
    return language === 'mr'
      ? 'काही खास अनुभव किंवा सूचना? (ऐच्छिक)'
      : language === 'hi'
        ? 'कोई खास अनुभव या सुझाव लिखना चाहेंगे? (वैकल्पिक)'
        : 'Koi khaas baat share karni hai? (Zaroori Nahi)';
  }
  const vocabTranslated = translateViaVocabulary(trimmed, language);
  if (vocabTranslated) {
    if (lower.startsWith('how was') || lower.startsWith('how were')) {
      return language === 'mr'
        ? `${vocabTranslated.replace(/^(How was|How were)\s*/i, '').replace(/\?$/, '')} कसे होते?`
        : language === 'hi'
          ? `${vocabTranslated.replace(/^(How was|How were)\s*/i, '').replace(/\?$/, '')} कैसा रहा?`
          : `${vocabTranslated.replace(/^(How was|How were)\s*/i, '').replace(/\?$/, '')} kaisa raha?`;
    }
    return vocabTranslated;
  }
  return trimmed;
}

export function localizeQuestion(
  question: FeedbackQuestion,
  language: ReviewLanguage,
): {
  prompt: string;
  placeholder: string;
  options: LocalizedOptionItem[];
} {
  if (language === 'en') {
    const customEn = question.translations?.en;
    return {
      prompt: customEn?.prompt?.trim() || question.prompt,
      placeholder: customEn?.placeholder?.trim() || question.placeholder || UI_STRINGS_BY_LANGUAGE.en.textAreaPlaceholderDefault,
      options: question.options.map((opt, idx) => ({
        canonicalValue: opt,
        displayLabel: customEn?.options?.[idx]?.trim() || opt,
      })),
    };
  }

  const customLoc = question.translations?.[language];
  const fallbackPrompt = smartFallbackTranslatePrompt(question.prompt, language);
  const prompt =
    !isAutoTranslationStaleOrEnglish(customLoc?.prompt, question.prompt)
      ? customLoc!.prompt!.trim()
      : fallbackPrompt;

  const defaultPlaceholder = UI_STRINGS_BY_LANGUAGE[language].textAreaPlaceholderDefault;
  const placeholder =
    customLoc?.placeholder?.trim() ||
    (question.placeholder ? PLACEHOLDER_TRANSLATIONS[question.placeholder.trim()]?.[language] : undefined) ||
    defaultPlaceholder;

  const options = question.options.map((opt, idx) => {
    const savedOpt = customLoc?.options?.[idx];
    const fallbackOpt = smartFallbackTranslateOption(opt, language);
    return {
      canonicalValue: opt,
      displayLabel:
        !isAutoTranslationStaleOrEnglish(savedOpt, opt)
          ? savedOpt!.trim()
          : fallbackOpt,
    };
  });

  return { prompt, placeholder, options };
}

export function buildAutoTranslatedQuestionContent(
  question: FeedbackQuestion,
  language: Exclude<ReviewLanguage, 'en'>,
  forceOverwrite = false,
): LocalizedQuestionContent {
  const existing = question.translations?.[language];
  const localized = localizeQuestion(
    { ...question, translations: undefined },
    language,
  );
  const useFreshPrompt =
    forceOverwrite || isAutoTranslationStaleOrEnglish(existing?.prompt, question.prompt);
  return {
    prompt: useFreshPrompt ? localized.prompt : existing!.prompt!.trim(),
    options: question.options.map((origOpt, idx) => {
      const customOpt = existing?.options?.[idx];
      const useFreshOpt = forceOverwrite || isAutoTranslationStaleOrEnglish(customOpt, origOpt);
      return useFreshOpt
        ? localized.options[idx]?.displayLabel || origOpt || ''
        : customOpt!.trim();
    }),
    ...(question.type === 'text'
      ? {
          placeholder:
            forceOverwrite || !existing?.placeholder?.trim()
              ? localized.placeholder
              : existing.placeholder.trim(),
        }
      : {}),
  };
}
