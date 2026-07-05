const { createClient } = require('redis');

const TASK_QUEUE_KEY = 'ai_tasks_queue';

let publisherClient;

async function getRedisClient() {
  if (publisherClient && publisherClient.isOpen) return publisherClient;

  publisherClient = createClient({ url: process.env.REDIS_URL });

  publisherClient.on('error', (err) => {
    console.error('[redis] Client error:', err.message);
  });

  // Reconnect strategy is handled by default client backoff.
  await publisherClient.connect();
  console.log('[redis] Connected to Redis');
  return publisherClient;
}

async function enqueueTask(taskId) {
  const client = await getRedisClient();
  await client.lPush(TASK_QUEUE_KEY, taskId);
}

module.exports = { getRedisClient, enqueueTask, TASK_QUEUE_KEY };
