import { VoiceOrb } from './VoiceOrb';

interface ReviewGenerationLoaderProps {
  primaryColor?: string;
  isDarkTemplate?: boolean;
  label?: string;
}

export function ReviewGenerationLoader({
  label = 'Crafting review...',
}: ReviewGenerationLoaderProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="py-10 sm:py-14 flex flex-col items-center justify-center text-center gap-6"
    >
      <VoiceOrb state="processing" size="lg" />
      <p className="font-display text-lg sm:text-xl font-semibold tracking-tight text-white/90">
        {label}
      </p>
    </div>
  );
}
