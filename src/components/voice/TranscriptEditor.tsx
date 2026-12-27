import { Sparkles, RotateCcw, Loader2, AlertCircle } from 'lucide-react';
import { ReviewLanguage } from '../../types';

interface TranscriptEditorProps {
  transcript: string;
  language: ReviewLanguage;
  primaryColor?: string;
  isDarkTemplate?: boolean;
  isBusy: boolean;
  errorMsg?: string | null;
  onChangeTranscript: (text: string) => void;
  onConfirmAndGenerate: () => void;
  onRecordAgain: () => void;
}

export function TranscriptEditor({
  transcript,
  isBusy,
  errorMsg,
  onChangeTranscript,
  onConfirmAndGenerate,
  onRecordAgain,
}: TranscriptEditorProps) {
  const canGenerate = transcript.trim().length >= 5 && !isBusy;

  return (
    <div className="w-full max-w-md mx-auto rf-glass-card rounded-[28px] p-5 sm:p-6 space-y-4">
      <div className="text-center space-y-1">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-sky-300">
          Voice Transcript
        </p>
        <h3 className="font-manrope text-lg font-bold text-white tracking-tight">
          Type or edit what you experienced
        </h3>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-2xl px-3.5 py-2.5 text-xs font-medium bg-amber-500/12 border border-amber-400/30 text-amber-200 flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-300" />
          <span>{errorMsg}</span>
        </div>
      )}

      <textarea
        value={transcript}
        onChange={(e) => onChangeTranscript(e.target.value)}
        rows={4}
        maxLength={1200}
        disabled={isBusy}
        placeholder="Tell us what stood out during your visit..."
        aria-label="Edit your spoken experience"
        className="w-full rounded-2xl p-4 text-sm leading-relaxed text-white placeholder:text-slate-400 bg-white/[0.05] border border-white/15 focus:outline-none focus:ring-2 focus:ring-sky-400/60 focus:border-sky-400/50 transition-all"
      />

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
        <button
          type="button"
          onClick={onConfirmAndGenerate}
          disabled={!canGenerate}
          className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-sm font-semibold rf-glass-cta disabled:opacity-45 disabled:cursor-not-allowed"
        >
          {isBusy ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Preparing review...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              <span>Create Review</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onRecordAgain}
          disabled={isBusy}
          className="inline-flex items-center justify-center gap-1.5 py-3 px-4 rounded-xl text-xs font-semibold rf-glass-pill text-slate-200 hover:text-white hover:border-white/25 transition-colors disabled:opacity-45"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Try Voice Again</span>
        </button>
      </div>
    </div>
  );
}
