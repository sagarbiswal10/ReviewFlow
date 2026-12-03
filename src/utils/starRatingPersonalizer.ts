import type { FeedbackQuestion, ReviewLanguage, StarRatingValue } from '../types';

export interface StarRatingOption {
  stars: StarRatingValue;
  shortTitle: Record<ReviewLanguage, string>;
  label: Record<ReviewLanguage, string>;
  canonicalValue: string;
}

export const STAR_RATING_OPTIONS: StarRatingOption[] = [
  {
    stars: 1,
    shortTitle: {
      en: 'Very dissatisfied',
      hi: 'बहुत असंतुष्ट',
      mr: 'खूप असमाधानी',
      hinglish: 'Bilkul pasand nahi aaya',
    },
    label: {
      en: '1 Star — Very dissatisfied',
      hi: '1 स्टार — बहुत असंतुष्ट',
      mr: '१ स्टार — खूप असमाधानी',
      hinglish: '1 Star — Bilkul pasand nahi aaya',
    },
    canonicalValue: '1 Star — Very dissatisfied',
  },
  {
    stars: 2,
    shortTitle: {
      en: 'Dissatisfied',
      hi: 'असंतुष्ट',
      mr: 'असमाधानी',
      hinglish: 'Khush nahi tha',
    },
    label: {
      en: '2 Stars — Dissatisfied',
      hi: '2 स्टार — असंतुष्ट',
      mr: '२ स्टार — असमाधानी',
      hinglish: '2 Stars — Khush nahi tha',
    },
    canonicalValue: '2 Stars — Dissatisfied',
  },
  {
    stars: 3,
    shortTitle: {
      en: 'Average / Mixed experience',
      hi: 'ठीक-ठाक / मिला-जुला अनुभव',
      mr: 'साधारण / संमिश्र अनुभव',
      hinglish: 'Theek-thaak / Mixed experience',
    },
    label: {
      en: '3 Stars — Average / Mixed experience',
      hi: '3 स्टार — ठीक-ठाक / मिला-जुला अनुभव',
      mr: '३ स्टार — साधारण / संमिश्र अनुभव',
      hinglish: '3 Stars — Theek-thaak / Mixed experience',
    },
    canonicalValue: '3 Stars — Average / Mixed experience',
  },
  {
    stars: 4,
    shortTitle: {
      en: 'Satisfied',
      hi: 'संतुष्ट',
      mr: 'समाधानी',
      hinglish: 'Acha laga / Satisfied',
    },
    label: {
      en: '4 Stars — Satisfied',
      hi: '4 स्टार — संतुष्ट',
      mr: '४ स्टार — समाधानी',
      hinglish: '4 Stars — Acha laga / Satisfied',
    },
    canonicalValue: '4 Stars — Satisfied',
  },
  {
    stars: 5,
    shortTitle: {
      en: 'Very satisfied',
      hi: 'बहुत संतुष्ट',
      mr: 'खूप समाधानी',
      hinglish: 'Bahut badhiya / Very satisfied',
    },
    label: {
      en: '5 Stars — Very satisfied',
      hi: '5 स्टार — बहुत संतुष्ट',
      mr: '५ स्टार — खूप समाधानी',
      hinglish: '5 Stars — Bahut badhiya / Very satisfied',
    },
    canonicalValue: '5 Stars — Very satisfied',
  },
];

export const STAR_SELECTOR_HEADER: Record<
  ReviewLanguage,
  { heading: string; helper: string; unlockHint: string; requiredBadge: string }
