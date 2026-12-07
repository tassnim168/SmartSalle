// Scénarios de démonstration. Chaque scénario fixe l'état initial de la simulation
// (lumière du jour, heure simulée, pièces, pannes).
const calm = { lamp: false, ac: false, tv: false };
const kcalm = { lamp: false, oven: false, hood: false };

export const SCENARIOS = [
  {
    id: 'normal', daylight: 0.8, hour: 14,
    rooms: {
      salon: { presence: true, baseTemp: 22, devices: calm },
      cuisine: { presence: false, baseTemp: 23, devices: kcalm },
    },
  },
  {
    id: 'heat', daylight: 0.9, hour: 15,
    rooms: {
      salon: { presence: true, baseTemp: 29.5, devices: calm },
      cuisine: { presence: false, baseTemp: 24, devices: kcalm },
    },
  },
  {
    id: 'evening', daylight: 0.08, hour: 21,
    rooms: {
      salon: { presence: true, baseTemp: 22, devices: calm },
      cuisine: { presence: false, baseTemp: 22, devices: kcalm },
    },
  },
  {
    id: 'emptyOn', daylight: 0.7, hour: 11,
    rooms: {
      salon: { presence: false, baseTemp: 25, devices: { lamp: true, ac: true, tv: true } },
      cuisine: { presence: false, baseTemp: 23, devices: kcalm },
    },
  },
  {
    id: 'smoke', daylight: 0.6, hour: 12,
    rooms: {
      salon: { presence: true, baseTemp: 22, devices: calm },
      cuisine: {
        presence: true, baseTemp: 24, smokeSource: true,
        devices: { lamp: true, oven: true, hood: false },
      },
    },
  },
  {
    id: 'oven', daylight: 0.6, hour: 12,
    rooms: {
      salon: { presence: false, baseTemp: 22, devices: calm },
      cuisine: { presence: true, baseTemp: 24, devices: { lamp: true, oven: true, hood: false } },
    },
  },
  {
    id: 'energy', daylight: 0.6, hour: 13,
    rooms: {
      salon: { presence: false, baseTemp: 27, devices: { lamp: true, ac: true, tv: true } },
      cuisine: { presence: true, baseTemp: 24, devices: { lamp: true, oven: true, hood: true } },
    },
  },
  {
    id: 'sensorFail', daylight: 0.8, hour: 14,
    faults: { salon: { temperature: 'unavailable' } },
    rooms: {
      salon: { presence: true, baseTemp: 28, devices: calm },
      cuisine: { presence: false, baseTemp: 23, devices: kcalm },
    },
  },
  // ----- Nouveaux scénarios -----
  {
    id: 'windowAc', daylight: 0.8, hour: 15,
    rooms: {
      salon: { presence: true, baseTemp: 28, windowOpen: true, devices: { lamp: false, ac: true, tv: false } },
      cuisine: { presence: false, baseTemp: 23, devices: kcalm },
    },
  },
  {
    id: 'night', daylight: 0.03, hour: 23,
    rooms: {
      salon: { presence: true, baseTemp: 22, devices: calm },
      cuisine: { presence: false, baseTemp: 21, devices: kcalm },
    },
  },
  {
    id: 'overload', daylight: 0.6, hour: 18,
    faults: { salon: { luminosity: 'unavailable' } },
    rooms: {
      salon: { presence: true, baseTemp: 30, devices: calm },
      cuisine: {
        presence: true, baseTemp: 24, smokeSource: true,
        devices: { lamp: true, oven: true, hood: false },
      },
    },
  },
];