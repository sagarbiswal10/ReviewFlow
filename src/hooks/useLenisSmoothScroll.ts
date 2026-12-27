import { useEffect, useRef } from 'react';
import Lenis from 'lenis';

/**
 * Silky Lenis smooth scrolling on desktop pointer devices only.
 * On phones and tablets (iOS Safari, Android Chrome), Lenis is intentionally
 * skipped so native OS momentum scrolling and native pull-to-refresh reload
 * stay instant and lag-free.
 */
export function useLenisSmoothScroll(paused = false) {
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const hasFinePointer = window.matchMedia?.('(hover: hover) and (pointer: fine)').matches;
    const isDesktopWidth = window.innerWidth >= 1024;
    if (prefersReduced || !hasFinePointer || !isDesktopWidth) return;

    const lenis = new Lenis({
      duration: 1.05,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    });
    lenisRef.current = lenis;

    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!lenisRef.current) return;
    if (paused) {
      lenisRef.current.stop();
    } else {
      lenisRef.current.start();
    }
  }, [paused]);

  return lenisRef;
}
