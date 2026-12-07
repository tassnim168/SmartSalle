// Client de l'API (tiers 1 → tiers 2). Ne lève jamais d'erreur : l'appli marche aussi hors ligne.

// true : si le serveur est injoignable, le code parent local (config.js) sert de secours (démo).
// En production, mets false et supprime PARENT_PIN de config.js.
export const OFFLINE_FALLBACK = true;

async function call(path, opts = {}) {
  try {
    const res = await fetch(`/api${path}`, { headers: { 'Content-Type': 'application/json' }, ...opts });
    const data = await res.json().catch(() => null);
    return { ok: res.ok, status: res.status, data, offline: false };
  } catch {
    return { ok: false, status: 0, data: null, offline: true };
  }
}
const post = (path, body) => call(path, { method: 'POST', body: JSON.stringify(body) });

export const api = {
  verifyPin: (pin) => post('/pin/verify', { pin }),
  logAdaptation: (entry) => post('/adaptations', entry),
  listAdaptations: (limit = 50) => call(`/adaptations?limit=${limit}`),
  undoAdaptation: (id) => call(`/adaptations/${encodeURIComponent(id)}/undo`, { method: 'PATCH' }),
  // Évaluation (utilisées par le module de l'étape 3)
  startEval: (participant, profile) => post('/eval/sessions', { participant, profile }),
  addEvalEvent: (id, event) => post(`/eval/sessions/${id}/events`, event),
  submitSus: (id, answers) => post(`/eval/sessions/${id}/sus`, { answers }),
};