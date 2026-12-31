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
import { VOICE_SECTION_THEMES, type SectionThemeDefinition } from '../../data/sectionTemplates';
import { stopVoiceResponse } from '../../utils/voiceSpeechResponse';
import { validateGoogleReviewUrl } from '../../utils/googleConnection';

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
  theme?: SectionThemeDefinition;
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
  theme,
  onChangeReviewText,
  onSwitchLanguage,
  onRegenerateWording,
  onRecordAgain,
  onInterruptAndSpeakMore,
  onCopiedAndContinue,
}: GeneratedReviewPreviewProps) {
  const shouldReduceMotion = useReducedMotion();
  const activeTheme = theme ?? VOICE_SECTION_THEMES[0];
  const [copied, setCopied] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  const googleUrlCheck = validateGoogleReviewUrl(googleReviewUrl || '');
  const safeGoogleUrl = googleUrlCheck.ok ? googleUrlCheck.url : '';
  const [linkError, setLinkError] = useState<string | null>(null);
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

    if (!isPreview) {
      if (!safeGoogleUrl) {
        setLinkError(
          'Google review link is not connected for this business yet. Your review is copied — ask the business owner to connect their Google Business Profile in ReviewFlow.',
        );
        return;
      }
      setLinkError(null);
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
      <div
        className="rounded-[32px] p-5 sm:p-8 space-y-5 relative overflow-hidden"
        style={{
          background: activeTheme.surface,
          border: `1px solid ${activeTheme.surfaceBorder}`,
          boxShadow: activeTheme.surfaceShadow,
        }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-20 w-48 h-48 rounded-full"
          style={{
            background: `radial-gradient(circle, ${activeTheme.orbA} 0%, transparent 70%)`,
          }}
        />

        {/* Card Header + Mute Button */}
        <div className="relative flex items-start justify-between gap-3">
          <div className="space-y-1">
            <span
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em]"
              style={{ color: activeTheme.accentText }}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Voice Crafted</span>
            </span>
            <h1
              className="font-glass-display text-xl sm:text-2xl font-bold tracking-tight"
              style={{ color: activeTheme.text }}
            >
              Your Review Is Ready!
            </h1>
          </div>

          {isAssistantSpeaking && (
            <button
              type="button"
              onClick={() => stopVoiceResponse()}
              aria-label="Stop voice prompt"
              className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-semibold transition-colors cursor-pointer"
              style={{
                backgroundColor: activeTheme.accentSoft,
                border: `1px solid ${activeTheme.accentBorder}`,
                color: activeTheme.accentText,
              }}
            >
              <VolumeX className="w-3.5 h-3.5" />
              <span>Mute</span>
            </button>
          )}
        </div>

        {/* Post-Generation Language Switcher */}
        {switchableLangs.length > 1 && onSwitchLanguage && (
          <div className="relative flex flex-wrap items-center gap-1.5">
            <span
              className="inline-flex items-center gap-1 text-[11px] font-medium mr-0.5"
              style={{ color: activeTheme.accentText }}
            >
              {isTranslating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Globe2 className="w-3.5 h-3.5" />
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
                  className="px-3 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer disabled:opacity-50"
                  style={
                    active
                      ? {
                          backgroundColor: activeTheme.accentSoft,
                          border: `1px solid ${activeTheme.accentBorder}`,
                          color: activeTheme.text,
                        }
                      : {
                          backgroundColor: activeTheme.subtleBg,
                          border: `1px solid ${activeTheme.subtleBorder}`,
                          color: activeTheme.textMuted,
                        }
                  }
                >
                  {langOption.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Review Text Container + Inline Edit Toggle */}
        <div
          className="relative rounded-2xl p-4 sm:p-5 space-y-2.5 transition-colors"
          style={{
            backgroundColor: activeTheme.subtleBg,
            border: `1px solid ${activeTheme.subtleBorder}`,
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className="text-[11px] font-semibold uppercase tracking-[0.14em]"
              style={{ color: activeTheme.textSoft }}
            >
              {isTranslating ? 'Translating review...' : 'Ready to post'}
            </span>
            <button
              type="button"
              onClick={() => {
                stopVoiceResponse();
                setIsEditing((prev) => !prev);
              }}
              disabled={isRegenerating || isTranslating}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-45"
              style={{
                backgroundColor: activeTheme.isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.9)',
                border: `1px solid ${activeTheme.subtleBorder}`,
                color: activeTheme.textMuted,
              }}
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
              className="w-full bg-transparent text-[15px] sm:text-base leading-[1.7] focus:outline-none resize-y review-text-multilingual"
              style={{ color: activeTheme.text }}
            />
          ) : (
            <p
              className="text-[15px] sm:text-base leading-[1.75] whitespace-pre-wrap review-text-multilingual select-all"
              style={{ color: activeTheme.text }}
            >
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
            className="w-full min-h-[52px] py-3.5 px-6 rounded-2xl font-semibold text-sm sm:text-[15px] flex items-center justify-center gap-2.5 transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            style={
              copied
                ? {
                    backgroundColor: activeTheme.isDark ? 'rgba(16,185,129,0.22)' : '#ECFDF5',
                    border: `1px solid ${activeTheme.isDark ? 'rgba(52,211,153,0.55)' : '#6EE7B7'}`,
                    color: activeTheme.isDark ? '#A7F3D0' : '#065F46',
                  }
                : {
                    background: activeTheme.ctaBg,
                    color: activeTheme.ctaText,
                    boxShadow: activeTheme.ctaShadow,
                  }
            }
          >
            {copied ? (
              <>
                <Check className="w-4 h-4" />
                <span>
                  {safeGoogleUrl
                    ? 'Review Copied! Opening Google...'
                    : 'Review Copied! (Google Link Missing)'}
                </span>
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
            {linkError && (
              <motion.p
                initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25 }}
                className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-center text-xs font-medium text-rose-800"
              >
                {linkError}
              </motion.p>
            )}
            {copied && !linkError && (
              <motion.p
                initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25 }}
                className="text-center text-xs"
                style={{ color: activeTheme.textMuted }}
              >
                Review copied to clipboard — paste and submit it on Google.
              </motion.p>
            )}
          </AnimatePresence>
        </div>

        {/* Secondary Action Pills */}
        <div
          className="pt-3 flex flex-wrap items-center justify-center gap-2"
          style={{ borderTop: `1px solid ${activeTheme.subtleBorder}` }}
        >
          <button
            type="button"
            onClick={() => {
              stopVoiceResponse();
              setCopied(false);
              setIsEditing(false);
              onRegenerateWording();
            }}
            disabled={isRegenerating || isTranslating}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer disabled:opacity-45"
            style={{
              backgroundColor: activeTheme.subtleBg,
              border: `1px solid ${activeTheme.subtleBorder}`,
              color: activeTheme.textMuted,
            }}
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
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer disabled:opacity-45"
              style={{
                backgroundColor: activeTheme.accentSoft,
                border: `1px solid ${activeTheme.accentBorder}`,
                color: activeTheme.accentText,
              }}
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
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer disabled:opacity-45"
            style={{
              backgroundColor: activeTheme.subtleBg,
              border: `1px solid ${activeTheme.subtleBorder}`,
              color: activeTheme.textMuted,
            }}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Start Over</span>
          </button>
        </div>
      </div>
    </motion.div>
  );
}

