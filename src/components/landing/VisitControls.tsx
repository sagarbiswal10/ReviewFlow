import {
  ArrowUp,
  ArrowDown,
  RotateCcw,
  RotateCw,
  Footprints,
  Navigation,
  Play,
  Pause,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { CafeWalk } from './cafeWalk';

export type VisitMode = 'entry' | 'guide' | 'free' | 'play' | 'scroll';
export function VisitControls({
  mode,
  change,
  walk,
}: {
  mode: VisitMode;
  change: (m: VisitMode) => void;
  walk?: CafeWalk;
}) {
  const [arrived, setArrived] = useState(false);
  const arrow = useRef<HTMLSpanElement>(null),
    label = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!walk) return;
    let frame = 0;
    function update() {
      if (!walk || !arrow.current || !label.current) return;
      const angle = walk.bearing;
      const near = walk.remaining < 0.7;
      setArrived(near);
      arrow.current.style.transform = 'rotate(' + angle + 'rad)';
      const direction =
        walk.remaining < 0.7
          ? 'The story starts here'
          : Math.abs(angle) > 2.5
            ? 'Turn around'
            : Math.abs(angle) > 0.5
              ? angle > 0
                ? 'Turn right'
                : 'Turn left'
              : walk.z > 9
                ? 'Enter the café'
                : 'Straight ahead';
      const message = near
        ? direction
        : direction + ' · ' + Math.ceil(walk.remaining) + ' m';
      if (label.current.textContent !== message)
        label.current.textContent = message;
      frame = requestAnimationFrame(update);
    }
    update();
    return () => cancelAnimationFrame(frame);
  }, [walk, mode]);
  if (mode === 'entry')
    return (
      <div className="visit-intro">
        <small>ReviewFlow Café · Bengaluru</small>
        <h2>Step inside</h2>
        <p>
          Follow the guide to a table for two, or walk around at your own pace.
        </p>
        <div>
          <button className="visit-primary" onClick={() => change('guide')}>
            <Footprints size={19} />
            Start
          </button>
          <button onClick={() => change('free')}>Explore freely</button>
        </div>
      </div>
    );
  if (mode === 'play' || mode === 'scroll')
    return (
      <button
        className="visit-play"
        onClick={() => change(mode === 'play' ? 'scroll' : 'play')}
      >
        {mode === 'play' ? <Pause size={15} /> : <Play size={15} />}{' '}
        {mode === 'play' ? 'Pause' : 'Play story'}
      </button>
    );
  return (
    <>
      <div className="visit-direction">
        <span ref={arrow}>
          <ArrowUp size={22} />
        </span>
        <div>
          Table for two
          <span ref={label} />
        </div>
      </div>
      <div className="visit-bar">
        {mode === 'free' && (
          <div className="visit-pad">
            {(
              [
                ['ArrowLeft', 'Turn left', RotateCcw],
                ['ArrowUp', 'Walk forward', ArrowUp],
                ['ArrowDown', 'Walk back', ArrowDown],
                ['ArrowRight', 'Turn right', RotateCw],
              ] as const
            ).map(([key, name, Icon]) => (
              <button
                key={key}
                aria-label={name}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  walk?.keys.add(key);
                  walk?.advance(0.09);
                }}
                onClick={(e) => {
                  if (e.detail === 0 && walk) {
                    walk.keys.add(key);
                    walk.advance(0.12);
                    walk.keys.delete(key);
                  }
                }}
                onLostPointerCapture={() => walk?.keys.delete(key)}
              >
                <Icon size={18} />
              </button>
            ))}
          </div>
        )}
        <div className="visit-actions">
          <span>
            {mode === 'guide'
              ? 'Walking to the table'
              : 'Drag to look · WASD or hold arrows to walk'}
          </span>
          <button
            className="visit-primary"
            onClick={() => change(mode === 'free' ? 'guide' : 'free')}
          >
            <Navigation size={16} />
            {mode === 'free'
              ? arrived
                ? 'Start story'
                : 'Guide me'
              : 'Explore freely'}
          </button>
        </div>
      </div>
    </>
  );
}
