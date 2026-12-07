import React from 'react';
import { useStore } from '../store.js';
import { useT } from '../i18n.js';
import { SCENARIOS } from '../scenarios.js';
import { ROOM_IDS, ROOMS } from '../config.js';
import Icon from './Icon.jsx';

export default function DemoPanel() {
  const t = useT();
  const open = useStore((s) => s.demoOpen);
  const toggleDemo = useStore((s) => s.toggleDemo);
  const scenarioId = useStore((s) => s.scenarioId);
  const applyScenario = useStore((s) => s.applyScenario);
  const daylight = useStore((s) => s.daylight);
  const setDaylight = useStore((s) => s.setDaylight);
  const rooms = useStore((s) => s.rooms);
  const setPresence = useStore((s) => s.setPresence);
  const setFault = useStore((s) => s.setFault);
  const running = useStore((s) => s.running);
  const toggleRunning = useStore((s) => s.toggleRunning);
  const hour = useStore((s) => s.hour);
const setHour = useStore((s) => s.setHour);
const setWindow = useStore((s) => s.setWindow);

  if (!open) return null;
  return (
    <aside className="demo" aria-label={t('demo.title')}>
      <div className="demo-head">
        <h2>{t('demo.title')}</h2>
        <button className="icon-btn" onClick={toggleDemo} aria-label={t('common.close')}><Icon name="x" /></button>
      </div>

      <button className="btn" onClick={toggleRunning} aria-pressed={!running}>
        <Icon name={running ? 'pause' : 'play'} size={18} /> {t(running ? 'demo.run' : 'demo.pause')}
      </button>

      <h3>{t('demo.scenarios')}</h3>
      <ul className="scenarios">
        {SCENARIOS.map((s) => (
          <li key={s.id}>
            <button className={`scenario ${scenarioId === s.id ? 'active' : ''}`}
              aria-pressed={scenarioId === s.id} onClick={() => applyScenario(s.id)}>
              <strong>{t(`scenario.${s.id}`)}</strong>
              <small>{t(`scenario.${s.id}.d`)}</small>
            </button>
          </li>
        ))}
      </ul>

      <h3>{t('demo.daylight')}</h3>
      <input type="range" min="0" max="1" step="0.01" value={daylight}
        onChange={(e) => setDaylight(Number(e.target.value))} aria-label={t('demo.daylight')} />
      <h3>{t('demo.hour')} : <bdi dir="ltr">{hour} h</bdi></h3>
<input type="range" min="0" max="23" step="1" value={hour}
  onChange={(e) => setHour(Number(e.target.value))} aria-label={t('demo.hour')} />
      {ROOM_IDS.map((id) => (
        <fieldset key={id} className="demo-room">
          <legend>{t(`room.${id}`)}</legend>
          <label className="check">
            <input type="checkbox" checked={rooms[id].presence} onChange={(e) => setPresence(id, e.target.checked)} />
            {t('demo.presence')}
          </label>
          <label className="check">
  <input type="checkbox" checked={!!rooms[id].windowOpen} onChange={(e) => setWindow(id, e.target.checked)} />
  {t('demo.window')}
</label>
          <small className="muted">{t('demo.faults')}</small>
          {ROOMS[id].faultable.map((sensor) => {
            const cur = rooms[id].faults[sensor] || 'none';
            return (
              <div key={sensor} className="fault-row">
                <span>{t(`sensor.${sensor}`)}</span>
                <div className="seg" role="group" aria-label={t(`sensor.${sensor}`)}>
                  {['none', 'stale', 'unavailable'].map((f) => (
                    <button key={f} className={cur === f ? 'on' : ''} aria-pressed={cur === f}
                      onClick={() => setFault(id, sensor, f === 'none' ? undefined : f)}>
                      {t(`demo.fault.${f}`)}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </fieldset>
      ))}
    </aside>
  );
}
