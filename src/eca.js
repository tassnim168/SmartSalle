import { ROOM_IDS, ROOMS, DEVICES, THRESHOLDS } from './config.js';

// Moteur ECA : chaque règle = Événement (capteur) → Condition → Action.
// - hystérésis : seuil d'entrée ≠ seuil de sortie
// - temporisation : la condition doit durer `delay` secondes
// - jamais de décision sur une valeur indisponible ou ancienne
// - règles « ui » : elles adaptent l'interface elle-même
// - apprentissage : une règle refusée 3 fois peut être désactivée par l'utilisateur
//   (sauf les règles de sécurité : safety: true)

const val = (s) => (s && s.status === 'ok' ? s.value : null);
const hasDev = (d) => (id) => ROOMS[id].devices.includes(d);
const hasSensor = (s) => (id) => ROOMS[id].sensors.includes(s);
const onList = (dv, skip = []) =>
  Object.entries(dv).filter(([k, on]) => on && !skip.includes(k)).map(([k]) => k);
const pad = (h) => String(Math.floor(h)).padStart(2, '0');

const DARK_EXIT = THRESHOLDS.dark + 40;
const SMOKE_EXIT = THRESHOLDS.smoke - 15;
const HEAT_MARGIN = 1.5;

function roomCtx(id, r, env) {
  const rd = r.readings;
  return {
    id, rd, dv: r.devices, env, present: !!rd.presence.value,
    T: val(rd.temperature), L: val(rd.luminosity), S: val(rd.smoke), W: val(rd.window),
    Tst: rd.temperature.status, Lst: rd.luminosity.status,
  };
}

