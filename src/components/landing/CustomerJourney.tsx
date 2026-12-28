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
import { CafeScene, Sign } from './CafeScene';
import { JourneySound } from './JourneySound';
import './journey.css';

const steps = [
  'Step inside',
  'At the counter',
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

function Phone({ step }: { step: number }) {
  return (
    <div className={`cj-phone cj-step-${step}`}>
      <div className="cj-hand" />
      <div className="cj-screen">
        <div className="cj-status">
          9:41 <span>▴▴▴　▰</span>
        </div>
        {step < 3 ? (
          <div className="cj-scan">
            <Sign />
            <i />
          </div>
        ) : (
          <div key={step} className="cj-content">
            {step < 5 ? (
              <>
                <b className="cj-brand">
                  <img src="/reviewflow-logo.png" alt="" /> ReviewFlow
                </b>
                <h3>Pick your review</h3>
                <small>ReviewFlow Café</small>
                <p className="cj-picked">
                  <Check size="1.2em" />
                  {review}
                </p>
                <p>Great coffee and a lovely spot for breakfast.</p>
                <strong>
                  {step === 3 ? (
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
                {step === 6 && (
                  <div className="cj-cover">
                    <Coffee size="3em" />
                  </div>
                )}
                <h3>ReviewFlow Café</h3>
                {step === 6 ? (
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
      const walk = ease((p - 0.25) / 0.48);
      const lift = ease((p - 1.18) / 0.82);
      const close = ease((p - 2.12) / 0.65);
      const style = modal.style;
      style.setProperty('--walk', String(walk));
      style.setProperty('--approach', String(ease(p / 0.85)));
      style.setProperty('--lift', String(lift));
      style.setProperty('--close', String(close));
      style.setProperty('--progress', clamp(p / 6) * 100 + '%');
      setStep(Math.min(6, Math.round(p)));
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
          <CafeScene step={step} />
          <Phone step={step} />
        </div>
      </div>
      <header>
        <span className="cj-brand">
          <img src="/reviewflow-logo.png" alt="" />
          ReviewFlow
        </span>
        <JourneySound step={step} />
        <button aria-label="Close experience" onClick={onClose}>
          <X />
        </button>
      </header>
      <footer>
        <div aria-live="polite">
          <small>
            0{step + 1} / 07　{step === 0 && 'SCROLL TO EXPLORE'}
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
          aria-label={step === 6 ? 'Replay' : 'Next scene'}
          onClick={() => go((step + 1) % 7)}
        >
          {step === 6 ? <RotateCcw /> : <ArrowDown />}
        </button>
      </footer>
    </dialog>
  );
}
