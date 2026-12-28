import { useEffect, useRef } from 'react';

export function Sign() {
  return (
    <div className="cj-sign" aria-hidden="true">
      <div>
        <img src="/reviewflow-logo.png" alt="" />
        ReviewFlow
      </div>
      <img src="/cafe/code.svg" alt="" />
      Scan to review
    </div>
  );
}

function Rain() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d');
    if (!ctx || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const drops = Array.from({ length: 340 }, () => ({
      x: Math.random(),
      y: Math.random(),
      depth: 0.35 + Math.random() * 0.65,
    }));
    let frame = 0;
    let last = performance.now();
    function paint(now: number) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (
        canvas.width !== canvas.clientWidth ||
        canvas.height !== canvas.clientHeight
      ) {
        canvas.width = canvas.clientWidth;
        canvas.height = canvas.clientHeight;
      }
      const { width, height } = canvas;
      ctx!.clearRect(0, 0, width, height);
      ctx!.strokeStyle = '#e8d6ff';
      for (const d of drops) {
        d.y += dt * d.depth * 1.55;
        if (d.y > 1.05) {
          d.y = -0.05;
          d.x = Math.random();
        }
        const x = d.x * (width + 60) - d.y * 60;
        const y = d.y * height;
        ctx!.globalAlpha = 0.26 * d.depth;
        ctx!.beginPath();
        ctx!.moveTo(x, y);
        ctx!.lineTo(x - 2 * d.depth, y + height * 0.034 * d.depth);
        ctx!.stroke();
      }
      frame = requestAnimationFrame(paint);
    }
    frame = requestAnimationFrame(paint);
    return () => cancelAnimationFrame(frame);
  }, []);
  return <canvas ref={ref} />;
}

export function CafeScene({ step }: { step: number }) {
  return (
    <>
      <div className="cj-interior">
        <Sign />
      </div>
      {step < 2 && (
        <div className="cj-street" aria-hidden="true">
          <div className="cj-fascia">
            <img src="/reviewflow-logo.png" alt="" />
            <b>ReviewFlow Café</b>
          </div>
          {step === 0 && <Rain />}
        </div>
      )}
      {step === 1 && (
        <div className="cj-caption" role="status">
          “Thanks for visiting! Would you mind leaving us a review?”
        </div>
      )}
    </>
  );
}
