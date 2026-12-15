// Examples of what to look for: each kind has a "looks fine" and a "problem" version.
// Kinds with openly licensed photos (public/samples, credited in sampleCredits.js) show those;
// the rest are SVG drawings with the problem circled in red, the same way photo markup works.
import { SAMPLE_CREDITS } from '../lib/sampleCredits';
import { cx } from './ui';
import { t } from '../lib/i18n';

const RED = '#ff3b30';

// Deterministic speckles for textures (carpet, granite, concrete).
function speckles(n, seed, w = 320, h = 240) {
  let s = seed;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: n }, () => [r() * w, r() * h, r()]);
}
const CARPET = speckles(900, 7);
const GRANITE = speckles(420, 11);
const CONCRETE = speckles(260, 23);

function Ring({ cx, cy, rx, ry, rot = -6 }) {
  return <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="none" stroke={RED} strokeWidth="4" transform={`rotate(${rot} ${cx} ${cy})`} />;
}

const SCENES = {
  wall: (bad) => (
    <>
      <rect width="320" height="240" fill="#e8dfcf" />
      <rect width="320" height="120" fill="#ece4d6" />
      <rect x="0" y="196" width="320" height="44" fill="#f7f4ee" />
      <rect x="0" y="196" width="320" height="3" fill="#d8cfbf" />
      <rect x="236" y="132" width="26" height="38" rx="3" fill="#faf8f4" stroke="#d3cbbd" />
      <rect x="244" y="140" width="10" height="9" rx="2" fill="#e6e0d5" />
      <rect x="244" y="153" width="10" height="9" rx="2" fill="#e6e0d5" />
      {bad && (
        <>
          {[[92, 66], [112, 72], [150, 58], [170, 64]].map(([x, y]) => (
            <g key={x}>
              <circle cx={x + 1} cy={y + 1} r="5" fill="#fff" opacity=".7" />
              <circle cx={x} cy={y} r="3.2" fill="#3b3127" />
            </g>
          ))}
          <path d="M36 172 C70 164 100 182 140 170" stroke="#5d5246" strokeWidth="7" strokeLinecap="round" opacity=".35" fill="none" />
          <path d="M48 178 C80 172 104 186 130 178" stroke="#5d5246" strokeWidth="3" strokeLinecap="round" opacity=".3" fill="none" />
          <Ring cx={131} cy={65} rx={56} ry={22} />
          <Ring cx={88} cy={174} rx={62} ry={17} rot={2} />
        </>
      )}
    </>
  ),
  carpet: (bad) => (
    <>
      <rect width="320" height="240" fill="#c2b49a" />
      {CARPET.map(([x, y, v], i) => (
        <rect key={i} x={x} y={y} width="3" height="3" fill={v > 0.5 ? '#d2c6b0' : '#a99b82'} />
      ))}
      {bad && (
        <>
          <path d="M150 92 C190 80 226 104 220 132 C214 160 176 168 148 156 C118 144 116 102 150 92Z" fill="#6b4423" opacity=".45" />
          <path d="M162 110 C182 104 200 118 196 132 C190 146 168 148 158 138 C148 128 150 114 162 110Z" fill="#4e2f16" opacity=".4" />
          <circle cx="110" cy="80" r="7" fill="#6b4423" opacity=".35" />
          <Ring cx={172} cy={124} rx={72} ry={52} />
        </>
      )}
    </>
  ),
  wood: (bad) => (
    <>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <g key={i}>
          <rect x="0" y={i * 40} width="320" height="40" fill={['#b98b5e', '#a97c51', '#c49668'][i % 3]} />
          <rect x="0" y={i * 40} width="320" height="1.5" fill="#7d5a37" />
          <rect x={(i * 97) % 280 + 20} y={i * 40} width="1.5" height="40" fill="#7d5a37" />
          <path d={`M0 ${i * 40 + 18} C80 ${i * 40 + 14} 200 ${i * 40 + 24} 320 ${i * 40 + 17}`} stroke="#8f6842" strokeWidth="1" opacity=".35" fill="none" />
        </g>
      ))}
      {bad && (
        <>
          {[[90, 96, 170, 118], [100, 110, 186, 130], [120, 92, 176, 108]].map(([a, b, c, d]) => (
            <line key={a + b} x1={a} y1={b} x2={c} y2={d} stroke="#f0d9b5" strokeWidth="2.2" strokeLinecap="round" />
          ))}
          <path d="M210 170 l26 6 l-4 5 l-24 -5z" fill="#5a3b1e" />
          <Ring cx={138} cy={111} rx={62} ry={26} rot={12} />
          <Ring cx={222} cy={175} rx={30} ry={17} />
        </>
      )}
    </>
  ),
  counter: (bad) => (
    <>
      <rect width="320" height="70" fill="#eef0ef" />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
        <rect key={i} x={i * 40} y="0" width="39" height="34" fill="#f8faf9" stroke="#dde2e0" />
      ))}
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
        <rect key={i} x={i * 40 + 20} y="35" width="39" height="34" fill="#f8faf9" stroke="#dde2e0" />
      ))}
      <rect y="70" width="320" height="140" fill="#4b5058" />
      {GRANITE.map(([x, y, v], i) => (
        <circle key={i} cx={x} cy={70 + (y / 240) * 140} r={v * 2 + 0.6} fill={v > 0.6 ? '#9aa0a8' : v > 0.3 ? '#2c2f34' : '#6c5e52'} />
      ))}
      <rect y="206" width="320" height="34" fill="#3a3e45" />
      <rect y="206" width="320" height="3" fill="#6b717a" />
      {bad && (
        <>
          <circle cx="206" cy="138" r="30" fill="none" stroke="#1c120a" strokeWidth="10" opacity=".8" />
          <circle cx="206" cy="138" r="30" fill="none" stroke="#6b4a2b" strokeWidth="20" opacity=".35" />
          <path d="M82 206 l10 -9 l14 2 l6 7z" fill="#d9cdb8" />
          <Ring cx={206} cy={138} rx={50} ry={46} />
          <Ring cx={96} cy={204} rx={30} ry={16} />
        </>
      )}
    </>
  ),
  stove: (bad) => (
    <>
      <rect width="320" height="240" fill="#1b1d21" />
      {[[95, 75, 46], [225, 75, 36], [95, 175, 36], [225, 175, 46]].map(([x, y, r], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r={r} fill={bad ? '#7a5b35' : '#c3c9cf'} />
          {bad && <path d={`M${x - r * 0.5} ${y - r * 0.2} q${r * 0.4} ${-r * 0.5} ${r * 0.9} ${r * 0.1} q${-r * 0.1} ${r * 0.6} ${-r * 0.7} ${r * 0.5}z`} fill="#2e1a08" opacity=".75" />}
          {[0.25, 0.45, 0.65].map((k) => (
            <circle key={k} cx={x} cy={y} r={r * k} fill="none" stroke="#2b2b2b" strokeWidth="5" />
          ))}
        </g>
      ))}
      {bad && (
        <>
          <Ring cx={95} cy={75} rx={58} ry={56} />
          <Ring cx={225} cy={175} rx={58} ry={56} />
        </>
      )}
    </>
  ),
  oven: (bad) => (
    <>
      <rect width="320" height="240" fill="#111318" />
      <rect x="24" y="18" width="272" height="204" rx="8" fill="#262a31" />
      <rect x="50" y="26" width="220" height="8" rx="3" fill="#f0883e" opacity=".35" />
      {[92, 160].map((y, i) =>
        bad && i === 1 ? (
          <rect key={y} x="34" y={y - 2} width="252" height="18" rx="3" fill="none" stroke="#9ca3af" strokeDasharray="7 6" strokeWidth="2" opacity=".55" />
        ) : (
          <g key={y}>
            <line x1="34" y1={y} x2="286" y2={y} stroke="#a4abb5" strokeWidth="5" />
            <line x1="34" y1={y + 14} x2="286" y2={y + 14} stroke="#a4abb5" strokeWidth="4" />
            {Array.from({ length: 21 }, (_, k) => (
              <line key={k} x1={42 + k * 12} y1={y} x2={42 + k * 12} y2={y + 14} stroke="#a4abb5" strokeWidth="2.5" />
            ))}
          </g>
        )
      )}
      {bad && (
        <>
          {[[80, 94], [130, 100], [200, 96], [236, 104]].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r="6" fill="#b45309" opacity=".85" />
          ))}
          <Ring cx={160} cy={99} rx={138} ry={22} rot={0} />
          <Ring cx={160} cy={167} rx={138} ry={22} rot={0} />
        </>
      )}
    </>
  ),
  fridge: (bad) => (
    <>
      <rect width="320" height="240" fill="#eef2f4" />
      <rect x="20" y="10" width="280" height="10" rx="4" fill="#fef3c7" />
      {[72, 132].map((y, i) => (
        <g key={y}>
          <rect x="18" y={y} width="284" height="12" fill="#bae6fd" opacity=".6" />
          <rect x="18" y={y + 12} width="284" height="4" fill="#94a3b8" />
          {bad && i === 0 && <path d="M120 72 l18 12 l14 -11 l20 12 l12 -12" fill="none" stroke="#334155" strokeWidth="2.5" />}
        </g>
      ))}
      <rect x="24" y="166" width="132" height="62" rx="6" fill="#dbe3ea" stroke="#b7c4cf" />
      {bad ? (
        <rect x="164" y="166" width="132" height="62" rx="6" fill="none" stroke="#94a3b8" strokeDasharray="7 6" strokeWidth="2" />
      ) : (
        <rect x="164" y="166" width="132" height="62" rx="6" fill="#dbe3ea" stroke="#b7c4cf" />
      )}
      {bad && (
        <>
          <Ring cx={148} cy={80} rx={52} ry={20} rot={0} />
          <Ring cx={230} cy={197} rx={78} ry={42} rot={0} />
        </>
      )}
    </>
  ),
  blinds: (bad) => (
    <>
      <rect width="320" height="240" fill="#bfdbfe" />
      <rect width="320" height="120" fill="#93c5fd" opacity=".6" />
      <rect width="24" height="240" fill="#f1f5f9" />
      <rect x="296" width="24" height="240" fill="#f1f5f9" />
      {Array.from({ length: 14 }, (_, i) => {
        const y = 8 + i * 16.5;
        const bent = bad && (i === 5 || i === 6 || i === 10);
        return bent ? (
          <path key={i} d={`M30 ${y} L150 ${y + (i === 10 ? -6 : 8)} L290 ${y}`} stroke="#e2e8f0" strokeWidth="11" fill="none" strokeLinejoin="bevel" />
        ) : (
          <g key={i}>
            <rect x="30" y={y - 5} width="260" height="11" fill="#f8fafc" />
            <rect x="30" y={y + 4} width="260" height="2" fill="#000" opacity=".1" />
          </g>
        );
      })}
      <line x1="100" y1="0" x2="100" y2="240" stroke="#cbd5e1" strokeWidth="2" />
      <line x1="220" y1="0" x2="220" y2="240" stroke="#cbd5e1" strokeWidth="2" />
      {bad && (
        <>
          <Ring cx={160} cy={101} rx={146} ry={28} rot={0} />
          <Ring cx={160} cy={170} rx={146} ry={16} rot={0} />
        </>
      )}
    </>
  ),
  screen: (bad) => (
    <>
      <rect width="320" height="240" fill="#f4f1ea" />
      <rect x="40" y="20" width="240" height="200" fill="#9fc9a1" />
      <circle cx="110" cy="90" r="50" fill="#7fb283" />
      <circle cx="220" cy="120" r="64" fill="#6aa06f" />
      <rect x="40" y="170" width="240" height="50" fill="#b7d7a8" />
      <g opacity=".5" stroke="#3f3f46" strokeWidth=".8">
        {Array.from({ length: 40 }, (_, i) => (
          <line key={`v${i}`} x1={40 + i * 6} y1="20" x2={40 + i * 6} y2="220" />
        ))}
        {Array.from({ length: 34 }, (_, i) => (
          <line key={`h${i}`} x1="40" y1={20 + i * 6} x2="280" y2={20 + i * 6} />
        ))}
      </g>
      <rect x="40" y="20" width="240" height="200" fill="none" stroke="#e4e4e7" strokeWidth="10" />
      {bad && (
        <>
          <path d="M150 90 l18 -10 l10 16 l20 -4 l-8 18 l14 14 l-22 2 l-6 20 l-14 -16 l-18 6 l4 -20 l-14 -10 l18 -6z" fill="#7fb283" stroke="#52525b" strokeWidth="1.5" />
          <Ring cx={170} cy={114} rx={50} ry={44} />
        </>
      )}
    </>
  ),
  window: (bad) => (
    <>
      <rect width="320" height="240" fill="#f4f1ea" />
      {[30, 166].map((x) => (
        <rect key={x} x={x} y="24" width="124" height="192" fill="#bfdbfe" />
      ))}
      <rect x="30" y="24" width="260" height="192" fill="none" stroke="#fafafa" strokeWidth="12" />
      <rect x="154" y="24" width="12" height="192" fill="#fafafa" />
      <rect x="148" y="112" width="24" height="10" rx="3" fill="#a1a1aa" />
      {bad && (
        <>
          <g stroke="#f8fafc" strokeWidth="2" fill="none">
            <path d="M90 100 l-30 -40 M90 100 l40 -30 M90 100 l-20 60 M90 100 l50 30 M90 100 l-48 20" />
            <path d="M70 70 l24 -6 M64 128 l30 14" />
          </g>
          <ellipse cx="232" cy="140" rx="44" ry="34" fill="#fff" opacity=".55" />
          <Ring cx={92} cy={104} rx={60} ry={58} />
          <Ring cx={232} cy={140} rx={56} ry={44} />
        </>
      )}
    </>
  ),
  grout: (bad) => (
    <>
      <rect width="320" height="240" fill={bad ? '#a8aca2' : '#d4d7d4'} />
      {Array.from({ length: 4 }, (_, row) =>
        Array.from({ length: 6 }, (_, col) => <rect key={`${row}${col}`} x={col * 56 + 3} y={row * 46 + 3} width="50" height="40" fill="#f5f7f7" />)
      )}
      <rect y="186" width="320" height="54" fill="#fbfbfa" />
      <rect y="181" width="320" height="7" rx="3" fill={bad ? '#e7e5e4' : '#ffffff'} stroke="#d6d3d1" />
      {bad && (
        <>
          {speckles(70, 5, 300, 8).map(([x, y], i) => (
            <circle key={i} cx={x + 10} cy={182 + y * 0.8} r="1.6" fill="#1f2a1c" opacity=".8" />
          ))}
          <rect x="114" y="49" width="56" height="6" fill="#71717a" />
          <Ring cx={160} cy={184} rx={150} ry={16} rot={0} />
          <Ring cx={142} cy={52} rx={40} ry={16} rot={0} />
        </>
      )}
    </>
  ),
  sink: (bad) => (
    <>
      <rect width="320" height="240" fill="#e2e8f0" />
      <rect y="120" width="320" height="120" fill="#f8fafc" />
      <ellipse cx="160" cy="170" rx="104" ry="52" fill="#e5e7eb" />
      <ellipse cx="160" cy="174" rx="88" ry="40" fill="#f1f5f9" />
      <circle cx="160" cy="184" r={bad ? 9 : 11} fill={bad ? '#1f2937' : '#9ca3af'} />
      {!bad && <rect x="150" y="181" width="20" height="5" rx="2" fill="#6b7280" />}
      <rect x="150" y="60" width="20" height="62" rx="6" fill="#a1a1aa" />
      <path d="M160 62 h48 a8 8 0 0 1 8 8 v10 h-12 v-6 h-44z" fill="#a1a1aa" />
      <rect x="120" y="98" width="20" height="10" rx="4" fill="#71717a" />
      <rect x="180" y="98" width="20" height="10" rx="4" fill="#71717a" />
      {bad && (
        <>
          <path d="M210 86 q4 8 0 12 q-4 -4 0 -12z" fill="#38bdf8" />
          <path d="M210 106 q4 8 0 12 q-4 -4 0 -12z" fill="#38bdf8" />
          <path d="M172 186 q12 20 4 34" stroke="#b45309" strokeWidth="6" opacity=".35" fill="none" />
          <Ring cx={210} cy={96} rx={22} ry={30} rot={0} />
          <Ring cx={164} cy={192} rx={30} ry={22} />
        </>
      )}
    </>
  ),
  toilet: (bad) => (
    <>
      <rect width="320" height="240" fill="#e7ecef" />
      <rect y="200" width="320" height="40" fill="#cfd6db" />
      <rect x="110" y="20" width="100" height="80" rx="8" fill="#fafafa" stroke="#d4d4d8" />
      <rect x="104" y="14" width="112" height="14" rx="5" fill="#ffffff" stroke="#d4d4d8" />
      <rect x="190" y="38" width="16" height="6" rx="3" fill="#a1a1aa" />
      <path d="M100 112 h120 q0 60 -40 80 h-40 q-40 -20 -40 -80z" fill="#fafafa" stroke="#d4d4d8" />
      <ellipse cx="160" cy="112" rx="64" ry="14" fill="#f4f4f5" stroke="#d4d4d8" />
      <rect x="138" y="190" width="44" height="14" rx="4" fill="#f4f4f5" stroke="#d4d4d8" />
      {bad && (
        <>
          <path d="M126 14 l14 10 l-6 8 l16 8" fill="none" stroke="#52525b" strokeWidth="2" />
          <path d="M196 112 l8 6 l-4 6" fill="none" stroke="#52525b" strokeWidth="2" />
          <Ring cx={140} cy={26} rx={30} ry={20} />
          <Ring cx={200} cy={116} rx={20} ry={16} />
        </>
      )}
    </>
  ),
  cabinet: (bad) => (
    <>
      <rect width="320" height="240" fill="#f3f0ea" />
      <rect x="40" y="16" width="240" height="44" rx="3" fill="#dcc9a8" stroke="#bfa985" />
      <rect x="150" y="34" width="20" height="5" rx="2" fill="#71717a" />
      <rect x="40" y="66" width="117" height="158" rx="3" fill="#dcc9a8" stroke="#bfa985" />
      <rect x="138" y="96" width="5" height="24" rx="2" fill="#71717a" />
      <g transform={bad ? 'rotate(5 163 66)' : undefined}>
        <rect x="163" y="66" width="117" height="158" rx="3" fill="#dcc9a8" stroke="#bfa985" />
        <rect x="177" y="96" width="5" height="24" rx="2" fill="#71717a" />
      </g>
      {bad && (
        <>
          <path d="M52 200 q30 -22 60 -6 q16 10 34 0 v24 h-94z" fill="#8a6a3d" opacity=".4" />
          <Ring cx={248} cy={170} rx={44} ry={64} rot={0} />
          <Ring cx={98} cy={206} rx={60} ry={20} rot={0} />
        </>
      )}
    </>
  ),
  door: (bad) => (
    <>
      <rect width="320" height="240" fill="#e7e5e4" />
      <rect x="92" y="10" width="136" height="230" fill="#d6d3d1" />
      <rect x="102" y="18" width="116" height="222" fill="#7c2d12" />
      <rect x="114" y="32" width="92" height="74" fill="none" stroke="#5a200c" strokeWidth="5" />
      <rect x="114" y="120" width="92" height="104" fill="none" stroke="#5a200c" strokeWidth="5" />
      <circle cx="204" cy="118" r="8" fill="#d4af37" />
      <rect x="198" y="92" width="12" height="12" rx="2" fill="#d4af37" />
      <rect x="228" y="108" width="7" height="22" rx="1" fill="#a1a1aa" />
      {bad && (
        <>
          {[0, 1, 2, 3].map((i) => (
            <line key={i} x1={122 + i * 8} y1={198} x2={132 + i * 8} y2={226} stroke="#f3c7a6" strokeWidth="2" strokeLinecap="round" />
          ))}
          <path d="M229 100 l6 12 l-4 4 l6 10 l-6 16" stroke="#57534e" strokeWidth="2" fill="none" />
          <Ring cx={138} cy={212} rx={34} ry={22} />
          <Ring cx={232} cy={120} rx={16} ry={32} rot={0} />
        </>
      )}
    </>
  ),
  doorstop: (bad) => (
    <>
      <rect width="320" height="240" fill="#e8dfcf" />
      <rect y="200" width="320" height="40" fill="#f7f4ee" />
      <rect y="200" width="320" height="3" fill="#d8cfbf" />
      <path d="M0 0 h70 l40 18 v222 h-40 l-70 -10z" fill="#8a5a3b" />
      <circle cx="98" cy="120" r="7" fill="#d4af37" />
      {bad ? (
        <>
          <circle cx="134" cy="122" r="12" fill="#cfc4b0" />
          <circle cx="134" cy="122" r="8" fill="#6b6152" />
          <path d="M126 116 l-6 -4 M142 128 l6 4 M140 114 l4 -6" stroke="#8a7f6e" strokeWidth="2" />
          <circle cx="132" cy="214" r="3" fill="#a8a29e" />
          <Ring cx={134} cy={122} rx={26} ry={24} />
          <Ring cx={134} cy={214} rx={22} ry={14} />
        </>
      ) : (
        <g>
          <rect x="126" y="210" width="34" height="8" rx="4" fill="#a8a29e" />
          <circle cx="162" cy="214" r="6" fill="#57534e" />
        </g>
      )}
    </>
  ),
  keys: (bad) => {
    const key = (x, y, rot, color = '#c0c0b8', dashed) => (
      <g transform={`translate(${x} ${y}) rotate(${rot})`} opacity={dashed ? 0.7 : 1}>
        <circle r="18" fill={dashed ? 'none' : color} stroke={dashed ? '#78716c' : 'none'} strokeDasharray={dashed ? '5 4' : undefined} strokeWidth="2" />
        {!dashed && <circle cx="-5" r="6" fill="#d8ccb6" />}
        <path d="M14 -6 h66 v12 h-66z" fill={dashed ? 'none' : color} stroke={dashed ? '#78716c' : 'none'} strokeDasharray={dashed ? '5 4' : undefined} strokeWidth="2" />
        {!dashed && [0, 1, 2, 3].map((i) => <rect key={i} x={46 + i * 8} y="6" width="5" height={6 + (i % 2) * 4} fill={color} />)}
      </g>
    );
    return (
      <>
        <rect width="320" height="240" fill="#d8ccb6" />
        {speckles(300, 3).map(([x, y, v], i) => (
          <rect key={i} x={x} y={y} width="3" height="3" fill={v > 0.5 ? '#e4dac8' : '#cbbfa8'} />
        ))}
        {key(60, 60, 8)}
        {key(60, 120, -6, '#c0c0b8', bad)}
        {key(70, 184, 4, '#d6b35a', bad)}
        <rect x="206" y="70" width="58" height="84" rx="16" fill={bad ? 'none' : '#1f2937'} stroke={bad ? '#78716c' : 'none'} strokeDasharray={bad ? '5 4' : undefined} strokeWidth="2" />
        {!bad && <circle cx="235" cy="100" r="9" fill="#ef4444" />}
        <circle cx="235" cy="62" r="12" fill="none" stroke="#9ca3af" strokeWidth="4" opacity={bad ? 0.4 : 1} />
        {bad && (
          <>
            <Ring cx={110} cy={152} rx={92} ry={60} />
            <Ring cx={235} cy={112} rx={44} ry={56} rot={0} />
          </>
        )}
      </>
    );
  },
  outlet: (bad) => (
    <>
      <rect width="320" height="240" fill="#e8dfcf" />
      <rect x="70" y="60" width="64" height="104" rx="5" fill="#faf8f4" stroke="#d3cbbd" />
      <rect x="94" y="82" width="16" height="30" rx="3" fill="#ece7dd" stroke="#d3cbbd" />
      <circle cx="102" cy="72" r="2.5" fill="#a8a29e" />
      <circle cx="102" cy="152" r="2.5" fill={bad ? 'none' : '#a8a29e'} stroke={bad ? '#a8a29e' : 'none'} />
      <rect x="186" y="60" width="64" height="104" rx="5" fill="#faf8f4" stroke="#d3cbbd" />
      {[80, 124].map((y) => (
        <g key={y}>
          <rect x="204" y={y} width="28" height="26" rx="6" fill="#ece7dd" stroke="#d3cbbd" />
          <rect x="211" y={y + 6} width="3" height="9" fill="#57534e" />
          <rect x="222" y={y + 6} width="3" height="9" fill="#57534e" />
          <circle cx="218" cy={y + 20} r="2.5" fill="#57534e" />
        </g>
      ))}
      {bad && (
        <>
          <path d="M78 120 l14 6 l-6 10 l16 8 l-8 14" stroke="#57534e" strokeWidth="2" fill="none" />
          <ellipse cx="218" cy="94" rx="20" ry="14" fill="#292524" opacity=".35" />
          <Ring cx={96} cy={140} rx={34} ry={30} />
          <Ring cx={218} cy={93} rx={32} ry={22} />
        </>
      )}
    </>
  ),
  smoke: (bad) => (
    <>
      <rect width="320" height="240" fill="#f4f4f2" />
      <rect y="0" width="320" height="10" fill="#e7e5e4" />
      {bad ? (
        <>
          <circle cx="160" cy="110" r="44" fill="#f0eeea" stroke="#d6d3d1" strokeWidth="2" />
          <circle cx="160" cy="110" r="14" fill="#d6d3d1" />
          <path d="M150 116 q-6 40 6 60 M162 118 q10 30 0 54 M170 114 q16 24 10 44" stroke="#dc2626" strokeWidth="3" fill="none" />
          <path d="M162 118 q10 30 0 54" stroke="#fafafa" strokeWidth="3" fill="none" />
          <Ring cx={162} cy={128} rx={70} ry={70} rot={0} />
        </>
      ) : (
        <>
          <circle cx="160" cy="110" r="62" fill="#fafafa" stroke="#d6d3d1" strokeWidth="2" />
          <circle cx="160" cy="110" r="44" fill="none" stroke="#e7e5e4" strokeWidth="2" />
          {Array.from({ length: 12 }, (_, i) => (
            <rect key={i} x="157" y="56" width="6" height="12" rx="3" fill="#e7e5e4" transform={`rotate(${i * 30} 160 110)`} />
          ))}
          <circle cx="160" cy="110" r="14" fill="#f4f4f5" stroke="#d6d3d1" />
          <circle cx="186" cy="92" r="4" fill="#22c55e" />
        </>
      )}
    </>
  ),
  baseboard: (bad) => (
    <>
      <rect width="320" height="150" fill="#e8dfcf" />
      <rect y="150" width="320" height="56" fill="#f7f4ee" />
      <rect y="150" width="320" height="6" fill="#ede8de" />
      <rect y="206" width="320" height="34" fill="#b98b5e" />
      {bad && (
        <>
          <path d="M90 156 h40 l-6 12 h-28z" fill="#c9b79a" />
          <path d="M210 204 l70 -6 v8z" fill="#3f3a33" />
          <Ring cx={110} cy={162} rx={36} ry={18} />
          <Ring cx={246} cy={204} rx={50} ry={14} rot={-3} />
        </>
      )}
    </>
  ),
  towel: (bad) => (
    <>
      <rect width="320" height="240" fill="#eef1f1" />
      {Array.from({ length: 5 }, (_, r) =>
        Array.from({ length: 7 }, (_, c) => <rect key={`${r}${c}`} x={c * 48 + 2} y={r * 50 + 2} width="44" height="46" fill="#f9fafa" />)
      )}
      <rect x="60" y="92" width="16" height="30" rx="4" fill="#a1a1aa" />
      <g transform={bad ? 'rotate(14 68 106)' : undefined}>
        <rect x="244" y="92" width="16" height="30" rx="4" fill="#a1a1aa" />
        <rect x="66" y="102" width="190" height="9" rx="4" fill="#d4d4d8" />
        <rect x="100" y="106" width="110" height="90" rx="6" fill="#60a5fa" />
        <rect x="100" y="180" width="110" height="8" fill="#3b82f6" />
      </g>
      {bad && (
        <>
          <circle cx="252" cy="106" r="9" fill="#78716c" />
          <circle cx="252" cy="106" r="4" fill="#44403c" />
          <Ring cx={252} cy={112} rx={30} ry={34} rot={0} />
        </>
      )}
    </>
  ),
  mirror: (bad) => (
    <>
      <rect width="320" height="240" fill="#e7ecef" />
      <rect x="70" y="20" width="180" height="200" rx="6" fill="#d4d4d8" />
      <rect x="80" y="30" width="160" height="180" rx="4" fill="#cbd5e1" />
      <path d="M90 40 l60 0 l-60 60z" fill="#fff" opacity=".35" />
      {bad && (
        <>
          <g stroke="#f8fafc" strokeWidth="2" fill="none">
            <path d="M190 150 l-40 -40 M190 150 l30 -50 M190 150 l-50 30 M190 150 l20 50 M190 150 l40 10" />
            <path d="M168 128 l20 -10 M204 122 l14 10" />
          </g>
          <Ring cx={190} cy={150} rx={56} ry={54} />
        </>
      )}
    </>
  ),
  washer: (bad) => (
    <>
      <rect width="320" height="240" fill="#e5e7eb" />
      <rect y="210" width="320" height="30" fill="#cbd5e1" />
      <rect x="82" y="14" width="156" height="200" rx="10" fill="#fafafa" stroke="#d4d4d8" />
      <rect x="92" y="24" width="136" height="28" rx="4" fill="#e5e7eb" />
      <rect x="180" y="30" width="40" height="16" rx="3" fill="#111827" />
      <text x="200" y="43" textAnchor="middle" fontSize="12" fontFamily="ui-monospace, monospace" fill={bad ? '#f87171' : '#4ade80'}>
        {bad ? 'E21' : '0:45'}
      </text>
      <circle cx="160" cy="132" r="56" fill="#d4d4d8" />
      <circle cx="160" cy="132" r="44" fill="#94a3b8" />
      <circle cx="160" cy="132" r="44" fill="#bfdbfe" opacity=".6" />
      {bad && (
        <>
          <ellipse cx="200" cy="224" rx="96" ry="12" fill="#60a5fa" opacity=".55" />
          <Ring cx={200} cy={38} rx={32} ry={20} rot={0} />
          <Ring cx={200} cy={224} rx={110} ry={18} rot={0} />
        </>
      )}
    </>
  ),
  deck: (bad) => (
    <>
      {Array.from({ length: 8 }, (_, i) => (
        <g key={i}>
          <rect x={i * 40} y="0" width="38" height="240" fill={['#a0764e', '#946b44', '#ab8057'][i % 3]} />
          <circle cx={i * 40 + 19} cy="40" r="2" fill="#5b4330" />
          <circle cx={i * 40 + 19} cy="200" r="2" fill="#5b4330" />
        </g>
      ))}
      {bad && (
        <>
          <circle cx="110" cy="110" r="34" fill="none" stroke="#7c2d12" strokeWidth="8" opacity=".6" />
          <circle cx="110" cy="110" r="30" fill="none" stroke="#b45309" strokeWidth="3" opacity=".5" />
          <path d="M242 60 l4 40 l-6 30 l5 40" stroke="#3f2a1a" strokeWidth="3" fill="none" />
          <Ring cx={110} cy={110} rx={52} ry={50} />
          <Ring cx={244} cy={116} rx={22} ry={70} rot={0} />
        </>
      )}
    </>
  ),
  oil: (bad) => (
    <>
      <rect width="320" height="240" fill="#a8a29e" />
      {CONCRETE.map(([x, y, v], i) => (
        <circle key={i} cx={x} cy={y} r={v * 1.8 + 0.5} fill={v > 0.5 ? '#c4bfbb' : '#8b8580'} />
      ))}
      <line x1="0" y1="120" x2="320" y2="120" stroke="#78716c" strokeWidth="2" />
      <line x1="160" y1="0" x2="160" y2="240" stroke="#78716c" strokeWidth="2" />
      {bad && (
        <>
          <path d="M120 140 C150 120 210 128 214 160 C218 196 160 206 128 192 C100 180 96 154 120 140Z" fill="#1c1917" opacity=".55" />
          <path d="M226 70 C240 62 258 70 254 84 C250 96 232 96 226 86Z" fill="#1c1917" opacity=".45" />
          <Ring cx={158} cy={166} rx={74} ry={50} />
          <Ring cx={240} cy={79} rx={28} ry={22} />
        </>
      )}
    </>
  ),
  dishwasher: (bad) => (
    <>
      <rect width="320" height="240" fill="#4b5563" />
      <rect x="16" y="16" width="288" height="208" rx="6" fill="#6b7280" />
      {Array.from({ length: 12 }, (_, i) => (
        <line key={i} x1={36 + i * 23} y1="60" x2={36 + i * 23} y2="210" stroke="#e5e7eb" strokeWidth="4" strokeLinecap="round" />
      ))}
      <line x1="24" y1="210" x2="296" y2="210" stroke="#e5e7eb" strokeWidth="6" />
      <line x1="24" y1="140" x2="296" y2="140" stroke="#e5e7eb" strokeWidth="3" />
      {bad && (
        <>
          {[[59, 70], [59, 82], [105, 64], [174, 76], [174, 90], [197, 70]].map(([x, y]) => (
            <circle key={`${x}${y}`} cx={x} cy={y} r="5" fill="#c2410c" />
          ))}
          <Ring cx={128} cy={76} rx={96} ry={26} rot={0} />
        </>
      )}
    </>
  ),
  fan: (bad) => (
    <>
      <rect width="320" height="240" fill="#f4f4f2" />
      <g transform={bad ? 'rotate(4 90 60)' : undefined}>
        <rect x="90" y="50" width="140" height="140" rx="6" fill="#fafafa" stroke="#d6d3d1" strokeWidth="2" />
        {Array.from({ length: 9 }, (_, i) => (
          <rect key={i} x="104" y={64 + i * 13} width="112" height="6" rx="3" fill={bad ? '#a8a29e' : '#e7e5e4'} />
        ))}
      </g>
      {bad && (
        <>
          {speckles(60, 9, 120, 120).map(([x, y], i) => (
            <circle key={i} cx={100 + x} cy={60 + y} r="2.5" fill="#78716c" opacity=".45" />
          ))}
          <Ring cx={162} cy={122} rx={86} ry={80} rot={0} />
        </>
      )}
    </>
  ),
  closet: (bad) => (
    <>
      <rect width="320" height="240" fill="#e8dfcf" />
      <rect x="30" y="14" width="260" height="8" fill="#a8a29e" />
      <rect x="30" y="226" width="260" height="6" fill="#a8a29e" />
      <rect x="36" y="22" width="130" height="204" fill="#f3ede2" stroke="#d6cdbd" />
      <g transform={bad ? 'rotate(-6 286 226)' : undefined}>
        <rect x="156" y="22" width="130" height="204" fill="#f8f3ea" stroke="#d6cdbd" />
        <rect x="168" y="110" width="6" height="30" rx="3" fill="#a8a29e" />
      </g>
      <rect x="148" y="110" width="6" height="30" rx="3" fill="#a8a29e" />
      {bad && <Ring cx={224} cy={40} rx={74} ry={30} rot={-6} />}
    </>
  ),
  garagedoor: (bad) => (
    <>
      <rect width="320" height="240" fill="#d6d3d1" />
      <rect x="30" y="20" width="260" height="220" fill="#f5f5f4" />
      {[20, 75, 130, 185].map((y) => (
        <g key={y}>
          <rect x="30" y={y} width="260" height="55" fill="none" stroke="#d6d3d1" strokeWidth="2" />
          {[44, 108, 172, 236].map((x) => (
            <rect key={x} x={x} y={y + 10} width="54" height="35" rx="3" fill="#ecebea" />
          ))}
        </g>
      ))}
      {bad && (
        <>
          <path d="M170 140 q24 -10 44 6 q-16 20 -44 10z" fill="#a8a29e" opacity=".7" />
          <path d="M176 146 q18 -4 30 4" stroke="#78716c" strokeWidth="2" fill="none" />
          <Ring cx={192} cy={148} rx={44} ry={28} />
        </>
      )}
    </>
  ),
};