> = {
  en: {
    heading: 'How would you rate your experience?',
    helper: 'Select your star rating first so we can personalize the quick questions below.',
    unlockHint: 'Tap a star (1 to 5) above to view your feedback questions.',
    requiredBadge: 'Required',
  },
  hi: {
    heading: 'आपका अनुभव कैसा रहा? स्टार रेटिंग चुनें',
    helper: 'पहले अपनी स्टार रेटिंग चुनें ताकि नीचे के सवाल आपके अनुभव के हिसाब से दिखें।',
    unlockHint: 'नीचे के सवाल देखने के लिए ऊपर 1 से 5 में से कोई स्टार चुनें।',
    requiredBadge: 'जरूरी',
  },
  mr: {
    heading: 'तुमचा अनुभव कसा होता? स्टार रेटिंग निवडा',
    helper: 'आधी तुमची स्टार रेटिंग निवडा, म्हणजे पुढचे प्रश्न तुमच्या अनुभवानुसार दिसतील.',
    unlockHint: 'पुढील प्रश्न पाहण्यासाठी वर १ ते ५ पैकी एक स्टार निवडा.',
    requiredBadge: 'आवश्यक',
  },
  hinglish: {
    heading: 'Aapka experience kaisa raha? Star rating chunein',
    helper: 'Pehle apni star rating select karein taaki neeche ke questions aapke hisaab se dikhein.',
    unlockHint: 'Feedback questions dekhne ke liye upar 1 se 5 star select karein.',
    requiredBadge: 'Required',
  },
};

export function getStarRatingOption(stars: StarRatingValue): StarRatingOption {
  return STAR_RATING_OPTIONS.find((item) => item.stars === stars) || STAR_RATING_OPTIONS[4];
}

export function getStarRatingLabel(
  stars: StarRatingValue,
  language: ReviewLanguage = 'en',
): string {
  const opt = getStarRatingOption(stars);
  return opt.label[language] || opt.label.en;
}

/**
 * Maps 1..5 stars cleanly onto an existing rating question's option list (ordered best->worst),
 * or falls back to the canonical star label.
 */
export function mapStarRatingToQuestionAnswer(
  stars: StarRatingValue,
  questionOptions: string[],
): string {
  if (Array.isArray(questionOptions) && questionOptions.length >= 5) {
    // Standard Question Builder options run best -> worst (index 0 = 5 stars, index 4 = 1 star)
    const idx = Math.max(0, Math.min(4, 5 - stars));
    if (questionOptions[idx]) return questionOptions[idx];
  }
  return getStarRatingOption(stars).canonicalValue;
}

export function starRatingToSentimentKey(stars: StarRatingValue): string {
  switch (stars) {
    case 5:
      return 'Very satisfied (5 Stars)';
    case 4:
      return 'Satisfied (4 Stars)';
    case 3:
      return 'Average / Mixed (3 Stars)';
    case 2:
      return 'Dissatisfied (2 Stars)';
    case 1:
      return 'Very dissatisfied (1 Star)';
  }
}

function isPureOverallRatingQuestion(q: FeedbackQuestion): boolean {
  if (q.type === 'rating') return true;
  const p = q.prompt.toLowerCase();
  return (
    q.id === 'q-experience' &&
    q.type === 'single' &&
    q.options.some((o) => /^(excellent|very good|average|poor)/i.test(o.trim()))
  );
}

function isGenericStandoutQuestion(q: FeedbackQuestion): boolean {
  const p = q.prompt.toLowerCase();
  return (
    q.id === 'q-highlights' ||
    p.includes('stood out') ||
    p.includes('what did you like') ||
    p.includes('most memorable') ||
    p.includes('experience feel like') ||
    p.includes('highlight')
  );
}

