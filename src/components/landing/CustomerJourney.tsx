import { CafeWalk } from './cafeWalk';
import { VisitControls, type VisitMode } from './VisitControls';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUpRight,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { soundtrack } from './JourneySound';
import { ReviewPhone } from './ReviewPhone';
import { CafeGrowth } from './CafeGrowth';
import './journey.css';

const chapters = [
  [
    0,
    4.7,
    '01   /   Bengaluru, India',
    'Every great experience deserves to be remembered.',
  ],
  [5, 7.3, '02   /   A table for two', 'An evening to remember.'],
  [
    7.5,
    10.5,
    '03   /   The bill arrives',
    'Would you mind leaving us a review?',
  ],
  [10.7, 11.78, '04   /   ReviewFlow', 'Scan to share your experience'],
  [19.2, 21.1, '06   /   Back at the café', 'Feedback finds its way home.'],
  [
    21.6,
    24,
    '07   /   Until next time',
    'Two happy guests. One shared memory.',
  ],
] as const;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const choice = 14,
  end = 27;
const stills = import.meta.glob<string>('./stills/*.jpg', {
  eager: true,
  query: '?url',
  import: 'default',
});
const frames = [
  [2, 'entry'],
  [5, 'room'],
  [7, 'table'],
  [8.7, 'service'],
  [10.3, 'waiter'],
  [11.6, 'bill'],
  [12.1, 'scan'],
  [13, 'voice'],
  [19.5, 'review'],
  [22, 'table'],
  [25, 'room'],
] as const;
function stillAt(t: number) {
  const shot = frames.find(([until]) => t < until)?.[1] ?? 'entry';
  return stills['./stills/' + shot + '.jpg'];
}

export function CustomerJourney(props: {
  onClose: () => void;
  onStart: () => void;
}) {
  const [attempt, setAttempt] = useState(0);
  return (
    <Journey key={attempt} {...props} retry={() => setAttempt((n) => n + 1)} />
  );
}