/** Captions shown under each picture. */
export const SAMPLE_CAPTIONS = {
  wall: ['Clean, even paint. A few tiny pin holes are normal wear.', 'Nail holes and a long scuff, circled.'],
  carpet: ['Even color, no spots or worn paths.', 'A large stain. Shoot it close up and from standing height.'],
  wood: ['Even finish, no deep scratches.', 'Scratches and worn finish across the floor.'],
  counter: ['No burns, chips or deep scratches.', 'Burn ring from a hot pan and a chipped front edge.'],
  stove: ['Drip pans clean and silver.', 'Drip pans stained and burnt.'],
  oven: ['Both racks in place.', 'One rack missing (dashed outline), rust on the other.'],
  fridge: ['Shelves and crisper drawers whole.', 'The frame under the crisper drawers, cracked through.'],
  blinds: ['Slats straight and even.', 'Slats bent and twisted out of line.'],
  screen: ['Mesh tight with no holes.', 'Torn mesh.'],
  window: ['Glass clear and unbroken.', 'Cracked pane, and fog between the panes.'],
  grout: ['Grout and caulk clean and whole.', 'Mold in the caulk line and a missing piece of grout.'],
  sink: ['Stopper in place, no drips.', 'Dripping faucet, missing stopper, rust stain.'],
  toilet: ['Tank lid and seat whole.', 'Cracked tank lid and a cracked seat.'],
  cabinet: ['Doors hang straight.', 'Door hanging crooked and water damage under the sink.'],
  door: ['Door and frame intact.', 'Scratches at the bottom and a split frame by the strike plate.'],
  doorstop: ['Doorstop in place.', 'Doorstop missing, so the handle punched a hole in the wall.'],
  keys: ['Every key, fob and mailbox key you were given.', 'Keys and fob missing (dashed outlines). Count them against your lease.'],
  outlet: ['Plates whole, outlets work.', 'Cracked switch plate, missing screw, scorch mark on the outlet.'],
  smoke: ['Detector mounted; test light on.', 'Detector missing, wires hanging.'],
  baseboard: ['Painted, tight to the wall and floor.', 'Chipped paint and a gap along the floor.'],
  towel: ['Bar level and tight to the wall.', 'One end pulled out of the wall.'],
  mirror: ['Mirror whole.', 'Cracked mirror.'],
  washer: ['Runs normally, floor dry.', 'Error code on the display and water on the floor.'],
  deck: ['Boards solid, no stains.', 'Rust ring from a planter and a cracked board.'],
  oil: ['Clean concrete.', 'Oil stains where a car was parked.'],
  dishwasher: ['Rack coating intact.', 'Rust on the tines.'],
  fan: ['Cover clean and flush with the ceiling.', 'Dusty cover hanging loose.'],
  closet: ['Doors sit on the track.', 'Door off its track.'],
  garagedoor: ['Panels straight.', 'Dented panel.'],
};

