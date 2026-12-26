import type { ReviewLanguage } from '../types';

export interface VoiceThankYouParams {
  businessName: string;
  sentiment: 'positive' | 'neutral' | 'mixed' | 'negative';
  language: ReviewLanguage;
}

export function buildVoiceThankYouResponse({
  businessName,
  sentiment,
  language,
}: VoiceThankYouParams): string {
  const safeName = businessName.trim() || 'us';
  const isNegativeOrMixed = sentiment === 'negative' || sentiment === 'mixed';

  if (language === 'hi') {
    return isNegativeOrMixed
      ? `${safeName} में आपका अनुभव साझा करने के लिए धन्यवाद। कृपया नीचे दिया गया रिव्यू कॉपी करें और Google पर पेस्ट करें।`
      : `आपका अनुभव सुनकर बहुत अच्छा लगा! ${safeName} आने के लिए धन्यवाद। कृपया यह रिव्यू कॉपी करें और Google पर पेस्ट करें।`;
  }

  if (language === 'mr') {
    return isNegativeOrMixed
      ? `${safeName} मधील तुमचा अनुभव शेअर केल्याबद्दल धन्यवाद. कृपया खालील रिव्ह्यू कॉपी करून Google वर पेस्ट करा.`
      : `तुमचा अनुभव ऐकून खूप छान वाटले! ${safeName} ला भेट दिल्याबद्दल धन्यवाद. कृपया हा रिव्ह्यू कॉपी करा आणि Google वर पेस्ट करा.`;
  }

  if (language === 'hinglish') {
    return isNegativeOrMixed
      ? `${safeName} par apna honest experience share karne ke liye thank you. Please review copy karke Google par paste karein.`
      : `Aapka experience sunkar bahut accha laga! ${safeName} visit karne ke liye thank you. Please review copy karke Google par paste karein.`;
  }

  return isNegativeOrMixed
    ? `Thank you for sharing your honest experience at ${safeName}. Please copy and paste your review on Google.`
    : `Really loved to hear your experience! Thank you for visiting ${safeName}. Please copy and paste the review on Google.`;
}

function getSpeechLangTag(language: ReviewLanguage): string {
  if (language === 'hi') return 'hi-IN';
  if (language === 'mr') return 'mr-IN';
  if (language === 'hinglish') return 'en-IN';
  return 'en-IN';
}

export function stopVoiceResponse(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore speechSynthesis cancel errors in restricted WebViews
  }
}

/**
 * Unlocks Web Speech synthesis synchronously inside a user tap gesture on iOS Safari / WKWebView.
 */
export function primeVoiceSpeechSynthesis(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const silent = new SpeechSynthesisUtterance('');
    silent.volume = 0;
    window.speechSynthesis.speak(silent);
  } catch {
    // Ignore priming failures cleanly
  }
}

export function speakVoiceResponse(params: {
  text: string;
  language: ReviewLanguage;
  onStart?: () => void;
  onEnd?: () => void;
}): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    params.onEnd?.();
    return;
  }

  const clean = params.text.trim();
  if (!clean) {
    params.onEnd?.();
    return;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(clean);
    const targetLang = getSpeechLangTag(params.language);
    utterance.lang = targetLang;
    utterance.rate = 0.98;
    utterance.pitch = 1.03;

    const voices = window.speechSynthesis.getVoices?.() || [];
    if (voices.length > 0) {
      const langPrefix = targetLang.split('-')[0].toLowerCase();
      const preferred =
        voices.find((v) => v.lang.toLowerCase() === targetLang.toLowerCase()) ||
        voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix)) ||
        voices.find((v) => v.lang.toLowerCase().startsWith('en'));
      if (preferred) {
        utterance.voice = preferred;
      }
    }

    let ended = false;
    const finish = () => {
      if (ended) return;
      ended = true;
      params.onEnd?.();
    };

    utterance.onstart = () => {
      params.onStart?.();
    };
    utterance.onend = finish;
    utterance.onerror = finish;

    params.onStart?.();
    window.speechSynthesis.speak(utterance);
  } catch {
    params.onEnd?.();
  }
}
