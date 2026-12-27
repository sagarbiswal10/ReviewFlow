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
          {/* Warm smoked-espresso ambient lighting */}
          <div
            className="absolute -top-36 -left-28 w-[520px] h-[520px] rounded-full blur-[110px] opacity-65"
            style={{
              background:
                'radial-gradient(circle, rgba(208, 134, 88, 0.34) 0%, rgba(162, 98, 66, 0.14) 48%, transparent 74%)',
            }}
          />
          <div
            className="absolute top-[12%] -right-32 w-[500px] h-[500px] rounded-full blur-[115px] opacity-60"
            style={{
              background:
                'radial-gradient(circle, rgba(139, 118, 196, 0.30) 0%, rgba(92, 78, 148, 0.12) 50%, transparent 74%)',
            }}
          />
          <div
            className="absolute bottom-[-120px] left-[22%] w-[560px] h-[440px] rounded-full blur-[120px] opacity-55"
            style={{
              background:
                'radial-gradient(circle, rgba(196, 148, 108, 0.24) 0%, rgba(124, 96, 78, 0.09) 52%, transparent 75%)',
            }}
          />
          <div
            className="absolute bottom-[18%] right-[14%] w-[360px] h-[360px] rounded-full blur-[105px] opacity-45"
            style={{
              background:
                'radial-gradient(circle, rgba(114, 150, 138, 0.22) 0%, transparent 72%)',
            }}
          />
          {/* Subtle top warm specular wash */}
          <div
            className="absolute inset-x-0 top-0 h-56 opacity-45"
            style={{
              background:
                'linear-gradient(180deg, rgba(255, 224, 196, 0.06) 0%, transparent 100%)',
            }}
          />
        </>
      ) : (
        <>
          {/* Warm champagne, muted terracotta & soft lavender-slate ambient lighting */}
          <div
            className="absolute -top-40 -left-24 w-[560px] h-[560px] rounded-full blur-[105px] opacity-85"
            style={{
              background:
                'radial-gradient(circle, rgba(235, 190, 150, 0.58) 0%, rgba(224, 174, 138, 0.24) 48%, transparent 74%)',
            }}
          />
          <div
            className="absolute top-[6%] -right-28 w-[520px] h-[520px] rounded-full blur-[110px] opacity-75"
            style={{
              background:
                'radial-gradient(circle, rgba(190, 196, 228, 0.52) 0%, rgba(176, 184, 218, 0.20) 50%, transparent 74%)',
            }}
          />
          <div
            className="absolute bottom-[-110px] left-[18%] w-[580px] h-[460px] rounded-full blur-[115px] opacity-70"
            style={{
              background:
                'radial-gradient(circle, rgba(225, 198, 176, 0.48) 0%, rgba(212, 182, 158, 0.16) 52%, transparent 75%)',
            }}
          />
          <div
            className="absolute bottom-[16%] right-[12%] w-[400px] h-[400px] rounded-full blur-[100px] opacity-60"
            style={{
              background:
                'radial-gradient(circle, rgba(182, 206, 198, 0.42) 0%, transparent 72%)',
            }}
          />
          {/* Subtle top glossy sheen */}
          <div
            className="absolute inset-x-0 top-0 h-48 opacity-65"
            style={{
              background:
                'linear-gradient(180deg, rgba(255, 255, 255, 0.55) 0%, transparent 100%)',
            }}
          />
        </>
      )}
    </div>
  );
}