export const RULES = [
  // ---------- Règles sur les appareils ----------
  {
    id: 'heat', event: 'temperature', applies: hasDev('ac'), delay: 5, auto: true,
    enter: (c) => c.T != null && c.T > c.env.prefs.comfortTemp && c.present && !c.dv.ac,
    exit: (c) => c.dv.ac || !c.present || c.T == null || c.T < c.env.prefs.comfortTemp - HEAT_MARGIN,
    key: 'rec.ac', cond: 'why.heat',
    actions: (c) => [{ room: c.id, device: 'ac', on: true }],
    params: (c) => ({ v: c.T?.toFixed(1), th: c.env.prefs.comfortTemp }),
    hyst: (c) => `> ${c.env.prefs.comfortTemp} °C → < ${c.env.prefs.comfortTemp - HEAT_MARGIN} °C`,
  },
  {
    id: 'heatLocked', event: 'temperature', applies: hasDev('ac'), delay: 0, disabled: true,
    enter: (c) => c.Tst !== 'ok' && c.present && !c.dv.ac,
    key: 'rec.ac', reasonKey: 'rec.needsTemp', cond: 'why.heatLocked',
    actions: () => [], params: () => ({}),
  },
  {
    id: 'lamp', event: 'luminosity', applies: hasDev('lamp'), delay: 4, auto: true,
    enter: (c) => c.L != null && c.L < THRESHOLDS.dark && c.present && !c.dv.lamp,
    exit: (c) => c.dv.lamp || !c.present || c.L == null || c.L > DARK_EXIT,
    key: 'rec.lamp', cond: 'why.lamp',
    actions: (c) => [{ room: c.id, device: 'lamp', on: true }],
    params: (c) => ({ v: Math.round(c.L ?? 0), th: THRESHOLDS.dark }),
    hyst: () => `< ${THRESHOLDS.dark} lx → > ${DARK_EXIT} lx`,
  },
  {
    id: 'lampLocked', event: 'luminosity', applies: hasDev('lamp'), delay: 0, disabled: true,
    enter: (c) => c.Lst !== 'ok' && c.present && !c.dv.lamp,
    key: 'rec.lamp', reasonKey: 'rec.needsLux', cond: 'why.lampLocked',
    actions: () => [], params: () => ({}),
  },
  {
    id: 'offAll', event: 'presence', applies: () => true, delay: 10, auto: true,
    enter: (c) => !c.present && onList(c.dv, ['oven']).length > 0,
    key: 'rec.offAll', cond: 'why.offAll',
    actions: (c) => onList(c.dv, ['oven']).map((device) => ({ room: c.id, device, on: false })),
    params: (c) => ({ n: onList(c.dv, ['oven']).length }),
  },
  {
    id: 'smoke', event: 'smoke', applies: hasSensor('smoke'), delay: 0, auto: true, safety: true,
    enter: (c) => c.S != null && c.S > THRESHOLDS.smoke,
    exit: (c) => c.S == null || c.S < SMOKE_EXIT,
    key: 'rec.smoke', cond: 'why.smoke',
    actions: (c) => {
      const a = [];
      if (c.dv.oven) a.push({ room: c.id, device: 'oven', on: false });
      if (!c.dv.hood) a.push({ room: c.id, device: 'hood', on: true });
      return a;
    },
    params: (c) => ({ v: Math.round(c.S ?? 0), th: THRESHOLDS.smoke }),
    hyst: () => `> ${THRESHOLDS.smoke} ppm → < ${SMOKE_EXIT} ppm`,
  },
  {
    id: 'ovenAway', event: 'presence', applies: hasDev('oven'), delay: 0, auto: true, safety: true,
    enter: (c) => c.dv.oven && !c.present,
    key: 'rec.oven', cond: 'why.ovenAway',
    actions: (c) => [{ room: c.id, device: 'oven', on: false }],
    params: () => ({}),
  },
  // Activité déduite : cuisson (four allumé + cuisine occupée) → hotte
  {
    id: 'cookingHood', event: 'presence', applies: hasDev('oven'), delay: 6, auto: true,
    enter: (c) => c.dv.oven && c.present && !c.dv.hood,
    exit: (c) => !c.dv.oven || !c.present || c.dv.hood,
    key: 'rec.hood', cond: 'why.cookingHood',
    actions: (c) => [{ room: c.id, device: 'hood', on: true }],
    params: () => ({}),
  },
  // Paramètre « fenêtre » : la clim refroidit dehors
  {
    id: 'windowAc', event: 'window', delay: 8, auto: true,
    applies: (id) => hasDev('ac')(id) && hasSensor('window')(id),
    enter: (c) => c.W === true && c.dv.ac,
    exit: (c) => c.W !== true || !c.dv.ac,
    key: 'rec.windowAc', cond: 'why.windowAc',
    actions: (c) => [{ room: c.id, device: 'ac', on: false }],
    params: () => ({ w: DEVICES.ac.watts }),
  },
  {
    id: 'energy', scope: 'global', event: 'power', delay: 5, auto: false,
    enter: (c) => c.total > c.env.prefs.powerGoal,
    exit: (c) => c.total < c.env.prefs.powerGoal * 0.9,
    key: 'rec.energy', cond: 'why.energy',
    actions: (c) => {
      const a = [];
      for (const id of ROOM_IDS) {
        if (!c.rooms[id].readings.presence.value)
          for (const [d, on] of Object.entries(c.rooms[id].devices)) if (on) a.push({ room: id, device: d, on: false });
      }
      if (!a.length) {
        for (const id of ROOM_IDS) for (const d of ['ac', 'tv']) if (c.rooms[id].devices[d]) a.push({ room: id, device: d, on: false });
      }
      return a;
    },
    params: (c, a) => ({
      w: a.reduce((s, x) => s + DEVICES[x.device].watts, 0),
      v: Math.round(c.total), th: c.env.prefs.powerGoal,
    }),
    hyst: (c) => `> ${c.env.prefs.powerGoal} W → < ${Math.round(c.env.prefs.powerGoal * 0.9)} W`,
  },

  // ---------- Règles d'adaptation de l'INTERFACE ----------
  {
    id: 'uiNight', scope: 'global', kind: 'ui', event: 'hour', delay: 3, auto: true,
    enter: (c) => c.env.night,
    key: 'rec.uiNight', cond: 'why.uiNight',
    actions: (c) => (c.env.ui.night ? [] : [{ ui: 'night', on: true }]),
    params: (c) => ({ h: pad(c.env.hour), from: c.env.prefs.nightStart, to: c.env.prefs.nightEnd }),
    hyst: (c) => `${c.env.prefs.nightStart} h → ${c.env.prefs.nightEnd} h`,
  },
  {
    id: 'uiDay', scope: 'global', kind: 'ui', event: 'hour', delay: 3, auto: true,
    enter: (c) => !c.env.night,
    key: 'rec.uiDay', cond: 'why.uiDay',
    actions: (c) => (c.env.ui.night ? [{ ui: 'night', on: false }] : []),
    params: (c) => ({ h: pad(c.env.hour), from: c.env.prefs.nightStart, to: c.env.prefs.nightEnd }),
    hyst: (c) => `${c.env.prefs.nightStart} h → ${c.env.prefs.nightEnd} h`,
  },
  {
    id: 'uiFocus', scope: 'global', kind: 'ui', event: 'alerts', delay: 3, auto: true,
    enter: (c) => c.env.canFocus && c.env.alertCount >= 3,
    exit: (c) => !c.env.canFocus || c.env.alertCount <= 1,
    key: 'rec.uiFocus', cond: 'why.uiFocus',
    actions: (c) => (c.env.ui.focus ? [] : [{ ui: 'focus', on: true }]),
    params: (c) => ({ n: c.env.alertCount }),
    hyst: () => '≥ 3 → ≤ 1',
  },
  {
    id: 'uiUnfocus', scope: 'global', kind: 'ui', event: 'alerts', delay: 4, auto: true,
    enter: (c) => c.env.ui.focus && (!c.env.canFocus || c.env.alertCount <= 1),
    key: 'rec.uiUnfocus', cond: 'why.uiUnfocus',
    actions: (c) => (c.env.ui.focus ? [{ ui: 'focus', on: false }] : []),
    params: (c) => ({ n: c.env.alertCount }),
    hyst: () => '≥ 3 → ≤ 1',
  },
  // Adaptation à l'USAGE : manipulations ratées → boutons et texte agrandis
  {
    id: 'uiBigTargets', scope: 'global', kind: 'ui', event: 'usage', delay: 2, auto: true,
    enter: (c) => c.env.profile !== 'child' && c.env.usageErrors >= 3,
    exit: (c) => c.env.usageErrors === 0,
    key: 'rec.uiBigTargets', cond: 'why.uiBigTargets',
    actions: (c) => (c.env.ui.bigTargets ? [] : [{ ui: 'bigTargets', on: true }]),
    params: (c) => ({ n: c.env.usageErrors }),
    hyst: () => '≥ 3 → 0 (60 s)',
  },
  {
    id: 'uiNormalTargets', scope: 'global', kind: 'ui', event: 'usage', delay: 90, auto: true,
    enter: (c) => c.env.ui.bigTargets && c.env.usageErrors === 0,
    key: 'rec.uiNormalTargets', cond: 'why.uiNormalTargets',
    actions: (c) => (c.env.ui.bigTargets ? [{ ui: 'bigTargets', on: false }] : []),
    params: () => ({}),
    hyst: () => '0 erreur / 60 s',
  },
  // Les erreurs continuent malgré l'agrandissement : on PROPOSE (jamais d'office) l'interface senior
  {
    id: 'uiSuggestSenior', scope: 'global', kind: 'ui', event: 'usage', delay: 2, auto: false,
    enter: (c) => c.env.canFocus && c.env.profile !== 'senior' && c.env.ui.bigTargets && c.env.errorsAfterAdapt >= 3,
    exit: (c) => !c.env.ui.bigTargets || c.env.errorsAfterAdapt === 0,
    key: 'rec.suggestSenior', cond: 'why.suggestSenior',
    actions: () => [{ profile: 'senior' }],
    params: (c) => ({ n: c.env.errorsAfterAdapt }),
    hyst: () => '≥ 3 / 60 s',
  },
];

