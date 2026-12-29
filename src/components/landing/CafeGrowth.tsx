import { MapPin, Phone, Search, Star } from 'lucide-react';
const months = [128, 134, 139, 148, 162, 178];
const feedback = [
  'A quiet corner for two.',
  'Loved the fresh croissants.',
  'The team made us feel at home.',
];
export function CafeGrowth({ progress }: { progress: number }) {
  const month = Math.min(5, Math.floor(progress * 6));
  const number = (a: number, b: number) => Math.round(a + (b - a) * progress);
  return (
    <div
      className="rf-growth"
      style={{
        transform:
          'perspective(1100px) rotateY(' + (12 - progress * 18) + 'deg)',
      }}
    >
      <div className="rf-result">
        <Search size={17} /> Cafés near Indiranagar
      </div>
      <div className="rf-business">
        <img src="/cafe/street.webp" alt="" />
        <div>
          <b>ReviewFlow Café</b>
          <br />
          4.6 <Star size={14} fill="#fac24e" color="#fac24e" /> ·{' '}
          {months[month]} reviews
        </div>
      </div>
      <div className="rf-metrics">
        <span>
          Profile interactions<b>{number(283, 486)}</b>
        </span>
        <span>
          <MapPin size={15} /> Directions<b>{number(86, 134)}</b>
        </span>
        <span>
          <Phone size={15} /> Calls<b>{number(34, 59)}</b>
        </span>
      </div>
      <svg
        viewBox="0 0 360 88"
        role="img"
        aria-label="Illustrative trend in local searches"
      >
        <defs>
          <linearGradient id="rf-fill" x2="0" y2="1">
            <stop stopColor="#a769ff" stopOpacity=".6" />
            <stop offset="1" stopColor="#a769ff" stopOpacity="0" />
          </linearGradient>
        </defs>
        <g style={{ clipPath: 'inset(0 ' + (90 - 90 * progress) + '% 0 0)' }}>
          <path
            fill="url(#rf-fill)"
            d="M0 74 L36 58 61 66 115 40 163 55 224 21 271 37 322 10 360 5 V88H0Z"
          />
          <path
            d="M0 74 L36 58 61 66 115 40 163 55 224 21 271 37 322 10 360 5"
            fill="none"
            stroke="#c2a1ff"
            strokeWidth="3"
          />
        </g>
      </svg>
      <div className="rf-legend">
        Local searches · {number(841, 1382)}
        <span>Month {month + 1} / 6</span>
      </div>
      <blockquote key={month}>“{feedback[Math.floor(month / 2)]}”</blockquote>
      <small>Illustrative data · Discovery and growth vary over time.</small>
    </div>
  );
}
