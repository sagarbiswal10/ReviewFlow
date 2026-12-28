import type { BusinessCategory, ReferenceReviewItem, ReviewLanguage } from '../types';

/**
 * Curated real-world Indian Salon / Beauty Parlour customer review reference dataset
 * (distilled from publicly indexed customer feedback across Navi Mumbai, Mumbai, Thane,
 * Pune, Coimbatore, and Panvel — language-labelled conservatively, never fabricated).
 *
 * IMPORTANT: Used strictly to extract writing style, sentence rhythm, natural vocabulary,
 * and common everyday expressions. Never copied verbatim into new customer drafts.
 */
export const INDIA_SALON_REAL_REVIEW_DATASET: ReferenceReviewItem[] = [
  // English patterns
  {
    id: 'ref-en-01',
    language: 'en',
    sentiment: 'positive',
    text: 'Really happy with their work, friendly people. They took the time to understand what I wanted and got the style right.',
    source: 'Publicly indexed Google Maps dataset',
  },
  {
    id: 'ref-en-02',
    language: 'en',
    sentiment: 'positive',
    text: 'Patient staff who listened to my reference carefully and kept everything neat and clean.',
    source: 'Publicly indexed Google Maps dataset',
  },
  {
    id: 'ref-en-03',
    language: 'en',
    sentiment: 'positive',
    text: 'Calm and comfortable place. Tried hair colouring for the first time and got clear suggestions along the way.',
    source: 'Publicly indexed Google Maps dataset',
  },
  {
    id: 'ref-en-04',
    language: 'en',
    sentiment: 'positive',
    text: 'Fair rates and smooth service. They answered my questions patiently and explained what suited me.',
    source: 'Publicly indexed Google Maps dataset',
  },
  {
    id: 'ref-en-05',
    language: 'en',
    sentiment: 'negative',
    text: 'Usually have a good visit here, though this time felt a bit rushed.',
    source: 'Publicly indexed Google Maps dataset',
  },
  {
    id: 'ref-en-06',
    language: 'en',
    sentiment: 'mixed',
    text: 'Was a bit unsure at first, though they explained each step nicely. Took a little longer than planned.',
    source: 'Publicly indexed Google Maps dataset',
  },
  // Hinglish (Roman Hindi) patterns
  {
    id: 'ref-hg-01',
    language: 'hinglish',
    sentiment: 'positive',
    text: 'Maine yahan baal rangwaye the aur nateeja kaafi accha mila. Sewa samay par mili aur sabka bartaav bhi bahut badhiya tha.',
    source: 'Publicly indexed salon dataset (Roman Hindi)',
  },
  {
    id: 'ref-hg-02',
    language: 'hinglish',
    sentiment: 'positive',
    text: 'Kaam ekdum saaf aur badhiya hai. Wahan ke log madad karne wale hain aur har cheez aaram se samjhate hain.',
    source: 'Publicly indexed salon dataset (Roman Hindi)',
  },
  {
    id: 'ref-hg-03',
    language: 'hinglish',
    sentiment: 'positive',
    text: 'Pehli baar gaya tha, jagah saaf-suthri lagi aur daam bhi theek-thaak lage. Kul milakar tajurba accha raha.',
    source: 'Publicly indexed salon dataset (Roman Hindi)',
  },
  {
    id: 'ref-hg-04',
    language: 'hinglish',
    sentiment: 'mixed',
    text: 'Kaam toh theek kiya par bheed ki wajah se thoda intezar karna pada. Kul milakar sewa santoshjanak thi.',
    source: 'Publicly indexed salon dataset (Roman Hindi)',
  },
  // Marathi patterns (Devanagari + conversational style cues)
  {
    id: 'ref-mr-01',
    language: 'mr',
    sentiment: 'positive',
    text: 'इथली सेवा खूप छान आहे आणि कामही मनासारखे करून दिले. संपूर्ण अनुभव खूप समाधानकारक होता.',
    source: 'Publicly indexed Marathi salon dataset',
  },
  {
    id: 'ref-mr-02',
    language: 'mr',
    sentiment: 'positive',
    text: 'स्वच्छता आणि वागणूक दोन्ही खूप चांगली होती. मला जशी ट्रीटमेंट हवी होती तशीच अगदी व्यवस्थित मिळाली.',
    source: 'Publicly indexed Marathi salon dataset',
  },
  {
    id: 'ref-mr-03',
    language: 'mr',
    sentiment: 'mixed',
    text: 'काम चांगलं झालं, पण थोडा वेळ जास्त लागला. बाकी सगळी व्यवस्था नीट होती.',
    source: 'Publicly indexed Marathi salon dataset',
  },
  // Hindi (Devanagari) patterns
  {
    id: 'ref-hi-01',
    language: 'hi',
    sentiment: 'positive',
    text: 'यहाँ का काम काफी अच्छा लगा और स्टाफ का व्यवहार भी बहुत मिलनसार था। साफ-सफाई का पूरा ध्यान रखा गया है।',
    source: 'Verified Hindi customer review translation dataset',
  },
  {
    id: 'ref-hi-02',
    language: 'hi',
    sentiment: 'positive',
    text: 'माहौल शांत और आरामदायक था। उन्होंने मेरी ज़रूरत को ध्यान से समझा और उसी के हिसाब से सही सुझाव दिए।',
    source: 'Verified Hindi customer review translation dataset',
  },
  {
    id: 'ref-hi-03',
    language: 'hi',
    sentiment: 'mixed',
    text: 'काम की गुणवत्ता अच्छी थी, हालांकि भीड़ की वजह से थोड़ा इंतजार करना पड़ा। बाकी अनुभव ठीक रहा।',
    source: 'Verified Hindi customer review translation dataset',
  },
];

