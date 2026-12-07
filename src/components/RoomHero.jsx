import React, { useEffect, useState } from 'react';
import { useStore } from '../store.js';
import { useT } from '../i18n.js';

/**
 * Bannière affichée en haut de l'interface d'une pièce.
 * - Si tu ajoutes /public/rooms/salon.jpg et /public/rooms/cuisine.jpg, ces photos sont utilisées.
 * - Sinon, une illustration vectorielle s'affiche (jour/nuit selon `daylight`).
 */

/* ---------- Résolution de l'image de la pièce ----------
   1) src/assets/**  : importée par Vite (ex. src/assets/salon.jpg ou src/assets/rooms/salon.jpg)
   2) public/rooms/<id>.(jpg|jpeg|png|webp) : servie telle quelle
   3) sinon : illustration vectorielle                                                         */
const ASSETS = import.meta.glob('../assets/**/*.{jpg,jpeg,png,webp,avif}', { eager: true });
const ALIASES = { salon: ['salon', 'sallon', 'living', 'livingroom'], cuisine: ['cuisine', 'kitchen'] };

function imageCandidates(roomId) {
  const names = ALIASES[roomId] || [roomId];
  const list = [];
  for (const [path, mod] of Object.entries(ASSETS)) {
    const base = path.split('/').pop().replace(/\.[^.]+$/, '').toLowerCase();
    if (names.includes(base)) list.push(mod.default || mod);
  }
  const root = import.meta.env.BASE_URL || '/';
  for (const n of names) {
    for (const ext of ['jpg', 'jpeg', 'png', 'webp']) list.push(`${root}rooms/${n}.${ext}`);
  }
  return list;
}

const BUILDINGS = [
  [0, 70, 40], [38, 40, 30], [66, 95, 44], [108, 55, 34], [140, 85, 42],
  [182, 48, 30], [210, 100, 46], [254, 62, 36], [288, 78, 40], [326, 52, 32], [356, 90, 44],
];

function Skyline({ id, night }) {
  return (
    <g>
      <rect width="400" height="190" fill={`url(#${id}-sky)`} />
      {BUILDINGS.map(([x, h, w], i) => (
        <g key={i}>
          <rect x={x} y={190 - h} width={w} height={h} fill={night ? '#151a3d' : '#a9c4e6'} />
          {night && [0, 1, 2, 3].map((r) => [0, 1].map((c) => (
            ((i + r * 3 + c) % 3 !== 0) && h > 40 + r * 14 && (
              <rect key={`${r}${c}`} x={x + 7 + c * 14} y={190 - h + 8 + r * 16} width="6" height="8" fill="#ffd27a" opacity="0.85" />
            )
          )))}
        </g>
      ))}
    </g>
  );
}

