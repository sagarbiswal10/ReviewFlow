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
      className="flex-1 py-12 flex flex-col items-center justify-center text-center gap-6"
    >
      <VoiceOrb state="processing" size="lg" />
      <p className="font-display text-lg sm:text-xl font-semibold tracking-tight text-[#111114]/85">
        {label}
      </p>
    </div>
  );
}
