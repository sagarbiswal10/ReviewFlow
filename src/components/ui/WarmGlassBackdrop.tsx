interface WarmGlassBackdropProps {
  isDark?: boolean;
}

/**
 * Pure radial-gradient ambient lighting backdrop behind frosted glass panels.
 * Uses zero GPU `filter: blur(...)` layers so iOS Safari and Android Chrome
 * render smooth 60-120fps scrolling with the same soft peach/lavender warmth.
 */
export function WarmGlassBackdrop({ isDark = false }: WarmGlassBackdropProps) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
      style={{
        background: isDark
          ? [
              'radial-gradient(ellipse 68% 48% at 8% -4%, rgba(232, 186, 154, 0.24) 0%, rgba(186, 142, 118, 0.08) 48%, transparent 74%)',
              'radial-gradient(ellipse 60% 46% at 94% 10%, rgba(198, 184, 232, 0.20) 0%, rgba(146, 134, 188, 0.06) 46%, transparent 72%)',
              'radial-gradient(ellipse 70% 44% at 24% 102%, rgba(236, 198, 186, 0.18) 0%, transparent 70%)',
              'radial-gradient(ellipse 52% 40% at 86% 84%, rgba(188, 212, 234, 0.14) 0%, transparent 70%)',
              'linear-gradient(180deg, rgba(255, 244, 236, 0.05) 0%, transparent 32%)',
            ].join(', ')
          : [
              'radial-gradient(ellipse 72% 52% at 6% -6%, rgba(248, 224, 204, 0.62) 0%, rgba(244, 229, 216, 0.24) 48%, transparent 74%)',
              'radial-gradient(ellipse 64% 48% at 94% 8%, rgba(228, 220, 248, 0.48) 0%, rgba(214, 222, 244, 0.18) 46%, transparent 72%)',
              'radial-gradient(ellipse 72% 46% at 20% 102%, rgba(248, 222, 224, 0.44) 0%, transparent 70%)',
              'radial-gradient(ellipse 56% 42% at 86% 84%, rgba(220, 236, 246, 0.36) 0%, transparent 70%)',
              'linear-gradient(180deg, rgba(255, 253, 250, 0.56) 0%, transparent 28%)',
            ].join(', '),
      }}
    />
  );
}
