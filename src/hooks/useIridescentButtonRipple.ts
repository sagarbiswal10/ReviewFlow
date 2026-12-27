import { useEffect } from 'react';

/**
 * Delegated click/tap ripple & iridescent sheen trigger for translucent pearl glass buttons.
 * Spawns a single ephemeral GPU-composited radial wave from the interaction point
 * and toggles data-rf-pulse briefly so the diagonal highlight ribbon glides across.
 */
export function useIridescentButtonRipple() {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const timers = new WeakMap<HTMLElement, number>();

    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      const btn = target?.closest?.(
        '.rf-pearl-glass-btn-primary, .rf-pearl-glass-btn-secondary',
      ) as HTMLElement | null;
      if (!btn || (btn as HTMLButtonElement).disabled) return;

      // Trigger diagonal iridescent sheen & ethereal halo glow
      btn.removeAttribute('data-rf-pulse');
      // Force minimal reflow on the element to allow rapid re-trigger
      void btn.offsetWidth;
      btn.setAttribute('data-rf-pulse', 'true');

      const prevTimer = timers.get(btn);
      if (prevTimer) window.clearTimeout(prevTimer);
      timers.set(
        btn,
        window.setTimeout(() => {
          btn.removeAttribute('data-rf-pulse');
        }, 720),
      );

      // Spawn translucent pastel iridescent ripple at exact click coordinates
      const rect = btn.getBoundingClientRect();
      const size = Math.max(rect.width, rect.height) * 0.92;
      const ripple = document.createElement('span');
      ripple.className = 'rf-iridescent-ripple';
      ripple.style.width = `${size}px`;
      ripple.style.height = `${size}px`;
      ripple.style.left = `${e.clientX - rect.left}px`;
      ripple.style.top = `${e.clientY - rect.top}px`;
      btn.appendChild(ripple);
      ripple.addEventListener('animationend', () => ripple.remove(), { once: true });
      window.setTimeout(() => {
        if (ripple.isConnected) ripple.remove();
      }, 760);
    };

    document.addEventListener('pointerdown', handlePointerDown, { passive: true });
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, []);
}
