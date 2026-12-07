import { create } from 'zustand';
import { ROOM_IDS, ROOMS, DEVICES, PROFILES, PARENT_PIN, DEFAULT_PREFS } from './config.js';
import { SCENARIOS } from './scenarios.js';
import { initialEca, stepEca, makeEntry, RULES } from './eca.js';
import { evaluate, countAlerts, isNight } from './context.js';
import { api, OFFLINE_FALLBACK } from './api.js';

const rnd = (amp) => (Math.random() * 2 - 1) * amp;

// ---------- Cibles physiques de la simulation ----------
function targetTemp(room) {
  const d = room.devices;
  let t = room.baseTemp;
  if (d.oven) t += 4;
  if (d.tv) t += 0.8;
  if (d.ac) t -= 6;
  if (room.windowOpen) t += d.ac ? 3.5 : 1; // fenêtre ouverte : la clim est moins efficace
  return Math.max(t, 18);
}

function targetLux(room, id, daylight) {
  const base = daylight * 450 * ROOMS[id].lightFactor;
  return base + (room.devices.lamp ? 250 : 0) + (room.devices.tv ? 20 : 0);
}

function targetSmoke(room) {
  let t = room.smokeSource ? (room.devices.oven ? 140 : 80) : 5;
  if (room.devices.hood) t *= 0.25;
  if (room.windowOpen) t *= 0.8;
  return Math.max(t, 5);
}

export function powerOf(devices) {
  let w = 20; // veille
  for (const [k, on] of Object.entries(devices)) if (on) w += DEVICES[k].watts;
  return w;
}

// ---------- Lecture des capteurs (avec pannes) ----------
function read(prev, truth, fault) {
  const last = prev?.lastValid ?? truth;
  if (fault === 'unavailable') return { value: null, status: 'unavailable', lastValid: last };
  if (fault === 'stale') return { value: last, status: 'stale', lastValid: last };
  return { value: truth, status: 'ok', lastValid: truth };
}

function buildReadings(room, id, prev = {}) {
  const f = room.faults;
  const readings = {
    presence: { value: room.presence, status: 'ok' },
    temperature: read(prev.temperature, room.truth.temperature, f.temperature),
    luminosity: read(prev.luminosity, room.truth.luminosity, f.luminosity),
    power: { value: powerOf(room.devices), status: 'ok' },
  };
  if (ROOMS[id].sensors.includes('smoke')) {
    readings.smoke = read(prev.smoke, room.truth.smoke, f.smoke);
  }
  if (ROOMS[id].sensors.includes('window')) {
    readings.window = read(prev.window, room.windowOpen, f.window);
  }
  return readings;
}

function buildRoom(id, def, daylight, faults = {}) {
  const room = {
    presence: def.presence,
    baseTemp: def.baseTemp,
    smokeSource: !!def.smokeSource,
    windowOpen: !!def.windowOpen,
    devices: { ...def.devices },
    faults: { ...faults },
    truth: { temperature: 0, luminosity: 0, smoke: 5 },
    readings: {},
  };
  room.truth.temperature = targetTemp(room);
  room.truth.luminosity = targetLux(room, id, daylight);
  room.truth.smoke = targetSmoke(room);
  room.readings = buildReadings(room, id);
  return room;
}

function stepRoom(room, id, daylight) {
  const tt = targetTemp(room);
  const tl = targetLux(room, id, daylight);
  const ts = targetSmoke(room);
  const truth = {
    temperature: room.truth.temperature + (tt - room.truth.temperature) * 0.12 + rnd(0.05),
    luminosity: Math.max(0, room.truth.luminosity + (tl - room.truth.luminosity) * 0.35 + rnd(3)),
    smoke: Math.max(0, room.truth.smoke + (ts - room.truth.smoke) * 0.25 + rnd(0.5)),
  };
  const next = { ...room, truth };
  next.readings = buildReadings(next, id, room.readings);
  return next;
}

function withReadings(room, id) {
  return { ...room, readings: buildReadings(room, id, room.readings) };
}

function scenarioRooms(sc) {
  const rooms = {};
  for (const id of ROOM_IDS) rooms[id] = buildRoom(id, sc.rooms[id], sc.daylight, sc.faults?.[id]);
  return rooms;
}

