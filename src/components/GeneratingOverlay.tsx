import { useEffect, useMemo, useState } from 'react';
import type { ReviewLanguage } from '../types';

interface GeneratingOverlayProps {
  language: ReviewLanguage;
  dark?: boolean;
  accentColor?: string;
}

const MESSAGES: Record<ReviewLanguage, string[]> = {
  en: [
    'Wait for a sec, something good is coming...',
    'Turning your words into a great review',
    'Your feedback really matters, almost there',
    'Adding a little personality, just a moment',
    'Great experiences deserve great words',
  ],
  hi: [
    'बस एक सेकंड रुकिए, कुछ अच्छा आ रहा है...',
    'आपकी बातों को एक बढ़िया रिव्यू बना रहे हैं',
    'आपका फीडबैक बहुत मायने रखता है, बस होने ही वाला है',
    'थोड़ा सा इंतज़ार, आपका रिव्यू तैयार हो रहा है',
  ],
  mr: [
    'फक्त एक सेकंद थांबा, काहीतरी छान येतंय...',
    'तुमच्या शब्दांना छान रिव्ह्यू बनवतोय',
    'तुमचा फीडबॅक खूप महत्त्वाचा आहे, जवळजवळ झालंच',
    'थोडं थांबा, तुमचा रिव्ह्यू तयार होतोय',
  ],
  hinglish: [
    'Bas ek second ruko, kuch badhiya aa raha hai...',
    'Aapki baaton ko ek mast review bana rahe hain',
    'Aapka feedback bahut matter karta hai, almost ho gaya',
    'Thoda sa wait, aapka review ready ho raha hai',
  ],
};

const TITLE: Record<ReviewLanguage, string> = {
  en: 'Writing your review',
  hi: 'आपका रिव्यू लिखा जा रहा है',
  mr: 'तुमचा रिव्ह्यू लिहिला जात आहे',
  hinglish: 'Aapka review likha ja raha hai',
};

const DANCE_CSS = `
.rf-dance-body { transform-origin: 60px 100px; animation: rf-dance-sway 1.1s ease-in-out infinite; }
.rf-dance-bounce { animation: rf-dance-bounce 0.55s ease-in-out infinite; }
.rf-dance-arm-l { transform-origin: 48px 62px; animation: rf-dance-arm-l 0.55s ease-in-out infinite; }
.rf-dance-arm-r { transform-origin: 72px 62px; animation: rf-dance-arm-r 0.55s ease-in-out infinite; }
.rf-dance-leg-l { transform-origin: 54px 96px; animation: rf-dance-leg-l 0.55s ease-in-out infinite; }
.rf-dance-leg-r { transform-origin: 66px 96px; animation: rf-dance-leg-r 0.55s ease-in-out infinite; }
.rf-dance-note { animation: rf-dance-note 1.8s ease-in-out infinite; opacity: 0; }
.rf-dance-note.n2 { animation-delay: 0.6s; }
.rf-dance-note.n3 { animation-delay: 1.2s; }
@keyframes rf-dance-sway { 0%,100% { transform: rotate(-5deg); } 50% { transform: rotate(5deg); } }
@keyframes rf-dance-bounce { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-5px); } }
@keyframes rf-dance-arm-l { 0%,100% { transform: rotate(-150deg); } 50% { transform: rotate(-40deg); } }
@keyframes rf-dance-arm-r { 0%,100% { transform: rotate(40deg); } 50% { transform: rotate(150deg); } }
@keyframes rf-dance-leg-l { 0%,100% { transform: rotate(8deg); } 50% { transform: rotate(-14deg); } }
@keyframes rf-dance-leg-r { 0%,100% { transform: rotate(14deg); } 50% { transform: rotate(-8deg); } }
@keyframes rf-dance-note { 0% { transform: translateY(8px); opacity: 0; } 30% { opacity: 1; } 100% { transform: translateY(-26px); opacity: 0; } }
@media (prefers-reduced-motion: reduce) {
  .rf-dance-body, .rf-dance-bounce, .rf-dance-arm-l, .rf-dance-arm-r, .rf-dance-leg-l, .rf-dance-leg-r, .rf-dance-note { animation: none !important; }
  .rf-dance-note { opacity: 1; }
}
`;

