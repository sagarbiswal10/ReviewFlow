import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  ChevronRight,
  Mic,
  Sparkles,
  Star,
} from 'lucide-react';
import { draftReview, questions, transcript } from './reviewStory';

type Screen =
  | 'choose'
  | 'voice'
  | 'questions'
  | 'draft'
  | 'edit'
  | 'copied'
  | 'profile'
  | 'rate'
  | 'submitted'
  | 'skipped';
// RMS envelope of date.mp3, sampled at 20 Hz for silent playback too.
const waveform =
  '000000000996389775556447996314430262002310000000000921188776225631099811452000000151389995447633143113474511442145457358786202432274444111567753210000000000057997518961033469864124110000000000000';
const times = [
  0.43, 0.58, 0.96, 1.44, 1.72, 2.52, 2.72, 3, 3.22, 4, 4.18, 4.8, 5, 5.65, 5.8,
  5.96, 6.34, 6.53, 6.96, 7.81, 8, 8.17, 8.25, 8.57, 8.88,
];
type Narration = (canvas: HTMLCanvasElement | null, level: number) => void;
function Voice({
  muted,
  active,
  done,
  narrate,
}: {
  muted: boolean;
  active: boolean;
  done: () => void;
  narrate: Narration;
}) {
  const portrait = useRef<HTMLCanvasElement>(null);
  const sound = useRef<HTMLAudioElement>(null);
  const [seconds, setSeconds] = useState(0);
  const [blocked, setBlocked] = useState(false);
  useEffect(() => {
    const audio = sound.current!;
    if (!active) return;
    let frame = 0,
      disposed = false;
    let previous = -1;
    const draw = () => {
      if (Math.floor(audio.currentTime * 20) !== previous) {
        previous = Math.floor(audio.currentTime * 20);
        setSeconds(audio.currentTime);
        narrate(
          portrait.current,
          Number(waveform[Math.floor(audio.currentTime * 20)] || 0) / 9,
        );
      }
      if (!audio.ended) frame = requestAnimationFrame(draw);
    };
    audio.play().catch(() => {
      if (!disposed) setBlocked(true);
    });
    draw();
    return () => {
      disposed = true;
      narrate(null, 0);
      audio.pause();
      cancelAnimationFrame(frame);
    };
  }, [active, narrate]);
  return (
    <>
      <audio ref={sound} src="/cafe/date.mp3" muted={muted} onEnded={done} />
      <small>Voice review · Sample audio</small>
      <h2>Share Your Experience</h2>
      <canvas
        ref={portrait}
        width="640"
        height="320"
        className="rf-speaker"
        aria-label="Customer speaking at the table"
      />
      <div className="rf-wave">
        {Array.from({ length: 39 }, (_, i) => (
          <i
            key={i}
            style={{
              height:
                4 +
                6 * Number(waveform[Math.floor(seconds * 20) + i - 19] || 0),
            }}
          />
        ))}
      </div>
      <div aria-live="polite">
        {transcript
          .split(' ')
          .filter((_, i) => seconds >= times[i])
          .join(' ')}
      </div>
      {blocked && (
        <button
          onClick={() =>
            sound.current
              ?.play()
              .then(() => setBlocked(false))
              .catch(() => done())
          }
        >
          Play sample
        </button>
      )}
      <button className="rf-secondary" onClick={done}>
        Skip to review
      </button>
    </>
  );
}
export function ReviewPhone({
  muted,
  active,
  onContinue,
  narrate,
}: {
  muted: boolean;
  active: boolean;
  onContinue: () => void;
  narrate: Narration;
}) {
  const [screen, set] = useState<Screen>('choose');
  const [answers, answer] = useState<number[] | null>(null);
  const [draft, write] = useState('');
  const [edit, change] = useState('');
  const [alt, alternate] = useState(false);
  const [clipboard, copied] = useState(false);
  const [rating, rate] = useState(0);
  const [post, paste] = useState('');
  const [generating, generate] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!generating) return;
    const timer = setTimeout(() => generate(false), 1200);
    return () => clearTimeout(timer);
  }, [generating]);
  useEffect(() => {
    panel.current?.scrollTo(0, 0);
  }, [screen]);
  const make = (other = false) => {
    write(draftReview(answers, other));
    alternate(other);
    generate(true);
    set('draft');
  };
  const reset = () => {
    set('choose');
    answer(null);
    rate(0);
    paste('');
    generate(false);
  };
  const google = ['rate', 'profile', 'submitted', 'skipped'].includes(screen);
  return (
    <div className="rf-device" inert={!active}>
      <div
        ref={panel}
        className={'rf-screen ' + (google ? 'google' : '')}
        key={screen}
      >
        <div className="rf-bar">
          {screen !== 'choose' && (
            <button aria-label="Choose another method" onClick={reset}>
              <ArrowLeft size={17} />
            </button>
          )}
          {google ? (
            'Google · Demo'
          ) : (
            <>
              <img src="/reviewflow-logo.png" alt="" />
              ReviewFlow
            </>
          )}
          <span>9:41</span>
        </div>
        {screen === 'choose' && (
          <>
            <div className="rf-photo">
              <h2>Welcome to ReviewFlow Café!</h2>Thank you for visiting us
              today.
            </div>
            <small>Choose how to share</small>
            <button className="rf-choice" onClick={() => set('voice')}>
              <Mic />
              <b>Share Your Experience</b>
              <span>
                Speak naturally about your experience. We'll turn your words
                into a review.
              </span>
            </button>
            <button
              className="rf-choice"
              onClick={() => {
                answer([]);
                set('questions');
              }}
            >
              <Sparkles />
              <b>AI-Drafted Review</b>
              <span>
                Answer a few simple questions and get a personalized review
                instantly.
              </span>
            </button>
          </>
        )}
        {screen === 'voice' && (
          <Voice
            narrate={narrate}
            muted={muted}
            active={active}
            done={() => make()}
          />
        )}
        {screen === 'questions' && answers && (
          <>
            <small>
              AI-Drafted Review · {Math.min(4, answers.length + 1)} / 4
            </small>
            {answers.length < 4 ? (
              <>
                <h2>{questions[answers.length][0]}</h2>
                {questions[answers.length].slice(1).map((a, i) => (
                  <button
                    className="rf-choice"
                    key={a}
                    onClick={() => answer([...answers, i])}
                  >
                    {a}
                    <ChevronRight size={17} />
                  </button>
                ))}
              </>
            ) : (
              <>
                <h2>Your answers</h2>
                {answers.map((a, i) => (
                  <button
                    key={i}
                    className="rf-response"
                    onClick={() => answer(answers.slice(0, i))}
                  >
                    {questions[i][a + 1]} <span>Edit</span>
                  </button>
                ))}
                <button onClick={() => make()}>
                  Generate My Review <Sparkles size={16} />
                </button>
              </>
            )}
            {!!answers.length && (
              <button
                className="rf-secondary"
                onClick={() => answer(answers.slice(0, -1))}
              >
                Previous answer
              </button>
            )}
          </>
        )}
        {screen === 'draft' && (
          <>
            <small>{answers ? 'AI-Drafted Review' : 'Voice review'}</small>
            {generating ? (
              <h2 className="rf-generating">
                <Sparkles /> Drafting your review…
              </h2>
            ) : (
              <>
                <h2>Your review is ready!</h2>
                <div className="rf-draft">{draft}</div>
                <button
                  onClick={async () => {
                    let ok = false;
                    try {
                      await navigator.clipboard.writeText(draft);
                      ok = true;
                    } catch {
                      /* The in-demo buffer works without clipboard permission. */
                    }
                    copied(ok);
                    paste('');
                    rate(0);
                    set('copied');
                  }}
                >
                  Copy Review
                </button>
                <button
                  className="rf-secondary"
                  onClick={() => {
                    change(draft);
                    set('edit');
                  }}
                >
                  Edit Review
                </button>
                <button className="rf-secondary" onClick={() => make(!alt)}>
                  Regenerate Review
                </button>
              </>
            )}
          </>
        )}
        {screen === 'edit' && (
          <>
            <h2>Edit Review</h2>
            <textarea
              aria-label="Your review"
              value={edit}
              maxLength={700}
              onChange={(e) => change(e.target.value)}
            />
            <button
              disabled={!edit.trim()}
              onClick={() => {
                write(edit.trim());
                set('draft');
              }}
            >
              Save review
            </button>
            <button className="rf-secondary" onClick={() => set('draft')}>
              Cancel
            </button>
          </>
        )}
        {screen === 'copied' && (
          <>
            <Check className="rf-success" />
            <h2>
              {clipboard
                ? 'Review copied successfully!'
                : 'Copied inside this demo'}
            </h2>
            <div>Only you decide what to share.</div>
            <button onClick={() => set('profile')}>
              Open Google profile <ArrowUpRight size={16} />
            </button>
          </>
        )}
        {screen === 'profile' && (
          <>
            <div className="rf-photo">
              <h2>ReviewFlow Café</h2>Indiranagar · Bengaluru, India
            </div>
            <b>4.6 ★ · 128 reviews</b>
            <h2>Reviews</h2>
            <div>“The pastries and coffee were a lovely combination.”</div>
            <button onClick={() => set('rate')}>Write a review</button>
          </>
        )}
        {screen === 'rate' && (
          <>
            <h2>ReviewFlow Café</h2>How was your visit?
            <div className="rf-stars">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  aria-label={n + ' stars'}
                  aria-pressed={rating === n}
                  key={n}
                  onClick={() => rate(n)}
                >
                  <Star fill={rating >= n ? '#f4ad17' : 'none'} />
                </button>
              ))}
            </div>
            {!post && (
              <button className="rf-secondary" onClick={() => paste(draft)}>
                Paste review
              </button>
            )}
            <textarea
              aria-label="Google review"
              value={post}
              onChange={(e) => paste(e.target.value)}
            />
            <button
              disabled={!rating || !post.trim()}
              onClick={() => set('submitted')}
            >
              Submit demo review
            </button>
          </>
        )}
        {google && <small>Simulation only · Nothing is posted publicly</small>}
        {['profile', 'rate', 'copied'].includes(screen) && (
          <button className="rf-secondary" onClick={() => set('skipped')}>
            Continue without submitting
          </button>
        )}
        {(screen === 'submitted' || screen === 'skipped') && (
          <>
            <Check className="rf-success" />
            <h2>
              {screen === 'submitted'
                ? 'Demo review submitted'
                : 'Review kept private'}
            </h2>
            {screen === 'submitted' && (
              <>
                <b>{'★'.repeat(rating)}</b>
                <div>{post}</div>
              </>
            )}
            <button onClick={onContinue}>
              See the café over time <ChevronRight size={17} />
            </button>
          </>
        )}
      </div>
    </div>
  );
}
