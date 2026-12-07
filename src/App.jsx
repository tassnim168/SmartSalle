import React, { useEffect, useState, Suspense } from 'react';
import { useStore } from './store.js';
import { useT, LANGS } from './i18n.js';
import { PROFILES, ROOM_IDS } from './config.js';
import { useEval, useAdaptiveTheme } from './hooks.js';
import { worstStatus } from './context.js';

import House3D from './components/House3D.jsx';
import Overview from './components/Overview.jsx';
import RoomPanel from './components/RoomPanel.jsx';
import RoomHero from './components/RoomHero.jsx';
import SeniorView, { TextSize } from './components/SeniorView.jsx';
import DemoPanel from './components/DemoPanel.jsx';
import PriorityAlert from './components/PriorityAlert.jsx';
import VoiceButton from './components/VoiceButton.jsx';
import Charts from './components/Charts.jsx';
import KidView from './components/KidView.jsx';
import Login from './components/Login.jsx';
import Preferences from './components/Preferences.jsx';
import { AdaptationLog, AutoToast } from './components/AdaptationLog.jsx';
import Icon from './components/Icon.jsx';

const AVATAR = { adult: '🧑', senior: '👵', child: '🧒', accessible: '♿' };
const THEME_ICON = { auto: '🌗', dark: '🌙', light: '☀️' };
const NEXT_THEME = { auto: 'dark', dark: 'light', light: 'auto' };
const SPEECH_LANG = { fr: 'fr-FR', en: 'en-US', ar: 'ar-SA' };

// ---------- HEADER (allégé) ----------
function Header({ kid, senior, onMenu }) {
  const t = useT();
  const profile = useStore((s) => s.profile);
  const logout = useStore((s) => s.logout);
  const themeMode = useStore((s) => s.themeMode);
  const setThemeMode = useStore((s) => s.setThemeMode);
  const toggleDemo = useStore((s) => s.toggleDemo);
  const demoOpen = useStore((s) => s.demoOpen);
  // Adaptation à la plateforme : pas de bouton vocal si le navigateur ne sait pas écouter
  const hasSpeech = useStore((s) => s.platform.hasSpeech);

  return (
    <header className="top">
      <div className="brand">
        {!kid && (
          <button
            className="icon-btn menu-btn"
            onClick={onMenu}
            aria-label={t('menu.title')}
            title={t('menu.title')}
          >
            <span aria-hidden="true">☰</span>
          </button>
        )}

        <span className="logo">
          <Icon name="home" size={24} />
        </span>

        {!kid && (
          <div className="brand-text">
            <h1>SmartHome</h1>
            {!senior && <small>{t('app.tagline')}</small>}
          </div>
        )}

        {!kid && !senior && (
          <span className="live">
            <i /> {t('app.live')}
          </span>
        )}
      </div>

      <div className="controls">
        {!kid && (
          <>
            {/* Thème : bascule rapide (le détail est dans le menu) */}
            {!senior && (
              <button
                className="icon-btn"
                onClick={() => setThemeMode(NEXT_THEME[themeMode] || 'auto')}
                aria-label={t('settings.theme')}
                title={`${t('settings.theme')} : ${t(`theme.${themeMode}`)}`}
              >
                <span aria-hidden="true">{THEME_ICON[themeMode] || '🌗'}</span>
              </button>
            )}

            {hasSpeech && <VoiceButton />}

            {!senior && (
              <button
                className="btn primary"
                onClick={toggleDemo}
                aria-pressed={demoOpen}
              >
                <Icon name="sliders" size={18} />
                <span className="btn-label">{t('demo.open')}</span>
              </button>
            )}
          </>
        )}

        <button
          className="btn user-chip"
          onClick={logout}
          aria-label={t('login.logout')}
        >
          <span aria-hidden="true">{AVATAR[profile]}</span>
          {!kid && <span className="btn-label">{t(`profile.${profile}`)}</span>}
          <span aria-hidden="true">🚪</span>
        </button>
      </div>
    </header>
  );
}

