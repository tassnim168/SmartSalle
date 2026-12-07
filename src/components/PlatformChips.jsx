import React from 'react';
import { useStore } from '../store.js';
import { useT } from '../i18n.js';

export default function PlatformChips() {
  const t = useT();
  const p = useStore((s) => s.platform);
  return (
    <>
      <span className="ctx-chip">
        <span aria-hidden="true">{p.mobile ? '📱' : '🖥️'}</span> {t(p.mobile ? 'platform.mobile' : 'platform.desktop')}
      </span>
      <span className="ctx-chip">
        <span aria-hidden="true">{p.touch ? '👆' : '🖱️'}</span> {t(p.touch ? 'platform.touch' : 'platform.mouse')}
      </span>
      <span className={`ctx-chip ${p.hasSpeech ? '' : 'muted'}`}>
        <span aria-hidden="true">{p.hasSpeech ? '🎤' : '🔇'}</span> {t(p.hasSpeech ? 'platform.voice' : 'platform.novoice')}
      </span>
    </>
  );
}