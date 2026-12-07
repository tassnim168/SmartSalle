import React, { useEffect, useState } from 'react';
import { useStore } from '../store.js';
import { useT } from '../i18n.js';
import { ROOM_IDS } from '../config.js';
import { isNight, inferActivities } from '../context.js';
import Icon from './Icon.jsx';
import { AlertList } from './RoomPanel.jsx';
import { RecList } from './Proposals.jsx';
import SavingsCard from './SavingsCard.jsx';
import PlatformChips from './PlatformChips.jsx';

const LOCALE = { fr: 'fr-FR', en: 'en-US', ar: 'ar-TN' };
const ACT_EMOJI = { cooking: '🍳', tv: '📺', away: '🚪' };
const pad = (h) => String(Math.floor(h)).padStart(2, '0');

// ---------- Accueil : salutation, heure, lumière extérieure simulée ----------
function HomeWelcome() {
  const t = useT();
  const lang = useStore((s) => s.lang);
  const daylight = useStore((s) => s.daylight);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const loc = LOCALE[lang] || 'fr-FR';
  const hour = now.getHours();
  const greeting = t(hour < 12 ? 'welcome.morning' : hour < 18 ? 'welcome.afternoon' : 'welcome.evening');
  const time = new Intl.DateTimeFormat(loc, { hour: '2-digit', minute: '2-digit' }).format(now);
  const seconds = String(now.getSeconds()).padStart(2, '0');
  const date = new Intl.DateTimeFormat(loc, {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  }).format(now);
  const isDay = daylight >= 0.4;

  return (
    <div className="overview-welcome">
      <div className="welcome-main">
        <span className="welcome-eyebrow">
          <Icon name="house" size={15} />
          {t('welcome.eyebrow')}
        </span>
        <h2>
          {greeting} <span className="welcome-wave" aria-hidden="true">👋</span>
        </h2>
        <p>{t('welcome.sub')}</p>
        <div className="welcome-live">
          <span className="welcome-live-dot" />
          {t('welcome.live')}
        </div>
      </div>

      <div className="welcome-info">
        <div className="welcome-clock">
          <div className="clock-icon"><Icon name="clock" size={21} /></div>
          <div className="clock-content">
            <span className="clock-label">{t('welcome.clock')}</span>
            <div className="clock-time">
              <bdi dir="ltr">{time}</bdi>
              <span className="clock-seconds"><bdi dir="ltr">{seconds}</bdi></span>
            </div>
            <span className="clock-date">{date}</span>
          </div>
        </div>

        {/* Valeur issue de la simulation (curseur « Lumière du jour »), pas une météo inventée */}
        <div className="welcome-weather">
          <div className="weather-icon"><Icon name={isDay ? 'sun' : 'moon'} size={28} /></div>
          <div>
            <strong><bdi dir="ltr">{Math.round(daylight * 100)} %</bdi></strong>
            <span>{t(isDay ? 'welcome.day' : 'welcome.night')}</span>
            <small>{t('welcome.simulated')}</small>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------- Bandeau de contexte : heure, modes d'interface, activités, plateforme ----------
function ContextStrip() {
  const t = useT();
  const rooms = useStore((s) => s.rooms);
  const hour = useStore((s) => s.hour);
  const prefs = useStore((s) => s.prefs);
  const ui = useStore((s) => s.ui);

  const night = isNight(hour, prefs);
  const activities = inferActivities(rooms);

  return (
    <div className="ctx-strip" role="status" aria-label={t('activity.title')}>
      <span className="ctx-chip">
        <Icon name={night ? 'moon' : 'sun'} size={16} />
        <bdi dir="ltr">{pad(hour)}:00</bdi>
      </span>
      {ui.night && <span className="ctx-chip on"><span aria-hidden="true">🌙</span> {t('ui.night')}</span>}
      {ui.focus && <span className="ctx-chip on"><span aria-hidden="true">🎯</span> {t('ui.focus')}</span>}
      {ui.bigTargets && <span className="ctx-chip on"><span aria-hidden="true">🔎</span> {t('rec.uiBigTargets')}</span>}
      {activities.map((a) => (
        <span key={`${a.id}-${a.room}`} className="ctx-chip act">
          <span aria-hidden="true">{ACT_EMOJI[a.id]}</span> {t(`activity.${a.id}`)}
        </span>
      ))}
      {activities.length === 0 && <span className="ctx-chip muted">{t('activity.none')}</span>}
      <PlatformChips />
    </div>
  );
}

// ---------- Vue d'ensemble ----------
export default function Overview({ ev }) {
  const t = useT();
  const rooms = useStore((s) => s.rooms);
  const select = useStore((s) => s.select);
  const recs = useStore((s) => s.eca.proposals);
  const focus = useStore((s) => s.ui.focus);
  const goal = useStore((s) => s.prefs.powerGoal);

  const temps = ROOM_IDS
    .map((id) => rooms[id].readings.temperature)
    .filter((r) => r.status === 'ok');
  const avg = temps.length
    ? (temps.reduce((a, r) => a + r.value, 0) / temps.length).toFixed(1)
    : '—';

  const all = [
    ...ev.global.alerts,
    ...ROOM_IDS.flatMap((id) => ev.rooms[id].alerts),
  ];
  const over = ev.global.total > goal;

  return (
    <section className="overview">
      {/* Mode concentré : on masque l'accueil et les statistiques */}
      {!focus && <HomeWelcome />}

      <div className="overview-header">
        <div>
          <span className="overview-eyebrow">
            <span className="overview-live-dot" />
            {t('overview.eyebrow')}
          </span>
          <h2>{t('overview.title')}</h2>
          <p className="overview-description">{t('overview.hint')}</p>
        </div>
        <div className="overview-status">
          <span className="overview-status-dot" />
          {t('app.live')}
        </div>
      </div>

      <ContextStrip />

      {/* Persuasion : objectif, jauge, économies attribuées aux suggestions */}
      {!focus && <SavingsCard />}

      {!focus && (
        <div className="overview-stats">
          <article className="overview-stat">
            <div className="overview-stat-top">
              <div className="overview-icon temperature-icon"><Icon name="thermo" /></div>
              <span className="overview-stat-label">{t('chip.temp')}</span>
            </div>
            <div className="overview-stat-value">
              <bdi dir="ltr">{avg}</bdi>
              <span>{avg !== '—' ? '°C' : ''}</span>
            </div>
            <p className="overview-stat-note">{t('overview.note.temp')}</p>
          </article>

          <article className={`overview-stat ${over ? 'stat-warning' : ''}`}>
            <div className="overview-stat-top">
              <div className="overview-icon energy-icon"><Icon name="bolt" /></div>
              <span className="overview-stat-label">{t('chip.power')}</span>
            </div>
            <div className="overview-stat-value">
              <bdi dir="ltr">{Math.round(ev.global.total)}</bdi>
              <span>W</span>
            </div>
            <p className="overview-stat-note">
              {t(over ? 'overview.note.powerOver' : 'overview.note.power')}
            </p>
          </article>

          <article className={`overview-stat ${all.length ? 'stat-warning' : ''}`}>
            <div className="overview-stat-top">
              <div className="overview-icon alert-icon"><Icon name="alert" /></div>
              <span className="overview-stat-label">{t('chip.alerts')}</span>
            </div>
            <div className="overview-stat-value">{all.length}</div>
            <p className="overview-stat-note">
              {t(all.length ? 'overview.note.alerts' : 'overview.note.alertsOk')}
            </p>
          </article>
        </div>
      )}

      <div className="overview-content">
        <div className="overview-section">
          <div className="overview-section-header">
            <div>
              <h3>{t('overview.alerts')}</h3>
              <p>{t('overview.alertsSub')}</p>
            </div>
            <span className={`overview-count ${all.length ? 'count-warning' : ''}`}>{all.length}</span>
          </div>

          {all.length > 0 ? (
            <AlertList alerts={all} t={t} onPick={select} />
          ) : (
            <div className="overview-empty">
              <div className="overview-empty-icon"><Icon name="shield-check" /></div>
              <div>
                <strong>{t('overview.allClear')}</strong>
                <p>{t('overview.none')}</p>
              </div>
            </div>
          )}
        </div>

        <div className="overview-section">
          <div className="overview-section-header">
            <div>
              <h3>{t('panel.recs')}</h3>
              <p>{t('overview.recsSub')}</p>
            </div>
            <span className="overview-count">{recs.length}</span>
          </div>

          {recs.length > 0 ? (
            <RecList recs={recs} />
          ) : (
            <div className="overview-empty">
              <div className="overview-empty-icon"><Icon name="lightbulb" /></div>
              <div>
                <strong>{t('overview.noRecs')}</strong>
                <p>{t('overview.noRecsSub')}</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}