/** A tiny original dancing character drawn with SVG + CSS (no external GIF/meme assets). */
function DancingGuy({ accent }: { accent: string }) {
  return (
    <svg
      viewBox="0 0 120 140"
      width="132"
      height="154"
      role="img"
      aria-label="Animated character dancing while your review is being written"
    >
      <style>{DANCE_CSS}</style>
      <ellipse cx="60" cy="132" rx="30" ry="5" fill="rgba(15,23,42,0.14)" />
      <g className="rf-dance-bounce">
        <g className="rf-dance-body">
          <g className="rf-dance-leg-l">
            <rect x="50" y="94" width="9" height="32" rx="4.5" fill="#1E293B" />
            <rect x="46" y="122" width="16" height="7" rx="3.5" fill="#F8FAFC" stroke="#0F172A" strokeWidth="1.5" />
          </g>
          <g className="rf-dance-leg-r">
            <rect x="61" y="94" width="9" height="32" rx="4.5" fill="#1E293B" />
            <rect x="58" y="122" width="16" height="7" rx="3.5" fill="#F8FAFC" stroke="#0F172A" strokeWidth="1.5" />
          </g>
          <rect x="44" y="58" width="32" height="42" rx="12" fill={accent} />
          <g className="rf-dance-arm-l">
            <rect x="43" y="60" width="8" height="30" rx="4" fill={accent} />
            <circle cx="47" cy="92" r="5" fill="#F2C9A5" />
          </g>
          <g className="rf-dance-arm-r">
            <rect x="69" y="60" width="8" height="30" rx="4" fill={accent} />
            <circle cx="73" cy="92" r="5" fill="#F2C9A5" />
          </g>
          <circle cx="60" cy="38" r="17" fill="#F2C9A5" />
          <path d="M43 34 Q60 12 77 34 L77 30 Q60 6 43 30 Z" fill="#0F172A" />
          <rect x="46" y="31" width="28" height="5" rx="2.5" fill="#0F172A" />
          <rect x="49" y="33" width="9" height="6" rx="2" fill="#0F172A" />
          <rect x="62" y="33" width="9" height="6" rx="2" fill="#0F172A" />
          <path d="M52 47 Q60 54 68 47" fill="none" stroke="#7C2D12" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      </g>
      <text className="rf-dance-note" x="14" y="52" fontSize="16" fill={accent}>♪</text>
      <text className="rf-dance-note n2" x="98" y="44" fontSize="14" fill={accent}>♫</text>
      <text className="rf-dance-note n3" x="102" y="78" fontSize="13" fill={accent}>♪</text>
    </svg>
  );
}

export function GeneratingOverlay({ language, dark = false, accentColor }: GeneratingOverlayProps) {
  const messages = MESSAGES[language] || MESSAGES.en;
  const accent = accentColor || '#0F766E';
  const [index, setIndex] = useState(() => Math.floor(Math.random() * messages.length));

  useEffect(() => {
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % messages.length);
    }, 1700);
    return () => window.clearInterval(timer);
  }, [messages.length]);

  const dots = useMemo(() => [0, 1, 2], []);

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed inset-0 z-[60] flex items-center justify-center px-6 ${
        dark ? 'bg-[#0B1221]/95 text-slate-100' : 'bg-white/95 text-slate-900'
      } backdrop-blur-sm`}
    >
      <div className="w-full max-w-xs text-center flex flex-col items-center gap-3">
        <DancingGuy accent={accent} />
        <h2 lang={language} className="text-lg font-bold review-text-multilingual">
          {TITLE[language] || TITLE.en}
        </h2>
        <p
          key={index}
          lang={language}
          className={`text-sm leading-relaxed min-h-[2.75rem] review-text-multilingual ${
            dark ? 'text-slate-300' : 'text-slate-600'
          }`}
        >
          {messages[index]}
        </p>
        <div className="flex items-center gap-1.5" aria-hidden="true">
          {dots.map((d) => (
            <span
              key={d}
              className="w-2 h-2 rounded-full animate-bounce"
              style={{ backgroundColor: accent, animationDelay: `${d * 140}ms` }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export default GeneratingOverlay;
