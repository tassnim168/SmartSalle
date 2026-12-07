// Configuration statique de la maison intelligente.

// ---------- Pièces ----------
export const ROOM_IDS = ['salon', 'cuisine'];

export const ROOMS = {
  salon: {
    sensors: ['presence', 'temperature', 'luminosity', 'window', 'power'],
    devices: ['lamp', 'ac', 'tv'],
    lightFactor: 1,
    faultable: ['temperature', 'luminosity', 'window'],
  },

  cuisine: {
    sensors: ['presence', 'temperature', 'smoke', 'luminosity', 'window', 'power'],
    devices: ['lamp', 'oven', 'hood'],
    lightFactor: 0.8,
    faultable: ['temperature', 'smoke', 'luminosity', 'window'],
  },
};

// ---------- Appareils ----------
export const DEVICES = {
  lamp: { watts: 12, icon: 'bulb' },
  ac: { watts: 900, icon: 'snow', dependsOn: 'temperature' },
  tv: { watts: 110, icon: 'tv' },
  oven: { watts: 2000, icon: 'flame' },
  hood: { watts: 150, icon: 'fan' },
};

// ---------- Capteurs ----------
export const SENSORS = {
  presence: { icon: 'user', unit: '', decimals: 0 },
  temperature: { icon: 'thermo', unit: '°C', decimals: 1 },
  luminosity: { icon: 'sun', unit: 'lx', decimals: 0 },
  smoke: { icon: 'cloud', unit: 'ppm', decimals: 0 },
  window: { icon: 'window', unit: '', decimals: 0 },
  power: { icon: 'bolt', unit: 'W', decimals: 0 },
};

// ---------- Seuils ECA (valeurs par défaut) ----------
export const THRESHOLDS = {
  heat: 27,
  dark: 150,
  smoke: 50,
  energy: 2500,
};

// ---------- Préférences réglables par l'utilisateur (adaptabilité) ----------
export const DEFAULT_PREFS = {
  comfortTemp: THRESHOLDS.heat, // seuil de chaleur
  nightStart: 22,               // début de la nuit (heure)
  nightEnd: 7,                  // fin de la nuit (heure)
    powerGoal: THRESHOLDS.energy, // objectif de consommation maximale (W)
};

// ---------- Sécurité ----------
export const PARENT_PIN = '1234'; // secours hors ligne (démo uniquement)

// ---------- Profils utilisateurs ----------
export const PROFILES = {
  adult: { simple: false, kid: false, blocked: [] },
  senior: { simple: true, kid: false, blocked: [] },
  child: { simple: true, kid: true, blocked: ['oven'] },
  accessible: { simple: true, kid: false, blocked: [] },
};