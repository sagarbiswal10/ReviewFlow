import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Coffee,
  Copy,
  RotateCcw,
  X,
} from 'lucide-react';
import './journey.css';

const steps = [
  'Step inside',
  'Scan the code',
  'Choose a review',
  'Copy your words',
  'Paste into Google',
  'See it on the profile',
];
const review =
  'Loved the flat white and the warm almond croissant. Such a friendly team!';
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const ease = (n: number) => clamp(n) ** 2 * (3 - 2 * clamp(n));

function Cafe() {
  return (
    <div className="cj-world" aria-hidden="true">
      <div className="cj-floor" />
      <div className="cj-wall">
        <div className="cj-menu">
          ESPRESSO　 3　 /　 FLAT WHITE　 4　 /　 POUR OVER　 5
        </div>
        <div className="cj-shelf">
          {Array.from({ length: 19 }, (_, i) => (
            <i key={i} style={{ height: 6 + (i % 3) + 'em' }} />
          ))}
        </div>
        <div className="cj-machine">MONO</div>
      </div>
      {[-125, -73, -22].map((z, i) => (
        <div
          key={z}
          className="cj-lights"
          style={{
            transform: `perspective(85em) translateZ(calc((${z} + var(--travel))*1em))`,
          }}
        >
          <i />
          <i />
          {i === 0 && <i />}
        </div>
      ))}
      <div className="cj-bar">
        <div className="cj-sign">
          MONO
          <svg viewBox="0 0 21 21">
            {Array.from({ length: 441 }, (_, i) => {
              const x = i % 21,
                y = Math.floor(i / 21);
              const a = x >= 14 ? x - 14 : x,
                b = y >= 14 ? y - 14 : y;
              const edge = Math.min(a, b, 6 - a, 6 - b);
              const finder = edge >= 0 && (x < 7 || y < 7);
              return (
                (finder ? edge !== 1 : Math.sin(i * i) > 0) && (
                  <rect key={i} x={x} y={y} width="1" height="1" />
                )
              );
            })}
          </svg>
          HOW WAS IT?
        </div>
        <div className="cj-cup">✳</div>
      </div>
      <div className="cj-front">
        <div className="cj-name">
          MONO <Coffee size="0.78em" /> COFFEE
        </div>
        <div className="cj-door">
          <span>OPEN</span>
        </div>
      </div>
    </div>
  );
}

function Phone({ step }: { step: number }) {
  return (
    <div className={`cj-phone cj-step-${step}`}>
      <div className="cj-hand" />
      <div className="cj-screen">
        <div className="cj-status">
          9:41 <span>▴▴▴　▰</span>
        </div>
        {step < 2 ? (
          <div className="cj-scan">
            <i />
          </div>
        ) : (
          <div key={step} className="cj-content">
            {step < 4 ? (
              <>
                <b className="cj-brand">✳ ReviewFlow</b>
                <h3>Pick your review</h3>
                <small>Mono Coffee</small>
                <p className="cj-picked">
                  <Check size="1.2em" />
                  {review}
                </p>
                <p>Great coffee and a lovely spot for breakfast.</p>
                <strong>
                  {step === 2 ? (
                    <>
                      <Copy size="1em" /> Copy review
                    </>
                  ) : (
                    <>
                      <Check size="1em" /> Copied!
                    </>
                  )}
                </strong>
              </>
            ) : (
              <>
                <b style={{ color: '#1967d2' }}>Google</b>
                {step === 5 && (
                  <div className="cj-cover">
                    <Coffee size="3em" />
                  </div>
                )}
                <h3>Mono Coffee</h3>
                {step === 5 ? (
                  <>
                    <small>
                      4.9　<span>★★★★★</span>　(128)
                    </small>
                    <div>Coffee shop · Open now</div>
                    <hr />
                    <b>Reviews</b>
                    <p>
                      <b>You · Just now</b>
                      <br />
                      <span>★★★★★</span>
                      <br />
                      {review}
                    </p>
                  </>
                ) : (
                  <>
                    <small>Posting publicly</small>
                    <div className="cj-stars">★★★★★</div>
                    <p className="cj-paste">{review}</p>
                    <strong>Post</strong>
                  </>
                )}
              </>
            )}
          </div>
        )}
      </div>
      <div className="cj-thumb" />
    </div>
  );
}

export function CustomerJourney({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);

  useEffect(() => {
    const modal = dialog.current!;
    const track = scroll.current!;
    modal.showModal();
    track.focus();
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let position = 0;
    function draw() {
      const target = track.scrollTop / track.clientHeight;
      position =
        reduced.matches || Math.abs(target - position) < 0.001
          ? target
          : position + (target - position) * 0.15;
      const p = reduced.matches ? Math.round(position) : position;
      const walk = ease(p / 0.92);
      const lift = ease((p - 0.56) / 0.44);
      const close = ease((p - 1.12) / 0.65);
      const style = modal.style;
      style.setProperty('--walk', String(walk));
      style.setProperty('--door', String(ease(p / 0.45)));
      style.setProperty('--lift', String(lift));
      style.setProperty('--close', String(close));
      style.setProperty('--progress', clamp(p / 5) * 100 + '%');
      setStep(p < 0.65 ? 0 : p < 1.55 ? 1 : Math.min(5, Math.round(p)));
      frame = position === target ? 0 : requestAnimationFrame(draw);
    }
    const update = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };
    track.addEventListener('scroll', update);
    window.addEventListener('resize', update);
    draw();
    return () => {
      cancelAnimationFrame(frame);
      track.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      modal.close();
    };
  }, []);

  function go(index: number) {
    const track = scroll.current!;
    track.scrollTop = index * track.clientHeight;
  }

  return (
    <dialog
      ref={dialog}
      className="cj"
      aria-label="ReviewFlow customer experience"
      onCancel={onClose}
      data-lenis-prevent
    >
      <div
        ref={scroll}
        tabIndex={0}
        className="cj-scroll"
        aria-label="Scroll through the customer journey"
      >
        <div className="cj-stage">
          <Cafe />
          <Phone step={step} />
        </div>
      </div>
      <header>
        <span>ReviewFlow　/　Demo</span>
        <button aria-label="Close experience" onClick={onClose}>
          <X />
        </button>
      </header>
      <footer>
        <div aria-live="polite">
          <small>
            0{step + 1} / 06　{step === 0 && 'SCROLL TO EXPLORE'}
          </small>
          <h2>{steps[step]}</h2>
        </div>
        <button
          disabled={!step}
          aria-label="Previous scene"
          onClick={() => go(step - 1)}
        >
          <ArrowUp />
        </button>
        <button
          aria-label={step === 5 ? 'Replay' : 'Next scene'}
          onClick={() => go((step + 1) % 6)}
        >
          {step === 5 ? <RotateCcw /> : <ArrowDown />}
        </button>
      </footer>
    </dialog>
  );
}
