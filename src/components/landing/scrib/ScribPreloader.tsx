import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ScribPixelEmblem } from './ScribPrimitives';

const PRELOADER_SESSION_KEY = 'rf_scrib_preloader_seen_v1';

interface ScribPreloaderProps {
  onComplete?: () => void;
}

/**
 * Pure-black scrib3-style preloader with chunky dusty-pink LOADING XX% counter
 * and animated ReviewFlow QR-star emblem reveal.
 * Runs quickly (~1.15s), skips on tap/click, and runs once per tab session.
 */
export function ScribPreloader({ onComplete }: ScribPreloaderProps) {
  const shouldReduceMotion = useReducedMotion();
  const [visible, setVisible] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.sessionStorage.getItem(PRELOADER_SESSION_KEY) !== '1';
    } catch {
      return true;
    }
  });
  const [progress, setProgress] = useState(0);
  const [phase, setPhase] = useState<'loading' | 'brand'>('loading');

  const finish = () => {
    try {
      window.sessionStorage.setItem(PRELOADER_SESSION_KEY, '1');
    } catch {
      // Ignore storage failures
    }
    setVisible(false);
    onComplete?.();
  };

  useEffect(() => {
    if (!visible) return;
    if (shouldReduceMotion) {
      setProgress(100);
      setPhase('brand');
      const t = window.setTimeout(finish, 360);
      return () => window.clearTimeout(t);
    }

    const start = performance.now();
    const duration = 920;
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - start;
      const ratio = Math.min(1, elapsed / duration);
      // Fast start, slight dramatic pause around 90%, crisp finish to 100
      const eased = 1 - Math.pow(1 - ratio, 2.6);
      setProgress(Math.round(eased * 100));
      if (ratio < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setPhase('brand');
      }
    };
    rafId = requestAnimationFrame(tick);

    const exitTimer = window.setTimeout(finish, duration + 520);
    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(exitTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, shouldReduceMotion]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="rf-scrib-preloader"
          initial={{ opacity: 1, y: 0 }}
          exit={{ y: '-100%', opacity: 0.96 }}
          transition={{ duration: 0.62, ease: [0.77, 0, 0.175, 1] }}
          onClick={finish}
          role="status"
          aria-live="polite"
          aria-label="Loading ReviewFlow"
          className="fixed inset-0 z-[100] bg-black text-[#DFB0CA] flex flex-col justify-between p-5 sm:p-8 cursor-pointer select-none overflow-hidden"
        >
          {/* Subtle corner halftone overlay */}
          <div aria-hidden="true" className="sl-halftone pointer-events-none absolute inset-0 opacity-60" />

          {/* Top row */}
          <div className="relative z-10 flex items-center justify-between sl-mono text-[10px] sm:text-[11px] text-[#A3A3A3]">
            <span>( REVIEWFLOW // V2 )</span>
            <span className="text-[#DFB0CA]">TAP TO SKIP</span>
          </div>

          {/* Center emblem + brand wordmark reveal */}
          <div className="relative z-10 flex flex-col items-center justify-center text-center gap-5 my-auto">
            <motion.div
              animate={
                shouldReduceMotion
                  ? undefined
                  : phase === 'brand'
                  ? { scale: [1, 1.15, 1], rotate: [0, 90, 90] }
                  : { y: [0, -6, 0] }
              }
              transition={
                phase === 'brand'
                  ? { duration: 0.45, ease: [0.19, 1, 0.22, 1] }
                  : { duration: 0.65, repeat: Infinity, ease: 'easeInOut' }
              }
              className="p-4 rounded-2xl border border-[rgba(223,176,202,0.4)] bg-[#0A0A0A]"
            >
              <ScribPixelEmblem size={44} color="#DFB0CA" />
            </motion.div>

            <AnimatePresence mode="wait">
              {phase === 'loading' ? (
                <motion.div
                  key="loading-counter"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.22 }}
                  className="flex flex-col items-center gap-2"
                >
                  <span className="sl-mono text-[11px] tracking-[0.22em] text-[#ECECEC]">
                    LOADING
                  </span>
                  <span className="sl-display text-[68px] sm:text-[128px] leading-[0.88] text-[#DFB0CA] tabular-nums">
                    {String(progress).padStart(2, '0')}%
                  </span>
                </motion.div>
              ) : (
                <motion.div
                  key="brand-reveal"
                  initial={{ opacity: 0, scale: 0.9, y: 16 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  transition={{ duration: 0.36, ease: [0.19, 1, 0.22, 1] }}
                  className="flex flex-col items-center gap-2"
                >
                  <span className="sl-display text-[40px] sm:text-[96px] leading-[0.9] text-[#ECECEC] tracking-tight">
                    REVIEW<span className="text-[#DFB0CA]">FLOW</span>
                  </span>
                  <span className="sl-mono text-[10px] sm:text-xs text-[#DFB0CA] tracking-[0.2em]">
                    QR → VOICE / AI → GOOGLE REVIEW
                  </span>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Bottom progress bar */}
          <div className="relative z-10 space-y-2.5">
            <div className="w-full h-[3px] bg-[rgba(236,236,236,0.16)] overflow-hidden">
              <motion.div
                className="h-full bg-[#DFB0CA] origin-left"
                style={{ scaleX: progress / 100 }}
              />
            </div>
            <div className="flex items-center justify-between sl-mono text-[9px] sm:text-[10px] text-[#A3A3A3]">
              <span>MULTI-BUSINESS GOOGLE REVIEW PLATFORM</span>
              <span>INIT // {progress < 100 ? 'LOADING' : 'READY'}</span>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
