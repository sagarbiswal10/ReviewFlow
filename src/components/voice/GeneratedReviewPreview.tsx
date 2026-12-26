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
import { stopVoiceResponse } from '../../utils/voiceSpeechResponse';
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
  assistantMessage?: string;
  isAssistantSpeaking?: boolean;
  onChangeReviewText: (next: string) => void;
  onUpdateSpokenTranscript?: (nextTranscript: string) => void;
  onRegenerateWording: () => void;
  onRecordAgain: () => void;
  onInterruptAndSpeakMore?: () => void;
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
  emotionLabel: _emotionLabel,
  spokenTranscript,
  assistantMessage,
  isAssistantSpeaking = false,
  onChangeReviewText,
  onUpdateSpokenTranscript,
  onRegenerateWording,
  onRecordAgain,
  onInterruptAndSpeakMore,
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
    stopVoiceResponse();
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
    stopVoiceResponse();
    if (!safeGoogleUrl || isPreview) return;
    if (typeof window !== 'undefined') {
      window.open(safeGoogleUrl, '_blank', 'noopener,noreferrer');
    }
  };

  const handleFocusEdit = () => {
    stopVoiceResponse();
    const el = textareaRef.current;
    if (!el) return;
    el.focus();
    const len = el.value.length;
    el.setSelectionRange(len, len);
  };

  const handleSpeakMore = () => {
    stopVoiceResponse();
    if (onInterruptAndSpeakMore) {
      onInterruptAndSpeakMore();
    } else {
      onRecordAgain();
    }
  };

  return (
    <div className="flex-1 flex flex-col justify-between gap-4 w-full max-w-md mx-auto">
      <div className="space-y-4 my-auto py-2">
        {/* Minimal Header + Interactive Pearlescent Orb */}
        <div className="flex flex-col items-center text-center gap-2">
          <VoiceOrb
            state={isAssistantSpeaking ? 'listening' : 'ready'}
            energyLevel={isAssistantSpeaking ? 48 : 0}
            size="sm"
            onClick={handleSpeakMore}
            ariaLabel="Interrupt or speak more about your experience"
          />
          <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#111114]">
            Your Review Is Ready!
          </h2>
          {assistantMessage && (
            <p
              aria-live="polite"
              className="text-xs sm:text-sm text-[#111114]/70 leading-relaxed max-w-sm"
            >
              {assistantMessage}
            </p>
          )}
          {isAssistantSpeaking && (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#FF3D8B]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#FF3D8B] animate-ping" />
              <span>Tap orb to add more</span>
            </span>
          )}
        </div>

        {/* Floating Frosted Glass Review Card */}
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
            className="w-full rounded-[20px] p-4 text-sm sm:text-base leading-relaxed resize-y bg-white/55 text-[#111114] placeholder:text-[#111114]/40 focus:outline-none focus:ring-2 focus:ring-[#2454FF]/25"
          />
        </div>

        {/* Minimal Collapsible Transcript Correction Pill */}
        {spokenTranscript && (
          <div className="rf-voice-glass-card rounded-2xl px-3.5 py-2.5 text-xs text-[#111114]/70">
            <button
              type="button"
              onClick={() => {
                setEditableTranscript(spokenTranscript);
                setShowTranscriptDrawer((prev) => !prev);
              }}
              className="w-full flex items-center justify-between gap-2 font-medium cursor-pointer text-left hover:text-[#111114] transition-colors"
            >
              <span className="truncate">What we heard: &ldquo;{spokenTranscript}&rdquo;</span>
              {showTranscriptDrawer ? (
                <ChevronUp className="w-3.5 h-3.5 shrink-0 opacity-65" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-65" />
              )}
            </button>

            {showTranscriptDrawer && onUpdateSpokenTranscript && (
              <div className="mt-2.5 pt-2.5 border-t border-black/[0.08] space-y-2">
                <textarea
                  rows={2}
                  value={editableTranscript}
                  onChange={(e) => setEditableTranscript(e.target.value)}
                  className="w-full rounded-xl p-2.5 text-xs sm:text-sm bg-white/75 border border-black/10 text-[#111114] focus:outline-none focus:border-[#FF3D8B]/60"
                />
                <button
                  type="button"
                  disabled={!editableTranscript.trim() || isRegenerating}
                  onClick={() => {
                    setShowTranscriptDrawer(false);
                    onUpdateSpokenTranscript(editableTranscript.trim());
                  }}
                  className="px-3.5 py-1.5 rounded-full bg-[#111114] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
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
            className="rounded-2xl border border-[#FF3D8B]/30 bg-[#FF3D8B]/10 px-3.5 py-2 text-xs text-[#111114]"
          >
            {copyError}
          </div>
        )}

        {copied && (
          <div
            role="status"
            className="rf-voice-glass-card rounded-2xl p-3 border-[#2454FF]/30"
          >
            <div className="flex flex-wrap items-center gap-2">
              {safeGoogleUrl && (
                <button
                  type="button"
                  disabled={isPreview}
                  onClick={handleContinueToGoogle}
                  className="flex-1 min-h-[44px] px-4 py-2 rounded-full bg-gradient-to-r from-[#FF3D8B] to-[#2454FF] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer hover:opacity-95 disabled:opacity-50 shadow-[0_10px_26px_-8px_rgba(36,84,255,0.5)]"
                >
                  <span>Continue to Google Reviews</span>
                  <ExternalLink className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowPasteGuide(true)}
                aria-label="Paste guide"
                className="min-h-[44px] px-3.5 py-2 rounded-full bg-white/80 hover:bg-white border border-black/[0.08] text-[#111114] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <PlayCircle className="w-4 h-4 text-[#FF3D8B]" />
                <span>Guide</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Frosted Action Bar */}
      <div className="rf-voice-pill rounded-full p-1.5 flex items-center gap-1.5 pb-1.5">
        <button
          type="button"
          disabled={!reviewText.trim()}
          onClick={handleCopyReview}
          className={`flex-1 min-h-[44px] px-4 py-2 rounded-full text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition-all disabled:opacity-45 ${
            copied
              ? 'bg-[#16A34A]'
              : 'bg-[#111114] hover:bg-[#232329] shadow-[0_10px_24px_-8px_rgba(17,17,20,0.45)]'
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
          className="w-11 h-11 rounded-full bg-white/75 hover:bg-white border border-black/[0.08] text-[#111114] flex items-center justify-center cursor-pointer transition-colors shrink-0"
        >
          <Pencil className="w-4 h-4" />
        </button>

        <button
          type="button"
          disabled={isRegenerating}
          onClick={() => {
            stopVoiceResponse();
            onRegenerateWording();
          }}
          aria-label="Regenerate Wording"
          title="Retry"
          className="w-11 h-11 rounded-full bg-white/75 hover:bg-white border border-black/[0.08] text-[#111114] flex items-center justify-center cursor-pointer transition-colors disabled:opacity-50 shrink-0"
        >
          <RefreshCw className={`w-4 h-4 ${isRegenerating ? 'animate-spin' : ''}`} />
        </button>

        <button
          type="button"
          onClick={handleSpeakMore}
          aria-label="Speak more or record again"
          title="Speak more"
          className="w-11 h-11 rounded-full bg-white/75 hover:bg-white border border-black/[0.08] text-[#111114] flex items-center justify-center cursor-pointer transition-colors shrink-0"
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
        isDarkTemplate={false}
        isPreview={isPreview}
        onClose={() => setShowPasteGuide(false)}
      />
    </div>
  );
}
