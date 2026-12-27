import { ReviewLanguage } from '../types';

// Known male voice identifiers across iOS Safari, Android, macOS, Windows, and ChromeOS
const MALE_VOICE_BLACKLIST = [
  'rishi',
  'daniel',
  'arthur',
  'oliver',
  'george',
  'ryan',
  'alex',
  'fred',
  'aaron',
  'nicky',
  'albert',
  'junior',
  'ralph',
  'bruce',
  'hemant',
  'ravi',
  'prabhat',
  'madhur',
  'aarav',
  'neeraj',
  'guy',
  'mark',
  'david',
  'richard',
  'james',
  'thomas',
  'male',
  'man ',
  'boy',
];

// Curated warm female voices ordered by naturalness per locale
const FEMALE_VOICE_PREFERENCE: Record<string, string[]> = {
  hi: [
    'swara',
    'google हिन्दी',
    'lekha',
    'neerja',
    'ananya',
    'kalpana',
    'heera',
    'veena',
    'female',
  ],
  mr: [
    'aarohi',
    'swara',
    'google मराठी',
    'google हिन्दी',
    'lekha',
    'neerja',
    'veena',
    'female',
  ],
  en: [
    'neerja',
    'veena',
    'lekha',
    'isha',
    'aditi',
    'raveena',
    'samantha',
    'aria',
    'jenny',
    'sonia',
    'libby',
    'ava',
    'allison',
    'karen',
    'moira',
    'serena',
    'victoria',
    'tessa',
    'google uk english female',
    'google us english',
    'zira',
    'hazel',
    'susan',
    'female',
  ],
};

let primedHtmlAudio: HTMLAudioElement | null = null;
let activeHtmlAudio: HTMLAudioElement | null = null;
let activeObjectUrl: string | null = null;
const clientTtsAudioCache = new Map<string, { audioBase64: string; mimeType: string }>();

export function buildVoiceWelcomeGreeting(
  language: ReviewLanguage,
  businessName?: string
): string {
  const cleanName = (businessName || '').trim() || 'ReviewFlow';
  switch (language) {
    case 'hi':
      return `${cleanName} आने के लिए धन्यवाद! कृपया अपना अनुभव बताएं।`;
    case 'mr':
      return `${cleanName} ला भेट दिल्याबद्दल धन्यवाद! तुमचा अनुभव सांगा.`;
    case 'hinglish':
      return `Thank you for visiting ${cleanName}! Apna experience share karein.`;
    default:
      return `Thank you for visiting ${cleanName}! Share your experience.`;
  }
}

export function buildVoicePreparingConfirmation(language: ReviewLanguage): string {
  switch (language) {
    case 'hi':
      return 'धन्यवाद! हम आपका रिव्यू तैयार कर रहे हैं।';
    case 'mr':
      return 'धन्यवाद! आम्ही तुमचा रिव्ह्यू तयार करत आहोत.';
    case 'hinglish':
      return 'Thank you! Hum aapka review ready kar rahe hain.';
    default:
      return "Thank you! We're preparing your review.";
  }
}

export function buildVoiceThankYouResponse(
  language: ReviewLanguage,
  businessName?: string
): string {
  const cleanName = (businessName || '').trim() || 'us';
  switch (language) {
    case 'hi':
      return `आपका अनुभव सुनकर बहुत अच्छा लगा। ${cleanName} आने के लिए धन्यवाद! कृपया नीचे दिया गया रिव्यू कॉपी करें और Google पर पेस्ट करें।`;
    case 'mr':
      return `तुमचा अनुभव ऐकून खूप छान वाटले. ${cleanName} ला भेट दिल्याबद्दल धन्यवाद! कृपया खालील रिव्ह्यू कॉपी करा आणि Google वर पेस्ट करा.`;
    case 'hinglish':
      return `Aapka experience sunkar bahut accha laga. ${cleanName} visit karne ke liye thank you! Please neeche review copy karke Google par paste karein.`;
    default:
      return `Really loved hearing your experience. Thank you for visiting ${cleanName}! Please copy and paste your review on Google.`;
  }
}

