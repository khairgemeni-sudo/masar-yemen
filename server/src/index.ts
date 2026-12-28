import { buildApp } from './app.js';
import { loadConfig } from './config/env.js';
import { getPrisma } from './lib/prisma.js';

async function start() {
  const config = loadConfig();
  const prisma = getPrisma();
  const app = await buildApp({ config, prisma });

  const shutdown = async () => {
    await app.close();
    await prisma.$disconnect();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  try {
    await app.listen({ port: config.port, host: config.host });
    app.log.info(`🚀 خادم مسار اليمن يعمل على http://${config.host}:${config.port}`);
  } catch (err) {
    app.log.error(err);
    await prisma.$disconnect();
    process.exit(1);
  }
}

start();
