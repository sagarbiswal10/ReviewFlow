import { Volume2, VolumeX } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { VisitMode } from './VisitControls';

export function CafeVoices({
  time,
  visit,
  alternate,
  rewinding,
}: {
  time: number;
  visit: VisitMode;
  alternate: boolean;
  rewinding: boolean;
}) {
  const player = useRef<HTMLAudioElement>(null);
  const [muted, setMuted] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [hidden, setHidden] = useState(document.hidden);
  // Split the supplied mix at pauses so exploring for longer never starts
  // the waiter early. The guest reply and QR instructions stay in sequence.
  const cue =
    rewinding || visit === 'entry' || time >= 25.6
      ? null
      : time < 7.5
        ? 'cafe-chatter'
        : time < 14.4
          ? alternate
            ? 'bill-alternate'
            : 'bill-conversation'
          : 'customer-review';

  useEffect(() => {
    const update = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);

  useEffect(() => {
    const audio = player.current!;
    setBlocked(false);
    if (cue) audio.src = '/cafe/' + cue + '.mp3';
    return () => {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    };
  }, [cue]);

  useEffect(() => {
    const audio = player.current!;
    if (!cue || muted || hidden || audio.ended) return;
    let active = true;
    audio.play().catch(() => {
      if (active) setBlocked(true);
    });
    return () => {
      active = false;
      audio.pause();
    };
  }, [cue, muted, hidden]);

  return (
    <>
      <audio ref={player} preload="auto" loop={cue === 'cafe-chatter'} />
      <button
        aria-label={muted || blocked ? 'Enable voices' : 'Mute voices'}
        onClick={() => {
          if (blocked) {
            setBlocked(false);
            player.current?.play().catch(() => setBlocked(true));
          } else setMuted(!muted);
        }}
      >
        {muted || blocked ? <VolumeX /> : <Volume2 />}
      </button>
    </>
  );
}
