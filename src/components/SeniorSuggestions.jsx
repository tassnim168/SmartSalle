import React from 'react';
import { useStore } from '../store.js';
import { useT } from '../i18n.js';

export default function SeniorSuggestions() {
  const t = useT();
  const proposals = useStore((s) => s.eca.proposals);
  const accept = useStore((s) => s.acceptProposal);
  const refuse = useStore((s) => s.refuseProposal);
  const lastGain = useStore((s) => s.lastGain);
  useStore((s) => s.eca.now);

  // Pas d'adaptations d'interface ni de suggestions d'apprentissage pour cette vue
  const p = proposals.find((x) => !x.disabled && x.kind !== 'ui' && x.kind !== 'learn');
  const thanks = lastGain && Date.now() - lastGain.at < 8000;

  if (!p && !thanks) return null;
  return (
    <section className="sr-suggest" role="region" aria-live="polite">
      {p ? (
        <>
          <p className="sr-suggest-q"><span aria-hidden="true">💡</span> {t(p.key, p.params)}</p>
          <div className="sr-suggest-actions">
            <button className="sr-btn primary" onClick={() => accept(p.id)}>✅ {t('common.yes')}</button>
            <button className="sr-btn" onClick={() => refuse(p.id)}>❌ {t('common.no')}</button>
          </div>
        </>
      ) : (
        <p className="sr-suggest-q">🙂 {t('save.thanks', { w: lastGain.w })}</p>
      )}
    </section>
  );
}