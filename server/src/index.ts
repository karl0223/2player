import './loadEnv';
import { config } from './config';
import { MemoryStore } from './database/memoryStore';
import type { RoomStore } from './database/store';
import { createServer } from './server';
import { logger } from './utils/logger';

async function createStore(): Promise<RoomStore> {
  if (!config.databaseUrl) {
    if (config.isProd) logger.warn('DATABASE_URL is not set – using in-memory storage. Rooms will be lost on restart.');
    else logger.info('DATABASE_URL not set – using in-memory storage (development).');
    return new MemoryStore();
  }
  const { PrismaStore } = await import('./database/prismaStore');
  const store = new PrismaStore();
  await store.connect();
  logger.info('Connected to PostgreSQL');
  return store;
}

async function main() {
  const store = await createStore();
  const server = await createServer(config, store);

  server.httpServer.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE') {
      logger.error(
        `Port ${config.port} is already in use by another program. Stop it, or start DuoPlay on another port, e.g.  PORT=3001 npm run dev`,
      );
    } else {
      logger.error('HTTP server error', { err: err.message });
    }
    process.exit(1);
  });

  server.httpServer.listen(config.port, config.host, () => {
    logger.info(`DuoPlay listening on http://${config.host}:${config.port}`, { env: config.nodeEnv, storage: store.kind });
  });

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info(`${signal} received – shutting down gracefully`);
    const force = setTimeout(() => {
      logger.error('Forced shutdown after timeout');
      process.exit(1);
    }, 10_000);
    force.unref();
    try {
      await server.close();
      logger.info('Shutdown complete');
      process.exit(0);
    } catch (err) {
      logger.error('Error during shutdown', { err: String(err) });
      process.exit(1);
    }
  };
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('unhandledRejection', (reason) => logger.error('Unhandled rejection', { reason: String(reason) }));
}

main().catch((err) => {
  logger.error('Failed to start server', { err: err instanceof Error ? err.stack : String(err) });
  process.exit(1);
});
