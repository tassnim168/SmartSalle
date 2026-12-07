import React from 'react';
import { useStore } from '../store.js';
import { useT } from '../i18n.js';

export default function Preferences() {
  const t = useT();
  const prefs = useStore((s) => s.prefs);
  const setPref = useStore((s) => s.setPref);
  const resetPrefs = useStore((s) => s.resetPrefs);
  const learn = useStore((s) => s.learn);
  const unmuteRule = useStore((s) => s.unmuteRule);

  const muted = Object.keys(learn.muted).filter((k) => learn.muted[k]);

  const row = (key, label, min, max, step, unit) => (
    <label className="pref-row" key={key}>
      <span>{label}</span>
      <input
        type="range" min={min} max={max} step={step} value={prefs[key]}
        onChange={(e) => setPref(key, e.target.value)}
      />
      <bdi dir="ltr" className="pref-val">{prefs[key]} {unit}</bdi>
    </label>
  );

  return (
    <details className="gcard prefs">
      <summary>{t('prefs.title')}</summary>
      {row('comfortTemp', t('prefs.comfort'), 22, 32, 0.5, '°C')}
      {row('powerGoal', t('prefs.powerGoal'), 1000, 4000, 100, 'W')}
      {row('nightStart', t('prefs.nightStart'), 18, 23, 1, 'h')}
      {row('nightEnd', t('prefs.nightEnd'), 3, 10, 1, 'h')}

      <h4 className="pref-sub">{t('prefs.muted')}</h4>
      {muted.length === 0 ? (
        <p className="muted pref-hint">{t('prefs.noneMuted')}</p>
      ) : (
        <ul className="pref-muted">
          {muted.map((id) => (
            <li key={id}>
              <span>{t(`rule.${id}`)}</span>
              <button className="btn" type="button" onClick={() => unmuteRule(id)}>{t('prefs.unmute')}</button>
            </li>
          ))}
        </ul>
      )}

      <p className="muted pref-hint">{t('prefs.hint')}</p>
      <button className="btn" type="button" onClick={resetPrefs}>{t('prefs.reset')}</button>
    </details>
  );
}