const LOW_RATING_ISSUES: Array<{
  en: string;
  hi: string;
  mr: string;
  hinglish: string;
}> = [
  {
    en: 'Waiting time was too long',
    hi: 'इंतजार बहुत ज्यादा करना पड़ा',
    mr: 'खूप वेळ थांबावे लागले',
    hinglish: 'Wait time kaafi zyada tha',
  },
  {
    en: 'Quality or taste fell short',
    hi: 'क्वालिटी या स्वाद उम्मीद जैसा नहीं था',
    mr: 'दर्जा किंवा चव अपेक्षेसारखी नव्हती',
    hinglish: 'Quality ya taste umeed jaisa nahi tha',
  },
  {
    en: 'Order accuracy / attention issue',
    hi: 'ऑर्डर या ध्यान देने में कमी थी',
    mr: 'ऑर्डर किंवा लक्ष देण्यात कमतरता होती',
    hinglish: 'Order ya dhyan dene mai kami thi',
  },
  {
    en: 'Cleanliness or ambience needs care',
    hi: 'साफ-सफाई या माहौल बेहतर हो सकता था',
    mr: 'स्वच्छता किंवा वातावरण अजून चांगले हवे होते',
    hinglish: 'Safai ya ambience better ho sakta tha',
  },
  {
    en: 'Pricing felt high for the value',
    hi: 'कीमत के हिसाब से वैल्यू कम लगी',
    mr: 'किंमतीच्या मानाने समाधान कमी वाटले',
    hinglish: 'Price ke hisaab se value kam lagi',
  },
  {
    en: 'Staff were still polite despite the issue',
    hi: 'दिक्कत के बावजूद स्टाफ का व्यवहार ठीक था',
    mr: 'अडचण असूनही स्टाफची वागणूक चांगली होती',
    hinglish: 'Issue ke baad bhi staff polite tha',
  },
];

const MIXED_BALANCED_ADDONS: Array<{
  en: string;
  hi: string;
  mr: string;
  hinglish: string;
}> = [
  {
    en: 'Main item or service was good',
    hi: 'मुख्य सर्विस या आइटम अच्छा था',
    mr: 'मुख्य सेवा किंवा पदार्थ चांगला होता',
    hinglish: 'Main kaam / item acha tha',
  },
  {
    en: 'Service felt a bit slow',
    hi: 'सर्विस थोड़ी धीमी लगी',
    mr: 'सर्व्हिस थोडी संथ वाटली',
    hinglish: 'Service thodi slow lagi',
  },
  {
    en: 'Small room for improvement',
    hi: 'थोड़े सुधार की गुंजाइश है',
    mr: 'थोड्या सुधारणेला वाव आहे',
    hinglish: 'Thoda improvement ho sakta hai',
  },
];

/**
 * Personalizes subsequent feedback questions based on the customer's selected star rating (1..5).
 * Pure function safe for both browser React and Node tests.
 */
