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
    <div className="rf-voice-glass-card rounded-3xl p-4 sm:p-5 space-y-3.5 w-full max-w-md mx-auto">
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
        className="w-full rounded-2xl p-4 text-sm sm:text-base leading-relaxed resize-y bg-white/60 border border-white/90 text-[#111114] placeholder:text-[#111114]/40 focus:outline-none focus:border-[#FF3D8B]/50 focus:ring-2 focus:ring-[#2454FF]/20"
      />

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-[#FF3D8B]/30 bg-[#FF3D8B]/10 px-3.5 py-2 text-xs text-[#111114]"
        >
          {errorMsg}
        </div>
      )}

      <div className="flex items-center gap-2.5">
        <button
          type="button"
          disabled={isBusy || !transcript.trim()}
          onClick={onConfirmAndGenerate}
          className="flex-1 min-h-[46px] px-5 py-2.5 rounded-full bg-[#111114] hover:bg-[#232329] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer shadow-[0_12px_28px_-10px_rgba(17,17,20,0.45)] disabled:opacity-35 disabled:cursor-not-allowed transition-all"
        >
          <Sparkles className="w-4 h-4 text-[#FF3D8B]" />
          <span>Generate</span>
        </button>

        <button
          type="button"
          disabled={isBusy}
          onClick={onRecordAgain}
          aria-label="Use microphone"
          className="min-h-[46px] px-4 py-2.5 rounded-full bg-white/80 hover:bg-white border border-black/[0.08] text-[#111114] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
        >
          <Mic className="w-4 h-4 text-[#FF3D8B]" />
          <span>Voice</span>
        </button>
      </div>
    </div>
  );
}
