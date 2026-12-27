import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Check, Copy, ExternalLink, Sparkles } from 'lucide-react';
import { ReviewLanguage } from '../../types';
import { stopVoiceResponse } from '../../utils/voiceSpeechResponse';

interface GeneratedReviewPreviewProps {
  reviewText: string;
  language: ReviewLanguage;
  businessName?: string;
  googleReviewUrl?: string;
  primaryColor: string;
  isDarkTemplate?: boolean;
  isPreview?: boolean;
  isRegenerating: boolean;
  spokenTranscript?: string;
  assistantMessage?: string;
  isAssistantSpeaking?: boolean;
  onChangeReviewText: (nextText: string) => void;
  onUpdateSpokenTranscript?: (correctedTranscript: string) => void;
  onRegenerateWording: () => void;
  onRecordAgain: () => void;
  onInterruptAndSpeakMore?: () => void;
  onCopiedAndContinue?: (copiedText: string) => void;
}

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
  googleReviewUrl,
  isPreview = false,
  isRegenerating,
  onCopiedAndContinue,
}: GeneratedReviewPreviewProps) {
  const shouldReduceMotion = useReducedMotion();
  const [copied, setCopied] = useState(false);

  const safeGoogleUrl = sanitizeExternalUrl(googleReviewUrl);

  const handleCopyAndPost = async () => {
    stopVoiceResponse();
    const cleanText = reviewText.trim();
    if (!cleanText || isRegenerating) return;

    await copyTextReliably(cleanText);
    setCopied(true);
    onCopiedAndContinue?.(cleanText);

    if (!isPreview && safeGoogleUrl) {
      const opened = window.open(safeGoogleUrl, '_blank', 'noopener,noreferrer');
      if (!opened) {
        // Direct navigation fallback when mobile popup blockers block _blank inside in-app scanners
        window.setTimeout(() => {
          window.location.href = safeGoogleUrl;
        }, 450);
      }
    }
  };

  return (
    <motion.div
      initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 16, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
      className="w-full max-w-lg mx-auto"
    >
      <div className="rf-glass-card rounded-[32px] p-6 sm:p-8 space-y-6 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-20 w-48 h-48 rounded-full bg-sky-400/14 blur-3xl"
        />

        {/* Minimal Card Header */}
        <div className="relative flex items-center justify-between gap-3">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-sky-300">
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI Crafted</span>
            </span>
            <h1 className="font-manrope text-xl sm:text-2xl font-bold tracking-tight text-white">
              Your Review Is Ready!
            </h1>
          </div>
        </div>

        {/* Review Text Container */}
        <div className="relative rounded-2xl bg-white/[0.045] border border-white/15 p-5">
          <p className="text-[15px] sm:text-base leading-[1.75] text-slate-100 whitespace-pre-wrap review-text-multilingual select-all">
            {reviewText}
          </p>
        </div>

        {/* Single Primary CTA */}
        <div className="space-y-3">
          <motion.button
            type="button"
            onClick={handleCopyAndPost}
            disabled={isPreview || !reviewText.trim() || isRegenerating}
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
      </div>
    </motion.div>
  );
}
