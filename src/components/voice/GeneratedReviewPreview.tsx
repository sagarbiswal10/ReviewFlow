import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Check,
  Copy,
  ExternalLink,
  Globe2,
  Loader2,
  Mic,
  Pencil,
  RefreshCw,
  RotateCcw,
  Sparkles,
  VolumeX,
} from 'lucide-react';
import { ReviewLanguage } from '../../types';
import { stopVoiceResponse } from '../../utils/voiceSpeechResponse';

interface GeneratedReviewPreviewProps {
  reviewText: string;
  language: ReviewLanguage;
  allowedLanguages?: ReviewLanguage[];
  businessName?: string;
  googleReviewUrl?: string;
  primaryColor: string;
  isDarkTemplate?: boolean;
  isPreview?: boolean;
  isRegenerating: boolean;
  isTranslating?: boolean;
  spokenTranscript?: string;
  assistantMessage?: string;
  isAssistantSpeaking?: boolean;
  onChangeReviewText: (nextText: string) => void;
  onSwitchLanguage?: (nextLanguage: ReviewLanguage) => void;
  onUpdateSpokenTranscript?: (correctedTranscript: string) => void;
  onRegenerateWording: () => void;
  onRecordAgain: () => void;
  onInterruptAndSpeakMore?: () => void;
  onCopiedAndContinue?: (copiedText: string) => void;
}

const LANGUAGE_PILLS: Array<{ id: ReviewLanguage; label: string }> = [
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिन्दी' },
  { id: 'mr', label: 'मराठी' },
  { id: 'hinglish', label: 'Hinglish' },
];

