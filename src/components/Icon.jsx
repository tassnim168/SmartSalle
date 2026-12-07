import React from 'react';

const P = {
  bulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z',
  snow: 'M12 2v20M4.9 7l14.2 10M19.1 7L4.9 17M9 3.5l3 2.5 3-2.5M9 20.5l3-2.5 3 2.5',
  tv: 'M3 5h18v12H3zM8 21h8M12 17v4',
  flame: 'M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4-1-6 1-10z',
  fan: 'M12 12a1.5 1.5 0 1 0 0 .01M12 10.5C12 6 9 4 7 5s-1 4 3 5.5M13.5 12c4.5 0 6.5 3 5.5 5s-4 1-5.5-3M12 13.5c0 4.5-3 6.5-5 5.5s-1-4 3-5.5',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  thermo: 'M14 14.8V5a2 2 0 0 0-4 0v9.8a4 4 0 1 0 4 0z',
  sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 1v3M12 20v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M1 12h3M20 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1',
  moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z',
  cloud: 'M7 18a4 4 0 0 1-.5-8A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9z',
  bolt: 'M13 2L4 14h7l-1 8 9-12h-7z',
  mic: 'M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zM5 11a7 7 0 0 0 14 0M12 18v4',
  'audio-lines': 'M4 10v4M8 6v12M12 3v18M16 7v10M20 10v4',
  home: 'M3 11l9-8 9 8M5 10v10h14V10',
  alert: 'M12 3L2 21h20zM12 10v5M12 18h.01',
  check: 'M4 12l5 5L20 6',
  x: 'M6 6l12 12M18 6L6 18',
  play: 'M7 4l13 8-13 8z',
  pause: 'M7 4v16M17 4v16',
  sliders: 'M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M14 4v4M8 10v4M16 16v4',
  lock: 'M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4',
  back: 'M15 5l-7 7 7 7',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2',
  'shield-check': 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM8.5 12l2.5 2.5 5-5',
    window: 'M4 4h16v16H4zM12 4v16M4 12h16',
};

// Noms alternatifs utilisés dans certains composants
const ALIAS = { house: 'home', lightbulb: 'bulb' };

export default function Icon({ name, size = 20 }) {
  const d = P[ALIAS[name] || name] || P.alert;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={d} />
    </svg>
  );
}