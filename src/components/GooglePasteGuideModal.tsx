import { useEffect, useState } from 'react';
import {
  Check,
  ClipboardPaste,
  Copy,
  ExternalLink,
  Pause,
  Play,
  Star,
  X,
} from 'lucide-react';
import type { ReviewLanguage } from '../types';
import { copyToClipboard } from '../utils/clipboard';
import { validateGoogleReviewUrl } from '../utils/googleConnection';

export interface GooglePasteGuideModalProps {
  isOpen: boolean;
  businessName: string;
  reviewText: string;
  googleReviewUrl?: string;
  language?: ReviewLanguage;
  primaryColor?: string;
  isDarkTemplate?: boolean;
  isPreview?: boolean;
  onClose: () => void;
  onOpenGoogle?: () => void;
}

const LOOP_DURATION_MS = 6000;

interface GuideCopy {
  badge: string;
  title: string;
  subtitle: string;
  step1: string;
  step2: string;
  step3: string;
  step1Caption: string;
  step2Caption: string;
  step3Caption: string;
  pastePill: string;
  googleBoxPlaceholder: string;
  googlePostBtn: string;
  copiedReminder: string;
  openGoogleBtn: string;
  copyAgainBtn: string;
  copiedAgainLabel: string;
  closeBtn: string;
}

function getGuideCopy(lang: ReviewLanguage): GuideCopy {
  if (lang === 'hi') {
    return {
      badge: 'रिव्यू कॉपी हो गया!',
      title: 'अब Google पर पेस्ट (Paste) करें',
      subtitle: 'कई लोग सिर्फ स्टार देकर छोड़ देते हैं — Google बॉक्स में अपना रिव्यू पेस्ट करना न भूलें:',
      step1: '1. स्टार चुनें',
      step2: '2. दबाकर Paste करें',
      step3: '3. Post दबाएं',
      step1Caption: 'Google पेज पर अपने अनुभव के हिसाब से स्टार चुनें',
      step2Caption: 'लिखने वाले बॉक्स को दबाकर रखें → "Paste" पर टैप करें',
      step3Caption: 'नीले "Post" बटन पर टैप करके रिव्यू शेयर करें',
      pastePill: 'Paste',
      googleBoxPlaceholder: 'अपना अनुभव यहाँ लिखें...',
      googlePostBtn: 'Post',
      copiedReminder: 'रिव्यू क्लिपबोर्ड में सेव है — नीचे Google खोलें और बॉक्स में Paste करें।',
      openGoogleBtn: 'Google खोलें और Paste करें',
      copyAgainBtn: 'फिर से कॉपी करें',
      copiedAgainLabel: 'कॉपी हो गया!',
      closeBtn: 'बंद करें',
    };
  }
  if (lang === 'mr') {
    return {
      badge: 'रिव्ह्यू कॉपी झाला!',
      title: 'आता Google वर पेस्ट (Paste) करा',
      subtitle: 'फक्त स्टार देऊन थांबू नका — Google बॉक्समध्ये तुमचा रिव्ह्यू पेस्ट करायला विसरू नका:',
      step1: '1. स्टार निवडा',
      step2: '2. दाबून Paste करा',
      step3: '3. Post दाबा',
      step1Caption: 'Google पेजवर तुमच्या अनुभवानुसार स्टार निवडा',
      step2Caption: 'रिव्ह्यू बॉक्सवर बोट दाबून ठेवा → "Paste" वर टॅप करा',
      step3Caption: 'निळ्या "Post" बटणावर टॅप करून रिव्ह्यू शेअर करा',
      pastePill: 'Paste',
      googleBoxPlaceholder: 'तुमचा अनुभव येथे शेअर करा...',
      googlePostBtn: 'Post',
      copiedReminder: 'तुमचा रिव्ह्यू कॉपी झाला आहे — खाली Google उघडा आणि बॉक्समध्ये Paste करा.',
      openGoogleBtn: 'Google उघडा आणि Paste करा',
      copyAgainBtn: 'पुन्हा कॉपी करा',
      copiedAgainLabel: 'कॉपी झाले!',
      closeBtn: 'बंद करा',
    };
  }
  if (lang === 'hinglish') {
    return {
      badge: 'Review Copy Ho Gaya!',
      title: 'Ab Google Par Paste Karna Na Bhulein',
      subtitle: 'Sirf stars dekar chhodna nahi — Google box mein apna review paste zaroor karein:',
      step1: '1. Stars Chunein',
      step2: '2. Hold → Paste',
      step3: '3. Post Dabayein',
      step1Caption: 'Google page par apne experience ke hisaab se stars tap karein',
      step2Caption: 'Review box ko press & hold karein → "Paste" par tap karein',
      step3Caption: 'Blue "Post" button tap karke review publish karein',
      pastePill: 'Paste',
      googleBoxPlaceholder: 'Share details of your own experience...',
      googlePostBtn: 'Post',
      copiedReminder: 'Review copy ho chuka hai — neeche Google kholein aur box mein Paste karein.',
      openGoogleBtn: 'Google Kholein & Paste Karein',
      copyAgainBtn: 'Phir Se Copy Karein',
      copiedAgainLabel: 'Copy Ho Gaya!',
      closeBtn: 'Close',
    };
  }
  return {
    badge: 'Review Copied!',
    title: 'Please Paste Your Review on Google',
    subtitle: 'Quick 6-second guide — tap & hold the Google box and hit Paste before posting:',
    step1: '1. Tap Stars',
    step2: '2. Hold → Paste',
    step3: '3. Tap Post',
    step1Caption: 'Choose your star rating on Google Reviews',
    step2Caption: 'Tap & hold inside the Google text box, then tap "Paste"',
    step3Caption: 'Tap Google’s blue "Post" button to share your review',
    pastePill: 'Paste',
    googleBoxPlaceholder: 'Share details of your own experience at this place...',
    googlePostBtn: 'Post',
    copiedReminder: 'Your review is copied! Remember to Paste it inside Google’s box before clicking Post.',
    openGoogleBtn: 'Open Google & Paste Review',
    copyAgainBtn: 'Copy Again',
    copiedAgainLabel: 'Copied!',
    closeBtn: 'Close',
  };
}

