import React, { useState } from 'react';
import { useStore } from '../store.js';
import { useT } from '../i18n.js';
import Icon from './Icon.jsx';

// « Pourquoi ? » : Événement → Condition → Action (+ hystérésis et temporisation)
export function Why({ p }) {
  const t = useT();
  return (
    <dl className="why">
      <dt>{t('eca.event')}</dt><dd>{t(`sensor.${p.event}`)}</dd>
      <dt>{t('eca.cond')}</dt><dd>{t(p.cond, p.params)}</dd>
      <dt>{t('eca.action')}</dt><dd>{t(p.key, p.params)}</dd>
      {p.hyst && (<><dt>{t('eca.hyst')}</dt><dd><bdi dir="ltr">{p.hyst}</bdi></dd></>)}
      <dt>{t('eca.delay')}</dt><dd><bdi dir="ltr">{p.delay} s</bdi></dd>
    </dl>
  );
}

export function RecList({ recs }) {
  const t = useT();
  const accept = useStore((s) => s.acceptProposal);
  const refuse = useStore((s) => s.refuseProposal);
  const [open, setOpen] = useState(null);

  return (
    <ul className="recs">
      {recs.map((p) => (
        <li key={p.id} className={p.disabled ? 'rec locked' : 'rec'}>
          <div className="rec-main">
            <strong>{t(p.key, p.params)}</strong>
            {p.disabled && <small>{t(p.reasonKey)}</small>}
            <button className="link-btn" aria-expanded={open === p.id}
              onClick={() => setOpen(open === p.id ? null : p.id)}>
              {t('eca.why')}
            </button>
            {open === p.id && <Why p={p} />}
          </div>
          <div className="rec-actions">
            <button className="btn primary" disabled={p.disabled} onClick={() => accept(p.id)}>
              <Icon name={p.disabled ? 'lock' : 'check'} size={18} /> {t('common.apply')}
            </button>
            {!p.disabled && (
              <button className="btn" onClick={() => refuse(p.id)}>
                <Icon name="x" size={18} /> {t('eca.refuse')}
              </button>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}