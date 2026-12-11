import { Loader2, Sparkles } from 'lucide-react';

interface ReviewGenerationLoaderProps {
  primaryColor: string;
  isDarkTemplate?: boolean;
  label?: string;
}

export function ReviewGenerationLoader({
  primaryColor,
  isDarkTemplate = false,
  label = 'Turning your experience into a natural review...',
}: ReviewGenerationLoaderProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`rounded-2xl border p-6 sm:p-8 flex flex-col items-center justify-center text-center gap-4 ${
        isDarkTemplate
          ? 'border-slate-800 bg-[#0B1221]/90 text-slate-100'
          : 'border-slate-200 bg-white text-slate-900'
      }`}
    >
      <div
        className="w-14 h-14 rounded-2xl flex items-center justify-center text-white shadow-md"
        style={{ backgroundColor: primaryColor }}
      >
        <Loader2 className="w-7 h-7 animate-spin" />
      </div>
      <div className="space-y-1">
        <p className="font-display text-lg font-bold inline-flex items-center gap-1.5 justify-center">
          <Sparkles className="w-4 h-4" style={{ color: primaryColor }} />
          <span>Crafting Your Review</span>
        </p>
        <p className={`text-xs sm:text-sm ${isDarkTemplate ? 'text-slate-400' : 'text-slate-500'}`}>
          {label}
        </p>
      </div>
    </div>
  );
}
