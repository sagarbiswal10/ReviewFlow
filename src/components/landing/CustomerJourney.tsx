import { useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Volume2, VolumeX, X } from 'lucide-react';
import { soundtrack } from './JourneySound';
import './journey.css';

const duration = 26.5;
export function CustomerJourney({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null),
    canvas = useRef<HTMLCanvasElement>(null);
  const clock = useRef(0);
  const [time, setTime] = useState(0);
  const [status, setStatus] = useState<
    'loading' | 'playing' | 'paused' | 'error'
  >('loading');
  const [muted, setMuted] = useState(false);
  const sound = useRef<ReturnType<typeof soundtrack> | null>(null);
  const world = useRef<Awaited<
    ReturnType<typeof import('./CafeScene').createCafe>
  > | null>(null);
  const playing = status === 'playing';
  function seek(value: number) {
    clock.current = Math.max(0, Math.min(duration, value));
    setTime(clock.current);
    if (!playing) world.current?.render(clock.current);
    else if (!muted) sound.current?.play(clock.current, () => setMuted(true));
  }
  useEffect(() => {
    const modal = dialog.current!;
    modal.showModal();
    let disposed = false;
    sound.current = soundtrack();
    import('./CafeScene')
      .then(async ({ createCafe }) => {
        if (disposed) return;
        const view = await createCafe(canvas.current!);
        if (disposed) {
          view.dispose();
          return;
        }
        world.current = view;
        view.render(0);
        setStatus(
          matchMedia('(prefers-reduced-motion: reduce)').matches
            ? 'paused'
            : 'playing',
        );
      })
      .catch((err) => {
        if (!disposed) {
          console.error(err);
          setStatus('error');
        }
      });
    const visibility = () => {
      if (document.hidden) setStatus((s) => (s === 'playing' ? 'paused' : s));
    };
    document.addEventListener('visibilitychange', visibility);
    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', visibility);
      sound.current?.pause();
      world.current?.dispose();
      modal.close();
    };
  }, []);
  useEffect(() => {
    if (!playing) return;
    if (!muted) sound.current?.play(clock.current, () => setMuted(true));
    let frame = 0,
      last = performance.now();
    function tick(now: number) {
      const t = (clock.current = Math.min(
        duration,
        clock.current + Math.max(0, now - last) / 1000,
      ));
      last = now;
      sound.current?.mix(t);
      world.current?.render(t);
      setTime(t);
      if (t >= duration) setStatus('paused');
      else frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      sound.current?.pause();
    };
  }, [playing, muted]);
  const ready = playing || status === 'paused';
  return (
    <dialog
      className="cj"
      ref={dialog}
      data-lenis-prevent
      onCancel={onClose}
      aria-label="ReviewFlow café experience"
      onWheel={(e) => {
        if (ready) seek(clock.current + e.deltaY * 0.003);
      }}
    >
      <canvas ref={canvas} aria-label="First-person visit to ReviewFlow Café" />
      {!ready && (
        <p>
          {status === 'error'
            ? 'Unable to load the café. Check your connection and WebGL support.'
            : 'Opening ReviewFlow Café…'}
        </p>
      )}
      <header>
        <img src="/reviewflow-logo.png" alt="" />
        ReviewFlow
        <span />
        <button
          aria-label={muted ? 'Enable sound' : 'Mute sound'}
          onClick={() => setMuted(!muted)}
        >
          {muted ? <VolumeX /> : <Volume2 />}
        </button>
        <button aria-label="Close experience" onClick={onClose}>
          <X />
        </button>
      </header>
      {ready && (
        <footer>
          <div role="status">
            {time >= 8.2 && time < 11.67
              ? 'Barista · Thanks for visiting! Would you mind leaving us a review?'
              : time >= 11.8 && time < 13.5
                ? 'You · Sure!'
                : ''}
          </div>
          <button
            aria-label={
              playing ? 'Pause' : time === duration ? 'Replay' : 'Play'
            }
            onClick={() => {
              if (time === duration) seek(0);
              setStatus(playing ? 'paused' : 'playing');
            }}
          >
            {playing ? <Pause /> : time === duration ? <RotateCcw /> : <Play />}
          </button>
          <input
            type="range"
            aria-label="Experience timeline"
            min={0}
            max={duration}
            step={0.01}
            value={time}
            onChange={(e) => seek(e.target.valueAsNumber)}
          />
          <span>0:{String(Math.floor(time)).padStart(2, '0')}</span>
        </footer>
      )}
    </dialog>
  );
}
