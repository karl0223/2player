import fs from 'node:fs';

/**
 * Load variables from a local .env file (development convenience).
 * In production (Render) variables come from the environment and no file exists.
 * Must be imported before anything that reads process.env.
 */
if (fs.existsSync('.env') && typeof process.loadEnvFile === 'function') {
  try {
    process.loadEnvFile('.env');
  } catch {
    /* ignore malformed .env */
  }
}
