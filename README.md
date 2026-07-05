# AI Task Processing Platform

A MERN + Python-worker application where authenticated users create text
processing tasks, run them asynchronously via a Redis queue, and watch a
Python worker pick them up, process them, and write back status/results/logs.

```
Browser → React (nginx) → Express API → MongoDB
                              ↓
                        Redis queue (LPUSH)
                              ↓
                      Python worker(s) (BRPOP)
                              ↓
                        MongoDB (status/result/logs)
```

## Repository layout

```
backend/     Express API (auth, tasks, queue producer)
worker/      Python background worker (queue consumer)
frontend/    React (Vite) SPA
k8s/         Kubernetes manifests (also mirrored into infra-repo/manifests)
infra-repo/  Simulated separate GitOps repository + Argo CD Application
.github/     CI/CD pipeline (GitHub Actions)
```

In a real submission, `infra-repo/` would be its own git repository so that
Argo CD watches infrastructure changes independently from application code.

## Supported operations

| Operation    | Description                          |
|--------------|---------------------------------------|
| `uppercase`  | Convert all characters to uppercase   |
| `lowercase`  | Convert all characters to lowercase   |
| `reverse`    | Reverse the input string              |
| `word_count` | Return the total number of words      |

## Running locally with Docker Compose

Requirements: Docker + Docker Compose.

```bash
git clone <this-repo>
cd ai-task-platform

# Optional: copy and edit env files (defaults work out of the box for local dev)
cp backend/.env.example backend/.env
cp worker/.env.example worker/.env
cp frontend/.env.example frontend/.env

docker compose up --build
```

This starts:
- MongoDB on `localhost:27017`
- Redis on `localhost:6379`
- Backend API on `http://localhost:5000`
- Frontend on `http://localhost:8080`
- One worker replica (scale with `docker compose up --scale worker=3`)

Open `http://localhost:8080`, register an account, and create a task. It
will move `pending → running → success` as the worker picks it up — the
dashboard polls every 3 seconds so you'll see it update live.

### Running services individually (without Docker)

```bash
# Backend
cd backend && npm install && npm run dev

# Worker
cd worker && pip install -r requirements.txt && python worker.py

# Frontend
cd frontend && npm install && npm run dev
```

You'll need local MongoDB and Redis instances (or point `MONGO_URI` /
`REDIS_URL` at remote ones).

## API reference (summary)

| Method | Path              | Auth | Description                  |
|--------|-------------------|------|-------------------------------|
| POST   | `/api/auth/register` | No | Create an account            |
| POST   | `/api/auth/login`    | No | Get a JWT                    |
| GET    | `/api/auth/me`       | Yes | Current user profile         |
| POST   | `/api/tasks`         | Yes | Create + enqueue a task      |
| GET    | `/api/tasks`         | Yes | List your tasks (paginated)  |
| GET    | `/api/tasks/:id`     | Yes | Task detail incl. logs       |

Auth: `Authorization: Bearer <token>` header, token returned by
register/login.

## Deploying to Kubernetes

```bash
kubectl apply -f k8s/namespace.yaml
kubectl apply -f k8s/configmap.yaml
kubectl apply -f k8s/secret.yaml        # edit real secret values first!
kubectl apply -f k8s/mongo.yaml
kubectl apply -f k8s/redis.yaml
kubectl apply -f k8s/backend-deployment.yaml -f k8s/backend-service.yaml
kubectl apply -f k8s/frontend-deployment.yaml -f k8s/frontend-service.yaml
kubectl apply -f k8s/worker-deployment.yaml -f k8s/worker-hpa.yaml
kubectl apply -f k8s/ingress.yaml
```

Replace `REGISTRY/ai-task-*:latest` image references with your actual
registry/image before applying, or let CI/CD + Argo CD manage this for you
(see below).

## GitOps with Argo CD

See `infra-repo/README.md` for full bootstrap instructions. Summary:

```bash
kubectl create namespace argocd
kubectl apply -n argocd -f https://raw.githubusercontent.com/argoproj/argo-cd/stable/manifests/install.yaml
kubectl apply -n argocd -f infra-repo/apps/application.yaml
```

The `Application` resource has `automated: { prune: true, selfHeal: true }`,
so once applied, Argo CD auto-syncs whatever is committed to
`infra-repo/manifests/` into the cluster, and reverts manual `kubectl edit`
drift back to match git.

## CI/CD pipeline

`.github/workflows/ci-cd.yml` runs on every push to `main`:
1. **Lint** — `npm run lint` for backend/frontend, `flake8` for the worker.
2. **Build & push** — multi-stage Docker builds for all three services,
   tagged with the git short SHA and `latest`, pushed to Docker Hub.
3. **Update infra repo** — checks out the infra repo, rewrites the `image:`
   lines in the deployment manifests to the new SHA, and commits/pushes.
   Argo CD's auto-sync then rolls the new images out.

Required repo secrets: `DOCKERHUB_USERNAME`, `DOCKERHUB_TOKEN`,
`INFRA_REPO_PAT` (a token with push access to the infra repo).

## Security notes

- Passwords hashed with bcrypt (12 salt rounds), never returned in API responses.
- JWT-based auth, `Authorization: Bearer` scheme, short expiry configurable via `JWT_EXPIRES_IN`.
- `helmet()` for standard security headers; CORS restricted via `CORS_ORIGIN`.
- Global + auth-specific rate limiting (`express-rate-limit`).
- No secrets committed to git — `k8s/secret.yaml` is a template only; real
  values are injected at deploy time or via an external secrets manager.
- All containers run as non-root users (see each `Dockerfile`).

## Assumptions made

- The four text operations are deliberately simple (no real ML model) since
  the assignment's focus is the platform/infra, not NLP; `worker/operations.py`
  is structured so a real model call could replace any operation function
  without touching queue/consumer logic.
- Dashboard uses polling (3s/2s intervals) rather than WebSockets/SSE for
  status updates, to keep the assignment's scope focused — noted as a
  possible enhancement in `ARCHITECTURE.md`.
- MongoDB and Redis run as single in-cluster instances for this assignment;
  `ARCHITECTURE.md` covers what changes for real production traffic.
- The infra repository is represented here as `infra-repo/` inside the same
  checkout for reviewability; in an actual submission it would be pushed as
  its own separate git repository.

See `ARCHITECTURE.md` for system architecture, scaling strategy, MongoDB
indexing, Redis failure handling, and staging/production deployment strategy.
