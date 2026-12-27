import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Mic, Play, Pause, QrCode, Star, Upload, Volume2, VolumeX, Wand2 } from 'lucide-react';
import { ScribCornerBox, ScribTriDots } from './ScribPrimitives';

/**
 * Default path for the uploaded landing-page demo video.
 * To publish your real demo video: place the file at `public/demo-reviewflow.mp4`
 * (or update this path to your CDN/Firebase Storage video URL).
 */
export const REVIEWFLOW_DEMO_VIDEO_SRC = '/demo-reviewflow.mp4';

const STORYBOARD_STEPS = [
  {
    code: '01',
    label: 'SCAN QR STAND',
    title: 'ZERO APP INSTALL.',
    detail: 'Customer points camera at your tabletop stand & lands on your branded screen.',
    icon: QrCode,
  },
  {
    code: '02',
    label: 'SPEAK OR TAP',
    title: 'VOICE + AI + Q&A.',
    detail: 'Pick Voice Review, AI Drafted cards, or Quick-Tap questions in 4 languages.',
    icon: Mic,
  },
  {
    code: '03',
    label: 'REVIEW READY',
    title: '1-TAP DRAFT.',
    detail: 'Natural first-person review drafted instantly — editable by the customer.',
    icon: Wand2,
  },
  {
    code: '04',
    label: 'GOOGLE POST',
    title: 'COPY & PUBLISH.',
    detail: 'Equal-access copy button opens your Google Business Profile directly.',
    icon: Star,
  },
];

