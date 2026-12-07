import React from 'react';
import { useStore } from '../store.js';
import { useT } from '../i18n.js';

const RULE_EMOJI = {
  heat: '❄️', lamp: '💡', offAll: '🔌', cookingHood: '🌀', windowAc: '🪟', energy: '⚡', smoke: '🔥', ovenAway: '🔥',
};

export default function KidSuggestions() {
  const t = useT();
  const proposals = useStore((s) => s.eca.proposals);
  const accept = useStore((s) => s.acceptProposal);
  const refuse = useStore((s) => s.refuseProposal);
  const stars = useStore((s) => s.stars);

  const p = proposals.find((x) => !x.disabled && x.kind !== 'ui' && x.kind !== 'learn');
  const trophy = stars >= 10 ? '🥇' : stars >= 6 ? '🥈' : stars >= 3 ? '🥉' : '';

  return (
    <section className="ks" aria-label={t('common.yes')}>
      <div className="ks-stars" aria-label={`${stars}`}>
        {trophy && <span className="ks-trophy" aria-hidden="true">{trophy}</span>}
        {Array.from({ length: Math.min(stars, 10) }).map((_, i) => <span key={i} aria-hidden="true">⭐</span>)}
        {stars === 0 && <span className="ks-empty" aria-hidden="true">☆☆☆</span>}
      </div>

      {p && (
        <div className="ks-ask" role="group" aria-label={t(p.key, p.params)}>
          <span className="ks-emoji" aria-hidden="true">{RULE_EMOJI[p.rule] || '💡'}</span>
          <button className="ks-btn yes" aria-label={t('common.yes')} onClick={() => accept(p.id)}>✅</button>
          <button className="ks-btn no" aria-label={t('common.no')} onClick={() => refuse(p.id)}>❌</button>
        </div>
      )}
    </section>
  );
}