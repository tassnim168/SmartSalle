import { DatabaseSync } from 'node:sqlite'; // SQLite intégré à Node : aucune compilation

const db = new DatabaseSync(process.env.DB_FILE || 'smartsalle.db');
db.exec('PRAGMA journal_mode = WAL');

db.exec(`
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY, value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS adaptations (
  id TEXT PRIMARY KEY, at INTEGER NOT NULL, profile TEXT, room TEXT, rule TEXT NOT NULL,
  mode TEXT NOT NULL, event TEXT, msg_key TEXT, cond TEXT, params TEXT, hyst TEXT, delay INTEGER,
  undone INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_adaptations_at ON adaptations(at DESC);
CREATE TABLE IF NOT EXISTS eval_sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT, participant TEXT NOT NULL, profile TEXT NOT NULL,
  started_at INTEGER NOT NULL, sus_score REAL, sus_answers TEXT
);
CREATE TABLE IF NOT EXISTS eval_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT, session_id INTEGER NOT NULL REFERENCES eval_sessions(id),
  task TEXT NOT NULL, ms INTEGER, clicks INTEGER, errors INTEGER, success INTEGER, at INTEGER NOT NULL
);
`);

const q = {
  getSetting: db.prepare('SELECT value FROM settings WHERE key = ?'),
  setSetting: db.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
  ),
  insAdapt: db.prepare(`INSERT OR IGNORE INTO adaptations
    (id, at, profile, room, rule, mode, event, msg_key, cond, params, hyst, delay)
    VALUES (@id, @at, @profile, @room, @rule, @mode, @event, @msg_key, @cond, @params, @hyst, @delay)`),
  listAdapt: db.prepare('SELECT * FROM adaptations ORDER BY at DESC LIMIT ?'),
  undoAdapt: db.prepare('UPDATE adaptations SET undone = 1 WHERE id = ?'),
  insSession: db.prepare(
    'INSERT INTO eval_sessions (participant, profile, started_at) VALUES (@participant, @profile, @started_at)',
  ),
  getSession: db.prepare('SELECT id FROM eval_sessions WHERE id = ?'),
  insEvent: db.prepare(`INSERT INTO eval_events (session_id, task, ms, clicks, errors, success, at)
    VALUES (@session_id, @task, @ms, @clicks, @errors, @success, @at)`),
  setSus: db.prepare('UPDATE eval_sessions SET sus_score = ?, sus_answers = ? WHERE id = ?'),
  exportRows: db.prepare(`SELECT s.id AS session_id, s.participant, s.profile, s.started_at,
      e.task, e.ms, e.clicks, e.errors, e.success, s.sus_score
    FROM eval_sessions s LEFT JOIN eval_events e ON e.session_id = s.id
    ORDER BY s.id, e.id`),
};

// node:sqlite renvoie des objets à prototype nul : on les convertit en objets normaux
const plain = (row) => (row ? { ...row } : row);

export const repo = {
  getSetting: (k) => q.getSetting.get(k)?.value,
  setSetting: (k, v) => { q.setSetting.run(k, v); },
  insertAdaptation: (row) => { q.insAdapt.run(row); },
  listAdaptations: (limit) => q.listAdapt.all(limit).map(plain),
  markUndone: (id) => Number(q.undoAdapt.run(id).changes) > 0,
  createSession: (row) => Number(q.insSession.run(row).lastInsertRowid),
  sessionExists: (id) => !!q.getSession.get(id),
  addEvent: (row) => { q.insEvent.run(row); },
  setSus: (id, score, answers) => { q.setSus.run(score, JSON.stringify(answers), id); },
  exportRows: () => q.exportRows.all().map(plain),
};