import { Mic, Sparkles } from 'lucide-react';
import type { ReviewLanguage } from '../../types';

interface TranscriptEditorProps {
  transcript: string;
  language: ReviewLanguage;
  primaryColor?: string;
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
  isBusy = false,
  errorMsg,
  onChangeTranscript,
  onConfirmAndGenerate,
  onRecordAgain,
}: TranscriptEditorProps) {
  return (
    <div className="rf-voice-glass-card rounded-3xl p-4 sm:p-5 space-y-3.5">
      <textarea
        rows={4}
        lang={language}
        disabled={isBusy}
        value={transcript}
        onChange={(e) => onChangeTranscript(e.target.value)}
        placeholder={
          language === 'hi'
            ? 'अपना अनुभव लिखें...'
            : language === 'mr'
              ? 'तुमचा अनुभव लिहा...'
              : language === 'hinglish'
                ? 'Apna experience likhein...'
                : 'Share your experience...'
        }
        className="w-full rounded-2xl p-4 text-sm sm:text-base leading-relaxed resize-y bg-white/[0.05] border border-white/15 text-white placeholder:text-white/40 focus:outline-none focus:border-[#FF3D8B]/60 focus:ring-2 focus:ring-[#2454FF]/30"
      />

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-[#FF3D8B]/40 bg-[#FF3D8B]/10 px-3.5 py-2 text-xs text-white/90"
        >
          {errorMsg}
        </div>
      )}

      <div className="flex items-center gap-2.5">
        <button
          type="button"
          disabled={isBusy || !transcript.trim()}
          onClick={onConfirmAndGenerate}
          className="flex-1 min-h-[46px] px-5 py-2.5 rounded-full bg-gradient-to-r from-[#FF3D8B] to-[#2454FF] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer shadow-[0_10px_28px_-8px_rgba(255,61,139,0.55)] hover:opacity-95 disabled:opacity-40 disabled:cursor-not-allowed transition-opacity"
        >
          <Sparkles className="w-4 h-4" />
          <span>Generate</span>
        </button>

        <button
          type="button"
          disabled={isBusy}
          onClick={onRecordAgain}
          aria-label="Use microphone"
          className="min-h-[46px] px-4 py-2.5 rounded-full bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 text-white/85 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
        >
          <Mic className="w-4 h-4 text-[#FF3D8B]" />
          <span>Voice</span>
        </button>
      </div>
    </div>
  );
}
