import { useEffect, useState } from 'react';
import { motion, useReducedMotion, AnimatePresence } from 'motion/react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  HelpCircle,
  Mic,
  Pencil,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ReviewLanguage } from '../../types';
import { GooglePasteGuideModal } from '../GooglePasteGuideModal';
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

const LANGUAGE_BADGE_MAP: Record<ReviewLanguage, string> = {
  en: 'English',
  hi: 'हिन्दी',
  mr: 'मराठी',
  hinglish: 'Hinglish',
};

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

export function GeneratedReviewPreview({
  reviewText,
  language,
  businessName,
  googleReviewUrl,
  primaryColor,
  isPreview = false,
  isRegenerating,
  spokenTranscript = '',
  assistantMessage,
  isAssistantSpeaking = false,
  onChangeReviewText,
  onUpdateSpokenTranscript,
  onRegenerateWording,
  onRecordAgain,
  onInterruptAndSpeakMore,
  onCopiedAndContinue,
}: GeneratedReviewPreviewProps) {
  const shouldReduceMotion = useReducedMotion();
  const [isEditing, setIsEditing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showPasteGuide, setShowPasteGuide] = useState(false);
  const [showHeardDrawer, setShowHeardDrawer] = useState(false);
  const [editedTranscript, setEditedTranscript] = useState(spokenTranscript);

  useEffect(() => {
    setEditedTranscript(spokenTranscript);
  }, [spokenTranscript]);

  const safeGoogleUrl = sanitizeExternalUrl(googleReviewUrl);

  const handleCopyOnly = async () => {
    stopVoiceResponse();
    const cleanText = reviewText.trim();
    if (!cleanText) return;
    try {
      await navigator.clipboard.writeText(cleanText);
    } catch {
      // Fallback copy for restricted iOS WebViews
      const textarea = document.createElement('textarea');
      textarea.value = cleanText;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      try {
        document.execCommand('copy');
      } catch {
        // Ignore fallback failure
      }
      document.body.removeChild(textarea);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 4000);
  };

  const handleContinueToGoogle = async () => {
    stopVoiceResponse();
    const cleanText = reviewText.trim();
    if (cleanText && !copied) {
      await handleCopyOnly();
    }
    if (!isPreview) {
      onCopiedAndContinue?.(cleanText);
      if (safeGoogleUrl) {
        window.open(safeGoogleUrl, '_blank', 'noopener,noreferrer');
      }
    }
  };

  const handleApplyTranscriptCorrection = () => {
    const clean = editedTranscript.trim();
    if (!clean) return;
    setShowHeardDrawer(false);
    onUpdateSpokenTranscript?.(clean);
  };

  return (
    <motion.div
      initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 18, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
      className="w-full max-w-lg mx-auto space-y-4 pb-8"
    >
      {/* Main Result Glass Card */}
      <div className="rf-glass-card rounded-[30px] p-5 sm:p-7 space-y-5 relative overflow-hidden">
        {/* Ambient corner highlight */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-20 w-48 h-48 rounded-full bg-sky-400/15 blur-3xl"
        />

        {/* Top status row */}
        <div className="relative flex items-start justify-between gap-3">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-400/15 border border-emerald-400/30 text-[11px] font-semibold text-emerald-300">
              <Check className="w-3.5 h-3.5" />
              <span>AI Crafted</span>
            </div>
            <h2 className="font-manrope text-xl sm:text-2xl font-bold tracking-tight text-white">
              Your Review Is Ready!
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold rf-glass-pill text-sky-200">
              {LANGUAGE_BADGE_MAP[language] || 'English'}
            </span>
            {isAssistantSpeaking && (
              <button
                type="button"
                onClick={() => stopVoiceResponse()}
                aria-label="Mute voice assistant"
                title="Tap to mute assistant"
                className="w-8 h-8 rounded-full rf-glass-pill flex items-center justify-center text-sky-300 hover:text-white transition-colors"
              >
                <Volume2 className="w-4 h-4 animate-pulse" />
              </button>
            )}
          </div>
        </div>

        {/* Conversational female voice assistant status line */}
        {assistantMessage && (
          <div className="relative flex items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 bg-white/[0.04] border border-white/[0.08]">
            <p
              aria-live="polite"
              className="text-xs sm:text-[13px] text-slate-300 leading-relaxed"
            >
              {assistantMessage}
            </p>
            {isAssistantSpeaking && (
              <button
                type="button"
                onClick={() => stopVoiceResponse()}
                className="shrink-0 text-[11px] font-semibold text-slate-400 hover:text-white inline-flex items-center gap-1"
              >
                <VolumeX className="w-3.5 h-3.5" />
                <span>Stop</span>
              </button>
            )}
          </div>
        )}

        {/* Review Text Display or Inline Editor */}
        <div className="relative rounded-2xl bg-white/[0.045] border border-white/15 p-4 sm:p-5 transition-colors focus-within:border-sky-400/50">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">
              <Sparkles className="w-3 h-3 text-sky-300" />
              <span>Ready to share</span>
            </span>

            <button
              type="button"
              onClick={() => setIsEditing((prev) => !prev)}
              disabled={isRegenerating}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold text-slate-300 hover:text-white bg-white/[0.06] border border-white/10 hover:border-white/25 transition-colors"
            >
              <Pencil className="w-3 h-3" />
              <span>{isEditing ? 'Done' : 'Edit'}</span>
            </button>
          </div>

          {isEditing ? (
            <textarea
              value={reviewText}
              onChange={(e) => onChangeReviewText(e.target.value)}
              rows={5}
              aria-label="Edit generated review"
              className="w-full bg-transparent text-white text-[15px] sm:text-base leading-relaxed focus:outline-none resize-y"
            />
          ) : (
            <p className="text-[15px] sm:text-[16px] leading-[1.65] text-slate-100 whitespace-pre-wrap select-all">
              {reviewText}
            </p>
          )}
        </div>

        {/* Primary Action Buttons */}
        <div className="space-y-3 pt-1">
          <motion.button
            type="button"
            onClick={handleCopyOnly}
            disabled={!reviewText.trim() || isRegenerating}
            whileTap={shouldReduceMotion ? undefined : { scale: 0.985 }}
            className={`w-full py-3.5 px-5 rounded-2xl font-semibold text-sm sm:text-[15px] flex items-center justify-center gap-2 transition-all disabled:opacity-45 ${
              copied
                ? 'bg-emerald-500/20 border border-emerald-400/55 text-emerald-200 shadow-[0_0_28px_rgba(16,185,129,0.28)]'
                : 'rf-glass-cta'
            }`}
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-emerald-300" />
                <span>Copied! Ready to Paste on Google</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                <span>Copy Review</span>
              </>
            )}
          </motion.button>

          {/* Post-copy guidance or direct Google Business Profile handoff */}
          <AnimatePresence initial={false}>
            {copied && (
              <motion.div
                initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, height: 0, y: -4 }}
                animate={{ opacity: 1, height: 'auto', y: 0 }}
                exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                transition={{ duration: 0.28 }}
                className="overflow-hidden"
              >
                <div className="rounded-2xl p-3.5 bg-sky-400/10 border border-sky-300/25 text-xs text-sky-100 space-y-1.5">
                  <p className="font-semibold text-white">
                    Next step on Google Business Profile:
                  </p>
                  <p className="text-sky-100/85 leading-relaxed">
                    Tap <strong>Continue to Google Reviews</strong> below, select your star rating,
                    long-press the review box, and tap <strong>Paste</strong>.
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {safeGoogleUrl && (
            <button
              type="button"
              onClick={handleContinueToGoogle}
              disabled={isPreview || !reviewText.trim()}
              className="w-full py-3.5 px-5 rounded-2xl font-semibold text-sm flex items-center justify-center gap-2 bg-white/[0.08] hover:bg-white/[0.13] border border-white/18 hover:border-white/30 text-white transition-all disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <span>Continue to Google Reviews</span>
              <ExternalLink className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Secondary Micro-Actions */}
        <div className="pt-2 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                stopVoiceResponse();
                onRegenerateWording();
              }}
              disabled={isRegenerating}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium rf-glass-pill text-slate-200 hover:text-white transition-colors disabled:opacity-45"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRegenerating ? 'animate-spin' : ''}`} />
              <span>{isRegenerating ? 'Refreshing...' : 'Regenerate'}</span>
            </button>

            {onInterruptAndSpeakMore && (
              <button
                type="button"
                onClick={onInterruptAndSpeakMore}
                disabled={isRegenerating}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium rf-glass-pill text-sky-200 hover:text-white hover:border-sky-300/40 transition-colors disabled:opacity-45"
              >
                <Mic className="w-3.5 h-3.5" />
                <span>Speak More</span>
              </button>
            )}

            <button
              type="button"
              onClick={onRecordAgain}
              disabled={isRegenerating}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium rf-glass-pill text-slate-300 hover:text-white transition-colors disabled:opacity-45"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Start Over</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowPasteGuide(true)}
            className="inline-flex items-center gap-1 text-xs font-medium text-sky-300 hover:text-sky-200 transition-colors"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>How to paste</span>
          </button>
        </div>

        {/* Collapsible "What we heard" Drawer */}
        {spokenTranscript && (
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setShowHeardDrawer((prev) => !prev)}
              className="w-full flex items-center justify-between text-xs font-medium text-slate-400 hover:text-slate-200 py-1.5 transition-colors"
            >
              <span>What we heard</span>
              {showHeardDrawer ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>

            <AnimatePresence initial={false}>
              {showHeardDrawer && (
                <motion.div
                  initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                  transition={{ duration: 0.22 }}
                  className="overflow-hidden pt-2 space-y-2.5"
                >
                  <textarea
                    value={editedTranscript}
                    onChange={(e) => setEditedTranscript(e.target.value)}
                    rows={3}
                    aria-label="Edit what we heard"
                    className="w-full rounded-xl p-3 text-xs leading-relaxed text-slate-200 bg-white/[0.04] border border-white/12 focus:outline-none focus:ring-1 focus:ring-sky-400"
                  />
                  {onUpdateSpokenTranscript && (
                    <button
                      type="button"
                      onClick={handleApplyTranscriptCorrection}
                      disabled={isRegenerating || editedTranscript.trim().length < 5}
                      className="px-3.5 py-1.5 rounded-lg text-xs font-semibold rf-glass-cta disabled:opacity-45"
                    >
                      Update Review from Text
                    </button>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </div>

      <GooglePasteGuideModal
        isOpen={showPasteGuide}
        businessName={businessName || 'This Business'}
        reviewText={reviewText}
        googleReviewUrl={safeGoogleUrl || undefined}
        language={language}
        primaryColor={primaryColor}
        isDarkTemplate={true}
        isPreview={isPreview}
        onClose={() => setShowPasteGuide(false)}
      />
    </motion.div>
  );
}
