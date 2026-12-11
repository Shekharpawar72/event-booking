import { createApp } from './app';
import { config } from './config';
import { migrate } from './db/migrate';

async function start(): Promise<void> {
  await migrate();
  createApp().listen(config.port, () => {
    console.log(`API listening on http://localhost:${config.port}`);
  });
}

start().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
