// Seed data: one renter apartment ("Apt 4B - Move-In Day") and two landlord units.
// Sample photos are painted procedurally on a canvas, then stamped/hashed exactly like real captures.
import { stampAndStore } from './photos';
import { buildLandlordRooms, buildRenterRooms, DEFAULT_PRICE_BOOK, todayISO, uid } from './templates';

function rng(seed) {
  let s = seed % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function noise(ctx, w, h, r, colors, n = 9000, size = 2) {
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = colors[Math.floor(r() * colors.length)];
    ctx.fillRect(r() * w, r() * h, size, size);
  }
}

function blob(ctx, cx, cy, rad, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  const pts = 14;
  for (let i = 0; i <= pts; i++) {
    const a = (i / pts) * Math.PI * 2;
    const rr = rad * (0.7 + r() * 0.5);
    const x = cx + Math.cos(a) * rr * 1.3;
    const y = cy + Math.sin(a) * rr;
    i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

const SCENES = {
  wall(ctx, w, h, r, dmg) {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#e9e1d1');
    g.addColorStop(1, '#cfc4ae');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    noise(ctx, w, h, r, ['rgba(0,0,0,0.03)', 'rgba(255,255,255,0.05)'], 6000);
    ctx.fillStyle = '#f5f2ea';
    ctx.fillRect(0, h * 0.82, w, h * 0.18);
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(0, h * 0.82, w, 6);
    ctx.fillStyle = '#7a6a55';
    ctx.fillRect(0, h * 0.94, w, h * 0.06);
    if (dmg) {
      for (let i = 0; i < 6; i++) {
        const x = w * (0.2 + r() * 0.6), y = h * (0.2 + r() * 0.35);
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.beginPath(); ctx.arc(x + 2, y + 2, 9, 0, 7); ctx.fill();
        ctx.fillStyle = '#2b241c';
        ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.fill();
      }
      ctx.strokeStyle = 'rgba(60,50,40,0.45)';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(w * 0.15, h * 0.7); ctx.bezierCurveTo(w * 0.3, h * 0.66, w * 0.38, h * 0.74, w * 0.5, h * 0.69); ctx.stroke();
    }
  },
  carpet(ctx, w, h, r, dmg) {
    ctx.fillStyle = '#b8ab95';
    ctx.fillRect(0, 0, w, h);
    noise(ctx, w, h, r, ['#a89a83', '#c7bba6', '#9d8f78', '#d1c6b2'], 40000, 3);
    if (dmg) {
      blob(ctx, w * 0.52, h * 0.5, h * 0.17, r, 'rgba(92,58,30,0.55)');
      blob(ctx, w * 0.55, h * 0.52, h * 0.09, r, 'rgba(70,40,18,0.5)');
      blob(ctx, w * 0.3, h * 0.3, h * 0.04, r, 'rgba(92,58,30,0.4)');
    }
  },
  counter(ctx, w, h, r, dmg) {
    ctx.fillStyle = '#5b6068';
    ctx.fillRect(0, 0, w, h);
    noise(ctx, w, h, r, ['#3d4148', '#7d838c', '#2a2d31', '#9aa0a8', '#6c5e52'], 30000, 3);
    ctx.fillStyle = '#e8e4dc';
    ctx.fillRect(0, h * 0.78, w, h * 0.22);
    if (dmg) {
      ctx.strokeStyle = 'rgba(230,230,230,0.75)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        const x = w * (0.15 + r() * 0.3), y = h * (0.15 + r() * 0.4);
        ctx.moveTo(x, y); ctx.lineTo(x + w * 0.25, y + h * (r() * 0.1 - 0.05)); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(25,15,8,0.8)';
      ctx.lineWidth = 14;
      ctx.beginPath(); ctx.arc(w * 0.7, h * 0.42, h * 0.13, 0, 7); ctx.stroke();
      ctx.strokeStyle = 'rgba(60,35,15,0.5)';
      ctx.lineWidth = 26;
      ctx.beginPath(); ctx.arc(w * 0.7, h * 0.42, h * 0.13, 0, 7); ctx.stroke();
    }
  },
  stove(ctx, w, h, r, dmg) {
    ctx.fillStyle = '#16181b';
    ctx.fillRect(0, 0, w, h);
    const spots = [[0.3, 0.32], [0.7, 0.32], [0.3, 0.72], [0.7, 0.72]];
    spots.forEach(([x, y], i) => {
      ctx.fillStyle = dmg ? '#6e5a3c' : '#9ca3af';
      ctx.beginPath(); ctx.arc(w * x, h * y, h * 0.17, 0, 7); ctx.fill();
      ctx.strokeStyle = '#2a2a2a';
      ctx.lineWidth = 6;
      for (let k = 1; k <= 3; k++) { ctx.beginPath(); ctx.arc(w * x, h * y, h * 0.04 * k, 0, 7); ctx.stroke(); }
      if (dmg) blob(ctx, w * x + 10, h * y - 8, h * (0.05 + (i % 2) * 0.03), r, 'rgba(40,20,5,0.75)');
    });
  },
  blinds(ctx, w, h, r, dmg) {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#93c5fd');
    g.addColorStop(1, '#dbeafe');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(0, 0, w * 0.08, h); ctx.fillRect(w * 0.92, 0, w * 0.08, h);
    const slats = 16;
    for (let i = 0; i < slats; i++) {
      const y = h * 0.04 + i * (h * 0.9) / slats;
      ctx.save();
      const bent = dmg && (i === 6 || i === 7 || i === 11);
      ctx.translate(w * 0.5, y);
      if (bent) ctx.rotate(i === 11 ? -0.12 : 0.09);
      ctx.fillStyle = bent ? '#e2e8f0' : '#f8fafc';
      ctx.fillRect(-w * 0.42, 0, w * 0.84, (h * 0.9) / slats - 8);
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.fillRect(-w * 0.42, (h * 0.9) / slats - 12, w * 0.84, 4);
      ctx.restore();
    }
    ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(w * 0.3, 0); ctx.lineTo(w * 0.3, h); ctx.moveTo(w * 0.7, 0); ctx.lineTo(w * 0.7, h); ctx.stroke();
  },
  grout(ctx, w, h, r, dmg) {
    ctx.fillStyle = dmg ? '#5b5f4a' : '#c9ccc9';
    ctx.fillRect(0, 0, w, h);
    const s = 118;
    for (let y = 0; y < h; y += s) for (let x = 0; x < w; x += s) {
      ctx.fillStyle = '#f4f6f6'; ctx.fillRect(x + 5, y + 5, s - 10, s - 10);
      ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(x + 10, y + 10, s * 0.3, 6);
    }
    if (dmg) noise(ctx, w, h * 0.4, r, ['rgba(30,40,20,0.5)', 'rgba(20,20,20,0.4)'], 2500, 4);
  },
  keys(ctx, w, h, r) {
    ctx.fillStyle = '#d6cbb8'; ctx.fillRect(0, 0, w, h);
    noise(ctx, w, h, r, ['#cbbfa9', '#e0d6c4'], 20000, 3);
    const key = (x, y, rot) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
      ctx.fillStyle = '#b8b8b0'; ctx.beginPath(); ctx.arc(0, 0, 44, 0, 7); ctx.fill();
      ctx.fillStyle = '#d6cbb8'; ctx.beginPath(); ctx.arc(-12, 0, 13, 0, 7); ctx.fill();
      ctx.fillStyle = '#b8b8b0'; ctx.fillRect(30, -14, 190, 28);
      for (let i = 0; i < 5; i++) ctx.fillRect(110 + i * 22, 14, 12, 14 + (i % 3) * 8);
      ctx.restore();
    };
    key(w * 0.25, h * 0.35, 0.2); key(w * 0.3, h * 0.65, -0.15);
    ctx.fillStyle = '#1f2937';
    ctx.beginPath(); ctx.roundRect(w * 0.62, h * 0.35, 150, 220, 40); ctx.fill();
    ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(w * 0.62 + 75, h * 0.35 + 80, 22, 0, 7); ctx.fill();
    ctx.strokeStyle = '#9ca3af'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(w * 0.62 + 75, h * 0.35 - 10, 30, 0, 7); ctx.stroke();
  },
  fridge(ctx, w, h, r, dmg) {
    ctx.fillStyle = '#eef2f3'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#fef9c3'; ctx.fillRect(w * 0.1, 0, w * 0.8, h * 0.06);
    [0.3, 0.55].forEach((y, i) => {
      ctx.fillStyle = 'rgba(186,230,253,0.55)'; ctx.fillRect(w * 0.08, h * y, w * 0.84, 18);
      ctx.fillStyle = '#94a3b8'; ctx.fillRect(w * 0.08, h * y + 18, w * 0.84, 4);
      if (dmg && i === 0) {
        ctx.strokeStyle = '#334155'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(w * 0.4, h * y); ctx.lineTo(w * 0.47, h * y + 18); ctx.lineTo(w * 0.52, h * y + 4); ctx.lineTo(w * 0.6, h * y + 18); ctx.stroke();
      }
    });
    ctx.fillStyle = 'rgba(203,213,225,0.7)';
    ctx.fillRect(w * 0.1, h * 0.7, w * 0.38, h * 0.25); ctx.fillRect(w * 0.52, h * 0.7, w * 0.38, h * 0.25);
  },
  oven(ctx, w, h) {
    ctx.fillStyle = '#111827'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#1f2937'; ctx.fillRect(w * 0.08, h * 0.08, w * 0.84, h * 0.84);
    ctx.strokeStyle = '#9ca3af'; ctx.lineWidth = 5;
    [0.38, 0.65].forEach((y) => {
      ctx.beginPath(); ctx.moveTo(w * 0.1, h * y); ctx.lineTo(w * 0.9, h * y); ctx.stroke();
      for (let x = 0.12; x < 0.9; x += 0.04) { ctx.beginPath(); ctx.moveTo(w * x, h * y); ctx.lineTo(w * x, h * y + 14); ctx.stroke(); }
    });
    ctx.fillStyle = 'rgba(251,146,60,0.35)'; ctx.fillRect(w * 0.15, h * 0.12, w * 0.7, 10);
  },
  door(ctx, w, h) {
    ctx.fillStyle = '#e7e5e4'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#7c2d12'; ctx.fillRect(w * 0.3, h * 0.04, w * 0.4, h * 0.96);
    ctx.strokeStyle = '#5a200c'; ctx.lineWidth = 6;
    ctx.strokeRect(w * 0.34, h * 0.1, w * 0.32, h * 0.33); ctx.strokeRect(w * 0.34, h * 0.5, w * 0.32, h * 0.42);
    ctx.fillStyle = '#d4af37';
    ctx.beginPath(); ctx.arc(w * 0.64, h * 0.47, 14, 0, 7); ctx.fill();
    ctx.fillRect(w * 0.625, h * 0.4, 18, 22);
  },
  sink(ctx, w, h) {
    ctx.fillStyle = '#cbd5e1'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.ellipse(w * 0.5, h * 0.6, w * 0.3, h * 0.25, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#e2e8f0'; ctx.beginPath(); ctx.ellipse(w * 0.5, h * 0.62, w * 0.24, h * 0.18, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#475569'; ctx.beginPath(); ctx.arc(w * 0.5, h * 0.66, 14, 0, 7); ctx.fill();
    ctx.fillStyle = '#94a3b8'; ctx.fillRect(w * 0.47, h * 0.18, 34, 110); ctx.fillRect(w * 0.47, h * 0.18, 120, 26);
  },
  room(ctx, w, h, r) {
    ctx.fillStyle = '#e7e2d8'; ctx.fillRect(0, 0, w, h * 0.65);
    ctx.fillStyle = '#a98b67'; ctx.fillRect(0, h * 0.65, w, h * 0.35);
    for (let i = 0; i < 12; i++) { ctx.fillStyle = i % 2 ? '#9c7f5c' : '#b39573'; ctx.fillRect(0, h * 0.65 + i * 22, w, 2); }
    ctx.fillStyle = '#bfdbfe'; ctx.fillRect(w * 0.55, h * 0.12, w * 0.3, h * 0.35);
    ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 10; ctx.strokeRect(w * 0.55, h * 0.12, w * 0.3, h * 0.35);
    ctx.fillStyle = '#f5f5f4'; ctx.fillRect(w * 0.1, h * 0.15, w * 0.22, h * 0.5);
    noise(ctx, w, h, r, ['rgba(0,0,0,0.02)'], 3000);
  },
};

function paint(kind, seed, dmg = false) {
  const c = document.createElement('canvas');
  c.width = 960;
  c.height = 720;
  const ctx = c.getContext('2d');
  (SCENES[kind] || SCENES.room)(ctx, c.width, c.height, rng(seed), dmg);
  return c;
}

async function shot(kind, seed, dmg, meta) {
  return stampAndStore(paint(kind, seed, dmg), meta);
}

function signatureDataUrl(name) {
  const c = document.createElement('canvas');
  c.width = 600;
  c.height = 160;
  const ctx = c.getContext('2d');
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  let x = 30;
  ctx.moveTo(x, 100);
  for (let i = 0; i < name.length; i++) {
    const cx = x + 18, up = 40 + ((i * 37) % 50);
    ctx.bezierCurveTo(x + 6, 100 - up, cx + 10, 100 - up, cx, 110 - (i % 3) * 8);
    x += 24;
  }
  ctx.bezierCurveTo(x, 130, x + 60, 120, x + 120, 95);
  ctx.stroke();
  return c.toDataURL('image/png');
}

export async function buildSeed() {
  const now = Date.now();

  /* ---------------- Renter: Apt 4B ---------------- */
  const address = '418 Linden Ave, Apt 4B, Portland, OR 97214';
  const rooms = buildRenterRooms();
  const byKey = (k) => rooms.find((r) => r.key === k);
  let t = now - 1000 * 60 * 38;
  const tick = () => (t += 1000 * (25 + Math.floor(Math.random() * 40)));

  const mark = async (roomKey, idx, status, extra = {}, scenes = []) => {
    const item = byKey(roomKey).items[idx];
    item.status = status;
    item.markedAt = tick();
    Object.assign(item, extra);
    for (const [kind, seed] of scenes) {
      item.photos.push(await shot(kind, seed, true, { address, label: `${byKey(roomKey).name} — ${item.name}`, ts: tick() }));
    }
  };

  await mark('door', 0, 'good');
  await mark('door', 1, 'good');
  await mark('door', 2, 'good');
  await mark('door', 3, 'good');
  await mark('door', 4, 'good');
  await mark('living', 0, 'issue', { tags: ['Pre-Existing Scratch/Dent'], note: 'Six nail holes above the couch wall plus a long scuff. Left by previous tenant.' }, [['wall', 11], ['wall', 12]]);
  await mark('living', 1, 'issue', { tags: ['Stain/Wear'], note: 'Dark brown stain approx. 5 in. wide near the closet door.' }, [['carpet', 21]]);
  await mark('living', 2, 'good');
  await mark('living', 3, 'good');
  await mark('kitchen', 0, 'good');
  await mark('kitchen', 1, 'issue', { tags: ['Dirty Upon Arrival', 'Stain/Wear'], note: 'All four drip pans heavily burnt/stained on arrival.' }, [['stove', 31]]);
  await mark('kitchen', 2, 'good');
  await mark('kitchen', 3, 'issue', { tags: ['Pre-Existing Scratch/Dent'], note: 'Burn ring to the left of the stove and several knife scratches.' }, [['counter', 41]]);
  await mark('windows', 0, 'issue', { tags: ['Broken/Not Working'], note: 'Living room window: 3 slats bent.' }, [['blinds', 51]]);

  const renterApt = {
    id: uid('apt'),
    sample: true,
    nickname: 'Apt 4B - Move-In Day',
    address: '418 Linden Ave, Portland, OR 97214',
    state: 'OR',
    unit: '4B',
    fullAddress: address,
    landlordEmail: 'leasing@lindenapartments.example',
    landlordName: 'Linden Property Management',
    tenantName: 'Alex Morgan',
    leaseStart: todayISO(),
    deposit: 1650,
    createdAt: now - 1000 * 60 * 40,
    rooms,
    moveIn: { completedAt: null, sentAt: null, durationSec: null },
    moveOut: { date: '', forwardingAddress: '', shots: {}, completedAt: null, sentAt: null, acknowledged: {} },
    disputes: [],
  };

  /* ---------------- Landlord ---------------- */
  const llAddr = '2200 Willow Ct, Unit 12, Austin, TX 78704';
  const unitRooms = buildLandlordRooms('1br1ba');
  let lt = new Date('2025-12-01T10:05:00').getTime();
  const ltick = () => (lt += 1000 * (40 + Math.floor(Math.random() * 50)));
  const baseline = {
    'Entry & Keys': { 'Keys / Fobs': [['keys', 61]], 'Front Door & Locks': [['door', 62]], 'Walls / Paint': [['wall', 63]] },
    'Living Room': { 'Walls / Paint': [['wall', 64]], Flooring: [['carpet', 65]], Blinds: [['blinds', 66]] },
    Kitchen: {
      'Refrigerator & Shelves': [['fridge', 67]],
      'Oven / Range & Racks': [['oven', 68], ['stove', 69]],
      Countertops: [['counter', 70]],
    },
    Bedroom: { 'Walls / Paint': [['wall', 71]], Flooring: [['carpet', 72]], Blinds: [['blinds', 73]] },
    Bathroom: { 'Sink & Faucet': [['sink', 74]], 'Tub / Shower & Grout': [['grout', 75]] },
  };
  for (const room of unitRooms) {
    for (const item of room.items) {
      const scenes = baseline[room.name]?.[item.name] || [];
      for (const [kind, seed] of scenes) {
        item.moveIn.photos.push(await shot(kind, seed, false, { address: llAddr, label: `MOVE-IN • ${room.name} — ${item.name}`, ts: ltick() }));
      }
      item.moveIn.note = scenes.length ? 'Good condition.' : '';
    }
  }

  const studioRooms = buildLandlordRooms('studio');

  const units = [
    {
      id: uid('unit'),
      sample: true,
      name: 'Willow Court #12',
      address: llAddr,
      state: 'TX',
      template: '1br1ba',
      tenantName: 'Jordan Rivera',
      tenantEmail: 'jordan.rivera@example.com',
      leaseStart: '2025-12-01',
      leaseEnd: '2026-11-30',
      deposit: 1800,
      refundDays: 30,
      rooms: unitRooms,
      moveInSignoff: { name: 'Jordan Rivera', signature: signatureDataUrl('Jordan Rivera'), ts: new Date('2025-12-01T10:42:00').getTime() },
      moveOut: { date: todayISO(), startedAt: null, completedAt: null, durationSec: null, forwardingAddress: '81 Cedar Ln, Austin, TX 78702', landlordSignature: null },
      createdAt: new Date('2025-11-28T09:00:00').getTime(),
    },
    {
      id: uid('unit'),
      sample: true,
      name: 'Harbor Lofts #3',
      address: '75 Harbor St, Unit 3, Austin, TX 78701',
      state: 'TX',
      template: 'studio',
      tenantName: 'Sam Patel',
      tenantEmail: 'sam.patel@example.com',
      leaseStart: todayISO(),
      leaseEnd: '',
      deposit: 1200,
      refundDays: 30,
      rooms: studioRooms,
      moveInSignoff: null,
      moveOut: { date: '', startedAt: null, completedAt: null, durationSec: null, forwardingAddress: '', landlordSignature: null },
      createdAt: now,
    },
  ];

  return {
    version: 1,
    role: null,
    settings: { timestamping: true, lastBackupAt: null },
    renter: { apartments: [renterApt] },
    landlord: { units, priceBook: DEFAULT_PRICE_BOOK, company: 'Willow & Harbor Property Co.' },
  };
}
