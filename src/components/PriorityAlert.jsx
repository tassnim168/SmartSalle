import React, { useEffect, useState } from 'react';
import { useStore } from '../store.js';
import { useT } from '../i18n.js';
import { PROFILES } from '../config.js';
import Icon from './Icon.jsx';

// Sirène à deux tons, générée par Web Audio (aucun fichier à ajouter)
function useSiren(active, muted, soft) {
  useEffect(() => {
    if (!active || muted) return undefined;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return undefined;

    const ctx = new AC();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = soft ? 'triangle' : 'square';
    gain.gain.value = soft ? 0.04 : 0.07;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    if (ctx.resume) ctx.resume();

    let hi = false;
    const beep = () => {
      osc.frequency.setValueAtTime(hi ? 960 : 700, ctx.currentTime);
      hi = !hi;
    };
    beep();
    const id = setInterval(beep, 450);
    if (navigator.vibrate) navigator.vibrate([300, 150, 300, 150, 300]);

    return () => {
      clearInterval(id);
      try { osc.stop(); } catch (e) { /* déjà arrêté */ }
      if (ctx.close) ctx.close();
      if (navigator.vibrate) navigator.vibrate(0);
    };
  }, [active, muted, soft]);
}

export default function PriorityAlert({ ev }) {
  const t = useT();
  const accept = useStore((s) => s.acceptProposal);
  const proposals = useStore((s) => s.eca.proposals);
  const profile = useStore((s) => s.profile);
  const kid = !!PROFILES[profile].kid;
  const [acked, setAcked] = useState([]);
  const [muted, setMuted] = useState(false);

  const ids = ev.danger.map((a) => a.id).join('|');
  useEffect(() => {
    setAcked((prev) => prev.filter((id) => ev.danger.some((a) => a.id === id)));
  }, [ids]);

  const alert = ev.danger.find((a) => !acked.includes(a.id));

  // Le son tourne tant qu'une alerte non acquittée existe
  useSiren(!!alert, muted, kid);

  if (!alert) return null;

  const rec = proposals.find(
    (p) => p.room === alert.room && !p.disabled && (p.rule === 'smoke' || p.rule === 'ovenAway'),
  );
  const ack = () => setAcked((a) => [...a, alert.id]);

  const MuteBtn = (
    <button
      className="pa-mute"
      onClick={() => setMuted((m) => !m)}
      aria-pressed={muted}
      aria-label={t('priority.mute')}
      title={t('priority.mute')}
    >
      <span aria-hidden="true">{muted ? '🔇' : '🔊'}</span>
    </button>
  );

  // ---------- Version enfant : emojis uniquement ----------
  if (kid) {
    return (
      <div className="overlay pa" role="alertdialog" aria-modal="true" aria-label={t('kid.callAdult')}>
        <div className="pa-stripes top" aria-hidden="true" />
        {MuteBtn}
        <div className="pa-card">
          <div className="pa-rings" aria-hidden="true">
            <span /><span /><span />
            <div className="pa-core kid">😱</div>
          </div>
          <div className="pa-kid-row" aria-hidden="true">
            <span>🔥</span><span>🆘</span><span>🧑‍🚒</span>
          </div>
          <div className="pa-actions">
            {rec && (
              <button className="pa-btn stop kid" autoFocus aria-label={t(rec.key, rec.params)}
                onClick={() => accept(rec.id)}>🔥🚫</button>
            )}
            <button className="pa-btn ok kid" autoFocus={!rec} aria-label={t('priority.ack')} onClick={ack}>👍</button>
          </div>
        </div>
        <div className="pa-stripes bottom" aria-hidden="true" />
      </div>
    );
  }

  // ---------- Version standard ----------
  return (
    <div className="overlay pa" role="alertdialog" aria-modal="true" aria-labelledby="pa-title" aria-describedby="pa-desc">
      <div className="pa-stripes top" aria-hidden="true" />
      {MuteBtn}

      <div className="pa-card">
        <div className="pa-rings" aria-hidden="true">
          <span /><span /><span />
          <div className="pa-core"><Icon name="alert" size={52} /></div>
        </div>

        <span className="pa-badge" id="pa-title">
          <i aria-hidden="true" /> {t('priority.title')} · {t(`room.${alert.room}`)}
        </span>

        <p className="pa-msg" id="pa-desc">{t(alert.key, { ...alert.params })}</p>

        <div className="pa-actions">
          {rec && (
            <button className="pa-btn stop" autoFocus onClick={() => accept(rec.id)}>
              {t(rec.key, rec.params)}
            </button>
          )}
          <button className="pa-btn ok" autoFocus={!rec} onClick={ack}>
            {t('priority.ack')}
          </button>
        </div>
      </div>

      <div className="pa-stripes bottom" aria-hidden="true" />
    </div>
  );
}