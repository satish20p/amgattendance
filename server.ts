import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DIST_DIR = path.resolve(__dirname, 'dist');
const HAS_DIST = fs.existsSync(path.join(DIST_DIR, 'index.html'));
const isProd = process.env.NODE_ENV === 'production' || (Boolean(process.env.RENDER) && HAS_DIST);

const BUNDLED_DB_FILE = path.resolve(__dirname, 'data', 'amg-db.json');
const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.resolve(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'amg-db.json');

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE) && DB_FILE !== BUNDLED_DB_FILE && fs.existsSync(BUNDLED_DB_FILE)) {
    fs.copyFileSync(BUNDLED_DB_FILE, DB_FILE);
  }
}

function readDb(): Record<string, unknown> | null {
  try {
    ensureDataDir();
    if (!fs.existsSync(DB_FILE)) return null;
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    if (!raw.trim()) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return null;
  } catch (err) {
    console.error('Failed to read database file:', err);
    return null;
  }
}

function writeDbAtomic(payload: Record<string, unknown>) {
  ensureDataDir();
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(payload, null, 2), 'utf-8');
  fs.renameSync(tmpFile, DB_FILE);
}

const REQUIRED_COLLECTION_KEYS = [
  'config',
  'departments',
  'subjects',
  'students',
  'faculty',
  'classes',
  'academicTerms',
  'timetable',
  'sessions',
];

function isValidCampusState(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const obj = value as Record<string, unknown>;
  return REQUIRED_COLLECTION_KEYS.every((key) => key in obj);
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '10mb' }));

  // Basic health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'AMG Attendance Management API',
      institute: 'Ashokrao Mane Group of Institution',
      timestamp: new Date().toISOString(),
    });
  });

  // Read persisted full campus state
  app.get('/api/state', (_req, res) => {
    const state = readDb();
    if (!state) {
      res.json({ state: null });
      return;
    }
    res.json({ state });
  });

  // Persist updated full campus state (atomic JSON write)
  app.put('/api/state', (req, res) => {
    const incoming = req.body?.state;
    if (!isValidCampusState(incoming)) {
      res.status(400).json({ ok: false, error: 'Invalid campus state payload.' });
      return;
    }
    try {
      const existing = readDb();
      const existingStudents = Array.isArray(existing?.students) ? existing.students.length : 0;
      const incomingStudents = Array.isArray(incoming.students) ? incoming.students.length : 0;
      if (existingStudents >= 800 && incomingStudents < 500) {
        res.status(409).json({
          ok: false,
          error: 'Stale client state ignored. Please refresh to load the latest 12-division campus dataset.',
        });
        return;
      }
      // Never persist active user session token inside shared DB file
      const sanitized: Record<string, unknown> = { ...incoming, currentUser: null };
      writeDbAtomic(sanitized);
      res.json({ ok: true, updatedAt: new Date().toISOString() });
    } catch (err) {
      console.error('Failed to persist state:', err);
      res.status(500).json({ ok: false, error: 'Could not save attendance database.' });
    }
  });

  // Reset database back to seed state on next client sync
  app.post('/api/reset', (_req, res) => {
    try {
      ensureDataDir();
      if (fs.existsSync(DB_FILE)) {
        fs.unlinkSync(DB_FILE);
      }
      res.json({ ok: true });
    } catch (err) {
      console.error('Failed to reset state:', err);
      res.status(500).json({ ok: false, error: 'Could not reset attendance database.' });
    }
  });

  if (!isProd) {
    app.get('/manifest.webmanifest', (_req, res) => {
      res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
      res.json({
        id: '/',
        name: 'AMG Attendance Management',
        short_name: 'AMG Attend',
        description:
          'Attendance, QR verification, geo-fencing, timetable, and reports for Ashokrao Mane Group of Institution.',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait-primary',
        background_color: '#172554',
        theme_color: '#172554',
        lang: 'en',
        icons: [
          { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/pwa-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      });
    });

    app.get('/sw.js', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Service-Worker-Allowed', '/');
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.send(`
self.addEventListener('install', () => {
  self.skipWaiting();
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (
    url.origin !== self.location.origin ||
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/@') ||
    url.pathname.startsWith('/src/') ||
    url.pathname.startsWith('/node_modules/')
  ) {
    return;
  }
  event.respondWith(
    fetch(req).catch(() => caches.match(req).then((r) => r || Response.error()))
  );
});
`);
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = DIST_DIR;
    app.use(
      express.static(distDir, {
        index: false,
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.webmanifest')) {
            res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          } else if (filePath.endsWith(`${path.sep}sw.js`)) {
            res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
            res.setHeader('Service-Worker-Allowed', '/');
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          } else if (filePath.endsWith(`${path.sep}index.html`)) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          }
        },
      }),
    );
    app.get('/assets/*', (_req, res) => {
      res.status(404).type('text/plain').send('Asset not found');
    });
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `AMG Attendance Management server listening on port ${PORT} (mode=${isProd ? 'production' : 'development'}, hasDist=${HAS_DIST}, dbExists=${fs.existsSync(DB_FILE)})`,
    );
  });
}

startServer().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
