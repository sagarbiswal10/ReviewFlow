export type SpokenEmotionKey =
  | 'excited_delighted'
  | 'warm_grateful'
  | 'calm_satisfied'
  | 'mixed_honest'
  | 'disappointed_frustrated'
  | 'neutral_factual';

export interface ClientVoiceAcousticMetrics {
  energyLevel: number;
  peakEnergy: number;
  pitchVariance: number;
  speakingPaceWpm: number;
}

export interface LiveVoiceEmotionIndicator {
  key: SpokenEmotionKey;
  label: string;
  emoji: string;
}

const LIVE_POSITIVE_EXCITED_RE =
  /!|\b(loved|love|super|awesome|amazing|fantastic|delicious|wow|really+|very\s+happy|ekdam\s+mast|bahut\s+badhiya|bhot\s+mast|mazaa|maza|zabardast|bhari|खूप\s+आवडलं|मजा\s+आली|जबरदस्त)\b/i;
const LIVE_GRATEFUL_RE =
  /\b(thank|thanks|grateful|appreciate|kind|patient|caring|helped|polite|sweet|supportive|dhanyawad|shukriya|विनम्र|मदत|धन्यवाद|शुक्रिया)\b/i;
const LIVE_NEGATIVE_RE =
  /\b(bad|poor|slow|rude|unhelpful|dirty|cold|stale|overpriced|expensive|disappointed|didn't\s+like|not\s+good|delayed|kharab|bekar|mehenga|thoda\s+slow|nahi\s+laga|खराब|महंगा|धीमा|संतुष्ट\s+नहीं|निराश|महाग|वाईट)\b/i;
const LIVE_POSITIVE_RE =
  /\b(good|great|nice|tasty|fresh|friendly|clean|reasonable|worth|decent|accha|acha|badhiya|badiya|mast|sahi|pasand|khush|अच्छा|बढ़िया|पसंद|ताज़ा|स्वादिष्ट|छान|मस्त|योग्य)\b/i;

export function inferLiveSpokenEmotion(params: {
  liveTranscript: string;
  energyLevel: number;
  pitchVariance: number;
}): LiveVoiceEmotionIndicator {
  const text = params.liveTranscript.trim();
  const hasPos = LIVE_POSITIVE_RE.test(text) || LIVE_POSITIVE_EXCITED_RE.test(text);
  const hasNeg = LIVE_NEGATIVE_RE.test(text);
  const highVocalEnergy = params.energyLevel >= 50 || params.pitchVariance >= 36;

  if (hasPos && hasNeg) {
    return { key: 'mixed_honest', label: 'Balanced & Honest Tone', emoji: '⚖️' };
  }
  if (hasNeg) {
    return {
      key: 'disappointed_frustrated',
      label: highVocalEnergy ? 'Frustrated Tone Detected' : 'Disappointed Tone Detected',
      emoji: '😕',
    };
  }
  if (LIVE_POSITIVE_EXCITED_RE.test(text) || (hasPos && highVocalEnergy)) {
    return { key: 'excited_delighted', label: 'Happy & Excited Tone', emoji: '😊' };
  }
  if (LIVE_GRATEFUL_RE.test(text)) {
    return { key: 'warm_grateful', label: 'Warm & Appreciative Tone', emoji: '🙌' };
  }
  if (hasPos) {
    return { key: 'calm_satisfied', label: 'Pleased & Relaxed Tone', emoji: '🙂' };
  }
  if (highVocalEnergy && !text) {
    return { key: 'excited_delighted', label: 'Expressive Voice Energy', emoji: '🎙️' };
  }
  return { key: 'neutral_factual', label: 'Listening to Your Tone...', emoji: '🎙️' };
}

export interface MobileMicEnvironment {
  isAndroid: boolean;
  isInAppWebView: boolean;
  isSecureContextOk: boolean;
}

export function detectMobileMicEnvironment(
  userAgent: string,
  isSecureContext = true,
  hostname = '',
): MobileMicEnvironment {
  const ua = userAgent || '';
  const isAndroid = /Android/i.test(ua);
  const isInAppWebView =
    /\bwv\b|Instagram|FBAN|FBAV|WhatsApp|Snapchat|Line\/|MiuiBrowser|Paytm|PhonePe|GSA\//i.test(ua);
  const isLocal = hostname === 'localhost' || hostname === '127.0.0.1';
  return {
    isAndroid,
    isInAppWebView,
    isSecureContextOk: Boolean(isSecureContext || isLocal),
  };
}

export function buildAndroidChromeIntentUrl(currentHref: string): string {
  try {
    const u = new URL(currentHref);
    const scheme = u.protocol === 'http:' ? 'http' : 'https';
    return `intent://${u.host}${u.pathname}${u.search}#Intent;scheme=${scheme};package=com.android.chrome;end`;
  } catch {
    return currentHref;
  }
}