function SalonScene({ night, lampOn, tvOn }) {
  return (
    <svg viewBox="0 0 640 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="s-wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={night ? '#1a1f45' : '#efe9de'} />
          <stop offset="1" stopColor={night ? '#0e1230' : '#d9d0c0'} />
        </linearGradient>
        <linearGradient id="s-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={night ? '#0b1030' : '#9fd6ff'} />
          <stop offset="1" stopColor={night ? '#3a3a7a' : '#e6f4ff'} />
        </linearGradient>
        <radialGradient id="s-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffd27a" stopOpacity="0.7" />
          <stop offset="1" stopColor="#ffd27a" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="640" height="300" fill="url(#s-wall)" />
      {/* baie vitrée */}
      <g transform="translate(40 20)">
        <Skyline id="s" night={night} />
        <rect width="400" height="190" fill="none" stroke={night ? '#05070f' : '#fff'} strokeWidth="6" />
        <rect x="130" width="5" height="190" fill={night ? '#05070f' : '#fff'} />
        <rect x="265" width="5" height="190" fill={night ? '#05070f' : '#fff'} />
      </g>
      {/* rideau */}
      <rect x="20" y="10" width="34" height="230" rx="10" fill={night ? '#2a2650' : '#d8cfe8'} />
      {/* sol */}
      <rect y="232" width="640" height="68" fill={night ? '#1b1a33' : '#b98e65'} />
      <rect y="232" width="640" height="4" fill={night ? '#0d0d1e' : '#8e6a47'} />
      {/* tapis */}
      <ellipse cx="270" cy="268" rx="190" ry="22" fill={night ? '#3b3480' : '#8b7bff'} opacity="0.55" />
      {/* canapé */}
      <rect x="90" y="150" width="270" height="62" rx="20" fill={night ? '#4a3fa8' : '#5f4fd1'} />
      <rect x="72" y="176" width="46" height="64" rx="16" fill={night ? '#3a3190' : '#4f40b8'} />
      <rect x="332" y="176" width="46" height="64" rx="16" fill={night ? '#3a3190' : '#4f40b8'} />
      <rect x="112" y="188" width="226" height="48" rx="14" fill={night ? '#5446c4' : '#7a6bf0'} />
      <rect x="150" y="160" width="52" height="40" rx="12" fill="#ffd27a" opacity="0.9" transform="rotate(-8 176 180)" />
      <rect x="262" y="162" width="52" height="40" rx="12" fill="#5cc8ff" opacity="0.9" transform="rotate(8 288 182)" />
      {/* table basse */}
      <ellipse cx="270" cy="262" rx="70" ry="12" fill={night ? '#2b2438' : '#a97b52'} />
      <rect x="258" y="250" width="22" height="6" rx="2" fill="#e9e2d6" />
      {/* fauteuil */}
      <rect x="470" y="188" width="84" height="46" rx="16" fill={night ? '#6a5a8a' : '#a89cc8'} />
      <rect x="480" y="150" width="64" height="52" rx="16" fill={night ? '#5a4c7a' : '#968ab8'} />
      {/* lampadaire */}
      {lampOn && <circle cx="590" cy="110" r="120" fill="url(#s-glow)" />}
      <rect x="588" y="120" width="4" height="116" fill="#2b2f3a" />
      <path d="M568 124 L612 124 L602 92 L578 92 Z" fill={lampOn ? '#ffe8b0' : '#e9e2d6'} />
      {/* TV */}
      {tvOn && <rect x="430" y="40" width="130" height="74" rx="4" fill="#78b9ff" opacity="0.9" />}
    </svg>
  );
}