// ---------- MENU LATÉRAL (masquable) ----------
function SideMenu({ open, onClose, senior }) {
  const t = useT();
  const lang = useStore((s) => s.lang);
  const setLang = useStore((s) => s.setLang);
  const themeMode = useStore((s) => s.themeMode);
  const setThemeMode = useStore((s) => s.setThemeMode);
  const mode = useStore((s) => s.mode);
  const setMode = useStore((s) => s.setMode);
  const profile = useStore((s) => s.profile);
  const logout = useStore((s) => s.logout);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <>
      <div className="menu-scrim" onClick={onClose} />
      <aside className="menu" role="dialog" aria-label={t('menu.title')}>
        <div className="menu-head">
          <h2>{t('menu.title')}</h2>
          <button className="icon-btn" onClick={onClose} aria-label={t('common.close')}>
            <Icon name="x" />
          </button>
        </div>

        {/* Langue */}
        <div className="menu-block">
          <span className="menu-label">{t('settings.language')}</span>
          <select value={lang} onChange={(e) => setLang(e.target.value)}>
            {Object.entries(LANGS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </div>

        {/* Taille du texte (senior) */}
        {senior && (
          <div className="menu-block">
            <TextSize />
          </div>
        )}

        {/* Thème */}
        {!senior && (
          <div className="menu-block">
            <span className="menu-label">{t('settings.theme')}</span>
            <div className="seg" role="group" aria-label={t('settings.theme')}>
              {['auto', 'dark', 'light'].map((m) => (
                <button
                  key={m}
                  className={themeMode === m ? 'on' : ''}
                  aria-pressed={themeMode === m}
                  onClick={() => setThemeMode(m)}
                >
                  {THEME_ICON[m]} {t(`theme.${m}`)}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Mode ECA */}
        {!senior && (
          <div className="menu-block">
            <span className="menu-label">{t('eca.mode')}</span>
            <div className="seg" role="group" aria-label={t('eca.mode')}>
              {['manual', 'auto'].map((m) => (
                <button
                  key={m}
                  className={mode === m ? 'on' : ''}
                  aria-pressed={mode === m}
                  onClick={() => setMode(m)}
                >
                  {t(`eca.mode.${m}`)}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="menu-foot">
          <button className="btn" onClick={logout}>
            <span aria-hidden="true">{AVATAR[profile]}</span>
            {t(`profile.${profile}`)}
            <span aria-hidden="true">🚪</span>
            {t('login.logout')}
          </button>
        </div>
      </aside>
    </>
  );
}

// ---------- NAVIGATION DES PIECES ----------
function RoomButtons({ ev }) {
  const t = useT();
  const selected = useStore((s) => s.selected);
  const select = useStore((s) => s.select);

  return (
    <nav className="room-nav" aria-label={t('nav.rooms')}>
      <button
        className={`room-btn ${selected === null ? 'active' : ''}`}
        onClick={() => select(null)}
        aria-pressed={selected === null}
      >
        <Icon name="home" size={18} />
        {t('nav.overview')}
      </button>

      {ROOM_IDS.map((id) => (
        <button
          key={id}
          className={`room-btn ${selected === id ? 'active' : ''}`}
          aria-pressed={selected === id}
          onClick={() => select(id)}
        >
          <i className={`dot ${ev.rooms[id].status}`} />
          {t(`room.${id}`)}
          <small>{t(`status.${ev.rooms[id].status}`)}</small>
        </button>
      ))}
    </nav>
  );
}

// ---------- LECTURE AU SURVOL (profil accessible) ----------
const HOVER_SELECTOR =
  'button, a, select, label, summary, [role="switch"], .alert, .rec, .sensor, .a11y-banner, h1, h2, h3, p, small';

function useHoverSpeech(enabled, lang) {
  useEffect(() => {
    if (!enabled || !('speechSynthesis' in window)) return undefined;

    let timer = null;
    let last = null;

    const textOf = (el) => {
      const label = el.getAttribute('aria-label');
      if (label) return label;
      if (el.tagName === 'SELECT') {
        return `${el.getAttribute('aria-label') || ''} ${el.selectedOptions[0]?.text || ''}`.trim();
      }
      return (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();
    };

    const onOver = (e) => {
      const el = e.target.closest?.(HOVER_SELECTOR);
      if (!el || el === last) return;
      clearTimeout(timer);
      // petit délai : on ne lit pas ce que la souris traverse seulement
      timer = setTimeout(() => {
        const text = textOf(el);
        if (!text || text.length > 300) return;
        last = el;
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.lang = SPEECH_LANG[lang] || 'fr-FR';
        window.speechSynthesis.speak(u);
      }, 350);
    };

    const onOut = (e) => {
      if (!e.relatedTarget || !e.target.closest?.(HOVER_SELECTOR)) return;
      last = null;
    };

    // lecture aussi au clavier (Tab) pour les personnes qui n'utilisent pas la souris
    const onFocus = (e) => {
      last = null;
      onOver(e);
    };

    document.addEventListener('mouseover', onOver);
    document.addEventListener('mouseout', onOut);
    document.addEventListener('focusin', onFocus);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('mouseover', onOver);
      document.removeEventListener('mouseout', onOut);
      document.removeEventListener('focusin', onFocus);
      window.speechSynthesis.cancel();
    };
  }, [enabled, lang]);
}

// ---------- BANDEAU D'ÉTAT (profil accessible) ----------
const A11Y_ICON = { ok: '✅', degraded: '🔌', warn: '⚠️', danger: '🚨' };

function A11yBanner({ ev }) {
  const t = useT();
  const lang = useStore((s) => s.lang);
  const status = worstStatus(ev);

  const all = [
    ...ev.global.alerts,
    ...ROOM_IDS.flatMap((id) => ev.rooms[id].alerts),
  ];
  const txt = (a) =>
    t(a.key, { ...a.params, sensor: a.sensor ? t(`sensor.${a.sensor}`) : undefined });

  const title = all.length ? t(`status.${status}`) : t('overview.allClear');
  const detail = all.length ? txt(all[0]) : '';

  const speak = () => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const sentence = [title, all.length ? `${all.length} ${t('chip.alerts')}` : '', ...all.map(txt)]
      .filter(Boolean)
      .join('. ');
    const u = new SpeechSynthesisUtterance(sentence);
    u.lang = SPEECH_LANG[lang] || 'fr-FR';
    window.speechSynthesis.speak(u);
  };

  return (
    <section className={`a11y-banner ${status}`} role="status" aria-live="assertive">
      <span className="a11y-icon" aria-hidden="true">{A11Y_ICON[status] || '✅'}</span>

      <div className="a11y-text">
        <p className="a11y-title">{title}</p>
        {all.length > 0 && (
          <p className="a11y-detail">
            <strong>{all.length} {t('chip.alerts')}</strong> · {detail}
          </p>
        )}
      </div>

      <button className="a11y-read" onClick={speak} aria-label={t('a11y.read')}>
        <span aria-hidden="true">🔊</span> {t('a11y.read')}
      </button>
    </section>
  );
}

// ---------- APPLICATION ----------
export default function App() {
  const t = useT();

  const tick = useStore((s) => s.tick);
  const selected = useStore((s) => s.selected);
  const demoOpen = useStore((s) => s.demoOpen);
  const loggedIn = useStore((s) => s.loggedIn);
  const profile = useStore((s) => s.profile);
  const lang = useStore((s) => s.lang);
  const ui = useStore((s) => s.ui);

  const [menuOpen, setMenuOpen] = useState(false);

  const ev = useEval();
  useAdaptiveTheme(); // thème, plateforme et usage (clics répétés) : tout est dans hooks.js
  useHoverSpeech(loggedIn && profile === 'accessible', lang);

  // Simulation : un tick chaque seconde
  useEffect(() => {
    const id = setInterval(() => tick(), 1000);
    return () => clearInterval(id);
  }, [tick]);

  // Ferme le menu à la déconnexion
  useEffect(() => {
    if (!loggedIn) setMenuOpen(false);
  }, [loggedIn]);

  if (!loggedIn) {
    return <Login />;
  }

  const kid = !!PROFILES[profile]?.kid;
  const senior = profile === 'senior';
  const focus = ui.focus && !kid && !senior;

  return (
    <div
      className={[
        'app',
        `global-${worstStatus(ev)}`,
        demoOpen && !senior ? 'demo-open' : '',
        kid ? 'kid' : '',
        senior ? 'senior' : '',
        ui.night ? 'night' : '',
        focus ? 'focus' : '',
      ].filter(Boolean).join(' ')}
    >
      <Header kid={kid} senior={senior} onMenu={() => setMenuOpen(true)} />

      {!kid && (
        <SideMenu
          open={menuOpen}
          onClose={() => setMenuOpen(false)}
          senior={senior}
        />
      )}

      <main>
        {senior ? (
          <SeniorView ev={ev} worst={worstStatus(ev)} />
        ) : (
          <>
            {profile === 'accessible' && <A11yBanner ev={ev} />}

            {/* MAISON 3D ET PIECES */}
            <section className="hero" aria-label={t('house.label')}>
              {selected && !kid ? (
                <RoomHero roomId={selected} ev={ev} large />
              ) : (
                <Suspense fallback={<div className="canvas-wrap" />}>
                  <House3D ev={ev} kid={kid} />
                </Suspense>
              )}

              {!kid && <RoomButtons ev={ev} />}
            </section>

            {kid ? (
              <KidView ev={ev} />
            ) : (
              <div className={`dash ${focus ? 'focus' : ''}`}>
                <aside className="side" aria-live="polite">
                  {selected ? (
                    <RoomPanel roomId={selected} ev={ev} />
                  ) : (
                    <Overview ev={ev} />
                  )}

                  <Preferences />
                  <AdaptationLog />
                </aside>

                {!focus && <Charts />}
              </div>
            )}
          </>
        )}
      </main>

      {!kid && !senior && <footer>{t('app.footer')}</footer>}

      {!senior && <DemoPanel />}

      <PriorityAlert ev={ev} />

      {!kid && !senior && <AutoToast />}
    </div>
  );
}