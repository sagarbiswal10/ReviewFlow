import { useEffect, useRef, useState } from 'react';
import { ArrowDown, Volume2, VolumeX, X } from 'lucide-react';
import { soundtrack } from './JourneySound';
import './journey.css';

// Scroll position drives the camera and phone. The dialogue runs on its
// own clock so stopping or reversing a scroll never scrubs a spoken word.
const pathLength = 26.5;
export function CustomerJourney({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(
    'loading',
  );
  const [muted, setMuted] = useState(false);
  const [caption, setCaption] = useState('');
  const [hint, setHint] = useState('Scroll to enter');
  const sound = useRef<ReturnType<typeof soundtrack> | null>(null);
  useEffect(() => {
    const modal = dialog.current!,
      scroll = track.current!;
    modal.showModal();
    scroll.focus();
    const audio = soundtrack(() => setMuted(true));
    sound.current = audio;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let disposed = false,
      frame = 0;
    let view:
      Awaited<ReturnType<typeof import('./CafeScene').createCafe>> | undefined;
    let position = 0,
      elapsed = 0,
      last = 0,
      spoken = false,
      start = -Infinity;
    function draw(now: number) {
      if (!view || disposed || document.hidden) return;
      const delta = last ? Math.min(0.12, (now - last) / 1000) : 0;
      last = now;
      elapsed += delta;
      const target =
        pathLength *
        Math.min(
          1,
          Math.max(
            0,
            scroll.scrollTop /
              Math.max(1, scroll.scrollHeight - scroll.clientHeight),
          ),
        );
      const moving = Math.abs(target - position) > 0.002;
      position =
        reduced.matches || !moving
          ? target
          : position + (target - position) * (1 - Math.exp(-delta * 12));
      if (position < 4.8) {
        spoken = false;
        start = -Infinity;
      }
      if (!spoken && position >= 7.3 && position < 13) {
        spoken = true;
        start = now;
      }
      const speech = (now - start) / 1000;
      const talking = speech < 5.2;
      const message =
        speech < 3.7
          ? 'Barista · Thanks for visiting! Would you mind leaving us a review?'
          : talking
            ? 'You · Sure!'
            : '';
      setCaption(message);
      setHint(
        position < 0.32
          ? 'Scroll to enter'
          : position > 25
            ? 'Back to the entrance'
            : '',
      );
      audio.update(position, speech);
      view.render(position, reduced.matches ? 0 : elapsed, speech);
      // Hold the last image when there's no visible motion.
      if (moving || talking || (!reduced.matches && position < 16))
        frame = requestAnimationFrame(draw);
      else frame = 0;
    }
    function wake() {
      if (!frame && !document.hidden && view) {
        last = performance.now();
        frame = requestAnimationFrame(draw);
      }
    }
    function visibility() {
      if (document.hidden) {
        cancelAnimationFrame(frame);
        frame = 0;
        audio.pause();
        start = -Infinity;
      } else wake();
    }
    import('./CafeScene')
      .then(async ({ createCafe }) => {
        if (disposed) return;
        view = await createCafe(canvas.current!);
        if (disposed) {
          view.dispose();
          return;
        }
        setStatus('ready');
        wake();
      })
      .catch((err) => {
        if (!disposed) {
          console.error(err);
          setStatus('error');
        }
      });
    scroll.addEventListener('scroll', wake, { passive: true });
    window.addEventListener('resize', wake);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      scroll.removeEventListener('scroll', wake);
      window.removeEventListener('resize', wake);
      document.removeEventListener('visibilitychange', visibility);
      audio.pause();
      view?.dispose();
      modal.close();
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      className="cj"
      data-lenis-prevent
      onCancel={onClose}
      aria-label="ReviewFlow café experience"
    >
      <div
        ref={track}
        className="cj-scroll"
        tabIndex={0}
        aria-label="Scroll through ReviewFlow Café"
      >
        <div className="cj-stage">
          <canvas
            ref={canvas}
            aria-label="First-person café review demonstration"
          />
          {status !== 'ready' && (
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
              onClick={() => {
                sound.current?.mute(!muted);
                setMuted(!muted);
              }}
            >
              {muted ? <VolumeX /> : <Volume2 />}
            </button>
            <button aria-label="Close experience" onClick={onClose}>
              <X />
            </button>
          </header>
          <footer>
            <div role="status">{caption}</div>
            {status === 'ready' && hint && (
              <button
                className="cj-hint"
                data-return={hint.startsWith('Back')}
                onClick={() => {
                  const el = track.current!;
                  el.scrollTo({
                    top: el.scrollTop > el.clientHeight ? 0 : el.clientHeight,
                    behavior: matchMedia('(prefers-reduced-motion: reduce)')
                      .matches
                      ? 'instant'
                      : 'smooth',
                  });
                }}
              >
                {hint}
                <ArrowDown size={17} />
              </button>
            )}
          </footer>
        </div>
      </div>
    </dialog>
  );
}