export function buildPostGenerationThankYou(language: ReviewLanguage): string {
  switch (language) {
    case 'hi':
      return 'धन्यवाद! कृपया अपना रिव्यू कॉपी करें और Google पर पोस्ट करें।';
    case 'mr':
      return 'धन्यवाद! कृपया तुमचा रिव्ह्यू कॉपी करा आणि Google वर पोस्ट करा.';
    case 'hinglish':
      return 'Thank you! Please review copy karke Google par post karein.';
    default:
      return 'Thank you! Please copy and post your review on Google.';
  }
}

// Phonetic Hinglish -> mixed Devanagari/English pronunciation map so both Gemini & iOS/Android Hindi voices speak Hinglish naturally instead of English-accented gibberish
const HINGLISH_PHONETIC_REPLACEMENTS: Array<[RegExp, string]> = [
  [/\bThank you for visiting\b/gi, 'थैंक यू फॉर विज़िटिंग'],
  [/\bThank you\b/gi, 'थैंक यू'],
  [/\bPlease\b/gi, 'प्लीज़'],
  [/\bGoogle par paste karein\b/gi, 'गूगल पर पेस्ट करें'],
  [/\bGoogle par post karein\b/gi, 'गूगल पर पोस्ट करें'],
  [/\bshare karein\b/gi, 'शेयर करें'],
  [/\bvisit karne ke liye\b/gi, 'विज़िट करने के लिए'],
  [/\bke baare mein\b/gi, 'के बारे में'],
  [/\bke liye\b/gi, 'के लिए'],
  [/\bkar rahe hain\b/gi, 'कर रहे हैं'],
  [/\bbadal denge\b/gi, 'बदल देंगे'],
  [/\bsunkar\b/gi, 'सुनकर'],
  [/\bbahut accha laga\b/gi, 'बहुत अच्छा लगा'],
  [/\bcopy karke\b/gi, 'कॉपी करके'],
  [/\bApne\b/g, 'अपने'],
  [/\bapne\b/g, 'अपने'],
  [/\bApna\b/g, 'अपना'],
  [/\bapna\b/g, 'अपना'],
  [/\bexperience\b/gi, 'एक्सपीरियंस'],
  [/\bbataiye\b/gi, 'बताइए'],
  [/\bBas naturally boliye\b/gi, 'बस नैचुरली बोलिए'],
  [/\bhum\b/gi, 'हम'],
  [/\baapke\b/gi, 'आपके'],
  [/\baapka\b/gi, 'आपका'],
  [/\bAapka\b/g, 'आपका'],
  [/\bwords ko\b/gi, 'वर्ड्स को'],
  [/\bek badhiya\b/gi, 'एक बढ़िया'],
  [/\breview mein\b/gi, 'रिव्यू में'],
  [/\breview ready\b/gi, 'रिव्यू रेडी'],
  [/\breview\b/gi, 'रिव्यू'],
  [/\bneeche\b/gi, 'नीचे'],
];

/**
 * Converts Hinglish sentences into clean phonetic Hindi+English script strictly for TTS audio engines
 * so Hindi voices read words accurately rather than applying English phonics to Romanized Hindi.
 */