export const SAMPLE_KINDS = Object.keys(SCENES);

export const SAMPLE_TITLES = {
  wall: 'Walls', carpet: 'Carpet', wood: 'Hard floors', counter: 'Countertops', stove: 'Stove drip pans', oven: 'Oven racks',
  fridge: 'Fridge shelves and drawers', blinds: 'Blinds', screen: 'Window screens', window: 'Window glass', grout: 'Tub grout and caulk',
  sink: 'Sink and faucet', toilet: 'Toilet', cabinet: 'Cabinets', door: 'Doors and frames', doorstop: 'Doorstops', keys: 'Keys and fobs',
  outlet: 'Outlets and switches', smoke: 'Smoke detector', baseboard: 'Baseboards', towel: 'Towel bars', mirror: 'Mirrors',
  washer: 'Washer and dryer', deck: 'Patio and deck', oil: 'Garage floor', dishwasher: 'Dishwasher', fan: 'Exhaust fan',
  closet: 'Closet doors', garagedoor: 'Garage door',
};

/** Real photo for a picture (`kind-good` / `kind-bad`), credited in SAMPLE_CREDITS, or undefined. */
export const samplePhoto = (kind, bad) => {
  const slot = `${kind}-${bad ? 'bad' : 'good'}`;
  return SAMPLE_CREDITS[slot] && { src: `${import.meta.env.BASE_URL}samples/${slot}.webp`, credit: SAMPLE_CREDITS[slot] };
};

/** An example picture: a real photo where there is one, otherwise a drawing. bad = the "problem" version. */
export default function SampleArt({ kind, bad = false, className, title }) {
  const scene = SCENES[kind];
  if (!scene) return null;
  const label = title ?? t(SAMPLE_CAPTIONS[kind]?.[bad ? 1 : 0] ?? '');
  const photo = samplePhoto(kind, bad);
  if (photo) return <img src={photo.src} alt={label} loading="lazy" decoding="async" className={cx('bg-zinc-800 object-cover', className)} />;
  return (
    <svg viewBox="0 0 320 240" className={className} role="img" aria-label={label} preserveAspectRatio="xMidYMid slice">
      {scene(bad)}
    </svg>
  );
}
