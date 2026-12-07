import React, { useRef, useState, useEffect } from 'react';
import { useStore } from '../store.js';
import { useT } from '../i18n.js';
import { ROOMS } from '../config.js';
import Icon from './Icon.jsx';

const LOCALE = { fr: 'fr-FR', en: 'en-US', ar: 'ar-TN' };

// Mot de réveil : plusieurs variantes car la reconnaissance vocale écrit parfois « smart salle ».
// Mets les variantes les plus longues en premier.
const WAKE_LABEL = 'SmartSalle';
const WAKE_WORDS = {
  fr: ['smartsalle', 'smart salle', 'smart sale', 'smart sal'],
  en: ['smartsalle', 'smart salle', 'smart sale', 'smart sal'],
  ar: ['smartsalle', 'smart salle', 'سمارت صالة', 'سمارت سال'],
};

// ---------- Dictionnaire des commandes ----------
const ROOM_WORDS = {
  salon: ['salon', 'living', 'الصالون', 'صالون'],
  cuisine: ['cuisine', 'kitchen', 'المطبخ', 'مطبخ'],
};
const DEV_WORDS = {
  lamp: ['lumière', 'lumiere', 'éclairage', 'eclairage', 'lampe', 'light', 'lights', 'lamp', 'lighting', 'الإضاءة', 'ضوء', 'مصباح', 'الضوء'],
  ac: ['clim', 'climatisation', 'climatiseur', 'conditioning', 'ac', 'مكيف', 'المكيف', 'المكيّف'],
  tv: ['télé', 'tele', 'tv', 'télévision', 'television', 'تلفاز', 'التلفاز'],
  oven: ['four', 'oven', 'فرن', 'الفرن'],
  hood: ['hotte', 'hood', 'شفاط', 'الشفاط'],
};
const OFF = ['éteins', 'eteins', 'éteindre', 'eteindre', 'arrête', 'arrete', 'coupe', 'off', 'أطفئ', 'اطفئ', 'أوقف', 'اوقف', 'طفي', 'طفّي'];
const ON = ['allume', 'allumer', 'active', 'activer', 'on', 'شغل', 'شغّل', 'افتح'];
const BACK = ['overview', 'retour', "vue d'ensemble", 'ensemble', 'نظرة'];

