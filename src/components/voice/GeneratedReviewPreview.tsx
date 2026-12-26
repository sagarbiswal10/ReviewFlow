import { useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Mic,
  Pencil,
  PlayCircle,
  RefreshCw,
} from 'lucide-react';
import type { ReviewLanguage } from '../../types';
import { copyToClipboard } from '../../utils/clipboard';
import { sanitizeExternalUrl } from '../../utils/urlAndAuth';
import { GooglePasteGuideModal } from '../GooglePasteGuideModal';
import { VoiceOrb } from './VoiceOrb';

interface GeneratedReviewPreviewProps {
  reviewText: string;
  language: ReviewLanguage;
  businessName?: string;
  googleReviewUrl?: string;
  primaryColor: string;
  isDarkTemplate?: boolean;
  isPreview?: boolean;
  isRegenerating?: boolean;
  emotionLabel?: string;
  spokenTranscript?: string;
  onChangeReviewText: (next: string) => void;
  onUpdateSpokenTranscript?: (nextTranscript: string) => void;
  onRegenerateWording: () => void;
  onRecordAgain: () => void;
  onCopiedAndContinue?: (finalText: string) => void;
}

export function GeneratedReviewPreview({
  reviewText,
  language,
  businessName,
  googleReviewUrl,
  primaryColor,
  isPreview = false,
  isRegenerating = false,
  emotionLabel,
  spokenTranscript,
  onChangeReviewText,
  onUpdateSpokenTranscript,
  onRegenerateWording,
  onRecordAgain,
  onCopiedAndContinue,
}: GeneratedReviewPreviewProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);
  const [showPasteGuide, setShowPasteGuide] = useState(false);
  const [showTranscriptDrawer, setShowTranscriptDrawer] = useState(false);
  const [editableTranscript, setEditableTranscript] = useState(spokenTranscript || '');

  const safeGoogleUrl = sanitizeExternalUrl(googleReviewUrl || '', '');

  const handleCopyReview = async () => {
    setCopyError(null);
    const clean = reviewText.trim();
    if (!clean) return;
    const ok = await copyToClipboard(clean);
    if (!ok) {
      setCopyError('Copy blocked — please copy manually.');
      return;
    }
    setCopied(true);
    setShowPasteGuide(true);
    onCopiedAndContinue?.(clean);
  };

  const handleContinueToGoogle = () => {
    if (!safeGoogleUrl || isPreview) return;
    if (typeof window !== 'undefined') {
      window.open(safeGoogleUrl, '_blank', 'noopener,noreferrer');
    }
  };

  const handleFocusEdit = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.focus();
    const len = el.value.length;
    el.setSelectionRange(len, len);
  };

  return (
    <div className="space-y-4">
      {/* Minimal Header + Small Glowing Orb */}
      <div className="flex flex-col items-center text-center gap-2.5 pb-1">
        <VoiceOrb state="ready" size="sm" />
        <div className="flex flex-wrap items-center justify-center gap-2">
          <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white">
            Your Review Is Ready!
          </h2>
          {emotionLabel && (
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-white/[0.08] border border-white/15 text-[11px] font-medium text-white/80">
              {emotionLabel}
            </span>
          )}
        </div>
      </div>

      {/* Floating Glass Review Card */}
      <div className="rf-voice-glass-card rounded-3xl p-1.5">
        <textarea
          ref={textareaRef}
          rows={4}
          lang={language}
          value={reviewText}
          onChange={(e) => {
            onChangeReviewText(e.target.value);
            setCopied(false);
            setCopyError(null);
          }}
          className="w-full rounded-[20px] p-4 text-sm sm:text-base leading-relaxed resize-y bg-white/[0.03] text-white/95 placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-[#2454FF]/40"
        />
      </div>

      {/* Minimal Collapsible Transcript Correction Pill */}
      {spokenTranscript && (
        <div className="rf-voice-glass-card rounded-2xl px-3.5 py-2.5 text-xs text-white/70">
          <button
            type="button"
            onClick={() => {
              setEditableTranscript(spokenTranscript);
              setShowTranscriptDrawer((prev) => !prev);
            }}
            className="w-full flex items-center justify-between gap-2 font-medium cursor-pointer text-left hover:text-white transition-colors"
          >
            <span className="truncate">What we heard: &ldquo;{spokenTranscript}&rdquo;</span>
            {showTranscriptDrawer ? (
              <ChevronUp className="w-3.5 h-3.5 shrink-0 opacity-70" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-70" />
            )}
          </button>

          {showTranscriptDrawer && onUpdateSpokenTranscript && (
            <div className="mt-2.5 pt-2.5 border-t border-white/10 space-y-2">
              <textarea
                rows={2}
                value={editableTranscript}
                onChange={(e) => setEditableTranscript(e.target.value)}
                className="w-full rounded-xl p-2.5 text-xs sm:text-sm bg-white/[0.05] border border-white/15 text-white focus:outline-none focus:border-[#FF3D8B]/60"
              />
              <button
                type="button"
                disabled={!editableTranscript.trim() || isRegenerating}
                onClick={() => {
                  setShowTranscriptDrawer(false);
                  onUpdateSpokenTranscript(editableTranscript.trim());
                }}
                className="px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[#FF3D8B] to-[#2454FF] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                Update
              </button>
            </div>
          )}
        </div>
      )}

      {copyError && (
        <div
          role="alert"
          className="rounded-2xl border border-[#FF3D8B]/40 bg-[#FF3D8B]/10 px-3.5 py-2 text-xs text-white/90"
        >
          {copyError}
        </div>
      )}

      {copied && (
        <div
          role="status"
          className="rf-voice-glass-card rounded-2xl p-3.5 border-[#2454FF]/40 space-y-2.5"
        >
          <div className="flex flex-wrap items-center gap-2">
            {safeGoogleUrl && (
              <button
                type="button"
                disabled={isPreview}
                onClick={handleContinueToGoogle}
                className="flex-1 min-h-[44px] px-4 py-2 rounded-full bg-gradient-to-r from-[#FF3D8B] to-[#2454FF] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer hover:opacity-95 disabled:opacity-50 shadow-[0_10px_28px_-8px_rgba(36,84,255,0.6)]"
              >
                <span>Continue to Google Reviews</span>
                <ExternalLink className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowPasteGuide(true)}
              aria-label="Paste guide"
              className="min-h-[44px] px-3.5 py-2 rounded-full bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 text-white/85 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <PlayCircle className="w-4 h-4 text-[#FF3D8B]" />
              <span>Guide</span>
            </button>
          </div>
        </div>
      )}

      {/* Bottom Frosted Action Bar */}
      <div className="rf-voice-pill rounded-full p-1.5 flex items-center gap-1.5">
        <button
          type="button"
          disabled={!reviewText.trim()}
          onClick={handleCopyReview}
          className={`flex-1 min-h-[44px] px-4 py-2 rounded-full text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition-all disabled:opacity-45 ${
            copied
              ? 'bg-[#22C55E]/90'
              : 'bg-gradient-to-r from-[#FF3D8B] to-[#2454FF] shadow-[0_8px_24px_-6px_rgba(255,61,139,0.55)] hover:opacity-95'
          }`}
        >
          {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          <span>{copied ? 'Copied' : 'Copy Review'}</span>
        </button>

        <button
          type="button"
          onClick={handleFocusEdit}
          aria-label="Edit Review"
          title="Edit"
          className="w-11 h-11 rounded-full bg-white/[0.08] hover:bg-white/[0.16] border border-white/15 text-white/85 flex items-center justify-center cursor-pointer transition-colors shrink-0"
        >
          <Pencil className="w-4 h-4" />
        </button>

        <button
          type="button"
          disabled={isRegenerating}
          onClick={onRegenerateWording}
          aria-label="Regenerate Wording"
          title="Retry"
          className="w-11 h-11 rounded-full bg-white/[0.08] hover:bg-white/[0.16] border border-white/15 text-white/85 flex items-center justify-center cursor-pointer transition-colors disabled:opacity-50 shrink-0"
        >
          <RefreshCw className={`w-4 h-4 ${isRegenerating ? 'animate-spin' : ''}`} />
        </button>

        <button
          type="button"
          onClick={onRecordAgain}
          aria-label="Record Again"
          title="Record again"
          className="w-11 h-11 rounded-full bg-white/[0.08] hover:bg-white/[0.16] border border-white/15 text-white/85 flex items-center justify-center cursor-pointer transition-colors shrink-0"
        >
          <Mic className="w-4 h-4 text-[#FF3D8B]" />
        </button>
      </div>

      <GooglePasteGuideModal
        isOpen={showPasteGuide}
        businessName={businessName || 'This Business'}
        reviewText={reviewText}
        googleReviewUrl={safeGoogleUrl || undefined}
        language={language}
        primaryColor={primaryColor}
        isDarkTemplate
        isPreview={isPreview}
        onClose={() => setShowPasteGuide(false)}
      />
    </div>
  );
}
