import React, { useState } from 'react';
import { useStore } from '../store.js';
import { useT } from '../i18n.js';
import { ROOM_IDS, ROOMS, PROFILES } from '../config.js';
import KidSuggestions from './KidSuggestions.jsx';

const ROOM_EMOJI = { salon: '🛋️', cuisine: '🍳' };
const DEV_EMOJI = { lamp: '💡', ac: '❄️', tv: '📺', oven: '🔥', hood: '🌀' };
const DEV_COLOR = {
  lamp: '#ffc83d', ac: '#35c9e8', tv: '#a98bff', oven: '#ff7a3d', hood: '#2fcf9b',
};
const FACE = { ok: '😊', degraded: '🤔', warn: '😮', danger: '😱' };

// Étoiles = nombre d'appareils allumés (aucune lecture nécessaire)
function Stars({ roomId }) {
  const devices = useStore((s) => s.rooms[roomId].devices);
  const list = ROOMS[roomId].devices;
  return (
    <span className="k-stars" aria-hidden="true">
      {list.map((d) => (
        <i key={d} className={devices[d] ? 'on' : ''}>★</i>
      ))}
    </span>
  );
}

function Sky() {
  const daylight = useStore((s) => s.daylight);
  const day = daylight >= 0.4;
  return (
    <span className={`k-sky ${day ? 'day' : 'night'}`} aria-hidden="true">
      {day ? '☀️' : '🌙'}
    </span>
  );
}

function DeviceTile({ roomId, device }) {
  const t = useT();
  const on = useStore((s) => s.rooms[roomId].devices[device]);
  const toggle = useStore((s) => s.toggleDevice);
  const profile = useStore((s) => s.profile);
  const [shake, setShake] = useState(false);
  const blocked = !on && (PROFILES[profile].blocked || []).includes(device);

  const click = () => {
    if (!toggle(roomId, device)) {
      setShake(true);
      setTimeout(() => setShake(false), 600);
    }
  };

  return (
    <button
      className={`k-dev ${on ? 'on' : ''} ${blocked ? 'locked' : ''} ${shake ? 'shake' : ''}`}
      style={{ '--c': DEV_COLOR[device] || 'var(--accent)' }}
      role="switch"
      aria-checked={on}
      aria-label={t(`device.${device}`)}
      onClick={click}
    >
      <span className="k-bubble">
        <span className="k-emoji">{DEV_EMOJI[device]}</span>
      </span>
      {blocked && <span className="k-lock" aria-hidden="true">🔒</span>}
      <span className="k-switch" aria-hidden="true"><i /></span>
    </button>
  );
}

export default function KidView({ ev }) {
  const t = useT();
  const selected = useStore((s) => s.selected);
  const select = useStore((s) => s.select);

  // ----- Liste des pièces -----
  if (!selected) {
    return (
      <section className="k-wrap" aria-label={t('nav.rooms')}>
        {/* Suggestion en emojis + étoiles et trophées */}
        <KidSuggestions />

        <div className="k-hello" aria-hidden="true">
          <Sky />
          <span className="k-hello-home">🏡</span>
        </div>

        <div className="k-rooms">
          {ROOM_IDS.map((id) => {
            const status = ev.rooms[id].status;
            return (
              <button
                key={id}
                className={`k-room ${status}`}
                aria-label={t(`room.${id}`)}
                onClick={() => select(id)}
              >
                <span className="k-face">{FACE[status]}</span>
                <span className="k-bubble big">
                  <span className="k-emoji">{ROOM_EMOJI[id]}</span>
                </span>
                <Stars roomId={id} />
              </button>
            );
          })}
        </div>
      </section>
    );
  }

  // ----- Détail d'une pièce -----
  const status = ev.rooms[selected].status;
  return (
    <section className="k-wrap" aria-label={t(`room.${selected}`)}>
      <KidSuggestions />

      <div className={`k-banner ${status}`}>
        <button className="k-back" onClick={() => select(null)} aria-label={t('common.back')}>
          <span aria-hidden="true">⬅️</span>
        </button>

        <span className="k-bubble big">
          <span className="k-emoji">{ROOM_EMOJI[selected]}</span>
        </span>

        <Stars roomId={selected} />
        <span className="k-face">{FACE[status]}</span>
        <Sky />
      </div>

      <div className="k-devices">
        {ROOMS[selected].devices.map((d) => (
          <DeviceTile key={d} roomId={selected} device={d} />
        ))}
      </div>
    </section>
  );
}