export function toPronounceableSpeechText(
  text: string,
  language: ReviewLanguage
): string {
  const trimmed = text.trim();
  if (language !== 'hinglish') return trimmed;
  let out = trimmed;
  for (const [pattern, replacement] of HINGLISH_PHONETIC_REPLACEMENTS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

const CLIENT_MARATHI_DEVANAGARI_RE =
  /(?:^|\s)(?:आहे|आहेत|होते|होता|होती|खूप|छान|चांगले|चांगली|माझं|माझे|तुम्ही|आम्ही|मला|पुन्हा|सर्व्हिस|अप्रतिम|येथे|झालं|केलं|दिलं|लागलं|आवडलं)(?=\s|$|[.,!?।])/u;
const CLIENT_HINGLISH_LATIN_RE =
  /\b(?:bahut|bhot|accha|acha|badiya|badhiya|mast|tha|thi|the|hai|hain|nahi|nhi|kaafi|kafi|laga|lagi|humne|maine|aap|yaar|bhai|ekdam|paisa|vasool|behtareen|swad|swadisht|khana|thoda|bilkul|zaroor|shukriya|dhanyawad|seva|jagah|maza|mazaa|khush|bekar|mehenga|mehnga)\b/i;
const CLIENT_MARATHI_LATIN_RE =
  /\b(?:khup|chhan|chaan|aahe|ahet|hote|bhari|majha|punha|avdl|aavadla|changla|changli|mastach)\b/i;

export function detectLiveSpokenLanguage(
  text: string,
  allowedLanguages: ReviewLanguage[] = ['en', 'hi', 'mr', 'hinglish'],
  fallback: ReviewLanguage = 'en'
): ReviewLanguage {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return fallback;
  let detected: ReviewLanguage = 'en';
  if (/[\u0900-\u097F]/.test(clean)) {
    detected = CLIENT_MARATHI_DEVANAGARI_RE.test(clean) ? 'mr' : 'hi';
  } else if (CLIENT_MARATHI_LATIN_RE.test(clean) && !CLIENT_HINGLISH_LATIN_RE.test(clean)) {
    detected = 'mr';
  } else if (CLIENT_HINGLISH_LATIN_RE.test(clean)) {
    detected = 'hinglish';
  }
  return allowedLanguages.includes(detected) ? detected : fallback;
}

export function isProbablyMaleVoiceName(name: string): boolean {
  const lower = (name || '').toLowerCase();
  return MALE_VOICE_BLACKLIST.some((token) => lower.includes(token));
}

/**
 * Strictly selects a natural-sounding female browser speech voice, rejecting known male
 * voices like Rishi/Daniel/Hemant/Ravi. Exposed as a pure helper for unit testing.
 */
export function selectStrictFemaleBrowserVoice(
  voices: Array<{ name: string; lang: string }>,
  language: ReviewLanguage
): { name: string; lang: string } | undefined {
  if (!voices.length) return undefined;

  // Use Hindi female voices (Swara / Lekha / Google Hindi) for Hinglish so Hindi phrases pronounce naturally
  const langKey =
    language === 'hi' || language === 'hinglish'
      ? 'hi'
      : language === 'mr'
        ? 'mr'
        : 'en';
  const preferredNames = FEMALE_VOICE_PREFERENCE[langKey] || FEMALE_VOICE_PREFERENCE.en;

  const langPrefixes =
    language === 'hi' || language === 'hinglish'
      ? ['hi-in', 'hi', 'en-in']
      : language === 'mr'
        ? ['mr-in', 'mr', 'hi-in']
        : ['en-in', 'en-gb', 'en-us', 'en'];

  const nonMaleVoices = voices.filter((v) => !isProbablyMaleVoiceName(v.name));
  const pool = nonMaleVoices.length > 0 ? nonMaleVoices : voices;

  let bestVoice: { name: string; lang: string } | undefined;
  let bestScore = -1;

  for (const voice of pool) {
    const vLang = (voice.lang || '').toLowerCase();
    const vName = (voice.name || '').toLowerCase();
    let score = 0;

    const prefixIdx = langPrefixes.findIndex((p) => vLang.startsWith(p));
    if (prefixIdx !== -1) {
      score += (langPrefixes.length - prefixIdx) * 35;
    } else if (vLang.startsWith('en') && language !== 'hi' && language !== 'mr') {
      score += 5;
    } else {
      continue;
    }

    const prefIdx = preferredNames.findIndex((token) => vName.includes(token));
    if (prefIdx !== -1) {
      score += (preferredNames.length - prefIdx) * 40 + 200;
    }

    if (
      vName.includes('natural') ||
      vName.includes('neural') ||
      vName.includes('enhanced') ||
      vName.includes('premium') ||
      vName.includes('google')
    ) {
      score += 45;
    }

    if (score > bestScore) {
      bestScore = score;
      bestVoice = voice;
    }
  }

  return bestVoice;
}

function getSpeechLangTag(language: ReviewLanguage): string {
  switch (language) {
    case 'hi':
    case 'hinglish':
      return 'hi-IN';
    case 'mr':
      return 'mr-IN';
    default:
      return 'en-IN';
  }
}

function base64ToBlobUrl(base64: string, mimeType: string): string {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType || 'audio/wav' });
  return URL.createObjectURL(blob);
}

