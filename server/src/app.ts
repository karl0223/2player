import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import type { Config } from './config';
import { apiLimiter } from './middleware/rateLimit';
import type { RoomManager } from './rooms/RoomManager';
import { roomCodeSchema } from './utils/validation';
import { logger } from './utils/logger';

export function createApp(config: Config, rooms: RoomManager) {
  const app = express();
  app.disable('x-powered-by');
  // Render (and most PaaS) sit behind one reverse proxy.
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: true,
        directives: {
          'default-src': ["'self'"],
          'script-src': ["'self'"],
          'style-src': ["'self'", "'unsafe-inline'"],
          'img-src': ["'self'", 'data:'],
          'font-src': ["'self'", 'data:'],
          'connect-src': ["'self'", 'ws:', 'wss:'],
          'object-src': ["'none'"],
          'frame-ancestors': ["'none'"],
          'upgrade-insecure-requests': config.isProd ? [] : null,
        },
      },
      crossOriginEmbedderPolicy: false,
    }),
  );

  const corsMiddleware = cors({
    origin(origin, cb) {
      // Same-origin requests and non-browser clients have no Origin header.
      if (!origin || config.corsOrigins.includes(origin)) return cb(null, true);
      return cb(null, false);
    },
    credentials: false,
  });

  app.use(express.json({ limit: '16kb' }));

  const api = express.Router();
  api.use(corsMiddleware, apiLimiter);

  api.get('/health', (_req, res) => {
    res.json({ ok: true, storage: rooms.storeKind, rooms: rooms.size, uptime: Math.round(process.uptime()) });
  });

  api.get('/rooms/:code', (req, res) => {
    const parsed = roomCodeSchema.safeParse(req.params.code);
    if (!parsed.success) {
      res.status(400).json({ error: { code: 'INVALID_INPUT', message: 'Invalid room code.' } });
      return;
    }
    const info = rooms.info(parsed.data);
    if (!info) {
      res.status(404).json({ error: { code: 'ROOM_NOT_FOUND', message: 'This room does not exist or has expired.' } });
      return;
    }
    res.json(info);
  });

  api.use((_req, res) => {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Not found' } });
  });

  app.use('/api', api);

  // Serve the built React app (production).
  const indexHtml = path.join(config.clientDist, 'index.html');
  if (fs.existsSync(indexHtml)) {
    app.use(
      '/assets',
      express.static(path.join(config.clientDist, 'assets'), { immutable: true, maxAge: '1y', fallthrough: false }),
    );
    app.use(express.static(config.clientDist, { index: false, maxAge: '1h' }));
    // SPA fallback: any GET that accepts HTML returns index.html (e.g. /room/AB12CD).
    app.use((req, res, next) => {
      if (req.method !== 'GET' || !req.accepts('html') || req.path.startsWith('/socket.io')) return next();
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(indexHtml);
    });
  } else if (!config.isTest) {
    logger.warn(`Client build not found at ${config.clientDist}. Run "npm run build" (or use "npm run dev" for development).`);
  }

  app.use((_req, res) => {
    res.status(404).send('Not found');
  });

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    logger.error('HTTP error', { err: err.message });
    res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Internal server error' } });
  });

  return app;
}
