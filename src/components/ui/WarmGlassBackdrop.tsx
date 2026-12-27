interface WarmGlassBackdropProps {
  isDark?: boolean;
}

/**
 * Soft layered ambient light orbs positioned behind frosted glass panels
 * so backdrop-filter refraction produces genuine depth and warm muted lighting
 * across both the Client Portal and Business Management Console.
 */
export function WarmGlassBackdrop({ isDark = false }: WarmGlassBackdropProps) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      {isDark ? (
        <>
          {/* Velvety warm stone-skin, blush-pearl & iridescent mist-lavender ambient glow */}
          <div
            className="absolute -top-36 -left-24 w-[580px] h-[580px] rounded-full blur-[115px] opacity-65"
            style={{
              background:
                'radial-gradient(circle, rgba(232, 186, 154, 0.30) 0%, rgba(186, 142, 118, 0.12) 50%, transparent 74%)',
            }}
          />
          <div
            className="absolute top-[10%] -right-28 w-[540px] h-[540px] rounded-full blur-[120px] opacity-55"
            style={{
              background:
                'radial-gradient(circle, rgba(198, 184, 232, 0.26) 0%, rgba(146, 134, 188, 0.10) 50%, transparent 74%)',
            }}
          />
          <div
            className="absolute bottom-[-120px] left-[22%] w-[600px] h-[460px] rounded-full blur-[120px] opacity-50"
            style={{
              background:
                'radial-gradient(circle, rgba(236, 198, 186, 0.24) 0%, rgba(178, 146, 136, 0.08) 52%, transparent 75%)',
            }}
          />
          <div
            className="absolute bottom-[18%] right-[14%] w-[420px] h-[420px] rounded-full blur-[110px] opacity-45"
            style={{
              background:
                'radial-gradient(circle, rgba(188, 212, 234, 0.20) 0%, transparent 72%)',
            }}
          />
          <div
            className="absolute inset-x-0 top-0 h-52 opacity-50"
            style={{
              background:
                'linear-gradient(180deg, rgba(255, 244, 236, 0.06) 0%, transparent 100%)',
            }}
          />
        </>
      ) : (
        <>
          {/* Landing Page smooth skin (#F3F1EC), champagne-peach, blush-pearl & iridescent sky-lavender glow */}
          <div
            className="absolute -top-40 -left-24 w-[620px] h-[620px] rounded-full blur-[110px] opacity-90"
            style={{
              background:
                'radial-gradient(circle, rgba(248, 224, 204, 0.68) 0%, rgba(244, 229, 216, 0.30) 48%, transparent 74%)',
            }}
          />
          <div
            className="absolute top-[6%] -right-28 w-[560px] h-[560px] rounded-full blur-[115px] opacity-80"
            style={{
              background:
                'radial-gradient(circle, rgba(228, 220, 248, 0.54) 0%, rgba(214, 222, 244, 0.22) 50%, transparent 74%)',
            }}
          />
          <div
            className="absolute bottom-[-110px] left-[18%] w-[620px] h-[480px] rounded-full blur-[115px] opacity-80"
            style={{
              background:
                'radial-gradient(circle, rgba(248, 222, 224, 0.54) 0%, rgba(244, 228, 214, 0.20) 52%, transparent 75%)',
            }}
          />
          <div
            className="absolute bottom-[16%] right-[12%] w-[440px] h-[440px] rounded-full blur-[105px] opacity-70"
            style={{
              background:
                'radial-gradient(circle, rgba(220, 236, 246, 0.44) 0%, transparent 72%)',
            }}
          />
          <div
            className="absolute inset-x-0 top-0 h-48 opacity-75"
            style={{
              background:
                'linear-gradient(180deg, rgba(255, 253, 250, 0.66) 0%, transparent 100%)',
            }}
          />
        </>
      )}
    </div>
  );
}
