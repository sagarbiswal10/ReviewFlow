import { useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Pencil,
  PlayCircle,
  RefreshCw,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import type { ReviewLanguage } from '../../types';
import { copyToClipboard } from '../../utils/clipboard';
import { sanitizeExternalUrl } from '../../utils/urlAndAuth';
import { GooglePasteGuideModal } from '../GooglePasteGuideModal';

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
  isDarkTemplate = false,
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
      setCopyError('Clipboard access was blocked. Please select and copy your review text manually above.');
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
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className={`font-display text-xl sm:text-2xl font-bold ${isDarkTemplate ? 'text-white' : 'text-slate-900'}`}>
              Your Review Is Ready!
            </h2>
            {emotionLabel && (
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                  isDarkTemplate
                    ? 'border-indigo-500/40 bg-indigo-950/40 text-indigo-200'
                    : 'border-indigo-200 bg-indigo-50 text-indigo-800'
                }`}
              >
                <Sparkles className="w-3 h-3" />
                <span>{emotionLabel}</span>
              </span>
            )}
          </div>
          <p className={`text-xs sm:text-sm mt-0.5 ${isDarkTemplate ? 'text-slate-300' : 'text-slate-600'}`}>
            Generated automatically from your voice &amp; emotion. Edit any word before sharing.
          </p>
        </div>
        <span className={`text-xs font-mono tabular-nums ${isDarkTemplate ? 'text-slate-400' : 'text-slate-500'}`}>
          {reviewText.length} characters
        </span>
      </div>

      <textarea
        ref={textareaRef}
        rows={5}
        lang={language}
        value={reviewText}
        onChange={(e) => {
          onChangeReviewText(e.target.value);
          setCopied(false);
          setCopyError(null);
        }}
        className={`w-full rounded-2xl p-4 text-base sm:text-[17px] leading-relaxed resize-y border focus:outline-none focus:ring-2 ${
          isDarkTemplate
            ? 'bg-[#0B1221] border-slate-700 text-white focus:ring-blue-500/30'
            : 'bg-white border-slate-300 text-slate-900 focus:ring-teal-600/20'
        }`}
      />

      {spokenTranscript && (
        <div
          className={`rounded-xl border px-3.5 py-2.5 text-xs ${
            isDarkTemplate
              ? 'border-slate-800 bg-[#0B1221]/70 text-slate-300'
              : 'border-slate-200/80 bg-slate-50 text-slate-600'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              setEditableTranscript(spokenTranscript);
              setShowTranscriptDrawer((prev) => !prev);
            }}
            className="w-full flex items-center justify-between gap-2 font-semibold cursor-pointer text-left"
          >
            <span className="truncate">What we heard: &ldquo;{spokenTranscript}&rdquo;</span>
            {showTranscriptDrawer ? (
              <ChevronUp className="w-4 h-4 shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 shrink-0" />
            )}
          </button>

          {showTranscriptDrawer && onUpdateSpokenTranscript && (
            <div className="mt-2.5 pt-2.5 border-t border-slate-200/50 space-y-2">
              <textarea
                rows={2}
                value={editableTranscript}
                onChange={(e) => setEditableTranscript(e.target.value)}
                className={`w-full rounded-xl p-2.5 text-xs sm:text-sm border focus:outline-none ${
                  isDarkTemplate
                    ? 'bg-[#131C31] border-slate-700 text-white'
                    : 'bg-white border-slate-300 text-slate-900'
                }`}
              />
              <button
                type="button"
                disabled={!editableTranscript.trim() || isRegenerating}
                onClick={() => {
                  setShowTranscriptDrawer(false);
                  onUpdateSpokenTranscript(editableTranscript.trim());
                }}
                style={{ backgroundColor: primaryColor }}
                className="px-3.5 py-1.5 rounded-lg text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                Update From Corrected Speech
              </button>
            </div>
          )}
        </div>
      )}

      {copyError && (
        <div
          role="alert"
          className={`rounded-xl border px-3.5 py-2.5 text-xs ${
            isDarkTemplate
              ? 'border-amber-500/40 bg-amber-950/40 text-amber-200'
              : 'border-amber-200 bg-amber-50 text-amber-900'
          }`}
        >
          {copyError}
        </div>
      )}

      {copied && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-xs sm:text-sm space-y-2.5 ${
            isDarkTemplate
              ? 'border-emerald-500/40 bg-emerald-950/40 text-emerald-200'
              : 'border-emerald-200 bg-emerald-50 text-emerald-900'
          }`}
        >
          <p className="font-semibold flex items-center gap-1.5">
            <Check className="w-4 h-4 shrink-0" />
            <span>Your review has been copied! You can now paste it on Google and share your experience.</span>
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {safeGoogleUrl ? (
              <button
                type="button"
                disabled={isPreview}
                onClick={handleContinueToGoogle}
                style={{ backgroundColor: primaryColor }}
                className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer hover:opacity-95 disabled:opacity-50"
              >
                <span>Continue to Google Reviews</span>
                <ExternalLink className="w-4 h-4" />
              </button>
            ) : (
              <p className="text-xs opacity-90">
                Google review link is not configured for this business yet — you can paste your copied review directly on Google Maps.
              </p>
            )}
            <button
              type="button"
              onClick={() => setShowPasteGuide(true)}
              className={`w-full sm:w-auto min-h-[44px] px-4 py-2 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                isDarkTemplate
                  ? 'border-emerald-500/40 bg-emerald-950/60 text-emerald-200 hover:bg-emerald-900/60'
                  : 'border-emerald-300 bg-white text-emerald-800 hover:bg-emerald-100/70'
              }`}
            >
              <PlayCircle className="w-4 h-4" />
              <span>Watch How to Paste</span>
            </button>
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5">
        <button
          type="button"
          disabled={!reviewText.trim()}
          onClick={handleCopyReview}
          style={{ backgroundColor: copied ? '#0F766E' : primaryColor }}
          className="sm:flex-1 min-h-[48px] px-5 py-3 rounded-xl text-white font-semibold text-sm sm:text-base inline-flex items-center justify-center gap-2 cursor-pointer hover:opacity-95 disabled:opacity-50"
        >
          {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          <span>{copied ? 'Review Copied' : 'Copy Review'}</span>
        </button>

        <button
          type="button"
          onClick={handleFocusEdit}
          className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
            isDarkTemplate
              ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
              : 'border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <Pencil className="w-3.5 h-3.5" />
          <span>Edit Review</span>
        </button>

        <button
          type="button"
          disabled={isRegenerating}
          onClick={onRegenerateWording}
          className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 ${
            isDarkTemplate
              ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
              : 'border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isRegenerating ? 'animate-spin' : ''}`} />
          <span>Regenerate Wording</span>
        </button>

        <button
          type="button"
          onClick={onRecordAgain}
          className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
            isDarkTemplate
              ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
              : 'border-slate-200 text-slate-600 hover:bg-slate-50'
          }`}
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Record Again</span>
        </button>
      </div>

      <GooglePasteGuideModal
        isOpen={showPasteGuide}
        businessName={businessName || 'This Business'}
        reviewText={reviewText}
        googleReviewUrl={safeGoogleUrl || undefined}
        language={language}
        primaryColor={primaryColor}
        isDarkTemplate={isDarkTemplate}
        isPreview={isPreview}
        onClose={() => setShowPasteGuide(false)}
      />
    </div>
  );
}
