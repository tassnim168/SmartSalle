import React from 'react';
import { useStore } from '../store.js';
import { useT } from '../i18n.js';
import { ROOM_IDS } from '../config.js';

export default function SavingsCard() {
  const t = useT();
  const rooms = useStore((s) => s.rooms);
  const goal = useStore((s) => s.prefs.powerGoal);
  const savings = useStore((s) => s.savings);
  const lastGain = useStore((s) => s.lastGain);
  useStore((s) => s.eca.now); // re-rendu chaque seconde (disparition du « Bravo »)

  const total = ROOM_IDS.reduce((a, id) => a + rooms[id].readings.power.value, 0);
  const pct = Math.min(100, Math.round((total / goal) * 100));
  const over = total > goal;
  const fresh = lastGain && Date.now() - lastGain.at < 8000;

  return (
    <section className="gcard save" aria-labelledby="save-title">
      <div className="save-head">
        <h3 id="save-title">{t('save.title')}</h3>
        {fresh && <span className="save-gain" role="status">{t('save.gain', { w: lastGain.w })}</span>}
      </div>

      <div className="save-gauge" role="progressbar" aria-valuemin={0} aria-valuemax={goal} aria-valuenow={Math.round(total)}>
        <i className={over ? 'over' : ''} style={{ width: `${pct}%` }} />
      </div>
      <p className="save-line">
        <span>{t('save.now', { w: Math.round(total) })}</span>
        <span className={`badge ${over ? 'warn' : ''}`}>{t(over ? 'save.over' : 'save.under')}</span>
      </p>
      <small className="muted">{t('save.goal', { w: goal })}</small>

      <p className="save-saved">
        {savings.n > 0 ? t('save.saved', { w: savings.w, n: savings.n }) : t('save.hint')}
      </p>
      {savings.n > 0 && <small className="muted">{t('save.kwh', { k: (savings.w / 1000).toFixed(2) })}</small>}
    </section>
  );
}