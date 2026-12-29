import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { reducedMotion } from '../motion';

const colors = ['#dc2626', '#f97316', '#eab308', '#22c55e', '#0ea5e9', '#a855f7'];
const length = 2600;

export function Confetti({ wait }: { wait: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const pieces = Array.from({ length: 140 }, () => ({
      x: Math.random() * canvas.width,
      y: -20 - Math.random() * canvas.height * 0.5,
      vx: (Math.random() - 0.5) * 120,
      vy: 220 + Math.random() * 260,
      spin: Math.random() * 10 - 5,
      size: 6 + Math.random() * 6,
      color: colors[Math.floor(Math.random() * colors.length)],
    }));
    let frame = 0;
    let begin = 0;

    const draw = (now: number) => {
      begin ||= now;
      const time = (now - begin) / 1000;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (now - begin > length) return;
      ctx.globalAlpha = Math.min(1, (length - (now - begin)) / 600);
      for (const p of pieces) {
        ctx.save();
        ctx.translate(p.x + p.vx * time, p.y + p.vy * time);
        ctx.rotate(p.spin * time);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx.restore();
      }
      frame = requestAnimationFrame(draw);
    };

    const timer = setTimeout(() => {
      frame = requestAnimationFrame(draw);
    }, wait);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
  }, []);

  if (reducedMotion()) return null;
  return createPortal(<canvas ref={canvasRef} className="confetti" aria-hidden="true" />, document.body);
}
