import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ScribPixelEmblem } from './ScribPrimitives';

interface ScribWorkspaceLoaderProps {
  /** Short uppercase status label shown under the wordmark. */
  subtitle?: string;
  /** Mono corner label shown top-left. */
  badge?: string;
}

const STATUS_CYCLE = [
  'SYNCING PROFILE',
  'LOADING INTELLIGENCE',
  'PREPARING WORKSPACE',
  'READYING STUDIO',
];

/**
 * Full-screen Scrib3-inspired workspace loading animation matching the landing page preloader:
 * pure-black canvas, halftone corner dots, dusty-pink LOADING XX% counter, pixel QR-star
 * emblem, ReviewFlow display wordmark, and bottom progress bar.
 *
 * Unlike the one-shot landing intro preloader, this runs smoothly whenever Suspense
 * or auth/role bootstrapping is in progress and never blocks completion.
 */
export function ScribWorkspaceLoader({
  subtitle = 'OPENING WORKSPACE',
  badge = '( REVIEWFLOW // WORKSPACE )',
}: ScribWorkspaceLoaderProps) {
  const shouldReduceMotion = useReducedMotion();
  const [progress, setProgress] = useState(shouldReduceMotion ? 64 : 12);
  const [statusIdx, setStatusIdx] = useState(0);

  useEffect(() => {
    if (shouldReduceMotion) return;

    const start = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - start;
      // Smoothly ease up toward 94% so the loader feels alive without falsely hitting 100%
      const next = Math.min(94, Math.round(12 + 82 * (1 - Math.exp(-elapsed / 1200))));
      setProgress(next);
      if (next < 94) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);

    const statusTimer = window.setInterval(() => {
      setStatusIdx((prev) => (prev + 1) % STATUS_CYCLE.length);
    }, 1150);

    return () => {
      cancelAnimationFrame(rafId);
      window.clearInterval(statusTimer);
    };
  }, [shouldReduceMotion]);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading ReviewFlow workspace"
      className="rf-scrib-landing fixed inset-0 z-[90] bg-black text-[#DFB0CA] flex flex-col justify-between p-5 sm:p-8 select-none overflow-hidden"
    >
      {/* Subtle corner halftone overlay matching landing page preloader */}
      <div aria-hidden="true" className="sl-halftone pointer-events-none absolute inset-0 opacity-60" />

      {/* Top metadata row */}
      <div className="relative z-10 flex items-center justify-between sl-mono text-[10px] sm:text-[11px] text-[#A3A3A3]">
        <span>{badge}</span>
        <span className="text-[#DFB0CA] inline-flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-[#DFB0CA] animate-pulse" />
          {subtitle}
        </span>
      </div>

      {/* Center emblem + chunky counter + wordmark */}
      <div className="relative z-10 flex flex-col items-center justify-center text-center gap-5 my-auto">
        <motion.div
          animate={
            shouldReduceMotion
              ? undefined
              : { y: [0, -7, 0], rotate: [0, 0, 90, 90, 0] }
          }
          transition={{
            y: { duration: 1.4, repeat: Infinity, ease: 'easeInOut' },
            rotate: { duration: 3.6, repeat: Infinity, ease: [0.19, 1, 0.22, 1], times: [0, 0.35, 0.5, 0.85, 1] },
          }}
          className="p-4 rounded-2xl border border-[rgba(223,176,202,0.42)] bg-[#0A0A0A] shadow-[0_0_40px_rgba(223,176,202,0.14)]"
        >
          <ScribPixelEmblem size={42} color="#DFB0CA" />
        </motion.div>

        <div className="flex flex-col items-center gap-2">
          <span className="sl-mono text-[11px] tracking-[0.22em] text-[#ECECEC]">
            {STATUS_CYCLE[statusIdx]}
          </span>
          <span className="sl-display text-[56px] sm:text-[108px] leading-[0.88] text-[#DFB0CA] tabular-nums">
            {String(progress).padStart(2, '0')}%
          </span>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.19, 1, 0.22, 1] }}
          className="flex flex-col items-center gap-1.5"
        >
          <span className="sl-display text-[26px] sm:text-[42px] leading-[0.95] text-[#ECECEC] tracking-tight">
            REVIEW<span className="text-[#DFB0CA]">FLOW</span>
          </span>
          <span className="sl-mono text-[9px] sm:text-[10px] text-[#A3A3A3] tracking-[0.2em]">
            AI-POWERED REVIEW &amp; INTELLIGENCE SUITE
          </span>
        </motion.div>
      </div>

      {/* Bottom progress bar */}
      <div className="relative z-10 space-y-2.5">
        <div className="w-full h-[3px] bg-[rgba(236,236,236,0.16)] overflow-hidden">
          <motion.div
            className="h-full bg-[#DFB0CA] origin-left"
            animate={{ scaleX: progress / 100 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
          />
        </div>
        <div className="flex items-center justify-between sl-mono text-[9px] sm:text-[10px] text-[#A3A3A3]">
          <span>MULTI-BUSINESS GOOGLE REVIEW PLATFORM</span>
          <span>INIT // {progress < 100 ? 'LOADING' : 'READY'}</span>
        </div>
      </div>
    </div>
  );
}