// Applique des actions (appareils ET interface). Renvoie aussi :
// - les actions inverses (pour « annuler »)
// - la puissance réellement évitée (appareils qui étaient allumés et qu'on éteint)
function applyAll(rooms, ui, actions) {
  const nextRooms = { ...rooms };
  const nextUi = { ...ui };
  const inverse = [];
  let saved = 0;
  for (const a of actions) {
    if (a.ui) {
      inverse.push({ ui: a.ui, on: !!nextUi[a.ui] });
      nextUi[a.ui] = a.on;
    } else if (a.room) {
      const room = nextRooms[a.room];
      const was = !!room.devices[a.device];
      if (!a.on && was) saved += DEVICES[a.device].watts;
      inverse.push({ room: a.room, device: a.device, on: was });
      nextRooms[a.room] = withReadings({ ...room, devices: { ...room.devices, [a.device]: a.on } }, a.room);
    }
  }
  return { rooms: nextRooms, ui: nextUi, inverse: inverse.reverse(), saved };
}

// ---------- Stockage local (préférences, apprentissage, économies, étoiles) ----------
const PREFS_KEY = 'smartsalle.prefs';
const LEARN_KEY = 'smartsalle.learn';
const SAVINGS_KEY = 'smartsalle.savings';
const STARS_KEY = 'smartsalle.stars';

function load(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw) return { ...fallback, ...JSON.parse(raw) };
  } catch { /* ignore */ }
  return { ...fallback };
}
function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* ignore */ }
}

function clampPref(key, v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return DEFAULT_PREFS[key];
  if (key === 'comfortTemp') return Math.min(32, Math.max(22, Math.round(n * 2) / 2));
  if (key === 'powerGoal') return Math.min(4000, Math.max(1000, Math.round(n / 100) * 100));
  if (key === 'nightStart') return Math.min(23, Math.max(18, Math.round(n)));
  return Math.min(10, Math.max(3, Math.round(n)));
}

// Persuasion : cumul des économies attribuées aux suggestions + étoiles (retour positif)
function gainUpdate(s, saved) {
  if (!(saved > 0)) return {};
  const savings = { w: s.savings.w + saved, n: s.savings.n + 1 };
  const stars = s.stars + 1;
  save(SAVINGS_KEY, savings);
  save(STARS_KEY, { v: stars });
  return { savings, stars, lastGain: { w: saved, at: Date.now() } };
}

// Envoi au serveur (sans bloquer l'interface, sans erreur si hors ligne)
const sendLog = (profile, e) =>
  api.logAdaptation({
    id: e.id, at: e.at, profile, mode: e.mode, room: e.room, rule: e.rule, event: e.event,
    key: e.key, cond: e.cond, params: e.params, hyst: e.hyst, delay: e.delay,
  });

const MAX_LOG = 50;
const first = SCENARIOS[0];
const freshUi = () => ({ night: false, focus: false, bigTargets: false });