export function ScribDemoVideoSection({
  activeStep = 0,
  onStepChange,
}: {
  activeStep?: number;
  onStepChange?: (idx: number) => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [videoSrc, setVideoSrc] = useState<string>(REVIEWFLOW_DEMO_VIDEO_SRC);
  const [videoAvailable, setVideoAvailable] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [isMuted, setIsMuted] = useState<boolean>(true);
  const [previewObjectUrl, setPreviewObjectUrl] = useState<string | null>(null);

  // Clean up any local preview object URL
  useEffect(() => {
    return () => {
      if (previewObjectUrl) URL.revokeObjectURL(previewObjectUrl);
    };
  }, [previewObjectUrl]);

  // Auto-advance animated storyboard when no real video is loaded
  useEffect(() => {
    if (videoAvailable) return;
    const id = window.setInterval(() => {
      onStepChange?.((activeStep + 1) % STORYBOARD_STEPS.length);
    }, 3200);
    return () => window.clearInterval(id);
  }, [activeStep, onStepChange, videoAvailable]);

  const togglePlay = () => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      void el.play();
      setIsPlaying(true);
    } else {
      el.pause();
      setIsPlaying(false);
    }
  };

  const toggleMute = () => {
    const el = videoRef.current;
    if (!el) return;
    el.muted = !el.muted;
    setIsMuted(el.muted);
  };

  const handleLocalVideoPick = (file: File | undefined) => {
    if (!file) return;
    if (previewObjectUrl) URL.revokeObjectURL(previewObjectUrl);
    const url = URL.createObjectURL(file);
    setPreviewObjectUrl(url);
    setVideoSrc(url);
    setVideoAvailable(true);
    setIsPlaying(true);
  };

  const step = STORYBOARD_STEPS[activeStep % STORYBOARD_STEPS.length];
  const StepIcon = step.icon;

  return (
    <ScribCornerBox
      stroke="#DFB0CA"
      className="w-full rounded-[16px] bg-[#080808] border border-[rgba(223,176,202,0.45)] p-3 sm:p-4 overflow-hidden"
    >
      {/* Top chrome bar */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[rgba(236,236,236,0.16)] mb-3">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-block w-2 h-2 rounded-full bg-[#DFB0CA] animate-pulse shrink-0" />
          <span className="sl-mono text-[10px] sm:text-[11px] text-[#ECECEC] truncate">
            {videoAvailable
              ? previewObjectUrl
                ? 'DEMO PREVIEW (LOCAL)'
                : 'PRODUCT DEMO // LIVE'
              : 'DEMO VIDEO SLOT // READY'}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="sl-mono text-[10px] text-[#A3A3A3] hidden sm:inline">16:9 HD</span>
          <ScribTriDots color="#DFB0CA" />
        </div>
      </div>

      {/* Video canvas / fallback animated storyboard */}
      <div className="relative w-full aspect-video rounded-[10px] bg-black overflow-hidden border border-[rgba(236,236,236,0.18)]">
        {/* Always mount <video> so when /demo-reviewflow.mp4 is uploaded it lights up immediately */}
        <video
          ref={videoRef}
          src={videoSrc}
          autoPlay
          loop
          muted={isMuted}
          playsInline
          onCanPlay={() => setVideoAvailable(true)}
          onError={() => setVideoAvailable(false)}
          className={`w-full h-full object-cover transition-opacity duration-500 ${
            videoAvailable ? 'opacity-100' : 'opacity-0 pointer-events-none absolute inset-0'
          }`}
        />

        {/* Animated ReviewFlow storyboard shown until a real demo video is uploaded */}
        {!videoAvailable && (
          <div className="absolute inset-0 flex flex-col justify-between p-4 sm:p-7">
            <div aria-hidden="true" className="sl-halftone pointer-events-none absolute inset-0 opacity-55" />
            {/* Moving scan line */}
            <div
              aria-hidden="true"
              className="sl-scanline pointer-events-none absolute left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-[#DFB0CA]/70 to-transparent"
            />

            <div className="relative z-10 flex items-center justify-between sl-mono text-[10px] text-[#DFB0CA]">
              <span>( {step.code} / 04 )</span>
              <span>{step.label}</span>
            </div>

            <div className="relative z-10 flex items-center justify-center my-auto">
              <AnimatePresence mode="wait">
                <motion.div
                  key={step.code}
                  initial={{ opacity: 0, y: 14, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -14, scale: 0.96 }}
                  transition={{ duration: 0.35, ease: [0.19, 1, 0.22, 1] }}
                  className="flex flex-col items-center text-center max-w-md gap-3"
                >
                  <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-2xl border border-[#DFB0CA] bg-[#DFB0CA]/12 flex items-center justify-center text-[#DFB0CA]">
                    <StepIcon className="w-6 h-6 sm:w-8 sm:h-8" />
                  </div>
                  <h3 className="sl-display text-[26px] sm:text-[42px] text-[#ECECEC] leading-none">
                    {step.title}
                  </h3>
                  <p className="sl-mono text-[10px] sm:text-[11px] text-[#C9C9C9] leading-[1.5]">
                    {step.detail}
                  </p>
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Step indicators + upload preview trigger */}
            <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {STORYBOARD_STEPS.map((s, idx) => (
                  <button
                    key={s.code}
                    type="button"
                    onClick={() => onStepChange?.(idx)}
                    aria-label={`Show step ${s.code}: ${s.label}`}
                    className={`h-1.5 transition-all cursor-pointer ${
                      idx === activeStep ? 'w-7 bg-[#DFB0CA]' : 'w-2 bg-[rgba(236,236,236,0.3)]'
                    }`}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-[rgba(223,176,202,0.55)] bg-black/80 hover:bg-[#DFB0CA] hover:text-black text-[#DFB0CA] sl-mono text-[9px] sm:text-[10px] transition-colors cursor-pointer"
              >
                <Upload className="w-3 h-3" />
                <span>Preview Video</span>
              </button>
            </div>
          </div>
        )}

        {/* Controls overlay when real video is active */}
        {videoAvailable && (
          <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={togglePlay}
                aria-label={isPlaying ? 'Pause video' : 'Play video'}
                className="w-9 h-9 rounded-full bg-black/80 border border-[rgba(236,236,236,0.4)] text-[#ECECEC] hover:bg-[#DFB0CA] hover:text-black hover:border-[#DFB0CA] flex items-center justify-center transition-colors cursor-pointer"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
              </button>
              <button
                type="button"
                onClick={toggleMute}
                aria-label={isMuted ? 'Unmute video' : 'Mute video'}
                className="w-9 h-9 rounded-full bg-black/80 border border-[rgba(236,236,236,0.4)] text-[#ECECEC] hover:bg-[#DFB0CA] hover:text-black hover:border-[#DFB0CA] flex items-center justify-center transition-colors cursor-pointer"
              >
                {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              </button>
            </div>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-1.5 rounded-full bg-black/80 border border-[rgba(223,176,202,0.5)] text-[#DFB0CA] sl-mono text-[9px] hover:bg-[#DFB0CA] hover:text-black transition-colors cursor-pointer"
            >
              Change Video
            </button>
          </div>
        )}
      </div>

      {/* Caption row below player */}
      <div className="pt-3 flex flex-wrap items-center justify-between gap-2 sl-mono text-[9px] sm:text-[10px] text-[#A3A3A3]">
        <span>
          {videoAvailable
            ? previewObjectUrl
              ? 'LOCAL PREVIEW ONLY — PLACE FILE AT PUBLIC/DEMO-REVIEWFLOW.MP4 TO PUBLISH'
              : 'PLAYING DEMO-REVIEWFLOW.MP4'
            : 'UPLOAD: PUBLIC/DEMO-REVIEWFLOW.MP4 (AUTO-PLAYS HERE)'}
        </span>
        <span className="text-[#DFB0CA]">NO APP NEEDED</span>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="video/mp4,video/webm,video/quicktime"
        className="hidden"
        onChange={(e) => handleLocalVideoPick(e.target.files?.[0])}
      />
    </ScribCornerBox>
  );
}
