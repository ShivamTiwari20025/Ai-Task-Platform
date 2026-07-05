# ---- builder stage: compile wheels ----
FROM python:3.12-slim AS builder
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir --user -r requirements.txt

# ---- runtime stage: minimal image, non-root user ----
FROM python:3.12-slim AS runtime
WORKDIR /app

RUN groupadd -r worker && useradd -r -g worker -d /app worker

COPY --from=builder /root/.local /home/worker/.local
COPY worker.py operations.py ./

RUN chown -R worker:worker /app
ENV PATH=/home/worker/.local/bin:$PATH \
    PYTHONUNBUFFERED=1

USER worker

# No inbound port; liveness is verified via a simple file-touch heartbeat
# check invoked by Kubernetes exec probe (see k8s/worker-deployment.yaml).
CMD ["python", "worker.py"]
