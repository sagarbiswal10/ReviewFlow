import { useEffect } from 'react';

/**
 * Delegated click/tap ripple & iridescent sheen trigger for translucent pearl glass buttons.
 * Uses `pointerdown` only for mouse/pen pointers and `click` for touch devices so
 * scrolling past buttons on phones never triggers forced layout reflows or accidental ripples.
 */
export function useIridescentButtonRipple() {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const timers = new WeakMap<HTMLElement, number>();
    const isCoarsePointer =
      window.matchMedia?.('(pointer: coarse)').matches ||
      !window.matchMedia?.('(hover: hover)').matches;

    const triggerEffect = (btn: HTMLElement, clientX: number, clientY: number) => {
      const rect = btn.getBoundingClientRect();
      if (rect.width < 22 || rect.height < 22) return;

      btn.setAttribute('data-rf-pulse', 'true');
      const prevTimer = timers.get(btn);
      if (prevTimer) window.clearTimeout(prevTimer);
      timers.set(
        btn,
        window.setTimeout(() => {
          btn.removeAttribute('data-rf-pulse');
        }, 640),
      );

      if (isCoarsePointer) {
        // Skip extra DOM ripple allocation on mobile GPUs; CSS pulse glow handles crisp tap feedback
        return;
      }

      const computedPos = window.getComputedStyle(btn).position;
      if (computedPos === 'static') {
        btn.style.position = 'relative';
      }
      if (window.getComputedStyle(btn).overflow === 'visible') {
        btn.style.overflow = 'hidden';
      }

      const size = Math.max(rect.width, rect.height) * 1.15;
      const ripple = document.createElement('span');
      ripple.className = 'rf-iridescent-ripple';
      ripple.setAttribute('aria-hidden', 'true');
      ripple.style.position = 'absolute';
      ripple.style.pointerEvents = 'none';
      ripple.style.width = `${size}px`;
      ripple.style.height = `${size}px`;
      ripple.style.left = `${clientX - rect.left}px`;
      ripple.style.top = `${clientY - rect.top}px`;
      btn.appendChild(ripple);
      ripple.addEventListener('animationend', () => ripple.remove(), { once: true });
      window.setTimeout(() => {
        if (ripple.isConnected) ripple.remove();
      }, 740);
    };

    const selector =
      '.rf-pearl-glass-btn-primary, .rf-pearl-glass-btn-secondary, .rf-glass-tab-btn, .portal-embedded-stage button, .admin-embedded-stage button';

    const handlePointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const target = e.target as HTMLElement | null;
      const btn = target?.closest?.(selector) as HTMLElement | null;
      if (!btn || (btn as HTMLButtonElement).disabled) return;
      triggerEffect(btn, e.clientX, e.clientY);
    };

    const handleClick = (e: MouseEvent) => {
      if (!isCoarsePointer) return;
      const target = e.target as HTMLElement | null;
      const btn = target?.closest?.(selector) as HTMLElement | null;
      if (!btn || (btn as HTMLButtonElement).disabled) return;
      triggerEffect(btn, e.clientX, e.clientY);
    };

    document.addEventListener('pointerdown', handlePointerDown, { passive: true });
    document.addEventListener('click', handleClick, { passive: true });
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('click', handleClick);
    };
  }, []);
}
