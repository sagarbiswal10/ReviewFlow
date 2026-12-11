import { RotateCcw, Sparkles } from 'lucide-react';
import type { ReviewLanguage } from '../../types';

interface TranscriptEditorProps {
  transcript: string;
  language: ReviewLanguage;
  primaryColor: string;
  isDarkTemplate?: boolean;
  isBusy?: boolean;
  errorMsg?: string | null;
  onChangeTranscript: (next: string) => void;
  onConfirmAndGenerate: () => void;
  onRecordAgain: () => void;
}

export function TranscriptEditor({
  transcript,
  language,
  primaryColor,
  isDarkTemplate = false,
  isBusy = false,
  errorMsg,
  onChangeTranscript,
  onConfirmAndGenerate,
  onRecordAgain,
}: TranscriptEditorProps) {
  const cleanCount = transcript.trim().length;

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className={`text-sm sm:text-base font-bold ${isDarkTemplate ? 'text-white' : 'text-slate-900'}`}>
            Confirm Your Captured Experience
          </h3>
          <p className={`text-xs ${isDarkTemplate ? 'text-slate-400' : 'text-slate-500'}`}>
            Read or edit any words below before we turn this into your review.
          </p>
        </div>
        <span className={`text-xs font-mono tabular-nums ${isDarkTemplate ? 'text-slate-400' : 'text-slate-500'}`}>
          {cleanCount} chars
        </span>
      </div>

      <textarea
        rows={4}
        lang={language}
        disabled={isBusy}
        value={transcript}
        onChange={(e) => onChangeTranscript(e.target.value)}
        placeholder={
          language === 'hi'
            ? 'आपका बोला हुआ अनुभव यहाँ दिखेगा — आप चाहें तो इसे एडिट कर सकते हैं...'
            : language === 'mr'
              ? 'तुम्ही बोललेला अनुभव येथे दिसेल — हवा असल्यास बदल करू शकता...'
              : language === 'hinglish'
                ? 'Aapka spoken experience yahan dikhega — chahein toh edit karein...'
                : 'Your spoken words appear here — edit any words or type directly if needed...'
        }
        className={`w-full rounded-2xl p-4 text-base leading-relaxed resize-y border focus:outline-none focus:ring-2 ${
          isDarkTemplate
            ? 'bg-[#0B1221] border-slate-700 text-white focus:ring-blue-500/30'
            : 'bg-white border-slate-300 text-slate-900 focus:ring-teal-600/20'
        }`}
      />

      {errorMsg && (
        <div
          role="alert"
          className={`rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm ${
            isDarkTemplate
              ? 'border-amber-500/40 bg-amber-950/40 text-amber-200'
              : 'border-amber-200 bg-amber-50 text-amber-900'
          }`}
        >
          {errorMsg}
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
        <button
          type="button"
          disabled={isBusy || !transcript.trim()}
          onClick={onConfirmAndGenerate}
          style={{ backgroundColor: primaryColor }}
          className="flex-1 min-h-[48px] px-5 py-3 rounded-xl text-white font-semibold text-sm sm:text-base inline-flex items-center justify-center gap-2 cursor-pointer hover:opacity-95 disabled:opacity-45 disabled:cursor-not-allowed"
        >
          <Sparkles className="w-4 h-4" />
          <span>Confirm &amp; Generate Review</span>
        </button>

        <button
          type="button"
          disabled={isBusy}
          onClick={onRecordAgain}
          className={`min-h-[48px] px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 ${
            isDarkTemplate
              ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
              : 'border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <RotateCcw className="w-4 h-4" />
          <span>Record Again</span>
        </button>
      </div>
    </div>
  );
}