export const initialEca = () => ({ now: 0, states: {}, proposals: [], pending: [], journal: [] });

// Un pas du moteur (appelé chaque seconde). Phases : idle → pending → active → done | refused.
// env = { prefs, hour, night, ui, alertCount, canFocus, passive, profile,
//         usageErrors, errorsAfterAdapt, muted, learnCandidates, refusals }
export function stepEca(eca, rooms, mode, env) {
  const now = eca.now + 1;
  const total = ROOM_IDS.reduce((a, id) => a + rooms[id].readings.power.value, 0);
  const states = { ...eca.states };
  const proposals = [];
  const pending = [];
  const fire = [];
  const muted = env.muted || {};

  for (const rule of RULES) {
    if (muted[rule.id]) continue; // règle désactivée par l'utilisateur (apprentissage)

    const targets = rule.scope === 'global' ? [null] : ROOM_IDS.filter((id) => rule.applies(id));
    for (const room of targets) {
      const key = room ? `${rule.id}@${room}` : rule.id;
      const c = room ? roomCtx(room, rooms[room], env) : { rooms, total, env };
      const actions = rule.actions(c);
      const usable = rule.disabled || actions.length > 0;
      const enter = usable && rule.enter(c);
      const exit = !usable || (rule.exit ? rule.exit(c) : !rule.enter(c));

      let { phase, since } = states[key] || { phase: 'idle', since: now };
      if (phase === 'idle' && enter) { phase = 'pending'; since = now; }
      if (phase === 'pending') {
        if (!enter) phase = 'idle';
        else if (now - since >= rule.delay) { phase = 'active'; since = now; }
      } else if (phase !== 'idle' && exit) {
        phase = 'idle'; // fin de l'épisode : la règle est de nouveau armée
      }

      if (phase === 'pending') {
        pending.push({ id: key, key: rule.key, params: rule.params(c, actions), room, left: Math.max(0, rule.delay - (now - since)) });
      }
      if (phase === 'active') {
        const p = {
          id: key, rule: rule.id, room, kind: rule.kind, safety: !!rule.safety,
          event: rule.event, key: rule.key, cond: rule.cond,
          params: rule.params(c, actions), actions, disabled: !!rule.disabled, reasonKey: rule.reasonKey,
          hyst: rule.hyst ? rule.hyst(c) : null, delay: rule.delay, since,
        };
        // Initiative : mode Auto, ou profil passif (enfant, senior) pour les adaptations d'interface
        const autoApply = mode === 'auto' || (rule.kind === 'ui' && env.passive);
        if (autoApply && rule.auto && !rule.disabled) { fire.push(p); phase = 'done'; }
        else proposals.push(p);
      }
      states[key] = { phase, since };
    }
  }

  // Apprentissage : suggestion refusée / annulée 3 fois → proposer de ne plus la faire
  for (const rid of env.learnCandidates || []) {
    proposals.push({
      id: `learn@${rid}`, rule: 'learn', room: null, kind: 'learn', safety: false,
      event: 'refusals', key: 'rec.learnMute', cond: 'why.learnMute',
      params: { name: `@rule.${rid}`, n: env.refusals?.[rid] ?? 3 },
      actions: [{ mute: rid }], disabled: false, hyst: null, delay: 0, since: now,
    });
  }

  return { eca: { ...eca, now, states, proposals, pending }, fire };
}

let seq = 0;
export function makeEntry(p, mode, inverse = []) {
  return {
    id: `${Date.now()}-${seq++}`, at: Date.now(), mode, undone: false,
    ruleKey: p.id, rule: p.rule, room: p.room, event: p.event, key: p.key, cond: p.cond,
    params: p.params, hyst: p.hyst, delay: p.delay, inverse,
  };
}