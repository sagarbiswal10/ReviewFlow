import { useId } from 'react';

export type VoiceOrbState = 'ready' | 'listening' | 'paused' | 'processing';

interface VoiceOrbProps {
  state: VoiceOrbState;
  /** 0 to 100 live mic energy level for reactive pulse */
  energyLevel?: number;
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  ariaLabel?: string;
  onClick?: () => void;
}

export function VoiceOrb({
  state,
  energyLevel = 0,
  size = 'lg',
  disabled = false,
  ariaLabel,
  onClick,
}: VoiceOrbProps) {
  const uid = useId().replace(/:/g, '');
  const isListening = state === 'listening';
  const isProcessing = state === 'processing';
  const isPaused = state === 'paused';

  const dimsClass =
    size === 'sm'
      ? 'w-20 h-20'
      : size === 'md'
        ? 'w-28 h-28'
        : 'w-36 h-36 sm:w-44 sm:h-44';

  // Reactive scale when user speaks into microphone
  const clampedEnergy = Math.max(0, Math.min(100, energyLevel));
  const reactiveScale = isListening ? 1 + (clampedEnergy / 100) * 0.12 : 1;
  const haloOpacity = isListening
    ? 0.65 + (clampedEnergy / 100) * 0.35
    : isProcessing
      ? 0.8
      : isPaused
        ? 0.38
        : 0.56;

  const spinAClass = isListening || isProcessing ? 'rf-orb-spin-fast-a' : 'rf-orb-spin-a';
  const spinBClass = isListening || isProcessing ? 'rf-orb-spin-fast-b' : 'rf-orb-spin-b';

  const content = (
    <div
      className={`relative flex items-center justify-center select-none transition-transform duration-150 ${dimsClass}`}
      style={{ transform: `scale(${reactiveScale.toFixed(3)})` }}
    >
      {/* Ambient ReviewFlow Cobalt Blue + Hot Pink outer aura */}
      <div
        aria-hidden="true"
        className="absolute -inset-5 rounded-full blur-2xl pointer-events-none transition-opacity duration-300 rf-orb-breathe"
        style={{
          opacity: haloOpacity,
          background:
            'radial-gradient(circle at 35% 30%, rgba(255, 61, 139, 0.52) 0%, rgba(36, 84, 255, 0.58) 52%, rgba(13, 13, 15, 0) 76%)',
        }}
      />

      {/* Deep obsidian translucent glass sphere shell */}
      <div
        className="relative w-full h-full rounded-full overflow-hidden"
        style={{
          background:
            'radial-gradient(circle at 34% 28%, rgba(255, 255, 255, 0.16) 0%, rgba(36, 84, 255, 0.18) 38%, rgba(13, 13, 15, 0.94) 78%, rgba(17, 17, 20, 0.98) 100%)',
          boxShadow:
            'inset 0 1px 2px rgba(255, 255, 255, 0.45), inset 0 -10px 26px rgba(36, 84, 255, 0.42), inset 8px 6px 24px rgba(255, 61, 139, 0.3), 0 0 36px -6px rgba(36, 84, 255, 0.48)',
          border: '1px solid rgba(255, 255, 255, 0.24)',
        }}
      >
        {/* Swirling liquid-glass energy ribbons inside orb */}
        <svg
          viewBox="0 0 200 200"
          className={`absolute inset-0 w-full h-full ${spinAClass}`}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`rf-rib-a-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
              <stop offset="35%" stopColor="#60A5FA" stopOpacity="0.88" />
              <stop offset="72%" stopColor="#2454FF" stopOpacity="0.92" />
              <stop offset="100%" stopColor="#FF3D8B" stopOpacity="0.9" />
            </linearGradient>
            <linearGradient id={`rf-rib-b-${uid}`} x1="100%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FF3D8B" stopOpacity="0.92" />
              <stop offset="50%" stopColor="#2454FF" stopOpacity="0.72" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.85" />
            </linearGradient>
          </defs>

          <path
            d="M 28,112 C 42,46 132,18 168,78 C 194,122 146,184 82,172 C 42,164 20,144 28,112 Z"
            fill="none"
            stroke={`url(#rf-rib-a-${uid})`}
            strokeWidth="5.5"
            strokeLinecap="round"
            opacity="0.9"
          />
          <path
            d="M 42,74 C 78,24 156,42 172,108 C 182,148 124,182 70,158"
            fill="none"
            stroke={`url(#rf-rib-b-${uid})`}
            strokeWidth="3.5"
            strokeLinecap="round"
            opacity="0.78"
          />
        </svg>

        {/* Secondary counter-rotating chromatic wave */}
        <svg
          viewBox="0 0 200 200"
          className={`absolute inset-0 w-full h-full ${spinBClass}`}
          aria-hidden="true"
        >
          <path
            d="M 30,96 C 62,158 148,158 174,92 C 154,132 104,174 52,146 C 32,134 24,114 30,96 Z"
            fill="none"
            stroke="#FF3D8B"
            strokeWidth="3"
            strokeLinecap="round"
            opacity="0.7"
          />
          <ellipse
            cx="104"
            cy="98"
            rx="72"
            ry="44"
            transform="rotate(-28 104 98)"
            fill="none"
            stroke="rgba(147, 197, 253, 0.55)"
            strokeWidth="2"
          />
        </svg>

        {/* Bottom-right luminous crescent rim */}
        <div
          aria-hidden="true"
          className="absolute inset-0 rounded-full pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 76% 78%, rgba(147, 197, 253, 0.45) 0%, rgba(36, 84, 255, 0.16) 28%, transparent 56%)',
          }}
        />

        {/* Top-left crisp glass specular highlight */}
        <div
          aria-hidden="true"
          className="absolute top-[9%] left-[15%] w-[42%] h-[22%] rounded-full blur-[2px] pointer-events-none rotate-[-24deg]"
          style={{
            background:
              'linear-gradient(180deg, rgba(255, 255, 255, 0.48) 0%, rgba(255, 255, 255, 0) 100%)',
          }}
        />
      </div>
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={onClick}
        aria-label={ariaLabel}
        className="group relative rounded-full p-2 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF3D8B]/70 transition-transform duration-200 hover:scale-[1.03] active:scale-[0.97] disabled:opacity-60 disabled:cursor-not-allowed"
      >
        {content}
      </button>
    );
  }

  return content;
}