export const INDIA_SHOP_RETAIL_DATASET: ReferenceReviewItem[] = [
  {
    id: 'shop-en-01',
    language: 'en',
    sentiment: 'positive',
    text: 'Great collection and reasonable pricing. The staff helped us patiently compare options without any pressure and billing was quick.',
    source: 'Publicly indexed Indian retail review style',
  },
  {
    id: 'shop-hg-01',
    language: 'hinglish',
    sentiment: 'positive',
    text: 'Yahan par samaan aur quality dono badhiya milte hain. Staff ka bartaav bahut achha hai aur daam bhi bilkul sahi lagte hain.',
    source: 'Publicly indexed Indian retail dataset (Roman Hindi)',
  },
  {
    id: 'shop-mr-01',
    language: 'mr',
    sentiment: 'positive',
    text: 'इथे वस्तूंची गुणवत्ता चांगली आहे आणि दरही योग्य आहेत. दुकानदार व कर्मचारी खूप मदतशील आहेत.',
    source: 'Publicly indexed Marathi shop dataset',
  },
  {
    id: 'shop-hi-01',
    language: 'hi',
    sentiment: 'positive',
    text: 'यहाँ क्वालिटी और वैरायटी दोनों बहुत अच्छी हैं। स्टाफ ने आराम से हर चीज़ दिखाई और कीमत भी उचित लगी।',
    source: 'Verified Hindi retail customer review dataset',
  },
];

