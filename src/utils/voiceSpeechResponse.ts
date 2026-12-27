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

export function buildVoiceWelcomeGreeting(language: ReviewLanguage): string {
  switch (language) {
    case 'hi':
      return 'ReviewFlow में आपका स्वागत है! अपने अनुभव के बारे में बताएं। बस स्वाभाविक रूप से बोलें, और हम इसे एक बेहतरीन रिव्यू में बदल देंगे।';
    case 'mr':
      return 'ReviewFlow मध्ये तुमचे स्वागत आहे! तुमच्या अनुभवाबद्दल सांगा. फक्त सहजपणे बोला, आम्ही तुमच्या शब्दांचे रिव्ह्यूमध्ये रूपांतर करू.';
    case 'hinglish':
      return 'Welcome to ReviewFlow! Apne experience ke baare mein bataiye. Bas naturally boliye, hum aapke words ko ek badhiya review mein badal denge.';
    default:
      return "Welcome to ReviewFlow! Tell us about your experience. Just speak naturally, and we'll help you turn your experience into a review.";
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

  const langKey = language === 'hi' ? 'hi' : language === 'mr' ? 'mr' : 'en';
  const preferredNames = FEMALE_VOICE_PREFERENCE[langKey] || FEMALE_VOICE_PREFERENCE.en;

  const langPrefixes =
    language === 'hi'
      ? ['hi-in', 'hi']
      : language === 'mr'
        ? ['mr-in', 'mr', 'hi-in']
        : language === 'hinglish'
          ? ['en-in', 'hi-in', 'en-gb', 'en-us', 'en']
          : ['en-in', 'en-gb', 'en-us', 'en'];

  // Never pick an explicit male voice if any non-male voice exists
  const nonMaleVoices = voices.filter((v) => !isProbablyMaleVoiceName(v.name));
  const pool = nonMaleVoices.length > 0 ? nonMaleVoices : voices;

  let bestVoice: { name: string; lang: string } | undefined;
  let bestScore = -1;

  for (const voice of pool) {
    const vLang = (voice.lang || '').toLowerCase();
    const vName = (voice.name || '').toLowerCase();
    let score = 0;

    // Language affinity score
    const prefixIdx = langPrefixes.findIndex((p) => vLang.startsWith(p));
    if (prefixIdx !== -1) {
      score += (langPrefixes.length - prefixIdx) * 30;
    } else if (vLang.startsWith('en')) {
      score += 5;
    } else {
      continue; // Skip unrelated languages completely
    }

    // Female voice rank score
    const prefIdx = preferredNames.findIndex((token) => vName.includes(token));
    if (prefIdx !== -1) {
      score += (preferredNames.length - prefIdx) * 40 + 200;
    }

    // Neural / Natural / Enhanced desktop/mobile voices boost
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
      return 'hi-IN';
    case 'mr':
      return 'mr-IN';
    case 'hinglish':
      return 'en-IN';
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
 * so mobile Safari / iOS Code Scanner / Android Chrome allow auto-playback after async awaits.
 */
export function primeVoiceSpeechSynthesis(): void {
  if (typeof window === 'undefined') return;

  try {
    if (!primedHtmlAudio) {
      primedHtmlAudio = new Audio();
      primedHtmlAudio.setAttribute('playsinline', 'true');
      primedHtmlAudio.preload = 'auto';
    }
    // Silent tiny WAV data URI to bless the HTMLAudioElement within user gesture
    primedHtmlAudio.src =
      'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
    primedHtmlAudio.volume = 0.01;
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
  const cacheKey = `${language}:${text}`;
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
        voiceTtsText: text,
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
 * Speaks text using a warm, natural female voice.
 * Priority 1: Server-synthesized Gemini Neural Female Voice (`Aoede`) over HTMLAudioElement.
 * Priority 2: Strictly female-filtered browser Web Speech voice (never Rishi/Daniel/male defaults).
 */
export async function speakVoiceResponse(
  text: string,
  language: ReviewLanguage,
  options?: SpeakVoiceOptions
): Promise<boolean> {
  if (typeof window === 'undefined' || !text.trim()) return false;

  stopVoiceResponse();

  // Attempt Gemini Neural Female TTS first for consistent studio-quality female voice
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
          void speakViaStrictFemaleWebSpeech(text, language, options);
        };

        await audioEl.play();
        return true;
      } catch {
        stopActiveHtmlAudio();
        // Fall through cleanly to strict-female Web Speech API
      }
    }
  }

  return speakViaStrictFemaleWebSpeech(text, language, options);
}

async function speakViaStrictFemaleWebSpeech(
  text: string,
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
    const utterance = new SpeechSynthesisUtterance(text.trim());
    utterance.lang = getSpeechLangTag(language);
    utterance.rate = 0.96;
    utterance.pitch = 1.08;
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