function Journey({
  retry,
  onClose,
  onStart,
}: {
  retry: () => void;
  onClose: () => void;
  onStart: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null),
    track = useRef<HTMLDivElement>(null),
    canvas = useRef<HTMLCanvasElement>(null);
  const narration = useRef<
    (canvas: HTMLCanvasElement | null, level: number) => void
  >(() => {});
  const audio = useRef<ReturnType<typeof soundtrack> | null>(null);
  const [status, ready] = useState<'loading' | 'slow' | 'ready' | 'lite'>(
    'loading',
  );
  const skip = useRef<() => void>(() => {});
  const [muted, mute] = useState(false);
  const [time, show] = useState(0);
  const [run, restart] = useState(0);
  const resume = useRef(false);
  const limit = useRef(choice);
  const [visit, setVisit] = useState<VisitMode>('entry');
  const change = useRef<(mode: VisitMode) => void>(() => {});
  const walk = useRef<CafeWalk | undefined>(undefined);
  const visiting = visit === 'guide' || visit === 'free';
  const active = time >= 13.92 && time < 14.4;
  function go(t: number) {
    const el = track.current!;
    el.scrollTo({
      top: el.clientHeight * t * 0.54,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'instant'
        : 'smooth',
    });
  }
  function extend() {
    limit.current = end;
    track.current!.style.setProperty('--length', String(end));
    track.current!.focus({ preventScroll: true });
    if (resume.current) change.current('play');
    else go(16);
  }
  useEffect(() => {
    const modal = dialog.current!,
      scroll = track.current!;
    modal.showModal();
    scroll.focus();
    const surface = canvas.current!;
    const sound = soundtrack(() => mute(true));
    audio.current = sound;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let speaker: HTMLCanvasElement | null = null,
      level = 0;
    narration.current = (canvas, value) => {
      speaker = canvas;
      level = value;
      wake();
    };
    let disposed = false,
      frame = 0,
      last = 0,
      position = 0,
      elapsed = 0;
    let view:
      | {
          render(
            t: number,
            elapsed: number,
            portrait: HTMLCanvasElement | null,
            voice: number,
            dialogue: number,
            walk?: CafeWalk,
          ): void;
          dispose(): void;
        }
      | undefined;
    let ambientMotion = true;
    let mode: VisitMode = 'entry';
    let walkable = false;
    function switchMode(next: VisitMode) {
      if (next === 'guide' || next === 'free') {
        resume.current = false;
        walk.current ??= new CafeWalk();
        walk.current.guide(next === 'guide');
      } else walk.current = undefined;
      mode = next;
      setVisit(next);
      wake();
    }
    change.current = switchMode;
    const interrupt = () => {
      if (mode === 'play') {
        resume.current = false;
        switchMode('scroll');
      }
    };
    function key(e: KeyboardEvent) {
      if (!walk.current) {
        if (
          [
            'ArrowUp',
            'ArrowDown',
            'PageDown',
            'PageUp',
            'Home',
            'End',
            'Space',
          ].includes(e.code)
        )
          interrupt();
        return;
      }
      if (
        ![
          'KeyW',
          'KeyA',
          'KeyS',
          'KeyD',
          'ArrowUp',
          'ArrowDown',
          'ArrowLeft',
          'ArrowRight',
        ].includes(e.code)
      )
        return;
      e.preventDefault();
      if (mode === 'guide') switchMode('free');
      walk.current.keys.add(e.code);
    }
    function release(e: KeyboardEvent) {
      walk.current?.keys.delete(e.code);
    }
    function clearKeys() {
      walk.current?.keys.clear();
    }
    let drag: { id: number; x: number; y: number } | undefined;
    function grab(e: PointerEvent) {
      interrupt();
      if (!walk.current) return;
      surface.setPointerCapture(e.pointerId);
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    }
    function look(e: PointerEvent) {
      if (!drag || drag.id !== e.pointerId || !walk.current) return;
      const dx = e.clientX - drag.x,
        dy = e.clientY - drag.y;
      if (!dx && !dy) return;
      if (mode === 'guide') switchMode('free');
      walk.current.look(dx * 0.005, dy * 0.004);
      drag.x = e.clientX;
      drag.y = e.clientY;
    }
    function ungrab() {
      drag = undefined;
    }
    const events = new AbortController();
    const opts = { signal: events.signal };
    surface.addEventListener('pointerdown', grab, opts);
    surface.addEventListener('pointermove', look, opts);
    surface.addEventListener('lostpointercapture', ungrab, opts);
    scroll.addEventListener('wheel', interrupt, { ...opts, passive: true });
    scroll.addEventListener('touchmove', interrupt, {
      ...opts,
      passive: true,
    });
    modal.addEventListener('keydown', key, opts);
    window.addEventListener('keyup', release, opts);
    window.addEventListener('blur', clearKeys, opts);
    function draw(now: number) {
      if (!view || disposed || document.hidden) return;
      const delta = last
        ? Math.min(
            mode === 'guide' || mode === 'play' ? 0.75 : 0.18,
            Math.max(0, (now - last) / 1000),
          )
        : 0;
      last = now;
      elapsed += delta;
      const target =
        limit.current *
        clamp(
          scroll.scrollTop /
            Math.max(1, scroll.scrollHeight - scroll.clientHeight),
        );
      if (mode === 'entry' && target > 0.02) switchMode('scroll');
      if (mode === 'scroll' && walkable && target === 0 && position < 0.05)
        switchMode('entry');
      if (walk.current) {
        // Substeps keep corners stable on devices with uneven frame times.
        for (let remaining = delta; remaining > 0; remaining -= 0.05)
          walk.current.advance(Math.min(0.05, remaining));
        position = walk.current.time;
        if (walk.current.settle > 0) position = 6.3;
        if (walk.current.settle === 1) {
          switchMode(reduced.matches ? 'scroll' : 'play');
          scroll.scrollTop = position * scroll.clientHeight * 0.54;
        }
      } else if (mode === 'play') {
        const stop =
          position < choice - 0.05 || limit.current === choice ? choice : end;
        const speed =
          stop === end
            ? 0.72
            : position < 6.3
              ? 0.85
              : position < 11.8
                ? 0.36
                : 0.2;
        position = Math.min(stop, position + delta * speed);
        scroll.scrollTop = position * scroll.clientHeight * 0.54;
        if (position >= stop) {
          resume.current = stop === choice;
          switchMode('scroll');
        }
      } else {
        const moving = Math.abs(target - position) > 0.003;
        position =
          reduced.matches || !moving
            ? target
            : position + (target - position) * (1 - Math.exp(-delta * 14));
      }
      const moving =
        walk.current || mode === 'play' || Math.abs(target - position) > 0.003;
      if (position < 0.05 && limit.current === end && target < 0.05) {
        limit.current = choice;
        scroll.style.removeProperty('--length');
        restart((v) => v + 1);
        if (walkable) switchMode('entry');
        resume.current = false;
      }
      show(Math.round(position * 100) / 100);
      const dialogue = sound.update(position);
      try {
        view.render(
          position,
          reduced.matches ? 0 : elapsed,
          speaker,
          level,
          dialogue,
          walk.current,
        );
      } catch (error) {
        console.warn('Café rendering interrupted', error);
        useStills();
      }
      const ambient =
        ambientMotion &&
        !reduced.matches &&
        (position < 13.92 || (position > 18.8 && position < 26.9));
      frame = moving || ambient ? requestAnimationFrame(draw) : 0;
    }
    function wake() {
      if (!frame && view && !document.hidden) {
        last = performance.now();
        frame = requestAnimationFrame(draw);
      }
    }
    function visibility() {
      if (document.hidden) {
        clearKeys();
        cancelAnimationFrame(frame);
        frame = 0;
        sound.pause();
      } else wake();
    }
    const request = new AbortController();
    const slowTimer = window.setTimeout(() => ready('slow'), 8000);
    function useStills() {
      if (disposed || request.signal.aborted) return;
      window.clearTimeout(slowTimer);
      request.abort();
      ambientMotion = false;
      view?.dispose();
      view = { render() {}, dispose() {} };
      walkable = false;
      switchMode('scroll');
      ready('lite');
      wake();
    }
    skip.current = useStills;
    surface.addEventListener('webglcontextlost', useStills);
    async function loadScene() {
      if (!surface.getContext('webgl2', { antialias: true, alpha: true })) {
        useStills();
        return;
      }
      const url =
        import.meta.env.VITE_CAFE_STORY_URL?.trim() ||
        import.meta.env.BUNDLED_CAFE_STORY;
      if (url) {
        try {
          const { createBusyCafe } = await import('./BusyCafeStory');
          if (request.signal.aborted) return;
          const scene = await createBusyCafe(
            canvas.current!,
            url,
            request.signal,
            end,
          );
          ambientMotion = false;
          return scene;
        } catch (error) {
          if (request.signal.aborted) return;
          console.warn(
            'Could not load café story, using the built-in café.',
            error,
          );
        }
      }
      const { createCafe } = await import('./CafeScene');
      if (!request.signal.aborted) return createCafe(surface);
    }
    loadScene()
      .then((scene) => {
        if (!scene) return;
        if (request.signal.aborted) {
          scene.dispose();
          return;
        }
        window.clearTimeout(slowTimer);
        walkable = 'walkable' in scene && !!scene.walkable;
        if (!walkable) switchMode('scroll');
        view = scene;
        ready('ready');
        wake();
      })
      .catch((e) => {
        if (!request.signal.aborted) {
          console.warn(
            'Café 3D unavailable, using the illustrated walkthrough.',
            e,
          );
          useStills();
        }
      });
    scroll.addEventListener('scroll', wake, { passive: true });
    window.addEventListener('resize', wake);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      disposed = true;
      events.abort();
      walk.current = undefined;
      surface.removeEventListener('webglcontextlost', useStills);
      window.clearTimeout(slowTimer);
      request.abort();
      narration.current = () => {};
      cancelAnimationFrame(frame);
      sound.pause();
      view?.dispose();
      modal.close();
      scroll.removeEventListener('scroll', wake);
      window.removeEventListener('resize', wake);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, []);
  const chapter = chapters.find(([a, b]) => time >= a && time <= b);
  const finish = clamp((time - 25.6) / 1.2);
  const phone = clamp((time - 13.57) / 0.35) * clamp((14.85 - time) / 0.45);
  const growth = clamp((time - 14.55) / 0.85) * clamp((19.3 - time) / 0.76);
  return (
    <dialog
      className="cj"
      ref={dialog}
      onCancel={onClose}
      aria-label="ReviewFlow café experience"
    >
      <div
        ref={track}
        className="cj-scroll"
        tabIndex={0}
        aria-label="Scroll through ReviewFlow Café"
      >
        <div
          className="cj-stage"
          data-mode={status}
          data-visit={visit}
          style={
            status === 'lite'
              ? { backgroundImage: 'url(' + stillAt(time) + ')' }
              : undefined
          }
        >
          <canvas
            ref={canvas}
            aria-label="A date at ReviewFlow Café, from dinner to a personal review"
          />
          {status === 'loading' || status === 'slow' ? (
            <p role="status">
              Opening ReviewFlow Café…
              {status === 'slow' && (
                <button onClick={() => skip.current()}>
                  Continue without 3D
                </button>
              )}
            </p>
          ) : (
            <>
              {(visit === 'entry' ||
                visiting ||
                (time > 0.5 && time < 13.5) ||
                (time > 14.9 && time < 25.6)) && (
                <VisitControls
                  mode={visit}
                  change={change.current}
                  walk={walk.current}
                />
              )}
              {!visiting && visit !== 'entry' && chapter && (
                <div
                  className="rf-chapter"
                  style={{
                    opacity: Math.min(
                      chapter[0] === 0 ? 1 : clamp((time - chapter[0]) * 3),
                      clamp((chapter[1] - time) * 3),
                    ),
                  }}
                >
                  <small>{chapter[2]}</small>
                  <h2>{chapter[3]}</h2>
                </div>
              )}
              <div
                className="rf-layer"
                style={{
                  opacity: phone,
                  visibility: phone ? 'visible' : 'hidden',
                  pointerEvents: active ? 'auto' : 'none',
                  transform: 'scale(' + (0.84 + 0.16 * phone) + ')',
                }}
              >
                <ReviewPhone
                  narrate={narration.current}
                  key={run}
                  muted={muted}
                  active={active}
                  onContinue={extend}
                />
              </div>
              {growth > 0 && (
                <div
                  className="rf-layer rf-data"
                  style={{
                    opacity: growth,
                    transform: 'scale(' + (0.76 + 0.24 * growth) + ')',
                  }}
                >
                  <CafeGrowth progress={clamp((time - 15.4) / 3)} />
                </div>
              )}
              {finish > 0 && (
                <div
                  className="rf-end"
                  inert={finish < 0.8}
                  style={{ opacity: finish }}
                >
                  <img src="/reviewflow-logo.png" alt="" />
                  <small>REVIEWFLOW</small>
                  <h2>Every Happy Customer Has a Story. Let Them Share It.</h2>
                  <div>Turn Customer Experiences Into Meaningful Reviews.</div>
                  <button onClick={onStart}>
                    Make Every Customer Experience Count.{' '}
                    <ArrowUpRight size={18} />
                  </button>
                  <button onClick={() => go(0)}>
                    <RotateCcw size={15} /> Replay
                  </button>
                </div>
              )}
              {time < 0.5 && visit === 'scroll' && (
                <button className="cj-hint" onClick={() => go(3)}>
                  Scroll to enter <ArrowDown size={16} />
                </button>
              )}
              <div
                className="rf-progress"
                style={{ transform: 'scaleX(' + time / end + ')' }}
              />
            </>
          )}
          <header>
            <img src="/reviewflow-logo.png" alt="" /> ReviewFlow
            <span />
            {status === 'lite' && time < 0.5 && (
              <button className="cj-retry" onClick={retry}>
                Retry 3D
              </button>
            )}
            <button
              aria-label={muted ? 'Enable sound' : 'Mute sound'}
              onClick={() => {
                audio.current?.mute(!muted);
                mute(!muted);
              }}
            >
              {muted ? <VolumeX /> : <Volume2 />}
            </button>
            <button aria-label="Close experience" onClick={onClose}>
              <X />
            </button>
          </header>
        </div>
      </div>
    </dialog>
  );
}