// ---------- Outils texte ----------
const normalizeSpeech = (value) =>
  value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[.,!?;:'’]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const hasAny = (text, tokens, list) =>
  list.some((word) => {
    const w = normalizeSpeech(word);
    return w.includes(' ') ? text.includes(w) : tokens.includes(w);
  });

function detectWakeWord(raw, lang) {
  const text = normalizeSpeech(raw);
  const words = WAKE_WORDS[lang] || WAKE_WORDS.fr;
  for (const word of words) {
    const w = normalizeSpeech(word);
    const index = text.indexOf(w);
    if (index !== -1) {
      const command = `${text.slice(0, index)} ${text.slice(index + w.length)}`.trim();
      return { detected: true, command };
    }
  }
  return { detected: false, command: '' };
}

// ---------- Interprétation d'une commande ----------
// Renvoie { ok } ou { ok:false, refused:true } si la commande est interdite (profil / donnée indisponible).
function interpret(raw) {
  const text = normalizeSpeech(raw);
  const tokens = text.split(/\s+/);
  const st = useStore.getState();

  const room = Object.keys(ROOM_WORDS).find((r) => hasAny(text, tokens, ROOM_WORDS[r]));
  const device = Object.keys(DEV_WORDS).find((d) => hasAny(text, tokens, DEV_WORDS[d]));
  const off = hasAny(text, tokens, OFF);
  const on = !off && hasAny(text, tokens, ON);

  if (device && (on || off)) {
    const target =
      room ||
      (st.selected && ROOMS[st.selected].devices.includes(device)
        ? st.selected
        : Object.keys(ROOMS).find((r) => ROOMS[r].devices.includes(device)));

    if (!target || !ROOMS[target].devices.includes(device)) return { ok: false };

    if (st.rooms[target].devices[device] !== on && !st.toggleDevice(target, device)) {
      return { ok: false, refused: true };
    }
    st.select(target);
    return { ok: true };
  }

  if (room) { st.select(room); return { ok: true }; }
  if (hasAny(text, tokens, BACK)) { st.select(null); return { ok: true }; }
  return { ok: false };
}

// ---------- Composant ----------
export default function VoiceButton() {
  const t = useT();
  const lang = useStore((s) => s.lang);

  // Références : les callbacks de la reconnaissance vocale restent valides même si la langue change
  const langRef = useRef(lang);
  langRef.current = lang;
  const tRef = useRef(t);
  tRef.current = t;
  const say = (key, params) => tRef.current(key, params);

  const [wakeActive, setWakeActive] = useState(false);
  const [manualListening, setManualListening] = useState(false);
  const [feedback, setFeedback] = useState('');

  const wakeActiveRef = useRef(false);
  const awaitingCommandRef = useRef(false);
  const wakeRecognitionRef = useRef(null);
  const manualRecognitionRef = useRef(null);
  const restartTimerRef = useRef(null);
  const wakeSessionRef = useRef(0);

  const SR =
    typeof window !== 'undefined' &&
    (window.SpeechRecognition || window.webkitSpeechRecognition);

  // ----- Réponse vocale -----
  const speak = (message) => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(message);
    u.lang = LOCALE[langRef.current] || 'fr-FR';
    window.speechSynthesis.speak(u);
  };

  // ----- Exécution -----
  const executeCommand = (said) => {
    if (!said.trim()) { setFeedback(say('voice.noCommand')); return; }
    const r = interpret(said);
    if (r.ok) {
      setFeedback(`« ${said} » ✓`);
      speak(say('voice.ok'));
    } else if (r.refused) {
      setFeedback(`« ${said} » — ${say('voice.refused')}`);
      speak(say('voice.refused'));
    } else {
      setFeedback(`« ${said} » — ${say('voice.unknown')}`);
      speak(say('voice.sorry'));
    }
  };

  // ----- Mode réveil -----
  const scheduleWakeRestart = (sessionId, delay = 700) => {
    if (restartTimerRef.current) clearTimeout(restartTimerRef.current);
    restartTimerRef.current = setTimeout(() => {
      restartTimerRef.current = null;
      if (wakeActiveRef.current && wakeSessionRef.current === sessionId) startWakeRecognition(sessionId);
    }, delay);
  };

  const stopWakeMode = () => {
    wakeActiveRef.current = false;
    awaitingCommandRef.current = false;
    wakeSessionRef.current += 1;
    if (restartTimerRef.current) { clearTimeout(restartTimerRef.current); restartTimerRef.current = null; }
    const rec = wakeRecognitionRef.current;
    wakeRecognitionRef.current = null;
    if (rec) {
      rec.onend = null;
      try { rec.stop(); } catch { /* déjà arrêté */ }
    }
    setWakeActive(false);
    setFeedback(say('voice.wakeOff'));
  };

  function startWakeRecognition(sessionId) {
    if (!SR || !wakeActiveRef.current || wakeSessionRef.current !== sessionId || wakeRecognitionRef.current) return;

    const rec = new SR();
    rec.lang = LOCALE[langRef.current] || 'fr-FR';
    rec.continuous = true;
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    wakeRecognitionRef.current = rec;

    rec.onresult = (event) => {
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (!event.results[i].isFinal) continue;
        const said = event.results[i][0].transcript.trim();
        if (!said) continue;

        const wake = detectWakeWord(said, langRef.current);
        if (wake.detected) {
          if (wake.command) {
            awaitingCommandRef.current = false;
            executeCommand(wake.command);
          } else {
            awaitingCommandRef.current = true;
            setFeedback(say('voice.hearing'));
          }
          continue;
        }
        if (awaitingCommandRef.current) {
          awaitingCommandRef.current = false;
          executeCommand(said);
        }
      }
    };

    rec.onerror = (event) => {
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        stopWakeMode();
        setFeedback(say('voice.error'));
        return;
      }
      if (event.error !== 'no-speech' && event.error !== 'aborted') setFeedback(say('voice.error'));
    };

    rec.onend = () => {
      if (wakeRecognitionRef.current === rec) wakeRecognitionRef.current = null;
      if (wakeActiveRef.current && wakeSessionRef.current === sessionId) scheduleWakeRestart(sessionId, 800);
    };

    try {
      rec.start();
    } catch {
      if (wakeRecognitionRef.current === rec) wakeRecognitionRef.current = null;
      scheduleWakeRestart(sessionId, 1200);
    }
  }

  const toggleWakeMode = () => {
    if (!SR) { setFeedback(say('voice.unsupported')); return; }
    if (wakeActiveRef.current) { stopWakeMode(); return; }

    if (manualRecognitionRef.current) {
      try { manualRecognitionRef.current.stop(); } catch { /* déjà arrêté */ }
      manualRecognitionRef.current = null;
    }
    setManualListening(false);

    wakeActiveRef.current = true;
    awaitingCommandRef.current = false;
    const sessionId = wakeSessionRef.current + 1;
    wakeSessionRef.current = sessionId;

    setWakeActive(true);
    setFeedback(say('voice.wakeWaiting', { w: WAKE_LABEL }));
    startWakeRecognition(sessionId);
  };

  // ----- Mode manuel -----
  const startManualMode = () => {
    if (!SR) { setFeedback(say('voice.unsupported')); return; }
    if (wakeActiveRef.current) stopWakeMode();

    if (manualRecognitionRef.current) {
      try { manualRecognitionRef.current.stop(); } catch { /* déjà arrêté */ }
      manualRecognitionRef.current = null;
      setManualListening(false);
      return;
    }

    const rec = new SR();
    rec.lang = LOCALE[langRef.current] || 'fr-FR';
    rec.continuous = false;
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    manualRecognitionRef.current = rec;

    rec.onstart = () => { setManualListening(true); setFeedback(say('voice.listening')); };
    rec.onresult = (event) => executeCommand(event.results[0][0].transcript);
    rec.onerror = () => setFeedback(say('voice.error'));
    rec.onend = () => {
      if (manualRecognitionRef.current === rec) manualRecognitionRef.current = null;
      setManualListening(false);
    };

    try {
      rec.start();
    } catch {
      manualRecognitionRef.current = null;
      setManualListening(false);
      setFeedback(say('voice.error'));
    }
  };

  // Changement de langue pendant l'écoute : on relance pour prendre la nouvelle langue
  useEffect(() => {
    const rec = wakeRecognitionRef.current;
    if (wakeActiveRef.current && rec) {
      try { rec.stop(); } catch { /* déjà arrêté */ }
    }
  }, [lang]);

  // Nettoyage à la fermeture du composant (déconnexion, etc.)
  useEffect(() => () => {
    wakeActiveRef.current = false;
    wakeSessionRef.current += 1;
    if (restartTimerRef.current) clearTimeout(restartTimerRef.current);
    const w = wakeRecognitionRef.current;
    if (w) { w.onend = null; try { w.stop(); } catch { /* déjà arrêté */ } }
    const m = manualRecognitionRef.current;
    if (m) { try { m.stop(); } catch { /* déjà arrêté */ } }
    if (typeof window !== 'undefined' && window.speechSynthesis) window.speechSynthesis.cancel();
  }, []);

  return (
    <div className="voice">
      <div className="voice-actions">
        <button
          className={`btn ${wakeActive ? 'primary pulse' : ''}`}
          onClick={toggleWakeMode}
          aria-pressed={wakeActive}
          title={wakeActive ? say('voice.micOn') : say('voice.wake')}
        >
          {wakeActive ? <i className="mic-dot" aria-hidden="true" /> : <Icon name="mic" size={18} />}
          {wakeActive ? say('voice.wakeOn') : say('voice.wake')}
        </button>

        <button
          className={`btn ${manualListening ? 'primary pulse' : ''}`}
          onClick={startManualMode}
          aria-pressed={manualListening}
          title={say('voice.button')}
        >
          <Icon name="mic" size={18} />
          {manualListening ? say('voice.manualOn') : say('voice.manual')}
        </button>
      </div>

      <span className="voice-fb" role="status" aria-live="polite">{feedback}</span>
    </div>
  );
}