import { scryptSync, randomBytes, timingSafeEqual } from 'node:crypto';
import { repo } from './db.js';

const PIN_RE = /^\d{4}$/;
const MODES = ['auto', 'manual', 'refused'];
const str = (v, max = 100) => (typeof v === 'string' ? v.slice(0, max) : null);
const int = (v) => (Number.isFinite(v) ? Math.round(v) : null);

// ---------- Code parent : haché (scrypt), jamais stocké en clair ----------
function hashPin(pin) {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${scryptSync(pin, salt, 32).toString('hex')}`;
}
function checkHash(pin, stored) {
  const [salt, hash] = stored.split(':');
  const calc = scryptSync(pin, Buffer.from(salt, 'hex'), 32);
  return timingSafeEqual(calc, Buffer.from(hash, 'hex'));
}

export function initPin() {
  if (repo.getSetting('pin_hash')) return;
  const initial = process.env.PARENT_PIN || '1234';
  repo.setSetting('pin_hash', hashPin(initial));
  if (!process.env.PARENT_PIN) console.warn('⚠ Code parent par défaut (1234). Change-le : POST /api/pin/change');
}

// Anti-force brute : 5 erreurs → blocage de 30 s (en mémoire, par adresse)
const attempts = new Map();
export function verifyPin(pin, who) {
  const now = Date.now();
  const a = attempts.get(who) || { count: 0, until: 0 };
  if (a.until > now) return { status: 429, body: { ok: false, retryIn: Math.ceil((a.until - now) / 1000) } };

  const ok = typeof pin === 'string' && PIN_RE.test(pin) && checkHash(pin, repo.getSetting('pin_hash'));
  if (ok) {
    attempts.delete(who);
    return { status: 200, body: { ok: true } };
  }
  a.count += 1;
  if (a.count >= 5) { a.count = 0; a.until = now + 30_000; }
  attempts.set(who, a);
  return { status: 401, body: { ok: false } };
}

export function changePin(oldPin, newPin, who) {
  const check = verifyPin(oldPin, who);
  if (check.status !== 200) return check;
  if (typeof newPin !== 'string' || !PIN_RE.test(newPin)) return { status: 400, body: { ok: false, error: 'PIN à 4 chiffres' } };
  repo.setSetting('pin_hash', hashPin(newPin));
  return { status: 200, body: { ok: true } };
}

// ---------- Journal des adaptations ----------
export function logAdaptation(b) {
  if (!b || typeof b.id !== 'string' || typeof b.rule !== 'string' || !MODES.includes(b.mode)) return false;
  repo.insertAdaptation({
    id: b.id.slice(0, 64),
    at: Number.isFinite(b.at) ? b.at : Date.now(),
    profile: str(b.profile, 20), room: str(b.room, 20), rule: b.rule.slice(0, 40), mode: b.mode,
    event: str(b.event, 20), msg_key: str(b.key, 40), cond: str(b.cond, 40),
    params: JSON.stringify(b.params ?? {}).slice(0, 500),
    hyst: str(b.hyst, 60), delay: int(b.delay),
  });
  return true;
}

export function listAdaptations(limit) {
  const n = Math.min(Math.max(Number(limit) || 50, 1), 200);
  return repo.listAdaptations(n).map((r) => ({
    id: r.id, at: r.at, profile: r.profile, room: r.room, rule: r.rule, mode: r.mode,
    event: r.event, key: r.msg_key, cond: r.cond, hyst: r.hyst, delay: r.delay,
    params: JSON.parse(r.params || '{}'), undone: !!r.undone,
  }));
}

export const undoAdaptation = (id) => repo.markUndone(String(id));

// ---------- Évaluation (cours 13) ----------
export function startSession(b) {
  const participant = str(b?.participant, 60);
  const profile = str(b?.profile, 20);
  if (!participant || !profile) return null;
  return repo.createSession({ participant, profile, started_at: Date.now() });
}

export function addEvent(sessionId, b) {
  if (!repo.sessionExists(sessionId) || typeof b?.task !== 'string') return false;
  repo.addEvent({
    session_id: sessionId, task: b.task.slice(0, 60),
    ms: int(b.ms), clicks: int(b.clicks), errors: int(b.errors), success: b.success ? 1 : 0, at: Date.now(),
  });
  return true;
}

// SUS : 10 réponses de 1 à 5. Items impairs : (x-1) ; pairs : (5-x) ; somme × 2,5 → 0 à 100.
export function submitSus(sessionId, answers) {
  const valid = Array.isArray(answers) && answers.length === 10 && answers.every((x) => Number.isInteger(x) && x >= 1 && x <= 5);
  if (!valid || !repo.sessionExists(sessionId)) return null;
  const score = answers.reduce((s, x, i) => s + (i % 2 === 0 ? x - 1 : 5 - x), 0) * 2.5;
  repo.setSus(sessionId, score, answers);
  return score;
}

const csvCell = (v) => {
  const s = v == null ? '' : String(v);
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
export function exportCsv() {
  const head = ['session_id', 'participant', 'profile', 'started_at', 'task', 'ms', 'clicks', 'errors', 'success', 'sus_score'];
  const lines = repo.exportRows().map((r) => head.map((h) => csvCell(h === 'started_at' ? new Date(r.started_at).toISOString() : r[h])).join(','));
  return `\uFEFF${[head.join(','), ...lines].join('\n')}`; // BOM : Excel lit bien l'UTF-8
}