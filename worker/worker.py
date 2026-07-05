"""AI Task Processing Platform - Python background worker.

Consumes task IDs from a Redis list (used as a simple FIFO queue via
BRPOP/LPUSH), loads the corresponding task from MongoDB, runs the
requested operation, and writes back status/result/logs.

Designed to be horizontally scaled: multiple replicas can safely BRPOP
from the same queue key concurrently since Redis pops are atomic, so no
two workers ever claim the same task.
"""
import logging
import os
import signal
import sys
import time
from datetime import datetime, timezone

import redis
from bson import ObjectId
from pymongo import MongoClient
from pymongo.errors import PyMongoError

from operations import run_operation

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] [%(name)s] %(message)s",
)
log = logging.getLogger("worker")

MONGO_URI = os.getenv("MONGO_URI", "mongodb://mongo:27017/ai_task_platform")
REDIS_URL = os.getenv("REDIS_URL", "redis://redis:6379")
TASK_QUEUE_KEY = os.getenv("TASK_QUEUE_KEY", "ai_tasks_queue")
POLL_TIMEOUT_SECONDS = int(os.getenv("POLL_TIMEOUT_SECONDS", "5"))
WORKER_ID = os.getenv("WORKER_ID", f"worker-{os.getpid()}")
HEARTBEAT_FILE = os.getenv("HEARTBEAT_FILE", "/tmp/worker_heartbeat")

_shutdown_requested = False


def touch_heartbeat():
    """Update the heartbeat file's mtime so Kubernetes' exec liveness probe
    (which checks the file was modified recently) can detect a hung worker
    that is still running but stuck in a bad loop."""
    try:
        with open(HEARTBEAT_FILE, "w") as f:
            f.write(str(time.time()))
    except OSError as exc:
        log.warning("Could not write heartbeat file: %s", exc)


def _handle_shutdown(signum, _frame):
    global _shutdown_requested
    log.info("Received signal %s, finishing current task then exiting", signum)
    _shutdown_requested = True


signal.signal(signal.SIGTERM, _handle_shutdown)
signal.signal(signal.SIGINT, _handle_shutdown)


def connect_mongo():
    client = MongoClient(MONGO_URI, serverSelectionTimeoutMS=5000)
    client.admin.command("ping")
    db = client.get_default_database()
    log.info("Connected to MongoDB")
    return db


def connect_redis():
    client = redis.from_url(REDIS_URL, decode_responses=True)
    client.ping()
    log.info("Connected to Redis")
    return client


def append_log(tasks_collection, task_id, message):
    tasks_collection.update_one(
        {"_id": task_id},
        {"$push": {"logs": {"message": message, "timestamp": datetime.now(timezone.utc)}}},
    )


def process_task(tasks_collection, task_id_str):
    try:
        task_id = ObjectId(task_id_str)
    except Exception:
        log.error("Received malformed task id: %s", task_id_str)
        return

    task = tasks_collection.find_one({"_id": task_id})
    if task is None:
        log.warning("Task %s not found (may have been deleted)", task_id_str)
        return

    log.info("Picked up task %s (operation=%s)", task_id_str, task.get("operationType"))

    tasks_collection.update_one(
        {"_id": task_id},
        {"$set": {"status": "running", "startedAt": datetime.now(timezone.utc)}},
    )
    append_log(tasks_collection, task_id, f"Processing started by {WORKER_ID}")

    try:
        result = run_operation(task["operationType"], task["inputText"])
        tasks_collection.update_one(
            {"_id": task_id},
            {
                "$set": {
                    "status": "success",
                    "result": result,
                    "completedAt": datetime.now(timezone.utc),
                }
            },
        )
        append_log(tasks_collection, task_id, "Processing completed successfully")
        log.info("Task %s completed successfully", task_id_str)

    except Exception as exc:  # noqa: BLE001 - we want to catch and record any failure
        log.exception("Task %s failed", task_id_str)
        tasks_collection.update_one(
            {"_id": task_id},
            {
                "$set": {
                    "status": "failed",
                    "errorMessage": str(exc),
                    "completedAt": datetime.now(timezone.utc),
                }
            },
        )
        append_log(tasks_collection, task_id, f"Processing failed: {exc}")


def main():
    log.info("Starting worker %s", WORKER_ID)

    db = None
    redis_client = None

    # Retry initial connections with backoff, since in Docker Compose /
    # Kubernetes this process can start before Mongo/Redis are ready.
    backoff = 1
    while db is None or redis_client is None:
        try:
            db = db or connect_mongo()
            redis_client = redis_client or connect_redis()
        except Exception as exc:  # noqa: BLE001
            log.warning("Startup dependency not ready yet (%s); retrying in %ss", exc, backoff)
            time.sleep(backoff)
            backoff = min(backoff * 2, 30)

    tasks_collection = db["tasks"]

    touch_heartbeat()

    while not _shutdown_requested:
        try:
            item = redis_client.brpop(TASK_QUEUE_KEY, timeout=POLL_TIMEOUT_SECONDS)
            touch_heartbeat()
            if item is None:
                continue  # timed out waiting, loop again (lets us check shutdown flag)

            _, task_id_str = item
            process_task(tasks_collection, task_id_str)

        except redis.exceptions.RedisError as exc:
            log.error("Redis error: %s; reconnecting in 3s", exc)
            time.sleep(3)
            try:
                redis_client = connect_redis()
            except Exception:
                continue
        except PyMongoError as exc:
            log.error("MongoDB error: %s; retrying in 3s", exc)
            time.sleep(3)

    log.info("Worker %s shut down cleanly", WORKER_ID)
    sys.exit(0)


if __name__ == "__main__":
    main()
