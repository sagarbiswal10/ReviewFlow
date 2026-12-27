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
          {/* Soft muted sage-eucalyptus, mist-lavender & warm champagne ambient glow */}
          <div
            className="absolute -top-36 -left-24 w-[560px] h-[560px] rounded-full blur-[110px] opacity-65"
            style={{
              background:
                'radial-gradient(circle, rgba(112, 194, 154, 0.34) 0%, rgba(74, 146, 114, 0.14) 48%, transparent 74%)',
            }}
          />
          <div
            className="absolute top-[10%] -right-28 w-[520px] h-[520px] rounded-full blur-[115px] opacity-55"
            style={{
              background:
                'radial-gradient(circle, rgba(154, 178, 224, 0.28) 0%, rgba(114, 138, 184, 0.11) 50%, transparent 74%)',
            }}
          />
          <div
            className="absolute bottom-[-120px] left-[22%] w-[580px] h-[440px] rounded-full blur-[120px] opacity-50"
            style={{
              background:
                'radial-gradient(circle, rgba(220, 184, 150, 0.24) 0%, rgba(164, 134, 108, 0.08) 52%, transparent 75%)',
            }}
          />
          <div
            className="absolute bottom-[18%] right-[14%] w-[400px] h-[400px] rounded-full blur-[105px] opacity-50"
            style={{
              background:
                'radial-gradient(circle, rgba(132, 206, 178, 0.22) 0%, transparent 72%)',
            }}
          />
          <div
            className="absolute inset-x-0 top-0 h-52 opacity-50"
            style={{
              background:
                'linear-gradient(180deg, rgba(214, 244, 228, 0.06) 0%, transparent 100%)',
            }}
          />
        </>
      ) : (
        <>
          {/* Pastel mint-sage, airy sky-lavender & soft peach-cream ambient glow */}
          <div
            className="absolute -top-40 -left-24 w-[600px] h-[600px] rounded-full blur-[105px] opacity-90"
            style={{
              background:
                'radial-gradient(circle, rgba(172, 224, 192, 0.62) 0%, rgba(196, 232, 208, 0.28) 48%, transparent 74%)',
            }}
          />
          <div
            className="absolute top-[6%] -right-28 w-[540px] h-[540px] rounded-full blur-[110px] opacity-80"
            style={{
              background:
                'radial-gradient(circle, rgba(206, 218, 246, 0.56) 0%, rgba(194, 210, 238, 0.22) 50%, transparent 74%)',
            }}
          />
          <div
            className="absolute bottom-[-110px] left-[18%] w-[600px] h-[460px] rounded-full blur-[115px] opacity-75"
            style={{
              background:
                'radial-gradient(circle, rgba(244, 216, 194, 0.54) 0%, rgba(232, 204, 184, 0.18) 52%, transparent 75%)',
            }}
          />
          <div
            className="absolute bottom-[16%] right-[12%] w-[420px] h-[420px] rounded-full blur-[100px] opacity-65"
            style={{
              background:
                'radial-gradient(circle, rgba(178, 228, 204, 0.48) 0%, transparent 72%)',
            }}
          />
          <div
            className="absolute inset-x-0 top-0 h-48 opacity-70"
            style={{
              background:
                'linear-gradient(180deg, rgba(255, 255, 255, 0.62) 0%, transparent 100%)',
            }}
          />
        </>
      )}
    </div>
  );
}
