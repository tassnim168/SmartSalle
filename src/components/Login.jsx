import React, { useState } from 'react';
import { useStore } from '../store.js';
import { useT, LANGS } from '../i18n.js';

// Personne → profil technique + emoji + couleur d'accent de la carte
const PEOPLE = [
  { key: 'parents', profile: 'adult',  avatar: '👨‍👩‍👧', color: '#8b7bff' },
  { key: 'child',   profile: 'child',  avatar: '🧒',   color: '#ff7a3d' },
  { key: 'grand',   profile: 'senior', avatar: '👵👴', color: '#2fbf8a' },
];

export default function Login() {
  const t = useT();
  const login = useStore((s) => s.login);
  const lang = useStore((s) => s.lang);
  const setLang = useStore((s) => s.setLang);
  const [asking, setAsking] = useState(null);
  const [pin, setPin] = useState('');
  const [err, setErr] = useState('');   // '', 'wrong' ou 'locked'
  const [busy, setBusy] = useState(false);

  // L'enfant entre directement ; tous les autres profils passent par le code.
  const pick = (profile) => {
    if (profile === 'child') { login(profile); return; }
    setAsking(profile);
    setPin('');
    setErr('');
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    const r = await login(asking, pin);
    setBusy(false);
    if (r !== true) {
      setErr(r === 'locked' ? 'locked' : 'wrong');
      setPin('');
    }
  };

  const avatar = PEOPLE.find((p) => p.profile === asking)?.avatar ?? '♿';

  return (
    <div className="login">
      <select className="login-lang" value={lang} onChange={(e) => setLang(e.target.value)} aria-label={t('settings.language')}>
        {Object.entries(LANGS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </select>

      <header className="login-brand">
        <div className="login-logo" aria-hidden="true">🏠</div>
        <h1>SmartSalle</h1>
        <p className="login-sub">{t('login.who')}</p>
      </header>

      <div className="login-grid">
        {PEOPLE.map((p) => (
          <button
            key={p.key}
            className={`login-card ${p.key} ${asking === p.profile ? 'selected' : ''}`}
            style={{ '--c': p.color }}
            onClick={() => pick(p.profile)}
          >
            <span className="avatar-ring"><span className="avatar" aria-hidden="true">{p.avatar}</span></span>
            <strong>{t(`login.${p.key}`)}</strong>
            <small>{t(`login.${p.key}.d`)}</small>
            {p.profile !== 'child' && <span className="lock" aria-hidden="true">🔒</span>}
          </button>
        ))}
      </div>

      {asking && (
        <form className="pin" onSubmit={submit}>
          <span className="pin-who" aria-hidden="true">{avatar}</span>
          <label>
            <span>{t('login.pin')}</span>
            <input
              type="password" inputMode="numeric" maxLength={4} autoFocus value={pin}
              onChange={(e) => { setPin(e.target.value); setErr(''); }}
            />
          </label>
          <button className="btn primary" type="submit" disabled={busy || pin.length < 4}>{t('login.enter')}</button>
          <button className="btn ghost" type="button" onClick={() => { setAsking(null); setErr(''); }}>{t('common.close')}</button>
          {err && <small className="warn-text" role="alert">{t(`login.${err}`)}</small>}
        </form>
      )}

      <button className="login-a11y" onClick={() => pick('accessible')}>
        <span aria-hidden="true">♿</span> {t('profile.accessible')}
      </button>
    </div>
  );
}