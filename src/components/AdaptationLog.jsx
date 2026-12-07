import React, { useState } from 'react';
import { useStore } from '../store.js';
import { useT } from '../i18n.js';
import Icon from './Icon.jsx';
import { Why } from './Proposals.jsx';

const LOCALE = { fr: 'fr-FR', en: 'en-US', ar: 'ar-TN' };

export function AdaptationLog() {
  const t = useT();
  const lang = useStore((s) => s.lang);
  const journal = useStore((s) => s.eca.journal);
  const pending = useStore((s) => s.eca.pending);
  const undo = useStore((s) => s.undoEntry);
  const [open, setOpen] = useState(null);

  return (
    <section className="gcard log" aria-labelledby="log-title">
      <h3 id="log-title" style={{ marginTop: 0 }}>{t('log.title')}</h3>

      {pending.length > 0 && (
        <ul className="pending">
          {pending.map((p) => (
            <li key={p.id}>
              <span aria-hidden="true">⏳</span>
              <span>{t('log.pending')} : {t(p.key, p.params)}</span>
              <bdi dir="ltr">{p.left} s</bdi>
            </li>
          ))}
        </ul>
      )}

      {journal.length === 0 ? (
        <p className="muted">{t('log.empty')}</p>
      ) : (
        <ul>
          {journal.slice(0, 8).map((e) => {
            const badge = e.undone ? 'undone' : e.mode;
            return (
              <li key={e.id} className={`log-item ${e.undone ? 'undone' : ''}`}>
                <time>{new Date(e.at).toLocaleTimeString(LOCALE[lang], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</time>
                <span className={`badge ${badge}`}>{t(`log.${badge}`)}</span>
                <span className="log-txt">{e.room ? `${t(`room.${e.room}`)} · ` : ''}{t(e.key, e.params)}</span>
                <button className="link-btn" aria-expanded={open === e.id}
                  onClick={() => setOpen(open === e.id ? null : e.id)}>{t('eca.why')}</button>
                 {e.mode !== 'refused' && !e.undone && !e.old && (
                  <button className="btn" onClick={() => undo(e.id)}>{t('log.undo')}</button>
                )}
                {open === e.id && <Why p={e} />}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

// Après une action automatique : message de 10 s avec bouton Annuler.
export function AutoToast() {
  const t = useT();
  useStore((s) => s.eca.now); // re-rendu à chaque seconde
  const e = useStore((s) => s.eca.journal[0]);
  const undo = useStore((s) => s.undoEntry);
  if (!e || e.mode !== 'auto' || e.undone || Date.now() - e.at > 10000) return null;
  return (
    <div className="toast" role="status">
      <Icon name="bolt" size={18} />
      
      <span>{t('log.autoDone')} : {t(e.key, e.params)}{e.saved ? ` (−${e.saved} W)` : ''}</span>
      <button className="btn" onClick={() => undo(e.id)}>{t('log.undo')}</button>
    </div>
  );
}