function sanitizeExternalUrl(url?: string): string {
  if (!url) return '';
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

async function copyTextReliably(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall back to execCommand for restricted mobile WKWebViews
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function GeneratedReviewPreview({
  reviewText,
  language,
  allowedLanguages = ['en', 'hi', 'mr', 'hinglish'],
  googleReviewUrl,
  isPreview = false,
  isRegenerating,
  isTranslating = false,
  isAssistantSpeaking = false,
  onChangeReviewText,
  onSwitchLanguage,
  onRegenerateWording,
  onRecordAgain,
  onInterruptAndSpeakMore,
  onCopiedAndContinue,
}: GeneratedReviewPreviewProps) {
  const shouldReduceMotion = useReducedMotion();
  const [copied, setCopied] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  const safeGoogleUrl = sanitizeExternalUrl(googleReviewUrl);
  const switchableLangs = LANGUAGE_PILLS.filter((l) =>
    allowedLanguages.includes(l.id)
  );

  const handleCopyAndPost = async () => {
    stopVoiceResponse();
    const cleanText = reviewText.trim();
    if (!cleanText || isRegenerating || isTranslating) return;

    await copyTextReliably(cleanText);
    setCopied(true);
    onCopiedAndContinue?.(cleanText);

    if (!isPreview && safeGoogleUrl) {
      const opened = window.open(safeGoogleUrl, '_blank', 'noopener,noreferrer');
      if (!opened) {
        window.setTimeout(() => {
          window.location.href = safeGoogleUrl;
        }, 450);
      }
    }
  };

  return (
    <motion.div
      initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 14, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
      className="w-full max-w-lg mx-auto"
    >
      <div className="rf-glass-card rounded-[32px] p-5 sm:p-8 space-y-5 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-20 w-48 h-48 rounded-full bg-sky-400/14 blur-3xl"
        />

        {/* Card Header + Mute Button */}
        <div className="relative flex items-start justify-between gap-3">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-sky-300">
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI Crafted</span>
            </span>
            <h1 className="font-glass-display text-xl sm:text-2xl font-bold tracking-tight text-white">
              Your Review Is Ready!
            </h1>
          </div>

          {isAssistantSpeaking && (
            <button
              type="button"
              onClick={() => stopVoiceResponse()}
              aria-label="Stop voice prompt"
              className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full rf-glass-pill text-[11px] font-semibold text-sky-200 hover:text-white transition-colors cursor-pointer"
            >
              <VolumeX className="w-3.5 h-3.5" />
              <span>Mute</span>
            </button>
          )}
        </div>

        {/* Post-Generation Language Switcher (Preserves exact review content) */}
        {switchableLangs.length > 1 && onSwitchLanguage && (
          <div className="relative flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 mr-0.5">
              {isTranslating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-300" />
              ) : (
                <Globe2 className="w-3.5 h-3.5 text-sky-300/80" />
              )}
            </span>
            {switchableLangs.map((langOption) => {
              const active = langOption.id === language;
              return (
                <button
                  key={langOption.id}
                  type="button"
                  disabled={isTranslating || isRegenerating}
                  onClick={() => {
                    stopVoiceResponse();
                    onSwitchLanguage(langOption.id);
                  }}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer disabled:opacity-50 ${
                    active
                      ? 'bg-sky-400/22 text-white border border-sky-300/45 shadow-[0_0_12px_rgba(56,189,248,0.2)]'
                      : 'rf-glass-pill text-slate-300 hover:text-white'
                  }`}
                >
                  {langOption.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Review Text Container + Inline Edit Toggle */}
        <div className="relative rounded-2xl bg-white/[0.045] border border-white/15 p-4 sm:p-5 space-y-2.5 focus-within:border-sky-400/45 transition-colors">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">
              {isTranslating ? 'Translating review...' : 'Ready to post'}
            </span>
            <button
              type="button"
              onClick={() => {
                stopVoiceResponse();
                setIsEditing((prev) => !prev);
              }}
              disabled={isRegenerating || isTranslating}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold text-slate-300 hover:text-white bg-white/[0.06] border border-white/12 hover:border-white/25 transition-colors cursor-pointer disabled:opacity-45"
            >
              <Pencil className="w-3 h-3" />
              <span>{isEditing ? 'Done' : 'Edit'}</span>
            </button>
          </div>

          {isEditing ? (
            <textarea
              value={reviewText}
              onChange={(e) => {
                setCopied(false);
                onChangeReviewText(e.target.value);
              }}
              rows={4}
              aria-label="Edit generated review"
              className="w-full bg-transparent text-[15px] sm:text-base leading-[1.7] text-white focus:outline-none resize-y review-text-multilingual"
            />
          ) : (
            <p className="text-[15px] sm:text-base leading-[1.75] text-slate-100 whitespace-pre-wrap review-text-multilingual select-all">
              {reviewText}
            </p>
          )}
        </div>

        {/* Primary CTA */}
        <div className="space-y-3">
          <motion.button
            type="button"
            onClick={handleCopyAndPost}
            disabled={isPreview || !reviewText.trim() || isRegenerating || isTranslating}
            whileTap={shouldReduceMotion ? undefined : { scale: 0.985 }}
            className={`w-full min-h-[52px] py-3.5 px-6 rounded-2xl font-semibold text-sm sm:text-[15px] flex items-center justify-center gap-2.5 transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
              copied
                ? 'bg-emerald-500/20 border border-emerald-400/55 text-emerald-200 shadow-[0_0_28px_rgba(16,185,129,0.28)]'
                : 'rf-glass-cta'
            }`}
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-emerald-300" />
                <span>Review Copied! Opening Google...</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                <span>Copy &amp; Post Review</span>
                {safeGoogleUrl && <ExternalLink className="w-4 h-4 opacity-85" />}
              </>
            )}
          </motion.button>

          <AnimatePresence initial={false}>
            {copied && (
              <motion.p
                initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25 }}
                className="text-center text-xs text-slate-300/85"
              >
                Review copied to clipboard — paste and submit it on Google.
              </motion.p>
            )}
          </AnimatePresence>
        </div>

        {/* Secondary Action Pills: Regenerate, Speak More, Start Over */}
        <div className="pt-2 border-t border-white/[0.08] flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => {
              stopVoiceResponse();
              setCopied(false);
              setIsEditing(false);
              onRegenerateWording();
            }}
            disabled={isRegenerating || isTranslating}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold rf-glass-pill text-slate-200 hover:text-white hover:border-sky-300/40 transition-colors cursor-pointer disabled:opacity-45"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRegenerating ? 'animate-spin' : ''}`} />
            <span>{isRegenerating ? 'Refreshing...' : 'Regenerate'}</span>
          </button>

          {onInterruptAndSpeakMore && (
            <button
              type="button"
              onClick={() => {
                setCopied(false);
                setIsEditing(false);
                onInterruptAndSpeakMore();
              }}
              disabled={isRegenerating || isTranslating}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold rf-glass-pill text-sky-200 hover:text-white hover:border-sky-300/40 transition-colors cursor-pointer disabled:opacity-45"
            >
              <Mic className="w-3.5 h-3.5" />
              <span>Speak More</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setCopied(false);
              setIsEditing(false);
              onRecordAgain();
            }}
            disabled={isRegenerating || isTranslating}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold rf-glass-pill text-slate-300 hover:text-white transition-colors cursor-pointer disabled:opacity-45"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Start Over</span>
          </button>
        </div>
      </div>
    </motion.div>
  );
}