/**
 * Unlocks both HTMLAudioElement and Web Speech Synthesis inside a synchronous tap handler
 * so mobile Safari / iOS Code Scanner / Android Chrome allow clear, full-volume playback.
 */
export function primeVoiceSpeechSynthesis(): void {
  if (typeof window === 'undefined') return;

  try {
    if (!primedHtmlAudio) {
      primedHtmlAudio = new Audio();
      primedHtmlAudio.setAttribute('playsinline', 'true');
      primedHtmlAudio.preload = 'auto';
    }
    primedHtmlAudio.src =
      'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
    primedHtmlAudio.volume = 1;
    const playPromise = primedHtmlAudio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {});
    }
  } catch {
    // Ignore HTMLAudio priming failure
  }

  if ('speechSynthesis' in window) {
    try {
      window.speechSynthesis.getVoices();
      const silent = new SpeechSynthesisUtterance(' ');
      silent.volume = 0;
      silent.rate = 2;
      window.speechSynthesis.speak(silent);
    } catch {
      // Ignore speechSynthesis priming failure
    }
  }
}

async function waitForVoicesLoaded(): Promise<SpeechSynthesisVoice[]> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const immediate = window.speechSynthesis.getVoices();
  if (immediate.length > 0) return immediate;

  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      resolve(window.speechSynthesis.getVoices());
    };
    const timer = window.setTimeout(finish, 450);
    const handler = () => {
      window.clearTimeout(timer);
      window.speechSynthesis.removeEventListener('voiceschanged', handler);
      finish();
    };
    window.speechSynthesis.addEventListener('voiceschanged', handler);
  });
}

async function fetchGeminiFemaleTtsAudio(
  text: string,
  language: ReviewLanguage,
  businessId?: string,
  visitorId?: string,
  businessName?: string
): Promise<{ audioBase64: string; mimeType: string } | null> {
  const spokenText = toPronounceableSpeechText(text, language);
  const cacheKey = `${language}:${spokenText}`;
  const cached = clientTtsAudioCache.get(cacheKey);
  if (cached) return cached;

  try {
    const { apiFetch } = await import('./apiClient');
    const res = await apiFetch('/api/generate-review', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'voice_tts',
        language,
        voiceTtsText: spokenText,
        businessId: businessId || 'default',
        businessName: businessName || 'ReviewFlow',
        visitorId: visitorId || 'anon',
        packageTier: 'standard_plus',
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (data?.audioBase64 && typeof data.audioBase64 === 'string') {
      const result = {
        audioBase64: data.audioBase64 as string,
        mimeType: (data.mimeType as string) || 'audio/wav',
      };
      clientTtsAudioCache.set(cacheKey, result);
      return result;
    }
    return null;
  } catch {
    return null;
  }
}

export async function prefetchVoiceResponse(
  text: string,
  language: ReviewLanguage,
  options?: { businessId?: string; visitorId?: string; businessName?: string }
): Promise<void> {
  if (typeof window === 'undefined' || !text.trim()) return;
  await fetchGeminiFemaleTtsAudio(
    text.trim(),
    language,
    options?.businessId,
    options?.visitorId,
    options?.businessName
  );
}

function stopActiveHtmlAudio(): void {
  if (activeHtmlAudio) {
    try {
      activeHtmlAudio.pause();
      activeHtmlAudio.currentTime = 0;
    } catch {
      // Ignore pause error
    }
    activeHtmlAudio = null;
  }
  if (activeObjectUrl) {
    try {
      URL.revokeObjectURL(activeObjectUrl);
    } catch {
      // Ignore revoke error
    }
    activeObjectUrl = null;
  }
}

export function stopVoiceResponse(): void {
  stopActiveHtmlAudio();
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore cancel error
    }
  }
}

