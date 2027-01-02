import { Volume2, VolumeX } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { VisitMode } from './VisitControls';

export function CafeVoices({
  time,
  visit,
}: {
  time: number;
  visit: VisitMode;
}) {
  const player = useRef<HTMLAudioElement>(null);
  const [muted, setMuted] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [hidden, setHidden] = useState(document.hidden);
  // Keep a single media element across cues so the Start gesture unlocks
  // subsequent dialogue on mobile. The waiter and reply share one recording.
  const cue =
    visit === 'entry'
      ? null
      : time < 5
        ? 'guide'
        : time >= 8.2 && time < 12.6
          ? 'table-dialogue'
          : null;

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
      <audio ref={player} preload="auto" />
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
