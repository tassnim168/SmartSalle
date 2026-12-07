import { useMemo, useEffect, useRef } from 'react';
import { useStore } from './store.js';
import { evaluate } from './context.js';

export function useEval() {
  const rooms = useStore((s) => s.rooms);
  const prefs = useStore((s) => s.prefs);
  return useMemo(() => evaluate(rooms, prefs), [rooms, prefs]);
}

// Thème adaptatif : le profil fixe le seuil de bascule, la luminosité de la pièce décide.
const RULES = {
  adult: { t: 200, h: 40 },
  senior: { t: 70, h: 25 }, // clair presque toujours : plus confortable
  child: { t: 100, h: 25 },
  accessible: { t: 120, h: 25 },
};

function pickLux(rooms, selected) {
  const valid = (r) => (r.readings.luminosity.status === 'ok' ? r.readings.luminosity.value : null);
  if (selected && rooms[selected] && valid(rooms[selected]) != null) return valid(rooms[selected]);
  const all = Object.values(rooms).map(valid).filter((v) => v != null);
  return all.length ? all.reduce((a, b) => a + b, 0) / all.length : null;
}

// ---------- Contexte « plateforme » : écran, tactile, voix, mouvements réduits ----------
function detectPlatform() {
  const mq = (q) => !!window.matchMedia?.(q).matches;
  return {
    mobile: window.innerWidth < 700,
    touch: mq('(pointer: coarse)') || (navigator.maxTouchPoints || 0) > 0,
    hasSpeech: !!(window.SpeechRecognition || window.webkitSpeechRecognition),
    reducedMotion: mq('(prefers-reduced-motion: reduce)'),
  };
}

function usePlatformDetect() {
  const setPlatform = useStore((s) => s.setPlatform);
  useEffect(() => {
    const apply = () => {
      const p = detectPlatform();
      setPlatform(p);
      const root = document.documentElement;
      root.dataset.touch = p.touch ? 'true' : 'false';
      root.dataset.mobile = p.mobile ? 'true' : 'false';
    };
    apply();
    window.addEventListener('resize', apply);
    return () => window.removeEventListener('resize', apply);
  }, [setPlatform]);
}

// ---------- Adaptation à l'usage : détection des clics répétés (« rage clicks ») ----------
// 3 clics en moins de 1,2 s, à moins de 48 px les uns des autres = manipulation ratée.
function useUsageMonitor() {
  const report = useStore((s) => s.reportUsageError);
  const enabled = useStore((s) => s.loggedIn && s.profile !== 'child');
  useEffect(() => {
    if (!enabled) return undefined;
    let clicks = [];
    const onClick = (e) => {
      if (e.target.closest?.('.demo, .login, select, input[type="range"]')) return;
      const now = Date.now();
      clicks = clicks.filter((c) => now - c.t < 1200);
      clicks.push({ t: now, x: e.clientX, y: e.clientY });
      if (clicks.length >= 3) {
        const last = clicks[clicks.length - 1];
        if (clicks.every((c) => Math.hypot(c.x - last.x, c.y - last.y) < 48)) {
          report('rage');
          clicks = [];
        }
      }
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [enabled, report]);
}

export function useAdaptiveTheme() {
  const rooms = useStore((s) => s.rooms);
  const selected = useStore((s) => s.selected);
  const profile = useStore((s) => s.profile);
  const themeMode = useStore((s) => s.themeMode);
  const lang = useStore((s) => s.lang);
  const ui = useStore((s) => s.ui);
  const note = useStore((s) => s.noteUiAdaptation);
  const current = useRef('light');
  const started = useRef(false);

  usePlatformDetect();
  useUsageMonitor();

  const lux = pickLux(rooms, selected);

  useEffect(() => {
    const prev = current.current;
    let theme = prev;
    let byLux = false;

    if (themeMode !== 'auto') {
      theme = themeMode;
    } else if (ui.night) {
      theme = 'dark'; // le mode nuit impose le thème sombre
    } else if (lux != null) {
      const { t, h } = RULES[profile];
      if (lux > t + h) theme = 'light';
      else if (lux < t - h) theme = 'dark';
      byLux = theme !== prev;
    }
    current.current = theme;

    // Adaptation automatique du thème : journalisée (Pourquoi ? / Annuler)
    if (byLux && started.current) {
      const { t, h } = RULES[profile];
      note({
        rule: 'uiTheme', event: 'luminosity',
        key: theme === 'dark' ? 'rec.uiThemeDark' : 'rec.uiThemeLight',
        cond: 'why.uiTheme',
        params: { v: Math.round(lux ?? 0), th: theme === 'dark' ? t - h : t + h },
        hyst: `> ${t + h} lx → < ${t - h} lx`,
        inverse: [{ themeMode: prev }], // annuler = figer l'ancien thème
      });
    }
    started.current = true;

    const root = document.documentElement;
    root.dataset.theme = theme;
    root.dataset.profile = profile;
    root.dataset.night = ui.night ? 'true' : 'false';
    root.dataset.big = ui.bigTargets ? 'true' : 'false';
    root.lang = lang;
    root.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lux, profile, themeMode, lang, ui.night, ui.bigTargets, note]);
}