export interface SpeakVoiceOptions {
  businessId?: string;
  businessName?: string;
  visitorId?: string;
  /** Set true to skip network Gemini TTS and speak immediately with strict-female browser voice */
  preferLocalFallback?: boolean;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: () => void;
}

/**
 * Speaks text using a loud, warm, natural female voice.
 * Priority 1: Server-synthesized & peak-normalized Gemini Neural Female Voice (`Aoede`).
 * Priority 2: Strictly female-filtered browser Web Speech voice (hi-IN for HI/Hinglish, mr-IN for MR).
 */
export async function speakVoiceResponse(
  text: string,
  language: ReviewLanguage,
  options?: SpeakVoiceOptions
): Promise<boolean> {
  if (typeof window === 'undefined' || !text.trim()) return false;

  stopVoiceResponse();

  const spokenText = toPronounceableSpeechText(text.trim(), language);

  // Attempt Gemini Neural Female TTS first for studio-quality female voice
  if (!options?.preferLocalFallback) {
    const synthesized = await fetchGeminiFemaleTtsAudio(
      text.trim(),
      language,
      options?.businessId,
      options?.visitorId,
      options?.businessName
    );
    if (synthesized) {
      try {
        const audioEl = primedHtmlAudio || new Audio();
        audioEl.setAttribute('playsinline', 'true');
        audioEl.volume = 1;
        const objectUrl = base64ToBlobUrl(synthesized.audioBase64, synthesized.mimeType);
        activeObjectUrl = objectUrl;
        activeHtmlAudio = audioEl;
        audioEl.src = objectUrl;

        audioEl.onplay = () => options?.onStart?.();
        audioEl.onended = () => {
          stopActiveHtmlAudio();
          options?.onEnd?.();
        };
        audioEl.onerror = () => {
          stopActiveHtmlAudio();
          void speakViaStrictFemaleWebSpeech(spokenText, language, options);
        };

        await audioEl.play();
        return true;
      } catch {
        stopActiveHtmlAudio();
        // Fall through cleanly to strict-female Web Speech API
      }
    }
  }

  return speakViaStrictFemaleWebSpeech(spokenText, language, options);
}

async function speakViaStrictFemaleWebSpeech(
  spokenText: string,
  language: ReviewLanguage,
  options?: SpeakVoiceOptions
): Promise<boolean> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    options?.onError?.();
    return false;
  }

  try {
    window.speechSynthesis.cancel();
    const voices = await waitForVoicesLoaded();
    const utterance = new SpeechSynthesisUtterance(spokenText);
    utterance.lang = getSpeechLangTag(language);
    utterance.rate = language === 'hi' || language === 'mr' || language === 'hinglish' ? 0.94 : 0.97;
    utterance.pitch = 1.06;
    utterance.volume = 1;

    const chosen = selectStrictFemaleBrowserVoice(voices, language);
    if (chosen) {
      const matchedVoice = voices.find((v) => v.name === chosen.name && v.lang === chosen.lang);
      if (matchedVoice) {
        utterance.voice = matchedVoice;
        utterance.lang = matchedVoice.lang || utterance.lang;
      }
    }

    utterance.onstart = () => options?.onStart?.();
    utterance.onend = () => options?.onEnd?.();
    utterance.onerror = () => options?.onError?.();

    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    options?.onError?.();
    return false;
  }
}
