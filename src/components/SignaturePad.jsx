import { useEffect, useRef, useState } from 'react';
import { Eraser } from 'lucide-react';

/** Finger/stylus signature capture. Calls onChange(dataUrl | null). */
export default function SignaturePad({ onChange, height = 180 }) {
  const canvas = useRef(null);
  const drawing = useRef(false);
  const [empty, setEmpty] = useState(true);

  useEffect(() => {
    const c = canvas.current;
    const ratio = window.devicePixelRatio || 1;
    c.width = c.offsetWidth * ratio;
    c.height = height * ratio;
    const ctx = c.getContext('2d');
    ctx.scale(ratio, ratio);
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#0f172a';
  }, [height]);

  const pos = (e) => {
    const r = canvas.current.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  const down = (e) => {
    e.preventDefault();
    canvas.current.setPointerCapture(e.pointerId);
    drawing.current = true;
    const ctx = canvas.current.getContext('2d');
    ctx.beginPath();
    ctx.moveTo(...pos(e));
  };
  const move = (e) => {
    if (!drawing.current) return;
    const ctx = canvas.current.getContext('2d');
    ctx.lineTo(...pos(e));
    ctx.stroke();
    setEmpty(false);
  };
  const up = () => {
    if (!drawing.current) return;
    drawing.current = false;
    onChange(canvas.current.toDataURL('image/png'));
  };
  const clear = () => {
    const c = canvas.current;
    c.getContext('2d').clearRect(0, 0, c.width, c.height);
    setEmpty(true);
    onChange(null);
  };

  return (
    <div>
      <div className="relative overflow-hidden rounded-2xl border-2 border-slate-600 bg-white">
        <canvas
          ref={canvas}
          style={{ height, touchAction: 'none' }}
          className="block w-full"
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          aria-label="Signature area"
        />
        {empty && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center text-lg font-semibold text-slate-400">
            Sign here with your finger
          </div>
        )}
        <div className="pointer-events-none absolute inset-x-6 bottom-8 border-b-2 border-dashed border-slate-300" />
      </div>
      <button type="button" onClick={clear} className="mt-2 inline-flex min-h-12 items-center gap-2 rounded-xl px-3 font-semibold text-slate-300 active:bg-slate-800">
        <Eraser size={18} /> Clear signature
      </button>
    </div>
  );
}