export const useStore = create((set, get) => ({
  lang: 'fr',
  profile: 'adult',
  themeMode: 'auto',
  selected: null,
  demoOpen: false,
  running: true,
  loggedIn: false,
  mode: 'manual', // 'manual' : le système propose / 'auto' : il agit et on peut annuler
  eca: initialEca(),
  scenarioId: first.id,
  daylight: first.daylight,
  hour: first.hour ?? 14,
  prefs: load(PREFS_KEY, DEFAULT_PREFS),
  ui: freshUi(), // adaptations de l'interface : mode nuit, mode concentré, grandes cibles
  usage: { events: [] }, // manipulations ratées { t, big, kind }
  learn: load(LEARN_KEY, { muted: {}, dismissed: {}, refusals: {} }),
  savings: load(SAVINGS_KEY, { w: 0, n: 0 }),
  stars: load(STARS_KEY, { v: 0 }).v,
  lastGain: null,
  platform: { mobile: false, touch: false, hasSpeech: false, reducedMotion: false },
  rooms: scenarioRooms(first),
  history: [],

  setLang: (lang) => set({ lang }),
  setThemeMode: (themeMode) => set({ themeMode }),
  setMode: (mode) => set({ mode }),
  select: (selected) => set({ selected }),
  toggleDemo: () => set((s) => ({ demoOpen: !s.demoOpen })),
  toggleRunning: () => set((s) => ({ running: !s.running })),
  setPlatform: (p) => set((s) => (JSON.stringify(s.platform) === JSON.stringify(p) ? {} : { platform: p })),

  // Renvoie true (connecté), false (code faux) ou 'locked' (trop d'essais).
  // Tous les profils sauf « child » exigent le code parent, à chaque connexion.
  login: async (profile, pin) => {
    if (profile !== 'child') {
      const r = await api.verifyPin(pin);
      if (r.offline) {
        if (!OFFLINE_FALLBACK || pin !== PARENT_PIN) return false;
      } else if (r.status === 429) {
        return 'locked';
      } else if (!r.ok) {
        return false;
      }
    }
    set((s) => ({
      profile, loggedIn: true, selected: null, demoOpen: false,
      ui: { ...s.ui, focus: false }, usage: { events: [] },
    }));
    get().loadJournal();
    return true;
  },

  logout: () => set({ loggedIn: false, selected: null, demoOpen: false }),

  // Recharge le journal enregistré (lecture seule : l'état précédent n'est plus connu).
  loadJournal: async () => {
    const r = await api.listAdaptations(MAX_LOG);
    if (!r.ok || !Array.isArray(r.data)) return;
    set((s) => {
      const have = new Set(s.eca.journal.map((e) => e.id));
      const old = r.data.filter((e) => !have.has(e.id)).map((e) => ({ ...e, inverse: [], old: true }));
      return { eca: { ...s.eca, journal: [...s.eca.journal, ...old].slice(0, MAX_LOG) } };
    });
  },

  applyScenario: (id) => {
    const sc = SCENARIOS.find((x) => x.id === id);
    if (!sc) return;
    set((s) => ({
      scenarioId: id, daylight: sc.daylight, hour: sc.hour ?? 14, rooms: scenarioRooms(sc), history: [],
      ui: freshUi(), usage: { events: [] },
      eca: { ...initialEca(), journal: s.eca.journal }, // on garde le journal
    }));
  },

  setDaylight: (daylight) => set({ daylight }),
  setHour: (hour) => set({ hour }),

  setPref: (key, value) =>
    set((s) => {
      const prefs = { ...s.prefs, [key]: clampPref(key, value) };
      save(PREFS_KEY, prefs);
      return { prefs };
    }),
  resetPrefs: () => {
    save(PREFS_KEY, DEFAULT_PREFS);
    set({ prefs: { ...DEFAULT_PREFS } });
  },

  // Réactiver une suggestion que l'utilisateur avait désactivée
  unmuteRule: (rid) =>
    set((s) => {
      const learn = {
        muted: { ...s.learn.muted, [rid]: false },
        dismissed: { ...s.learn.dismissed, [rid]: false },
        refusals: { ...s.learn.refusals, [rid]: 0 },
      };
      save(LEARN_KEY, learn);
      return { learn };
    }),

  // Adaptation à l'usage : une manipulation ratée (clics répétés, commande refusée)
  reportUsageError: (kind) =>
    set((s) => {
      const now = Date.now();
      const events = [...s.usage.events.filter((e) => now - e.t < 120000), { t: now, kind, big: s.ui.bigTargets }];
      return { usage: { events: events.slice(-30) } };
    }),

  setPresence: (roomId, value) =>
    set((s) => {
      const room = { ...s.rooms[roomId], presence: value };
      return { rooms: { ...s.rooms, [roomId]: withReadings(room, roomId) } };
    }),

  setWindow: (roomId, open) =>
    set((s) => {
      const room = { ...s.rooms[roomId], windowOpen: open };
      return { rooms: { ...s.rooms, [roomId]: withReadings(room, roomId) } };
    }),

  setFault: (roomId, sensor, fault) =>
    set((s) => {
      const room = { ...s.rooms[roomId], faults: { ...s.rooms[roomId].faults, [sensor]: fault } };
      return { rooms: { ...s.rooms, [roomId]: withReadings(room, roomId) } };
    }),

  // Retourne false si refusé : appareil interdit au profil (à l'allumage) ou donnée indisponible.
  toggleDevice: (roomId, device) => {
    const s = get();
    const room = s.rooms[roomId];
    const turningOn = !room.devices[device];
    const refuse = () => {
      if (s.profile !== 'child') get().reportUsageError('refused');
      return false;
    };
    if (turningOn && (PROFILES[s.profile].blocked || []).includes(device)) return refuse();
    const dep = DEVICES[device].dependsOn;
    if (turningOn && dep && room.readings[dep]?.status === 'unavailable') return refuse();
    const next = { ...room, devices: { ...room.devices, [device]: turningOn } };
    const update = { rooms: { ...s.rooms, [roomId]: withReadings(next, roomId) } };
    // Enfant : éteindre un appareil dans une pièce vide rapporte une étoile
    if (!turningOn && s.profile === 'child' && !room.presence) {
      update.stars = s.stars + 1;
      save(STARS_KEY, { v: update.stars });
    }
    set(update);
    return true;
  },

  applyActions: (actions) =>
    set((s) => {
      const r = applyAll(s.rooms, s.ui, actions);
      return { rooms: r.rooms, ui: r.ui };
    }),

  // ---------- Adaptations (moteur ECA) ----------
  acceptProposal: (id) => {
    const s = get();
    const p = s.eca.proposals.find((x) => x.id === id);
    if (!p || p.disabled) return false;

    const blocked = PROFILES[s.profile].blocked || [];
    const base = p.actions.filter((a) => (a.ui || a.room) && !(a.device && a.on && blocked.includes(a.device)));
    const r = applyAll(s.rooms, s.ui, base);

    // Actions « spéciales » : changement de profil, désactivation d'une suggestion
    const inverse = [...r.inverse];
    let profile = s.profile;
    let learn = s.learn;
    for (const a of p.actions) {
      if (a.profile) { inverse.push({ profile: s.profile }); profile = a.profile; }
      if (a.mute) {
        inverse.push({ unmute: a.mute });
        learn = { ...learn, muted: { ...learn.muted, [a.mute]: true } };
        save(LEARN_KEY, learn);
      }
    }

    const saved = p.safety ? 0 : r.saved; // les actions de sécurité ne comptent pas comme économies
    const entry = { ...makeEntry(p, 'manual', inverse), saved };
    set({
      rooms: r.rooms, ui: r.ui, profile, learn,
      ...gainUpdate(s, saved),
      eca: {
        ...s.eca,
        states: { ...s.eca.states, [id]: { phase: 'done', since: s.eca.now } },
        proposals: s.eca.proposals.filter((x) => x.id !== id),
        journal: [entry, ...s.eca.journal].slice(0, MAX_LOG),
      },
    });
    sendLog(s.profile, entry);
    return true;
  },

  // Refuser : on ne repropose pas tant que l'épisode est en cours, et on apprend du refus.
  refuseProposal: (id) => {
    const s = get();
    const p = s.eca.proposals.find((x) => x.id === id);
    if (!p) return;

    let learn = s.learn;
    if (p.rule === 'learn') {
      const rid = p.actions[0]?.mute; // « non, continuez à me le proposer » : on ne redemande plus
      learn = { ...learn, dismissed: { ...learn.dismissed, [rid]: true }, refusals: { ...learn.refusals, [rid]: 0 } };
    } else {
      learn = { ...learn, refusals: { ...learn.refusals, [p.rule]: (learn.refusals[p.rule] || 0) + 1 } };
    }
    save(LEARN_KEY, learn);

    const entry = makeEntry(p, 'refused');
    set({
      learn,
      eca: {
        ...s.eca,
        states: { ...s.eca.states, [id]: { phase: 'refused', since: s.eca.now } },
        proposals: s.eca.proposals.filter((x) => x.id !== id),
        journal: [entry, ...s.eca.journal].slice(0, MAX_LOG),
      },
    });
    sendLog(s.profile, entry);
  },

  // Adaptation de l'interface faite hors moteur (ex. thème automatique) : journalisée
  // pour qu'elle soit explicable (« Pourquoi ? ») et annulable.
  noteUiAdaptation: ({ rule, event, key, cond, params, hyst, inverse }) => {
    const s = get();
    const entry = {
      id: `${Date.now()}-ui${Math.random().toString(36).slice(2, 6)}`, at: Date.now(), mode: 'auto', undone: false,
      ruleKey: rule, rule, room: null, event, key, cond, params, hyst, delay: 0, inverse,
    };
    set({ eca: { ...s.eca, journal: [entry, ...s.eca.journal].slice(0, MAX_LOG) } });
    sendLog(s.profile, entry);
  },

  // Annuler une adaptation appliquée : restaure l'état. Une annulation compte comme un refus.
  undoEntry: (entryId) => {
    const s = get();
    const e = s.eca.journal.find((x) => x.id === entryId);
    if (!e || e.undone || e.mode === 'refused' || e.old) return;

    const r = applyAll(s.rooms, s.ui, e.inverse);
    let profile = s.profile;
    let learn = s.learn;
    for (const x of e.inverse) {
      if (x.profile) profile = x.profile;
      if (x.unmute) {
        learn = {
          ...learn,
          muted: { ...learn.muted, [x.unmute]: false },
          refusals: { ...learn.refusals, [x.unmute]: 0 },
        };
      }
    }
    if (e.rule !== 'learn' && e.rule !== 'uiTheme') {
      learn = { ...learn, refusals: { ...learn.refusals, [e.rule]: (learn.refusals[e.rule] || 0) + 1 } };
    }
    save(LEARN_KEY, learn);

    const tm = e.inverse.find((x) => x.themeMode);
    const gain = e.saved
      ? (() => {
          const savings = { w: Math.max(0, s.savings.w - e.saved), n: Math.max(0, s.savings.n - 1) };
          const stars = Math.max(0, s.stars - 1);
          save(SAVINGS_KEY, savings);
          save(STARS_KEY, { v: stars });
          return { savings, stars };
        })()
      : {};

    set({
      rooms: r.rooms, ui: r.ui, profile, learn, ...gain,
      ...(tm ? { themeMode: tm.themeMode } : {}),
      eca: {
        ...s.eca,
        states: { ...s.eca.states, [e.ruleKey]: { phase: 'refused', since: s.eca.now } },
        journal: s.eca.journal.map((x) => (x.id === entryId ? { ...x, undone: true } : x)),
      },
    });
    api.undoAdaptation(entryId);
  },

  tick: () => {
    const s = get();
    if (!s.running) return;
    let rooms = {};
    let total = 0;
    for (const id of ROOM_IDS) {
      rooms[id] = stepRoom(s.rooms[id], id, s.daylight);
      total += rooms[id].readings.power.value;
    }

    // Environnement transmis au moteur
    const passive = !!PROFILES[s.profile].kid || s.profile === 'senior';
    const nowMs = Date.now();
    const recent = s.usage.events.filter((e) => nowMs - e.t < 60000);
    const learnCandidates = RULES
      .filter((r) => !r.safety && !r.disabled && r.kind !== 'ui'
        && (s.learn.refusals[r.id] || 0) >= 3 && !s.learn.muted[r.id] && !s.learn.dismissed[r.id])
      .map((r) => r.id);

    const env = {
      prefs: s.prefs, hour: s.hour, night: isNight(s.hour, s.prefs), ui: s.ui,
      alertCount: countAlerts(evaluate(rooms, s.prefs)),
      canFocus: !passive, passive, profile: s.profile,
      usageErrors: recent.length,
      errorsAfterAdapt: recent.filter((e) => e.big).length,
      muted: s.learn.muted, learnCandidates, refusals: s.learn.refusals,
    };

    const { eca, fire } = stepEca(s.eca, rooms, s.mode, env);
    let journal = eca.journal;
    let ui = s.ui;
    let savedTotal = 0;
    const fresh = [];
    for (const p of fire) {
      const r = applyAll(rooms, ui, p.actions);
      rooms = r.rooms;
      ui = r.ui;
      const saved = p.safety ? 0 : r.saved;
      savedTotal += saved;
      const entry = { ...makeEntry(p, 'auto', r.inverse), saved };
      fresh.push(entry);
      journal = [entry, ...journal];
    }
    set({
      rooms,
      ui,
      ...gainUpdate(s, savedTotal),
      history: [...s.history.slice(-59), total],
      eca: { ...eca, journal: journal.slice(0, MAX_LOG) },
    });
    for (const e of fresh) sendLog(s.profile, e);
  },
}));