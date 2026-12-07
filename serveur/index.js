import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as svc from './services.js';

svc.initPin();

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '50kb' }));

const api = express.Router();

api.get('/health', (_req, res) => res.json({ ok: true }));

// Code parent
api.post('/pin/verify', (req, res) => {
  const r = svc.verifyPin(req.body?.pin, req.ip);
  res.status(r.status).json(r.body);
});
api.post('/pin/change', (req, res) => {
  const r = svc.changePin(req.body?.oldPin, req.body?.newPin, req.ip);
  res.status(r.status).json(r.body);
});

// Journal des adaptations
api.post('/adaptations', (req, res) =>
  svc.logAdaptation(req.body) ? res.status(201).json({ ok: true }) : res.status(400).json({ ok: false }));
api.get('/adaptations', (req, res) => res.json(svc.listAdaptations(req.query.limit)));
api.patch('/adaptations/:id/undo', (req, res) =>
  svc.undoAdaptation(req.params.id) ? res.json({ ok: true }) : res.status(404).json({ ok: false }));

// Évaluation
api.post('/eval/sessions', (req, res) => {
  const id = svc.startSession(req.body);
  return id ? res.status(201).json({ ok: true, id }) : res.status(400).json({ ok: false });
});
api.post('/eval/sessions/:id/events', (req, res) =>
  svc.addEvent(Number(req.params.id), req.body) ? res.status(201).json({ ok: true }) : res.status(400).json({ ok: false }));
api.post('/eval/sessions/:id/sus', (req, res) => {
  const score = svc.submitSus(Number(req.params.id), req.body?.answers);
  return score == null ? res.status(400).json({ ok: false }) : res.json({ ok: true, score });
});
api.get('/eval/export.csv', (_req, res) => {
  res.type('text/csv').set('Content-Disposition', 'attachment; filename="smartsalle-eval.csv"').send(svc.exportCsv());
});

app.use('/api', api);
app.use('/api', (_req, res) => res.status(404).json({ ok: false }));

// Production : le même serveur sert le frontend compilé (npm run build → dist/)
const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(err.status || 500).json({ ok: false });
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`SmartSalle API : http://localhost:${PORT}`));