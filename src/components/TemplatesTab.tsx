import { useState } from 'react';
import { Eye, ListChecks, Mic, Sparkles, Wand2 } from 'lucide-react';
import type { Business } from '../types';
import { useAutoDismiss } from '../hooks/useAutoDismiss';

interface TemplatesTabProps {
  business: Business;
  isAdmin?: boolean;
  canEdit: boolean;
  onOpenPreview: () => void;
}

const FUTURISTIC_MODES = [
  {
    id: 'voice',
    badge: 'VOICE MODE',
    title: 'Acoustic Cyan Neural Console',
    desc: 'Deep midnight-obsidian canvas with reactive cyan/sky sound-wave orb, full warm thank-you playback before mic permission, and noise-adaptive auto-stop.',
    accentClass: 'from-sky-500/20 via-cyan-500/12 to-slate-900/60 border-sky-400/30',
    badgeClass: 'bg-sky-400/15 text-sky-200 border-sky-300/30',
    swatchStyle: 'linear-gradient(135deg, #040812 0%, #0EA5E9 55%, #38BDF8 100%)',
    icon: Mic,
  },
  {
    id: 'questions',
    badge: 'QUESTIONS MODE',
    title: 'Spatial Indigo-Emerald Deck',
    desc: 'Clean dark spatial card deck with violet-emerald selection highlights, guided quick-tap answers, and smooth step clarity on every phone.',
    accentClass: 'from-violet-500/20 via-indigo-500/12 to-emerald-500/12 border-emerald-400/30',
    badgeClass: 'bg-emerald-400/15 text-emerald-200 border-emerald-300/30',
    swatchStyle: 'linear-gradient(135deg, #080B18 0%, #7C3AED 55%, #10B981 100%)',
    icon: ListChecks,
  },
  {
    id: 'drafts',
    badge: 'AI DRAFTED MODE',
    title: 'Prism Rose-Amber Editorial Studio',
    desc: 'Warm plum-obsidian glass studio with holographic rose-gold and amber draft sheets, editable instant reviews, and one-tap copy & Google posting.',
    accentClass: 'from-rose-500/20 via-amber-500/12 to-slate-900/60 border-rose-400/30',
    badgeClass: 'bg-rose-400/15 text-rose-200 border-rose-300/30',
    swatchStyle: 'linear-gradient(135deg, #100914 0%, #E11D48 55%, #F59E0B 100%)',
    icon: Wand2,
  },
] as const;

export function TemplatesTab({
  business,
  onOpenPreview,
}: TemplatesTabProps) {
  const [notice, setNotice] = useState<string | null>(null);
  useAutoDismiss(notice, () => setNotice(null));

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-white border border-slate-200/80 p-5 sm:p-7 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-semibold uppercase tracking-[0.14em]">
            <Sparkles className="w-3 h-3" />
            <span>Unified Futuristic UI</span>
          </span>
          <h2 className="text-lg sm:text-xl font-semibold text-slate-900 tracking-tight">
            Legacy templates retired for {business.name}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 max-w-2xl leading-relaxed">
            Every customer QR flow now automatically renders its own dedicated, mobile-optimized
            futuristic interface for Voice, Questions, and AI Drafted reviews.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setNotice('Opening live preview with all futuristic mode UIs active.');
            onOpenPreview();
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-[#8C6E5D] text-white text-xs sm:text-sm font-semibold hover:opacity-95 transition-opacity cursor-pointer shrink-0 whitespace-nowrap"
        >
          <Eye className="w-4 h-4" />
          <span>Preview Live Flow</span>
        </button>
      </div>

      {notice && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
        {FUTURISTIC_MODES.map((mode) => {
          const Icon = mode.icon;
          return (
            <div
              key={mode.id}
              className={`rounded-3xl bg-gradient-to-br bg-[#0C1020] ${mode.accentClass} border p-5 sm:p-6 text-white flex flex-col justify-between gap-5 shadow-md`}
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="w-11 h-11 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center">
                    <Icon className="w-5 h-5 text-white" />
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full border text-[10px] font-semibold uppercase tracking-[0.14em] ${mode.badgeClass}`}
                  >
                    {mode.badge}
                  </span>
                </div>

                <div
                  aria-hidden="true"
                  className="h-20 rounded-2xl border border-white/15 shadow-inner relative overflow-hidden"
                  style={{ background: mode.swatchStyle }}
                >
                  <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-white/15" />
                  <div className="absolute bottom-2.5 left-3 right-3 flex items-center gap-1.5">
                    <span className="h-1.5 flex-1 rounded-full bg-white/40" />
                    <span className="h-1.5 w-8 rounded-full bg-white/75" />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <h3 className="text-base font-bold tracking-tight text-white">
                    {mode.title}
                  </h3>
                  <p className="text-xs text-slate-300/85 leading-relaxed">
                    {mode.desc}
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-white/10 flex items-center justify-between text-[11px] font-medium text-white/80">
                <span>Status</span>
                <span className="inline-flex items-center gap-1.5 text-emerald-300">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  <span>Active Automatically</span>
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