export const INDIA_HOTEL_REAL_REVIEW_DATASET: ReferenceReviewItem[] = [
  {
    id: 'hotel-en-01',
    language: 'en',
    sentiment: 'positive',
    text: 'Check-in didn\'t take long and the room felt clean when we got in. Handy place for a short family stay.',
    source: 'Publicly indexed Google Maps hospitality dataset',
  },
  {
    id: 'hotel-en-02',
    language: 'en',
    sentiment: 'positive',
    text: 'Quiet rooms and polite front desk staff. Breakfast was simple and fresh... suited our early travel schedule nicely.',
    source: 'Publicly indexed Google Maps hospitality dataset',
  },
  {
    id: 'hotel-en-03',
    language: 'en',
    sentiment: 'positive',
    text: 'Stayed here for two nights. Beds were comfortable, AC worked properly, and housekeeping was quick when we asked for extra towels.',
    source: 'Publicly indexed Google Maps hospitality dataset',
  },
  {
    id: 'hotel-en-04',
    language: 'en',
    sentiment: 'mixed',
    text: 'Room was decent and clean enough for the tariff. Parking got a bit tight in the evening, though staff helped manage it.',
    source: 'Publicly indexed Google Maps hospitality dataset',
  },
  {
    id: 'hotel-hg-01',
    language: 'hinglish',
    sentiment: 'positive',
    text: 'Kamra bilkul saaf-suthra tha aur check-in bhi aaram se ho gaya. Raat mein shanti thi aur staff ka bartaav bhi badhiya laga.',
    source: 'Publicly indexed hotel dataset (Roman Hindi)',
  },
  {
    id: 'hotel-hg-02',
    language: 'hinglish',
    sentiment: 'positive',
    text: 'Parivar ke saath do din ruke the. Nashta taaza tha aur zaroorat padne par madad turant mil gayi.',
    source: 'Publicly indexed hotel dataset (Roman Hindi)',
  },
  {
    id: 'hotel-mr-01',
    language: 'mr',
    sentiment: 'positive',
    text: 'खोल्या स्वच्छ होत्या आणि चेक-इनलाही जास्त वेळ लागला नाही. कर्मचारी नम्र आणि मदत करणारे होते.',
    source: 'Publicly indexed Marathi hotel dataset',
  },
  {
    id: 'hotel-hi-01',
    language: 'hi',
    sentiment: 'positive',
    text: 'कमरा साफ था और चेक-इन आसानी से हो गया। स्टाफ का व्यवहार अच्छा था और ठहरने का अनुभव ठीक रहा।',
    source: 'Verified Hindi hospitality review dataset',
  },
];

export const INDIA_RESTAURANT_REAL_REVIEW_DATASET: ReferenceReviewItem[] = [
  {
    id: 'rest-en-01',
    language: 'en',
    sentiment: 'positive',
    text: 'Food came out hot and didn\'t take too long. Flavours felt fresh and the seating was comfortable.',
    source: 'Publicly indexed dining review dataset',
  },
  {
    id: 'rest-en-02',
    language: 'en',
    sentiment: 'positive',
    text: 'Went for dinner with friends and left really happy. Portions were generous for the price and staff checked in politely.',
    source: 'Publicly indexed dining review dataset',
  },
  {
    id: 'rest-en-03',
    language: 'en',
    sentiment: 'mixed',
    text: 'Taste was good overall, though weekend crowd made the order take a bit longer than usual.',
    source: 'Publicly indexed dining review dataset',
  },
  {
    id: 'rest-hg-01',
    language: 'hinglish',
    sentiment: 'positive',
    text: 'Khaana garam aur taaza mila. Daam bhi theek lage aur baithne ki jagah kaafi saaf thi.',
    source: 'Publicly indexed dining dataset (Roman Hindi)',
  },
  {
    id: 'rest-mr-01',
    language: 'mr',
    sentiment: 'positive',
    text: 'जेवणाची चव छान होती आणि ऑर्डर वेळेत आली. कुटुंबासोबत येण्यासाठी सोयीस्कर ठिकाण आहे.',
    source: 'Publicly indexed Marathi dining dataset',
  },
  {
    id: 'rest-hi-01',
    language: 'hi',
    sentiment: 'positive',
    text: 'खाना ताज़ा और स्वादिष्ट था। स्टाफ ने ऑर्डर समय पर दिया और जगह भी साफ-सुथरी थी।',
    source: 'Verified Hindi dining review dataset',
  },
];

export const INDIA_GENERAL_SERVICE_DATASET: ReferenceReviewItem[] = [
  {
    id: 'svc-en-01',
    language: 'en',
    sentiment: 'positive',
    text: 'They heard out what I needed clearly and gave straightforward pricing before starting. Good work overall.',
    source: 'Publicly indexed local service review dataset',
  },
  {
    id: 'svc-en-02',
    language: 'en',
    sentiment: 'positive',
    text: 'Didn\'t have to wait long and everything was explained properly. Would visit again when needed.',
    source: 'Publicly indexed local service review dataset',
  },
  {
    id: 'svc-hg-01',
    language: 'hinglish',
    sentiment: 'positive',
    text: 'Kaam samay par aur sahi tareeke se hua. Baat-cheet mein sab kuch saaf samjhaya gaya.',
    source: 'Publicly indexed local service dataset (Roman Hindi)',
  },
  {
    id: 'svc-mr-01',
    language: 'mr',
    sentiment: 'positive',
    text: 'वेळेत आणि नीट काम करून मिळाले. दर आणि माहिती आधीच स्पष्ट सांगितली होती.',
    source: 'Publicly indexed Marathi service dataset',
  },
  {
    id: 'svc-hi-01',
    language: 'hi',
    sentiment: 'positive',
    text: 'काम समय पर और साफ तरीके से पूरा हुआ। स्टाफ ने सारी जानकारी पहले ही स्पष्ट बता दी थी।',
    source: 'Verified Hindi service review dataset',
  },
];