function CuisineScene({ night, ovenOn, hoodOn, smoke }) {
  return (
    <svg viewBox="0 0 640 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="c-wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={night ? '#1b2142' : '#e8ecf5'} />
          <stop offset="1" stopColor={night ? '#0f1431' : '#d3d9e8'} />
        </linearGradient>
        <linearGradient id="c-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={night ? '#0b1030' : '#9fd6ff'} />
          <stop offset="1" stopColor={night ? '#3a3a7a' : '#e6f4ff'} />
        </linearGradient>
        <radialGradient id="c-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffd27a" stopOpacity="0.65" />
          <stop offset="1" stopColor="#ffd27a" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="640" height="300" fill="url(#c-wall)" />
      {/* fenêtre */}
      <g transform="translate(330 40)">
        <rect width="150" height="100" fill="url(#c-sky)" />
        <rect width="150" height="100" fill="none" stroke={night ? '#05070f' : '#fff'} strokeWidth="5" />
        <rect x="73" width="4" height="100" fill={night ? '#05070f' : '#fff'} />
      </g>
      {/* suspensions */}
      {[190, 290].map((x) => (
        <g key={x}>
          <circle cx={x} cy="64" r="60" fill="url(#c-glow)" opacity={night ? 1 : 0.5} />
          <rect x={x - 1} y="0" width="2" height="44" fill="#2b2f3a" />
          <path d={`M${x - 20} 60 L${x + 20} 60 L${x + 12} 42 L${x - 12} 42 Z`} fill="#f4efe6" />
        </g>
      ))}
      {/* placard haut + hotte */}
      <rect x="20" y="30" width="110" height="80" rx="6" fill={night ? '#2a3050' : '#f7f8fb'} />
      <rect x="520" y="14" width="100" height="40" rx="6" fill={night ? '#2a3050' : '#f7f8fb'} />
      <rect x="190" y="116" width="120" height="14" rx="4" fill={hoodOn ? '#b4ecd3' : '#c4cad6'} />
      <rect x="236" y="70" width="28" height="48" fill="#c4cad6" />
      {/* frigo */}
      <rect x="548" y="70" width="80" height="190" rx="10" fill={night ? '#cfd4de' : '#dfe3ea'} />
      <rect x="560" y="104" width="6" height="40" rx="3" fill="#9aa3b5" />
      <rect x="560" y="170" width="6" height="30" rx="3" fill="#9aa3b5" />
      <rect x="548" y="148" width="80" height="3" fill="#aab1bf" />
      {/* plan de travail */}
      <rect x="0" y="190" width="548" height="12" fill="#3d424e" />
      <rect x="0" y="202" width="548" height="98" fill={night ? '#c9cddb' : '#eef0f5'} />
      {[20, 120, 220, 320, 420].map((x) => (
        <rect key={x} x={x} y="212" width="86" height="76" rx="6" fill={night ? '#dfe2ec' : '#f9fafc'} />
      ))}
      {/* four allumé */}
      <rect x="205" y="224" width="76" height="40" rx="6" fill={ovenOn ? '#ff9a52' : '#161a22'} />
      {/* plaque */}
      <rect x="190" y="186" width="106" height="6" rx="2" fill="#0f1218" />
      {[215, 270].map((x) => (
        <ellipse key={x} cx={x} cy="186" rx="16" ry="3" fill={ovenOn ? '#ff8a3d' : '#2a2e39'} />
      ))}
      {/* casserole */}
      <rect x="203" y="160" width="26" height="26" rx="3" fill="#b9bfcc" />
      {/* évier */}
      <rect x="380" y="186" width="70" height="4" rx="2" fill="#7d8496" />
      <rect x="412" y="160" width="4" height="26" fill="#cfd5e0" />
      {/* fumée */}
      {smoke > 50 && [0, 1, 2, 3].map((i) => (
        <circle key={i} cx={216 + i * 6} cy={150 - i * 22} r={14 + i * 7} fill="#8d939e" opacity={Math.min(0.5, smoke / 200) - i * 0.06} />
      ))}
    </svg>
  );
}

/* Photo (ou illustration de secours) d'une pièce — réutilisée par l'interface senior */
export function RoomPhoto({ roomId }) {
  const room = useStore((s) => s.rooms[roomId]);
  const daylight = useStore((s) => s.daylight);
  const [idx, setIdx] = useState(0);
  useEffect(() => { setIdx(0); }, [roomId]);
  const src = imageCandidates(roomId)[idx];
  const night = daylight < 0.4;

  if (src) return <img key={src} src={src} alt="" onError={() => setIdx((i) => i + 1)} />;
  if (roomId === 'salon') return <SalonScene night={night} lampOn={!!room.devices.lamp} tvOn={!!room.devices.tv} />;
  if (roomId === 'cuisine') {
    return <CuisineScene night={night} ovenOn={!!room.devices.oven} hoodOn={!!room.devices.hood} smoke={room.readings?.smoke?.value ?? 0} />;
  }
  return null;
}

export default function RoomHero({ roomId, ev, large = false }) {
  const t = useT();
  const room = useStore((s) => s.rooms[roomId]);
  const select = useStore((s) => s.select);
  const status = ev.rooms[roomId].status;
  const devices = Object.values(room.devices);
  const active = devices.filter(Boolean).length;

  return (
    <div className={`room-hero ${large ? 'large' : ''}`}>
      <RoomPhoto roomId={roomId} />

      <button className="btn room-hero-back" onClick={() => select(null)}>
        <span aria-hidden="true">🏠</span> {t('nav.overview')}
      </button>

      <div className="room-hero-body">
        <h2>{t(`room.${roomId}`)}</h2>
        <div className="room-hero-chips">
          <span className="hero-chip">⚡ {active}/{devices.length} {t('roomhero.devices')}</span>
          <span className="hero-chip">{room.presence ? '🧍' : '🚪'} {t(room.presence ? 'roomhero.present' : 'roomhero.absent')}</span>
          {status && <span className="hero-chip"><i className={`dot ${status}`} /> {t(`status.${status}`)}</span>}
        </div>
      </div>
    </div>
  );
}