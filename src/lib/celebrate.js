import { useEffect, useRef } from 'react';

// Small celebration: a burst of confetti on a throwaway canvas plus a short haptic buzz.
// No dependencies; skipped entirely when the user prefers reduced motion.
const COLORS = ['#c4f03b', '#34d399', '#fbbf24', '#38bdf8', '#f472b6', '#a78bfa'];

const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function buzz(pattern = 12) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* unsupported */
  }
}

/** big: a full burst from the bottom edge; otherwise a small pop near (x, y) in viewport pixels. */
export function celebrate({ big = false, x, y } = {}) {
  buzz(big ? [16, 60, 24] : 12);
  if (reduced() || typeof document === 'undefined') return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = innerWidth;
  const H = innerHeight;
  const c = document.createElement('canvas');
  c.width = W * dpr;
  c.height = H * dpr;
  c.setAttribute('aria-hidden', 'true');
  Object.assign(c.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '80' });
  document.body.appendChild(c);
  const ctx = c.getContext('2d');
  ctx.scale(dpr, dpr);

  const n = big ? 140 : 36;
  const ox = x ?? W / 2;
  const oy = y ?? (big ? H + 10 : H / 2);
  const parts = Array.from({ length: n }, () => {
    const a = big ? -Math.PI / 2 + (Math.random() - 0.5) * 1.3 : Math.random() * Math.PI * 2;
    const v = big ? 11 + Math.random() * 9 : 3 + Math.random() * 5;
    return {
      x: big ? W * (0.2 + Math.random() * 0.6) : ox,
      y: oy,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - (big ? 0 : 2),
      r: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.3,
      w: 5 + Math.random() * 5,
      h: 8 + Math.random() * 6,
      color: COLORS[(Math.random() * COLORS.length) | 0],
      round: Math.random() < 0.3,
    };
  });

  const start = performance.now();
  const life = big ? 2400 : 1100;
  const frame = (t) => {
    const k = (t - start) / life;
    ctx.clearRect(0, 0, W, H);
    for (const p of parts) {
      p.vy += big ? 0.32 : 0.22;
      p.vx *= 0.985;
      p.vy *= 0.985;
      p.x += p.vx;
      p.y += p.vy;
      p.r += p.vr;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - k * k);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.r);
      ctx.fillStyle = p.color;
      if (p.round) {
        ctx.beginPath();
        ctx.arc(0, 0, p.w / 2, 0, Math.PI * 2);
        ctx.fill();
      } else ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.r * 2)) + 2);
      ctx.restore();
    }
    if (k < 1) requestAnimationFrame(frame);
    else c.remove();
  };
  requestAnimationFrame(frame);
}

/** Celebrate when an id newly joins `doneIds` (not on first render). */
export function useCompletionCheer(doneIds) {
  const prev = useRef(null);
  const key = doneIds.join('|');
  useEffect(() => {
    const now = new Set(doneIds);
    if (prev.current && [...now].some((id) => !prev.current.has(id))) celebrate();
    prev.current = now;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}