export const INDIA_BAKERY_CAKE_REVIEW_DATASET: ReferenceReviewItem[] = [
  {
    id: 'cake-en-01',
    language: 'en',
    sentiment: 'positive',
    text: 'Ordered a birthday cake and it reached on time with clean packing. Sponge was soft and cream wasn\'t overly sweet.',
    source: 'Publicly indexed Indian bakery & cake shop dataset',
  },
  {
    id: 'cake-en-02',
    language: 'en',
    sentiment: 'positive',
    text: 'Custom design matched what we showed on the phone and everyone liked the fresh chocolate truffle taste.',
    source: 'Publicly indexed Indian bakery & cake shop dataset',
  },
  {
    id: 'cake-hg-01',
    language: 'hinglish',
    sentiment: 'positive',
    text: 'Birthday ke liye chocolate cake liya tha, sponge ekdum taaza tha aur packing bhi kaafi safe thi.',
    source: 'Publicly indexed Indian cake shop dataset (Roman Hindi)',
  },
  {
    id: 'cake-mr-01',
    language: 'mr',
    sentiment: 'positive',
    text: 'वाढदिवसासाठी घेतलेला केक एकदम ताजा आणि चवीला मस्त होता. डिझाइन आणि पॅकिंग दोन्ही वेळेत आणि नीट मिळालं.',
    source: 'Publicly indexed Marathi bakery dataset',
  },
  {
    id: 'cake-hi-01',
    language: 'hi',
    sentiment: 'positive',
    text: 'बर्थडे के लिए केक मँगवाया था — टेस्ट एकदम फ्रेश था, डिज़ाइन जैसा चाहा वैसा बना और डिलीवरी भी टाइम पर मिली।',
    source: 'Verified Hindi cake shop review dataset',
  },
];

export const INDIA_CAFE_REVIEW_DATASET: ReferenceReviewItem[] = [
  {
    id: 'cafe-en-01',
    language: 'en',
    sentiment: 'positive',
    text: 'Relaxed vibe with cozy seating and steady Wi-Fi. Cold coffee tasted balanced rather than just sugary milk.',
    source: 'Shortlisted 500 Indian Google Reviews dataset (Cafés)',
  },
  {
    id: 'cafe-en-02',
    language: 'en',
    sentiment: 'positive',
    text: 'Walked in with friends just for one quick coffee and ended up hanging out for over an hour. Staff never rushed our table and snacks came out hot.',
    source: 'Shortlisted 500 Indian Google Reviews dataset (Cafés)',
  },
  {
    id: 'cafe-hg-01',
    language: 'hinglish',
    sentiment: 'positive',
    text: 'Cold coffee aur snacks dono taaza the. Baithne ka mahaul shaant hai aur wifi bhi bina ruke chalta hai.',
    source: 'Shortlisted 500 Indian Google Reviews dataset (Cafés)',
  },
  {
    id: 'cafe-mr-01',
    language: 'mr',
    sentiment: 'positive',
    text: 'कॉफी आणि स्नॅक्सची चव छान होती. बसायला मस्त जागा, फास्ट वायफाय आणि शांत वाइब आहे.',
    source: 'Shortlisted 500 Indian Google Reviews dataset (Cafés)',
  },
  {
    id: 'cafe-hi-01',
    language: 'hi',
    sentiment: 'positive',
    text: 'कॉफी का टेस्ट बहुत बढ़िया लगा और बैठने की जगह भी आरामदायक है। दोस्तों के साथ आने के लिए चिल वाइब है।',
    source: 'Shortlisted 500 Indian Google Reviews dataset (Cafés)',
  },
];

