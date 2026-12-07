import React, { useState } from 'react';
import { useStore } from '../store.js';
import { useT } from '../i18n.js';
import { ROOMS, SENSORS, DEVICES, PROFILES } from '../config.js';
import Icon from './Icon.jsx';
import { RecList } from './Proposals.jsx';

export function AlertList({ alerts, t, onPick }) {
  return (
    <ul className="alerts">
      {alerts.map((a) => {
        const params = { ...a.params, sensor: a.sensor ? t(`sensor.${a.sensor}`) : undefined };
        return (
          <li key={a.id} className={`alert ${a.level}`}>
            <Icon name="alert" />
            <span>{t(a.key, params)}</span>
            {onPick && a.room && (
              <button className="link" onClick={() => onPick(a.room)}>{t(`room.${a.room}`)}</button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function fmt(v, decimals) {
  return Number(v).toFixed(decimals);
}

function SensorCard({ id, sensor, reading, t }) {
  const meta = SENSORS[sensor];
  const st = reading.status || 'ok';
     let main;
  if (sensor === 'presence') {
    main = t(reading.value ? 'presence.occupied' : 'presence.empty');
  } else if (sensor === 'window') {
    main = st === 'unavailable' ? '—' : t(reading.value ? 'window.open' : 'window.closed');
  } else if (st === 'unavailable') {
    main = '—';
  } else {
    main = `${fmt(reading.value, meta.decimals)} ${meta.unit}`;
  }
  return (
    <div className={`sensor ${st}`}>
      <div className="sensor-head">
        <Icon name={meta.icon} />
        <span>{t(`sensor.${sensor}`)}</span>
      </div>
      <div className="sensor-value"><bdi dir="ltr">{main}</bdi></div>
      {sensor !== 'presence' && sensor !== 'power' && (
        <span className={`badge ${st}`}>{t(`sensor.state.${st}`)}</span>
      )}
        {st === 'unavailable' && reading.lastValid != null && sensor !== 'window' && (
        <small className="muted">
          {t('sensor.lastKnown', { v: fmt(reading.lastValid, meta.decimals), u: meta.unit })}
        </small>
      )}
    </div>
  );
}

function DeviceToggle({ roomId, device, on, locked, t }) {
  const toggle = useStore((s) => s.toggleDevice);
  const [denied, setDenied] = useState(false);
  const icon = DEVICES[device].icon;
  const click = () => {
    const ok = toggle(roomId, device);
    setDenied(!ok);
    if (!ok) setTimeout(() => setDenied(false), 2500);
  };
  return (
    <li className={`device ${on ? 'on' : ''} ${locked ? 'locked' : ''}`}>
      <button className="device-btn" role="switch" aria-checked={on} aria-disabled={locked || undefined}
        onClick={click}>
        <span className="device-icon"><Icon name={locked ? 'lock' : icon} size={22} /></span>
        <span className="device-name">{t(`device.${device}`)}</span>
        <span className="device-state">{t(on ? 'device.on' : 'device.off')}</span>
        <span className="switch" aria-hidden="true"><i /></span>
      </button>
      {(locked || denied) && <small className="warn-text">{t('device.locked')}</small>}
    </li>
  );
}

function SosaBlock({ roomId, room, t }) {
  const now = new Date().toISOString();
  const obs = ROOMS[roomId].sensors.map((s) => ({
    '@type': 'sosa:Observation',
    'sosa:madeBySensor': `${roomId}/${s}-sensor`,
    'sosa:observedProperty': `smartsalle:${s}`,
    'sosa:hasSimpleResult': room.readings[s].value,
    'sosa:resultTime': now,
    'smartsalle:quality': room.readings[s].status || 'ok',
  }));
  const thing = {
    '@context': 'https://www.w3.org/2019/wot/td/v1',
    title: `${roomId}-lamp`,
    properties: { status: { type: 'boolean', readOnly: true } },
    actions: { toggle: { description: 'Allumer ou éteindre' } },
  };
  return (
    <details className="sosa">
      <summary>{t('panel.sosa')}</summary>
      <pre>{JSON.stringify(obs.slice(0, 2), null, 1)}</pre>
      <pre>{JSON.stringify(thing, null, 1)}</pre>
    </details>
  );
}

export default function RoomPanel({ roomId, ev }) {
  const t = useT();
  const room = useStore((s) => s.rooms[roomId]);
  const select = useStore((s) => s.select);
  const profile = useStore((s) => s.profile);
  const proposals = useStore((s) => s.eca.proposals);
  const simple = PROFILES[profile].simple;
  const info = ev.rooms[roomId];
  const cfg = ROOMS[roomId];
  const sensors = cfg.sensors.filter((s) => !(simple && s === 'power'));
  const recs = proposals.filter((p) => p.room === roomId);

  return (
    <section className="panel" aria-labelledby="room-title">
      <button className="btn ghost back" onClick={() => select(null)}>
        <Icon name="back" size={18} /> {t('common.back')}
      </button>
      <div className="panel-head">
        <h2 id="room-title">{t(`room.${roomId}`)}</h2>
        <span className={`badge big ${info.status}`}>{t(`status.${info.status}`)}</span>
      </div>

      <h3>{t('panel.alerts')}</h3>
      {info.alerts.length ? <AlertList alerts={info.alerts} t={t} /> : <p className="muted">{t('panel.ok')}</p>}

      {recs.length > 0 && (
        <>
          <h3>{t('panel.recs')}</h3>
          <RecList recs={recs} />
        </>
      )}

      <h3>{t('panel.sensors')}</h3>
      <div className="sensors">
        {sensors.map((s) => (
          <SensorCard key={s} id={roomId} sensor={s} reading={room.readings[s]} t={t} />
        ))}
      </div>

      <h3>{t('panel.devices')}</h3>
      <ul className="devices">
        {cfg.devices.map((d) => {
          const dep = DEVICES[d].dependsOn;
          const locked = !room.devices[d] && dep && room.readings[dep]?.status === 'unavailable';
          return <DeviceToggle key={d} roomId={roomId} device={d} on={room.devices[d]} locked={!!locked} t={t} />;
        })}
      </ul>

      {!simple && <SosaBlock roomId={roomId} room={room} t={t} />}
    </section>
  );
}