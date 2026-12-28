import { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';

export function JourneySound({ step }: { step: number }) {
  const rain = useRef<HTMLAudioElement>(null);
  const room = useRef<HTMLAudioElement>(null);
  const voice = useRef<HTMLAudioElement>(null);
  const [muted, setMuted] = useState(false);
  const [hidden, setHidden] = useState(document.hidden);
  useEffect(() => {
    const change = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', change);
    return () => document.removeEventListener('visibilitychange', change);
  }, []);
  const atEntrance = step === 0;
  const atCounter = step === 1;
  useEffect(() => {
    const greeting = voice.current!;
    if (atEntrance || muted || hidden) {
      greeting.pause();
    } else if (atCounter) {
      greeting.currentTime = 0;
      greeting.play().catch((e) => {
        if (e.name === 'NotAllowedError') setMuted(true);
      });
    }
  }, [atEntrance, atCounter, hidden, muted]);

  useEffect(() => {
    const greeting = voice.current!;
    rain.current!.volume = room.current!.volume = 0;
    return () => greeting.pause();
  }, []);

  useEffect(() => {
    const outside = rain.current!,
      inside = room.current!;
    const tracks = [outside, inside];
    if (muted || hidden) return;
    const play = (a: HTMLAudioElement) =>
      a.play().catch((e) => {
        if (e.name === 'NotAllowedError') setMuted(true);
      });
    const levels = atEntrance ? [0.64, 0.06] : [0.11, 0.4];
    const initial = [outside.volume, inside.volume];
    const start = performance.now();
    let frame = 0;
    function mix(now: number) {
      const f = Math.min(1, Math.max(0, (now - start) / 650));
      levels.forEach(
        (v, i) => (tracks[i].volume = initial[i] + (v - initial[i]) * f),
      );
      if (f < 1) frame = requestAnimationFrame(mix);
    }
    mix(start);
    play(outside);
    play(inside);
    return () => {
      cancelAnimationFrame(frame);
      tracks.forEach((a) => a.pause());
    };
  }, [atEntrance, hidden, muted]);
  return (
    <>
      <audio ref={rain} loop src="/cafe/rain.mp3" />
      <audio ref={room} loop src="/cafe/room.mp3" />
      <audio ref={voice} preload="auto" src="/cafe/greeting.mp3" />
      <button
        aria-label={muted ? 'Enable sound' : 'Mute sound'}
        onClick={() => setMuted(!muted)}
      >
        {muted ? <VolumeX /> : <Volume2 />}
      </button>
    </>
  );
}