export function GooglePasteGuideModal({
  isOpen,
  businessName,
  reviewText,
  googleReviewUrl,
  language = 'en',
  primaryColor = '#0F766E',
  isDarkTemplate = false,
  isPreview = false,
  onClose,
  onOpenGoogle,
}: GooglePasteGuideModalProps) {
  const [elapsedMs, setElapsedMs] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [copiedAgain, setCopiedAgain] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setElapsedMs(0);
    setIsPlaying(true);
    setCopiedAgain(false);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !isPlaying) return;
    const id = window.setInterval(() => {
      setElapsedMs((prev) => (prev + 100) % LOOP_DURATION_MS);
    }, 100);
    return () => window.clearInterval(id);
  }, [isOpen, isPlaying]);

  if (!isOpen) return null;

  const copy = getGuideCopy(language);
  const googleUrlCheck = validateGoogleReviewUrl(googleReviewUrl || '');
  const safeGoogleUrl = googleUrlCheck.ok ? googleUrlCheck.url : '';

  // Timeline stages inside the 6s video loop:
  // 0..1800ms  -> Step 1: Select stars
  // 1800..4300ms -> Step 2: Long-press box -> Paste menu appears -> Tap Paste -> text fills box
  // 4300..6000ms -> Step 3: Tap blue Post button
  const activeStep: 1 | 2 | 3 =
    elapsedMs < 1800 ? 1 : elapsedMs < 4300 ? 2 : 3;

  const starsLit = elapsedMs >= 900;
  const showPasteMenu = elapsedMs >= 2200 && elapsedMs < 3500;
  const pasteMenuTapped = elapsedMs >= 3050 && elapsedMs < 3500;
  const textPasted = elapsedMs >= 3300;
  const postPressed = elapsedMs >= 4900;

  const progressPct = Math.min(100, Math.round((elapsedMs / LOOP_DURATION_MS) * 100));
  const previewSnippet =
    reviewText.trim().length > 105
      ? `${reviewText.trim().slice(0, 102)}...`
      : reviewText.trim();

  // Animated pointer coordinates (% inside the phone frame)
  const fingerPos =
    activeStep === 1
      ? elapsedMs < 750
        ? { left: '54%', top: '34%', pressing: false }
        : { left: '78%', top: '29%', pressing: elapsedMs >= 800 && elapsedMs <= 1250 }
      : activeStep === 2
        ? elapsedMs < 2900
          ? { left: '42%', top: '52%', pressing: elapsedMs >= 2000 && elapsedMs <= 2600 }
          : { left: '34%', top: '42%', pressing: elapsedMs >= 3000 && elapsedMs <= 3450 }
        : { left: '80%', top: '83%', pressing: elapsedMs >= 4850 && elapsedMs <= 5350 };

  const activeCaption =
    activeStep === 1
      ? copy.step1Caption
      : activeStep === 2
        ? copy.step2Caption
        : copy.step3Caption;

  const handleCopyAgain = async () => {
    const clean = reviewText.trim();
    if (!clean) return;
    const ok = await copyToClipboard(clean);
    if (ok) {
      setCopiedAgain(true);
      window.setTimeout(() => setCopiedAgain(false), 1800);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="google-paste-guide-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-2 sm:p-4 bg-slate-950/70 backdrop-blur-xs overflow-y-auto"
    >
      <div
        className={`w-full max-w-md rounded-3xl border shadow-2xl overflow-hidden my-auto ${
          isDarkTemplate
            ? 'bg-[#0F172A] border-slate-700 text-slate-100'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        {/* Top Banner */}
        <div className="px-4 sm:px-5 pt-4 pb-3 flex items-start justify-between gap-3 border-b border-slate-200/70 dark:border-slate-800">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold">
              <Check className="w-3.5 h-3.5" />
              <span>{copy.badge}</span>
            </span>
            <h2
              id="google-paste-guide-title"
              className="font-display text-base sm:text-lg font-bold leading-snug"
            >
              {copy.title}
            </h2>
            <p className={`text-xs leading-relaxed ${isDarkTemplate ? 'text-slate-300' : 'text-slate-600'}`}>
              {copy.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.closeBtn}
            className={`p-1.5 rounded-full cursor-pointer shrink-0 ${
              isDarkTemplate
                ? 'text-slate-400 hover:bg-slate-800 hover:text-white'
                : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700'
            }`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step Pills */}
        <div className="px-4 sm:px-5 pt-3 grid grid-cols-3 gap-1.5">
          {[
            { id: 1 as const, label: copy.step1, seekMs: 600 },
            { id: 2 as const, label: copy.step2, seekMs: 2300 },
            { id: 3 as const, label: copy.step3, seekMs: 4700 },
          ].map((s) => {
            const active = activeStep === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setElapsedMs(s.seekMs)}
                style={
                  active
                    ? { backgroundColor: primaryColor, borderColor: primaryColor, color: '#FFFFFF' }
                    : undefined
                }
                className={`px-2 py-1.5 rounded-xl border text-[11px] font-semibold text-center cursor-pointer transition-colors ${
                  active
                    ? 'shadow-xs'
                    : isDarkTemplate
                      ? 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {s.label}
              </button>
            );
          })}
        </div>

        {/* Animated Video-Style Google Review Phone Screen */}
        <div className="px-4 sm:px-5 pt-3">
          <div className="relative rounded-2xl border-2 border-slate-800 bg-slate-900 p-2.5 shadow-inner overflow-hidden select-none">
            {/* Simulated Google Review Sheet */}
            <div className="relative rounded-xl bg-white text-slate-900 p-3.5 space-y-3 min-h-[218px]">
              {/* Google Sheet Header */}
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-6 h-6 rounded-full bg-[#1A73E8] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                    G
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 truncate">{businessName}</p>
                    <p className="text-[10px] text-slate-500">Posting publicly on Google</p>
                  </div>
                </div>
                <span className="text-[10px] font-mono text-slate-400">HOW-TO</span>
              </div>

              {/* 5 Google Stars */}
              <div className="flex items-center justify-center gap-2 py-0.5">
                {[1, 2, 3, 4, 5].map((starIdx) => (
                  <Star
                    key={starIdx}
                    className={`w-6 h-6 transition-all duration-300 ${
                      starsLit
                        ? 'text-[#FBBC04] fill-[#FBBC04] scale-105'
                        : 'text-slate-300'
                    }`}
                  />
                ))}
              </div>

              {/* Simulated Google Review Textarea + Android Floating Paste Pill */}
              <div className="relative">
                {showPasteMenu && (
                  <div
                    className={`absolute -top-9 left-8 z-20 inline-flex items-center gap-1.5 px-3 py-1 rounded-full shadow-lg border text-xs font-bold transition-transform duration-150 ${
                      pasteMenuTapped
                        ? 'scale-90 bg-[#1A73E8] text-white border-[#1A73E8]'
                        : 'scale-100 bg-slate-900 text-white border-slate-700 animate-bounce'
                    }`}
                  >
                    <ClipboardPaste className="w-3.5 h-3.5" />
                    <span>{copy.pastePill}</span>
                  </div>
                )}

                <div
                  className={`rounded-xl border-2 p-2.5 min-h-[68px] text-[11px] leading-relaxed transition-colors duration-200 ${
                    activeStep === 2
                      ? 'border-[#1A73E8] bg-blue-50/40 ring-2 ring-[#1A73E8]/20'
                      : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  {textPasted ? (
                    <p className="text-slate-800 font-medium break-words">
                      {previewSnippet || 'Great experience, friendly staff and quick service!'}
                    </p>
                  ) : (
                    <p className="text-slate-400">{copy.googleBoxPlaceholder}</p>
                  )}
                </div>
              </div>

              {/* Simulated Google Bottom Action Row */}
              <div className="flex items-center justify-between pt-1">
                <span className="text-[10px] text-slate-400">
                  {postPressed ? (
                    <span className="inline-flex items-center gap-1 text-emerald-600 font-bold">
                      <Check className="w-3 h-3" />
                      Done!
                    </span>
                  ) : (
                    'Add photos (optional)'
                  )}
                </span>
                <span
                  className={`px-4 py-1 rounded-full text-xs font-bold transition-all duration-200 ${
                    textPasted
                      ? postPressed
                        ? 'bg-emerald-600 text-white scale-95'
                        : 'bg-[#1A73E8] text-white shadow-sm'
                      : 'bg-slate-200 text-slate-500'
                  }`}
                >
                  {copy.googlePostBtn}
                </span>
              </div>

              {/* Animated Tap Finger Cursor */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute z-30 -translate-x-1/2 -translate-y-1/2 transition-all duration-500 ease-out"
                style={{ left: fingerPos.left, top: fingerPos.top }}
              >
                {fingerPos.pressing && (
                  <span className="absolute -inset-2.5 rounded-full bg-[#1A73E8]/35 animate-ping" />
                )}
                <div
                  className={`relative w-8 h-8 rounded-full bg-white/95 border-2 border-[#1A73E8] shadow-md flex items-center justify-center text-sm transition-transform duration-150 ${
                    fingerPos.pressing ? 'scale-90' : 'scale-100'
                  }`}
                >
                  👆
                </div>
              </div>
            </div>

            {/* Video Player Controls + Scrubber Bar */}
            <div className="mt-2 flex items-center gap-2.5 px-1 text-white">
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                aria-label={isPlaying ? 'Pause animation' : 'Play animation'}
                className="w-7 h-7 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer shrink-0"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              </button>
              <div className="flex-1 h-1.5 rounded-full bg-white/20 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-100"
                  style={{ width: `${progressPct}%`, backgroundColor: '#38BDF8' }}
                />
              </div>
              <span className="font-mono text-[10px] text-slate-300 tabular-nums shrink-0">
                0:0{Math.min(6, Math.floor(elapsedMs / 1000) + 1)} / 0:06
              </span>
            </div>
          </div>

          <p
            className={`mt-2.5 text-center text-xs font-semibold ${
              isDarkTemplate ? 'text-sky-300' : 'text-slate-700'
            }`}
          >
            {activeCaption}
          </p>
        </div>

        {/* Bottom Reminder & Open Google CTA */}
        <div className="p-4 sm:p-5 space-y-2.5">
          <div
            className={`rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed ${
              isDarkTemplate
                ? 'border-amber-500/35 bg-amber-950/35 text-amber-200'
                : 'border-amber-200 bg-amber-50 text-amber-950'
            }`}
          >
            {copy.copiedReminder}
          </div>

          {safeGoogleUrl && !isPreview ? (
            <a
              href={safeGoogleUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                onOpenGoogle?.();
                onClose();
              }}
              style={{ backgroundColor: primaryColor }}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl text-white font-bold text-sm sm:text-base hover:opacity-95 transition-opacity inline-flex items-center justify-center gap-2 shadow-sm"
            >
              <span>{copy.openGoogleBtn}</span>
              <ExternalLink className="w-4 h-4 shrink-0" />
            </a>
          ) : !isPreview ? (
            <div
              className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium leading-relaxed ${
                isDarkTemplate
                  ? 'border-rose-500/40 bg-rose-950/35 text-rose-200'
                  : 'border-rose-200 bg-rose-50 text-rose-900'
              }`}
            >
              Google review link is not connected for this business yet. Please ask the business owner to connect their Google Business Profile in ReviewFlow.
            </div>
          ) : null}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyAgain}
              className={`flex-1 min-h-[40px] px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                isDarkTemplate
                  ? 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {copiedAgain ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedAgain ? copy.copiedAgainLabel : copy.copyAgainBtn}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className={`min-h-[40px] px-4 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                isDarkTemplate
                  ? 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                  : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
              }`}
            >
              {copy.closeBtn}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