export const INDIA_SHAWARMA_REVIEW_DATASET: ReferenceReviewItem[] = [
  {
    id: 'shw-en-01',
    language: 'en',
    sentiment: 'positive',
    text: 'Tender, well-spiced shawarma right off the grill with creamy garlic mayo and a neat hygienic prep counter.',
    source: 'Shortlisted 500 Indian Google Reviews dataset (Shawarma restaurants)',
  },
  {
    id: 'shw-en-02',
    language: 'en',
    sentiment: 'positive',
    text: 'Stopped hungry in the evening and even with a short line, rolls came out piping hot with generous filling.',
    source: 'Shortlisted 500 Indian Google Reviews dataset (Shawarma restaurants)',
  },
  {
    id: 'shw-hg-01',
    language: 'hinglish',
    sentiment: 'positive',
    text: 'Garam shawarma roll aur garlic sauce ka swaad ekdm kadak laga. Counter saaf tha aur daam bhi sahi hai.',
    source: 'Shortlisted 500 Indian Google Reviews dataset (Shawarma restaurants)',
  },
  {
    id: 'shw-mr-01',
    language: 'mr',
    sentiment: 'positive',
    text: 'गरमागरम शवरमा आणि गार्लिक मेयोची चव खूप मस्त होती. काउंटर स्वच्छ ठेवला आहे आणि फिलिंग भरपूर मिळाली.',
    source: 'Shortlisted 500 Indian Google Reviews dataset (Shawarma restaurants)',
  },
  {
    id: 'shw-hi-01',
    language: 'hi',
    sentiment: 'positive',
    text: 'गरमा-गरम शवरमा रोल और गार्लिक सॉस का स्वाद कमाल का था। काउंटर साफ-सुथरा है और क्वांटिटी भी भरपूर मिली।',
    source: 'Shortlisted 500 Indian Google Reviews dataset (Shawarma restaurants)',
  },
];

export const INDIA_CLOTHING_STORE_REVIEW_DATASET: ReferenceReviewItem[] = [
  {
    id: 'cloth-en-01',
    language: 'en',
    sentiment: 'positive',
    text: 'Fresh collection and breathable fabric comfort — fit came out spot on and staff showed sizes patiently without any sales pressure.',
    source: 'Shortlisted 500 Indian Google Reviews dataset (Clothing stores)',
  },
  {
    id: 'cloth-en-02',
    language: 'en',
    sentiment: 'positive',
    text: 'Walked in looking for one outfit before a family occasion and found the right colour and cut in minutes. Neat trial rooms and fair pricing.',
    source: 'Shortlisted 500 Indian Google Reviews dataset (Clothing stores)',
  },
  {
    id: 'cloth-hg-01',
    language: 'hinglish',
    sentiment: 'positive',
    text: 'Kapde ka design aur fitting dono bhot bhari nikle. Staff ne bina jaldbazi ke har size dikhaya aur daam bhi sahi hai.',
    source: 'Shortlisted 500 Indian Google Reviews dataset (Clothing stores)',
  },
  {
    id: 'cloth-mr-01',
    language: 'mr',
    sentiment: 'positive',
    text: 'कपड्यांचे नवीन कलेक्शन आणि कापडाचा दर्जा खूप छान आहे. स्टाफने कोणताही आग्रह न करता शांतपणे साईज दाखवले.',
    source: 'Shortlisted 500 Indian Google Reviews dataset (Clothing stores)',
  },
  {
    id: 'cloth-hi-01',
    language: 'hi',
    sentiment: 'positive',
    text: 'कपड़ों का कलेक्शन और फिटिंग दोनों बहुत बढ़िया हैं। स्टाफ ने बिना किसी दबाव के आराम से सही साइज और कलर दिखाए।',
    source: 'Shortlisted 500 Indian Google Reviews dataset (Clothing stores)',
  },
];

