require('dotenv').config();
const createApp = require('./app');
const connectDB = require('./config/db');
const { getRedisClient } = require('./config/redis');

const PORT = process.env.PORT || 5000;

async function start() {
  try {
    await connectDB();
    await getRedisClient();

    const app = createApp();
    const server = app.listen(PORT, () => {
      console.log(`[server] Listening on port ${PORT}`);
    });

    const shutdown = (signal) => {
      console.log(`[server] Received ${signal}, shutting down gracefully`);
      server.close(() => process.exit(0));
      setTimeout(() => process.exit(1), 10000).unref();
    };
    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  } catch (err) {
    console.error('[server] Failed to start:', err);
    process.exit(1);
  }
}

start();
