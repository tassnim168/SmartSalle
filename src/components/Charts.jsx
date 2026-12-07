import React, { useState } from 'react';
import { useStore } from '../store.js';
import { useT } from '../i18n.js';
import { ROOM_IDS, DEVICES } from '../config.js';

const COLORS = { lamp: '#ffd27a', ac: '#58b8ff', tv: '#b08cff', oven: '#ff7a3d', hood: '#39d99b', standby: '#8b93ad' };
const LOCALE = { fr: 'fr-FR', en: 'en-US', ar: 'ar-TN' };
const DATA = {
  week: [28, 34, 22, 36, 30, 38, 32],
  month: [210, 180, 240, 220, 260, 300, 330, 310, 250, 230, 200, 190],
  year: [2400, 2650, 2500, 2800, 2700],
};

function Card({ title, right, children, wide }) {
  return (
    <div className={`gcard ${wide ? 'wide' : ''}`}>
      <div className="gcard-head"><h3>{title}</h3>{right}</div>
      {children}
    </div>
  );
}

function AreaChart({ data, max }) {
  const W = 400, H = 140;
  const top = Math.max(max * 1.15, ...data, 1);
  const y = (v) => H - (v / top) * (H - 6);
  const pts = data.map((v, i) => [(i / Math.max(data.length - 1, 1)) * W, y(v)]);
  const line = pts.map((p) => p.join(',')).join(' ');
  const area = pts.length > 1 ? `M0,${H} ${pts.map((p) => `L${p[0]},${p[1]}`).join(' ')} L${W},${H} Z` : '';
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="area" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="areaG" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.55" />
          <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <line x1="0" x2={W} y1={y(max)} y2={y(max)} className="spark-th" />
      {area && <path d={area} fill="url(#areaG)" />}
      {pts.length > 1 && <polyline points={line} className="spark-line" />}
    </svg>
  );
}

function Donut({ parts, total }) {
  const R = 40, C = 2 * Math.PI * R;
  const sum = parts.reduce((a, p) => a + p.w, 0) || 1;
  let off = 0;
  return (
    <svg viewBox="0 0 100 100" className="donut" aria-hidden="true">
      <circle cx="50" cy="50" r={R} fill="none" stroke="var(--card2)" strokeWidth="12" />
      {parts.map((p) => {
        const len = (p.w / sum) * C;
        const el = (
          <circle key={p.k} cx="50" cy="50" r={R} fill="none" stroke={COLORS[p.k]} strokeWidth="12"
            strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-off} transform="rotate(-90 50 50)" />
        );
        off += len;
        return el;
      })}
      <text x="50" y="54" textAnchor="middle" className="donut-t">{Math.round(total)} W</text>
    </svg>
  );
}

export default function Charts() {
  const t = useT();
  const lang = useStore((s) => s.lang);
  const rooms = useStore((s) => s.rooms);
  const history = useStore((s) => s.history);
  const goal = useStore((s) => s.prefs.powerGoal); // objectif réglable (Préférences)
  const [range, setRange] = useState('week');

  const total = ROOM_IDS.reduce((a, id) => a + rooms[id].readings.power.value, 0);
  const byDev = {};
  for (const id of ROOM_IDS)
    for (const [d, on] of Object.entries(rooms[id].devices)) if (on) byDev[d] = (byDev[d] || 0) + DEVICES[d].watts;
  const parts = [{ k: 'standby', w: 20 * ROOM_IDS.length }, ...Object.entries(byDev).map(([k, w]) => ({ k, w }))];

  const vals = DATA[range];
  const maxV = Math.max(...vals);
  const label = (i) => {
    if (range === 'week') return new Date(2024, 0, 1 + i).toLocaleDateString(LOCALE[lang], { weekday: 'short' });
    if (range === 'month') return new Date(2024, i, 1).toLocaleDateString(LOCALE[lang], { month: 'short' });
    return String(new Date().getFullYear() - 4 + i);
  };

  return (
    <div className="charts">
      <Card title={t('chart.live')} right={<strong>{Math.round(total)} W</strong>} wide>
        <AreaChart data={history} max={goal} />
        <small className="muted">{t('overview.history')} · {t('overview.threshold', { w: goal })}</small>
      </Card>

      <Card title={t('chart.rooms')}>
        <ul className="hbars">
          {ROOM_IDS.map((id) => {
            const w = rooms[id].readings.power.value;
            return (
              <li key={id}>
                <span>{t(`room.${id}`)}</span>
                <div className="track"><i style={{ width: `${Math.min(100, (w / goal) * 100)}%` }} /></div>
                <bdi dir="ltr">{Math.round(w)} W</bdi>
              </li>
            );
          })}
        </ul>
      </Card>

      <Card title={t('chart.devices')}>
        <div className="donut-wrap">
          <Donut parts={parts} total={total} />
          <ul className="legend">
            {parts.map((p) => (
              <li key={p.k}><i style={{ background: COLORS[p.k] }} />{p.k === 'standby' ? t('chart.standby') : t(`device.${p.k}`)}</li>
            ))}
          </ul>
        </div>
      </Card>

      <Card wide title={t('chart.energy')} right={
        <div className="seg" role="group">
          {['week', 'month', 'year'].map((r) => (
            <button key={r} className={range === r ? 'on' : ''} aria-pressed={range === r} onClick={() => setRange(r)}>
              {t(`chart.${r}`)}
            </button>
          ))}
        </div>
      }>
        <div className="bars">
          {vals.map((v, i) => (
            <div key={i} className="bar-col" title={String(v)}>
              <div className="bar"><i style={{ height: `${(v / maxV) * 100}%` }} /></div>
              <small>{label(i)}</small>
            </div>
          ))}
        </div>
        <small className="muted">{t('chart.sample')}</small>
      </Card>
    </div>
  );
}