export function personalizeQuestionsForStarRating(
  questions: FeedbackQuestion[],
  starRating: StarRatingValue | null,
  _language: ReviewLanguage = 'en',
): FeedbackQuestion[] {
  const enabled = (Array.isArray(questions) ? questions : []).filter(
    (q) => q.enabled !== false,
  );
  if (!starRating) {
    return enabled;
  }

  // Filter out duplicate pure overall rating questions since 5-Star Rating Selector captures it cleanly
  const nonRating = enabled.filter((q) => !isPureOverallRatingQuestion(q));
  const poolSource = nonRating.length > 0 ? nonRating : enabled;

  return poolSource.map((q) => {
    if (q.type === 'text') {
      if (starRating <= 2) {
        return {
          ...q,
          prompt: 'Tell us honestly what didn’t work well (in your own words)',
          placeholder: 'e.g., waited 25 mins, item felt cold, or anything else that bothered you...',
          translations: {
            en: {
              prompt: 'Tell us honestly what didn’t work well (in your own words)',
              options: [],
              placeholder: 'e.g., waited 25 mins, item felt cold, or anything else that bothered you...',
            },
            hi: {
              prompt: 'अपने शब्दों में बताएं कि क्या अच्छा नहीं लगा',
              options: [],
              placeholder: 'जैसे: इंतजार ज्यादा लगा, क्वालिटी ठीक नहीं थी, या कोई और दिक्कत...',
            },
            mr: {
              prompt: 'काय आवडले नाही ते तुमच्या शब्दांत सांगा',
              options: [],
              placeholder: 'उदा. जास्त वेळ लागला, दर्जा ठीक वाटला नाही, किंवा काही अडचण...',
            },
            hinglish: {
              prompt: 'Apne words mai honestly batayein kya acha nahi laga',
              options: [],
              placeholder: 'Jaise: wait zyada karna pada, quality theek nahi thi, ya kuch aur...',
            },
          },
        };
      }
      if (starRating === 3) {
        return {
          ...q,
          prompt: 'Share what felt good and what could have been better',
          placeholder: 'e.g., taste was good but service took a bit long...',
          translations: {
            en: {
              prompt: 'Share what felt good and what could have been better',
              options: [],
              placeholder: 'e.g., taste was good but service took a bit long...',
            },
            hi: {
              prompt: 'बताएं कि क्या अच्छा लगा और क्या बेहतर हो सकता था',
              options: [],
              placeholder: 'जैसे: काम अच्छा था लेकिन थोड़ा समय ज्यादा लगा...',
            },
            mr: {
              prompt: 'काय चांगले वाटले आणि काय अधिक चांगले होऊ शकले असते ते सांगा',
              options: [],
              placeholder: 'उदा. गुणवत्ता चांगली होती पण थोडा वेळ जास्त लागला...',
            },
            hinglish: {
              prompt: 'Batayein kya acha laga aur kya aur better ho sakta tha',
              options: [],
              placeholder: 'Jaise: taste acha tha par thoda time zyada laga...',
            },
          },
        };
      }
      if (starRating === 4) {
        return {
          ...q,
          placeholder: q.placeholder || 'What made it good, or any tiny suggestion?',
        };
      }
      return q;
    }

    if (starRating <= 2 && isGenericStandoutQuestion(q)) {
      const baseOptions = LOW_RATING_ISSUES.map((o) => o.en);
      return {
        ...q,
        prompt: 'What disappointed you or needs improvement?',
        options: baseOptions,
        translations: {
          en: {
            prompt: 'What disappointed you or needs improvement?',
            options: LOW_RATING_ISSUES.map((o) => o.en),
          },
          hi: {
            prompt: 'किस बात से निराशा हुई या सुधार की जरूरत लगी?',
            options: LOW_RATING_ISSUES.map((o) => o.hi),
          },
          mr: {
            prompt: 'कशामुळे निराशा झाली किंवा सुधारणेची गरज वाटली?',
            options: LOW_RATING_ISSUES.map((o) => o.mr),
          },
          hinglish: {
            prompt: 'Kis baat se disappoint hue ya improvement chahiye?',
            options: LOW_RATING_ISSUES.map((o) => o.hinglish),
          },
        },
      };
    }

    if (starRating === 3 && isGenericStandoutQuestion(q)) {
      const existingEn = Array.isArray(q.options) ? q.options : [];
      const mergedEn = [...existingEn.slice(0, 4), ...MIXED_BALANCED_ADDONS.map((o) => o.en)].filter(
        (v, idx, arr) => arr.indexOf(v) === idx,
      );
      return {
        ...q,
        prompt: 'What felt good and what felt just average?',
        options: mergedEn,
        translations: {
          ...q.translations,
          en: {
            prompt: 'What felt good and what felt just average?',
            options: mergedEn,
          },
          hi: {
            prompt: 'क्या अच्छा लगा और क्या सिर्फ ठीक-ठाक लगा?',
            options: [
              ...(q.translations?.hi?.options?.slice(0, 4) || []),
              ...MIXED_BALANCED_ADDONS.map((o) => o.hi),
            ],
          },
          mr: {
            prompt: 'काय चांगले वाटले आणि काय फक्त साधारण वाटले?',
            options: [
              ...(q.translations?.mr?.options?.slice(0, 4) || []),
              ...MIXED_BALANCED_ADDONS.map((o) => o.mr),
            ],
          },
          hinglish: {
            prompt: 'Kya acha laga aur kya sirf theek-thaak laga?',
            options: [
              ...(q.translations?.hinglish?.options?.slice(0, 4) || []),
              ...MIXED_BALANCED_ADDONS.map((o) => o.hinglish),
            ],
          },
        },
      };
    }

    return q;
  });
}