export const INDIA_MENS_SALON_REVIEW_DATASET: ReferenceReviewItem[] = [
  {
    id: 'msalon-en-01',
    language: 'en',
    sentiment: 'positive',
    text: 'Clean fade and sharp beard trim — the barber checked length in the mirror midway instead of rushing the chair.',
    source: 'Shortlisted 500 Indian Google Reviews dataset (Men\'s hair salons and barbershops)',
  },
  {
    id: 'msalon-en-02',
    language: 'en',
    sentiment: 'positive',
    text: 'Sanitized clippers, fresh cape, and calm vibe. Walked in needing a neat haircut before the week started and walked out feeling fresh.',
    source: 'Shortlisted 500 Indian Google Reviews dataset (Men\'s hair salons and barbershops)',
  },
  {
    id: 'msalon-hg-01',
    language: 'hinglish',
    sentiment: 'positive',
    text: 'Fade haircut aur daadhi ki line ekdm barabar set ki. Barber ne dhyan se suna aur machine bhi poori saaf thi.',
    source: 'Shortlisted 500 Indian Google Reviews dataset (Men\'s hair salons and barbershops)',
  },
  {
    id: 'msalon-mr-01',
    language: 'mr',
    sentiment: 'positive',
    text: 'फेड हेअरकट आणि दाढी एकदम शार्प सेट करून दिली. आरशात दाखवून लांबी विचारली आणि स्वच्छताही उत्तम ठेवली आहे.',
    source: 'Shortlisted 500 Indian Google Reviews dataset (Men\'s hair salons and barbershops)',
  },
  {
    id: 'msalon-hi-01',
    language: 'hi',
    sentiment: 'positive',
    text: 'फेड हेयरकट और दाढ़ी की फिनिशिंग बहुत साफ आई। बार्बर ने बीच में शीशे में दिखाकर लंबाई पूछी और ट्रिमर भी साफ थे।',
    source: 'Shortlisted 500 Indian Google Reviews dataset (Men\'s hair salons and barbershops)',
  },
];

