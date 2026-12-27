import { Sparkles, RotateCcw, Loader2, AlertCircle } from 'lucide-react';
import { ReviewLanguage } from '../../types';
import { VOICE_SECTION_THEMES, type SectionThemeDefinition } from '../../data/sectionTemplates';

interface TranscriptEditorProps {
  transcript: string;
  language: ReviewLanguage;
  primaryColor?: string;
  isDarkTemplate?: boolean;
  isBusy: boolean;
  errorMsg?: string | null;
  theme?: SectionThemeDefinition;
  onChangeTranscript: (text: string) => void;
  onConfirmAndGenerate: () => void;
  onRecordAgain: () => void;
}

export function TranscriptEditor({
  transcript,
  isBusy,
  errorMsg,
  theme,
  onChangeTranscript,
  onConfirmAndGenerate,
  onRecordAgain,
}: TranscriptEditorProps) {
  const activeTheme = theme ?? VOICE_SECTION_THEMES[0];
  const canGenerate = transcript.trim().length >= 5 && !isBusy;

  return (
    <div
      className="w-full max-w-md mx-auto rounded-[28px] p-5 sm:p-6 space-y-4"
      style={{
        background: activeTheme.surface,
        border: `1px solid ${activeTheme.surfaceBorder}`,
        boxShadow: activeTheme.surfaceShadow,
      }}
    >
      <div className="text-center space-y-1">
        <p
          className="text-[11px] font-semibold uppercase tracking-[0.16em]"
          style={{ color: activeTheme.accentText }}
        >
          Voice Transcript
        </p>
        <h3
          className="font-manrope text-lg font-bold tracking-tight"
          style={{ color: activeTheme.text }}
        >
          Type or edit what you experienced
        </h3>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-2xl px-3.5 py-2.5 text-xs font-medium flex items-start gap-2"
          style={{
            backgroundColor: activeTheme.isDark ? 'rgba(245,158,11,0.14)' : 'rgba(254,243,199,0.9)',
            border: `1px solid ${activeTheme.isDark ? 'rgba(251,191,36,0.34)' : 'rgba(217,119,6,0.3)'}`,
            color: activeTheme.isDark ? '#FDE68A' : '#92400E',
          }}
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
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
        className="w-full rounded-2xl p-4 text-sm leading-relaxed focus:outline-none focus:ring-2 transition-all"
        style={{
          backgroundColor: activeTheme.subtleBg,
          border: `1px solid ${activeTheme.subtleBorder}`,
          color: activeTheme.text,
        }}
      />

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
        <button
          type="button"
          onClick={onConfirmAndGenerate}
          disabled={!canGenerate}
          className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-sm font-semibold disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition-opacity hover:opacity-95"
          style={{
            background: activeTheme.ctaBg,
            color: activeTheme.ctaText,
            boxShadow: activeTheme.ctaShadow,
          }}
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
          className="inline-flex items-center justify-center gap-1.5 py-3 px-4 rounded-xl text-xs font-semibold transition-colors disabled:opacity-45 cursor-pointer"
          style={{
            backgroundColor: activeTheme.subtleBg,
            border: `1px solid ${activeTheme.subtleBorder}`,
            color: activeTheme.textMuted,
          }}
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Try Voice Again</span>
        </button>
      </div>
    </div>
  );
}

