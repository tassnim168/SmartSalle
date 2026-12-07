import React, { useEffect, useState } from 'react';
import { useStore } from '../store.js';
import { useT } from '../i18n.js';
import { ROOM_IDS } from '../config.js';
import { RoomPhoto } from './RoomHero.jsx';
import SeniorSuggestions from './SeniorSuggestions.jsx';

/* ------------------------------------------------------------------
   À RÉGLER
   - FAMILY_PHONE : numéro d'un proche (laisse '' pour masquer le bouton)
   - EMERGENCY_PHONE : numéro d'urgence de ton pays
------------------------------------------------------------------- */
const FAMILY_PHONE = '';
const EMERGENCY_PHONE = '190';

const SPEECH_LANG = { fr: 'fr-FR', en: 'en-US', ar: 'ar-SA' };
const STATUS_EMOJI = { ok: '😊', warn: '⚠️', danger: '🚨', degraded: '🔧' };
const DEVICE_EMOJI = { lamp: '💡', tv: '📺', ac: '❄️', oven: '🔥', hood: '🌀' };

/* Textes propres à cette interface (aucune clé à ajouter dans i18n.js) */
const L = {
  fr: {
    ok: 'Tout va bien dans la maison.', warn: 'Attention : quelque chose demande votre attention.',
    danger: 'Danger ! Appelez de l’aide.', degraded: 'Certains capteurs ne répondent plus.',
    room: { ok: 'Tout va bien', warn: 'Attention', danger: 'Danger', degraded: 'Capteur en panne' },
    back: 'Retour', listen: 'Écouter', on: 'Allumé', off: 'Éteint', turnOn: 'Allumer', turnOff: 'Éteindre',
    nothingOn: 'Rien n’est allumé.', onNow: 'Allumé en ce moment :', open: 'Ouvrir',
    call: 'Appeler un proche', emergency: 'Urgence', textSize: 'Taille du texte',
    confirmTitle: 'Allumer le four ?', confirmText: 'Le four va chauffer. Restez dans la cuisine.',
    yes: 'Oui, allumer', no: 'Non, annuler', someone: 'Quelqu’un est dans la pièce', empty: 'Personne dans la pièce',
    devices: { lamp: 'Lampe', tv: 'Télévision', ac: 'Climatiseur', oven: 'Four', hood: 'Hotte' },
  },
  en: {
    ok: 'Everything is fine at home.', warn: 'Attention: something needs your attention.',
    danger: 'Danger! Call for help.', degraded: 'Some sensors are not responding.',
    room: { ok: 'All good', warn: 'Attention', danger: 'Danger', degraded: 'Sensor down' },
    back: 'Back', listen: 'Listen', on: 'On', off: 'Off', turnOn: 'Turn on', turnOff: 'Turn off',
    nothingOn: 'Nothing is on.', onNow: 'On right now:', open: 'Open',
    call: 'Call a relative', emergency: 'Emergency', textSize: 'Text size',
    confirmTitle: 'Turn on the oven?', confirmText: 'The oven will heat up. Stay in the kitchen.',
    yes: 'Yes, turn on', no: 'No, cancel', someone: 'Someone is in the room', empty: 'Nobody in the room',
    devices: { lamp: 'Lamp', tv: 'Television', ac: 'Air conditioner', oven: 'Oven', hood: 'Range hood' },
  },
  ar: {
    ok: 'كل شيء على ما يرام في المنزل.', warn: 'انتباه: هناك أمر يحتاج إلى اهتمامك.',
    danger: 'خطر! اطلب المساعدة.', degraded: 'بعض المستشعرات لا تستجيب.',
    room: { ok: 'كل شيء بخير', warn: 'انتباه', danger: 'خطر', degraded: 'مستشعر معطل' },
    back: 'رجوع', listen: 'استمع', on: 'يعمل', off: 'مطفأ', turnOn: 'تشغيل', turnOff: 'إطفاء',
    nothingOn: 'لا شيء قيد التشغيل.', onNow: 'قيد التشغيل الآن:', open: 'فتح',
    call: 'اتصل بقريب', emergency: 'طوارئ', textSize: 'حجم النص',
    confirmTitle: 'تشغيل الفرن؟', confirmText: 'سيسخن الفرن. ابقَ في المطبخ.',
    yes: 'نعم، شغّل', no: 'لا، إلغاء', someone: 'يوجد شخص في الغرفة', empty: 'لا أحد في الغرفة',
    devices: { lamp: 'المصباح', tv: 'التلفاز', ac: 'المكيّف', oven: 'الفرن', hood: 'شافطة المطبخ' },
  },
};

function speak(text, lang) {
  if (!text || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = SPEECH_LANG[lang] || 'fr-FR';
    u.rate = 0.9;
    window.speechSynthesis.speak(u);
  } catch { /* ignore */ }
}

/* Boutons A A A : agrandir le texte.
   Le réglage se combine avec les adaptations automatiques :
   « grandes cibles » (+10 %) et mode nuit (+8 %). */
export function TextSize() {
  const lang = useStore((s) => s.lang);
  const big = useStore((s) => s.ui.bigTargets);
  const night = useStore((s) => s.ui.night);
  const d = L[lang] || L.fr;
  const [scale, setScale] = useState(() => {
    try { return Number(localStorage.getItem('senior.scale')) || 1; } catch { return 1; }
  });
  useEffect(() => {
    const factor = (big ? 1.1 : 1) * (night ? 1.08 : 1);
    document.documentElement.style.fontSize = `${19 * scale * factor}px`;
    try { localStorage.setItem('senior.scale', String(scale)); } catch { /* ignore */ }
    return () => { document.documentElement.style.fontSize = ''; };
  }, [scale, big, night]);
  return (
    <div className="sr-size" role="group" aria-label={d.textSize}>
      {[1, 1.2, 1.4].map((v, i) => (
        <button key={v} type="button" aria-pressed={scale === v} aria-label={`${d.textSize} ${i + 1}`}
          style={{ fontSize: `${0.95 + i * 0.3}rem` }} onClick={() => setScale(v)}>A</button>
      ))}
    </div>
  );
}

