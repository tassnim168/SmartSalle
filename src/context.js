import { ROOM_IDS, ROOMS, THRESHOLDS, DEFAULT_PREFS } from './config.js';

const RANK = { ok: 0, degraded: 1, warn: 2, danger: 3 };
const LEVEL_TO_STATUS = { info: 'ok', degraded: 'degraded', warn: 'warn', danger: 'danger' };

// Contexte temporel : l'heure est-elle dans la plage de nuit réglée par l'utilisateur ?
export function isNight(hour, prefs = DEFAULT_PREFS) {
  const a = prefs.nightStart;
  const b = prefs.nightEnd;
  return a > b ? hour >= a || hour < b : hour >= a && hour < b;
}

// Contexte secondaire : activités déduites à partir de plusieurs capteurs.
export function inferActivities(rooms) {
  const out = [];
  for (const id of ROOM_IDS) {
    const r = rooms[id];
    const present = !!r.readings.presence.value;
    if (present && r.devices.oven) out.push({ id: 'cooking', room: id });
    if (present && r.devices.tv) out.push({ id: 'tv', room: id });
  }
  if (ROOM_IDS.every((id) => !rooms[id].readings.presence.value)) out.push({ id: 'away', room: null });
  return out;
}

// Nombre d'alertes significatives (hors simples informations)
export function countAlerts(ev) {
  const all = [...ev.global.alerts, ...ROOM_IDS.flatMap((id) => ev.rooms[id].alerts)];
  return all.filter((a) => a.level !== 'info').length;
}

// Fonction pure : lectures de capteurs → alertes et état de chaque pièce.
// Les actions sont gérées par le moteur ECA (eca.js).
export function evaluate(rooms, prefs = DEFAULT_PREFS) {
  const out = { rooms: {}, global: { alerts: [], total: 0 }, danger: [] };

  for (const id of ROOM_IDS) {
    const r = rooms[id];
    const rd = r.readings;
    const dv = r.devices;
    const present = rd.presence.value;
    const alerts = [];

    out.global.total += rd.power.value;

    // 1) Données indisponibles ou anciennes : jamais de valeur inventée.
    for (const key of ['temperature', 'luminosity', 'smoke', 'window']) {
      const s = rd[key];
      if (!s) continue;
      if (s.status === 'unavailable') {
        alerts.push({ id: `${id}-${key}-off`, level: 'degraded', key: `alert.${key}Unavailable`, room: id });
      } else if (s.status === 'stale') {
        alerts.push({ id: `${id}-${key}-stale`, level: 'degraded', key: 'alert.stale', sensor: key, room: id });
      }
    }

    // 2) Température (seuil réglé par l'utilisateur)
    if (ROOMS[id].devices.includes('ac')) {
      const T = rd.temperature;
      if (T.status === 'ok' && T.value > prefs.comfortTemp && present && !dv.ac) {
        alerts.push({ id: `${id}-heat`, level: 'warn', key: 'alert.heat', params: { v: T.value.toFixed(1) }, room: id });
      }
    }

    // 3) Luminosité
    const L = rd.luminosity;
    if (present && !dv.lamp && L.status === 'ok' && L.value < THRESHOLDS.dark) {
      alerts.push({ id: `${id}-dark`, level: 'info', key: 'alert.dark', params: { v: Math.round(L.value) }, room: id });
    }

    // 4) Pièce vide avec appareils allumés
    const onDevices = Object.entries(dv).filter(([, on]) => on).map(([k]) => k);
    if (!present && onDevices.length) {
      alerts.push({ id: `${id}-emptyOn`, level: 'info', key: 'alert.emptyOn', params: { n: onDevices.length }, room: id });
    }

    // 5) Cuisine : fumée et four
    if (rd.smoke) {
      const S = rd.smoke;
      if (S.status === 'ok' && S.value > THRESHOLDS.smoke) {
        alerts.push({ id: `${id}-smoke`, level: 'danger', key: 'alert.smoke', params: { v: Math.round(S.value) }, room: id });
      }
    }
    if (dv.oven) {
      if (present) {
        alerts.push({ id: `${id}-ovenOn`, level: 'info', key: 'alert.ovenOn', room: id });
      } else {
        alerts.push({ id: `${id}-ovenAway`, level: 'danger', key: 'alert.ovenUnattended', room: id });
      }
    }

    let status = 'ok';
    for (const a of alerts) {
      const s = LEVEL_TO_STATUS[a.level];
      if (RANK[s] > RANK[status]) status = s;
    }
    out.rooms[id] = { status, alerts };
    out.danger.push(...alerts.filter((a) => a.level === 'danger'));
  }

  // 6) Énergie
    if (out.global.total > prefs.powerGoal) {
    out.global.alerts.push({ id: 'energy', level: 'warn', key: 'alert.energy', params: { w: Math.round(out.global.total) } });
  }

  return out;
}

export function worstStatus(ev) {
  let worst = 'ok';
  for (const id of ROOM_IDS) if (RANK[ev.rooms[id].status] > RANK[worst]) worst = ev.rooms[id].status;
  return worst;
}