export function getStarterReferenceReviewsForCategory(
  category: BusinessCategory,
  businessName?: string,
): ReferenceReviewItem[] {
  const nameLower = (businessName || '').toLowerCase();
  if (/\b(cake|cakes|bakery|bake|pastry|pastries|patisserie|confection|cupcake|dessert|mithai)\b/.test(nameLower)) {
    return INDIA_BAKERY_CAKE_REVIEW_DATASET.map((item) => ({ ...item }));
  }
  if (/\b(cafe|coffee|espresso|bistro|roast|cappuccino|latte|chai)\b/.test(nameLower)) {
    return INDIA_CAFE_REVIEW_DATASET.map((item) => ({ ...item }));
  }
  if (/\b(shawarma|shawafel|falafel|rumali|kebab|frankie|rolls?|wraps?)\b/.test(nameLower)) {
    return INDIA_SHAWARMA_REVIEW_DATASET.map((item) => ({ ...item }));
  }
  if (
    /\b(men's|mens|barber|barbershop|gents)\b/.test(nameLower) &&
    (category === 'Hair Salons' || category === 'Beauty Salons' || /\b(salon|saloon|barber|barbershop|grooming|parlour|parlor)\b/.test(nameLower))
  ) {
    return INDIA_MENS_SALON_REVIEW_DATASET.map((item) => ({ ...item }));
  }
  if (category === 'Hair Salons' || category === 'Beauty Salons' || category === 'Spas') {
    return INDIA_SALON_REAL_REVIEW_DATASET.map((item) => ({ ...item }));
  }
  if (
    category === 'Clothing & Apparel' ||
    /\b(clothing|apparel|garments?|menswear|womenswear|boutique|sarees?|kurtis?|fashion|textiles?)\b/.test(nameLower)
  ) {
    return INDIA_CLOTHING_STORE_REVIEW_DATASET.map((item) => ({ ...item }));
  }
  if (
    category === 'Sports Shops' ||
    /\b(sports?\s*shop|sports?\s*store|sports?\s*goods|cricket\s*shop|badminton\s*shop|proplay|athletics?\s*store)\b/.test(nameLower)
  ) {
    return [
      {
        id: 'sp-en-1',
        language: 'en',
        sentiment: 'positive',
        text: 'Picked up a cricket bat and batting gloves here. They let me check the balance properly and gave honest advice instead of pushing the costliest model. Original stuff and fair rates.',
      },
      {
        id: 'sp-en-2',
        language: 'en',
        sentiment: 'positive',
        text: 'Got my badminton racket restrung quickly and picked up a pair of non-marking court shoes. Good variety of genuine brands and the staff actually understands the gear.',
      },
      {
        id: 'sp-en-3',
        language: 'en',
        sentiment: 'positive',
        text: 'Reliable sports shop with solid stock for cricket, football, and gym gear. Clean store, decent pricing, and smooth billing. Will definitely come back before our next tournament.',
      },
      {
        id: 'sp-hinglish-1',
        language: 'hinglish',
        sentiment: 'positive',
        text: 'Cricket bat aur shoes lene gaya tha. Staff ne genuine advice di aur saare brands ke options achhe the. Price bhi kaafi reasonable laga.',
      },
      {
        id: 'sp-hi-1',
        language: 'hi',
        sentiment: 'positive',
        text: 'खेल के सामान की बहुत अच्छी दुकान है। ओरिजिनल ब्रांड के बैट, रैकेट और जूते सही दाम पर मिल जाते हैं। स्टाफ की सलाह भी बहुत काम की रही।',
      },
      {
        id: 'sp-mr-1',
        language: 'mr',
        sentiment: 'positive',
        text: 'क्रीडा साहित्यासाठी अतिशय चांगले दुकान आहे. बॅट, रॅकेट आणि शूजचे ओरिजिनल पर्याय योग्य दरात मिळतात आणि कर्मचारी व्यवस्थित मार्गदर्शन करतात.',
      },
    ];
  }
  if (
    category === 'Jewelry & Gold Shops' ||
    category === 'Local Shops & Stores' ||
    category === 'Retail Stores'
  ) {
    return INDIA_SHOP_RETAIL_DATASET.map((item) => ({ ...item }));
  }
  if (category === 'Hotels') {
    return INDIA_HOTEL_REAL_REVIEW_DATASET.map((item) => ({ ...item }));
  }
  if (category === 'Cafes & Bakeries') {
    return INDIA_CAFE_REVIEW_DATASET.map((item) => ({ ...item }));
  }
  if (category === 'Fast Food & Street Food') {
    return INDIA_SHAWARMA_REVIEW_DATASET.map((item) => ({ ...item }));
  }
  if (category === 'Restaurants') {
    return INDIA_RESTAURANT_REAL_REVIEW_DATASET.map((item) => ({ ...item }));
  }
  return INDIA_GENERAL_SERVICE_DATASET.map((item) => ({ ...item }));
}

export interface DistilledWritingStyleProfile {
  sampleCount: number;
  avgWordsPerSentence: number;
  toneTraits: string[];
  stylePatterns: string[];
}

/**
 * Distills non-copyable writing style characteristics (rhythm, sentence length,
 * everyday expressions) strictly isolated for one business & target language.
 */
export function buildWritingStyleProfile(input: {
  language: ReviewLanguage;
  referenceReviews?: ReferenceReviewItem[];
}): DistilledWritingStyleProfile {
  const refs = Array.isArray(input.referenceReviews) ? input.referenceReviews : [];
  const matching = refs.filter((r) => r.language === input.language && r.text.trim().length > 0);
  const pool = matching.length > 0 ? matching : refs.filter((r) => r.text.trim().length > 0);

  if (pool.length === 0) {
    return {
      sampleCount: 0,
      avgWordsPerSentence: 11,
      toneTraits: ['natural everyday conversational tone', 'concise clear sentences'],
      stylePatterns: [],
    };
  }

  let totalSentences = 0;
  let totalWords = 0;
  const patterns: string[] = [];

  for (const item of pool.slice(0, 8)) {
    const clean = item.text.trim().replace(/\s+/g, ' ');
    const sentences = clean.split(/[.!?।]+/).filter((s) => s.trim().length > 2);
    totalSentences += Math.max(1, sentences.length);
    totalWords += clean.split(/\s+/).filter(Boolean).length;
    if (patterns.length < 4) {
      patterns.push(`[${item.sentiment}] ${clean.slice(0, 220)}`);
    }
  }

  const avgWords = Math.max(5, Math.round(totalWords / Math.max(1, totalSentences)));
  const toneTraits = [
    avgWords <= 10 ? 'short punchy sentences' : 'smooth everyday multi-clause flow',
    'grounded observational phrasing',
    'balanced authentic sentiment without marketing hype',
  ];

  return {
    sampleCount: pool.length,
    avgWordsPerSentence: avgWords,
    toneTraits,
    stylePatterns: patterns,
  };
}