export default function SeniorView({ ev, worst }) {
  const t = useT();
  const lang = useStore((s) => s.lang);
  const rooms = useStore((s) => s.rooms);
  const selected = useStore((s) => s.selected);
  const select = useStore((s) => s.select);
  const toggleDevice = useStore((s) => s.toggleDevice);
  const d = L[lang] || L.fr;
  const [pending, setPending] = useState(null);

  const onNames = ROOM_IDS.flatMap((id) =>
    Object.entries(rooms[id].devices).filter(([, v]) => v).map(([k]) => d.devices[k] || k));
  const summary = `${d[worst] || d.ok} ${onNames.length ? `${d.onNow} ${onNames.join(', ')}.` : d.nothingOn}`;

  const flip = (roomId, key) => {
    const isOn = !!rooms[roomId].devices[key];
    if (key === 'oven' && !isOn) { setPending({ roomId, key }); return; }   // confirmation avant d'allumer le four
    toggleDevice(roomId, key);
  };
  const confirm = () => { toggleDevice(pending.roomId, pending.key); setPending(null); };

  const arrow = lang === 'ar' ? '→' : '←';
  const room = selected ? rooms[selected] : null;

  return (
    <div className="senior-view">
      {/* 0. Une suggestion à la fois, en grand : Oui / Non */}
      <SeniorSuggestions />

      {!selected && (
        <>
          {/* 1. L'état de la maison, en une phrase */}
          <section className={`sr-banner ${worst}`} aria-live="polite">
            <span className="sr-banner-emoji" aria-hidden="true">{STATUS_EMOJI[worst] || '😊'}</span>
            <div>
              <p className="sr-banner-title">{d[worst] || d.ok}</p>
              <p className="sr-banner-sub">{onNames.length ? `${d.onNow} ${onNames.join(', ')}.` : d.nothingOn}</p>
            </div>
            <button className="sr-btn" onClick={() => speak(summary, lang)}>🔊 {d.listen}</button>
          </section>

          {/* 2. Les pièces : grosses cartes avec photo */}
          <div className="sr-rooms">
            {ROOM_IDS.map((id) => {
              const st = ev.rooms[id].status;
              return (
                <button key={id} className={`sr-room ${st}`} onClick={() => select(id)}>
                  <span className="sr-photo"><RoomPhoto roomId={id} /></span>
                  <span className="sr-room-name">{t(`room.${id}`)}</span>
                  <span className={`sr-room-status ${st}`}>
                    <span aria-hidden="true">{STATUS_EMOJI[st]}</span> {d.room[st]}
                  </span>
                </button>
              );
            })}
          </div>
        </>
      )}

      {selected && room && (
        <>
          <button className="sr-back" onClick={() => select(null)}>
            <span aria-hidden="true">{arrow}</span> {d.back}
          </button>

          <div className="sr-photo sr-photo-wide">
            <RoomPhoto roomId={selected} />
            <h2>{t(`room.${selected}`)}</h2>
          </div>

          <p className={`sr-room-status big ${ev.rooms[selected].status}`}>
            <span aria-hidden="true">{STATUS_EMOJI[ev.rooms[selected].status]}</span> {d.room[ev.rooms[selected].status]}
            <span className="sr-presence">{room.presence ? `🧍 ${d.someone}` : `🚪 ${d.empty}`}</span>
          </p>

          {/* 3. Les appareils : un gros bouton par appareil, état écrit en toutes lettres */}
          <ul className="sr-devices">
            {Object.entries(room.devices).map(([key, on]) => (
              <li key={key}>
                <button className={`sr-device ${on ? 'on' : ''}`} aria-pressed={!!on} onClick={() => flip(selected, key)}>
                  <span className="sr-device-icon" aria-hidden="true">{DEVICE_EMOJI[key] || '🔌'}</span>
                  <span className="sr-device-text">
                    <strong>{d.devices[key] || key}</strong>
                    <span>{on ? `✅ ${d.on}` : `⭕ ${d.off}`}</span>
                  </span>
                  <span className="sr-device-action">{on ? d.turnOff : d.turnOn}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      {/* Aide toujours visible */}
      <div className="sr-help">
        {FAMILY_PHONE && <a className="sr-help-btn call" href={`tel:${FAMILY_PHONE}`}>📞 {d.call}</a>}
        <a className="sr-help-btn sos" href={`tel:${EMERGENCY_PHONE}`}>🚨 {d.emergency} · {EMERGENCY_PHONE}</a>
      </div>

      {pending && (
        <div className="sr-confirm" role="alertdialog" aria-modal="true" aria-labelledby="sr-c-title">
          <div className="sr-confirm-card">
            <p className="sr-confirm-emoji" aria-hidden="true">🔥</p>
            <h2 id="sr-c-title">{d.confirmTitle}</h2>
            <p>{d.confirmText}</p>
            <div className="sr-confirm-actions">
              <button className="sr-btn primary" autoFocus onClick={confirm}>{d.yes}</button>
              <button className="sr-btn" onClick={() => setPending(null)}>{d.no}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}