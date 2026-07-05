# ai-task-platform-infra

Infrastructure (GitOps) repository for the AI Task Processing Platform.

This repo is intentionally separate from the application repo so that:
- CI in the application repo can commit new image tags here without needing
  write access to app source code, and vice versa.
- Argo CD only ever watches this repo, giving a single, auditable source of
  truth for "what's actually deployed."

## Layout
- `apps/application.yaml` — the Argo CD `Application` resource. Apply once:
  `kubectl apply -n argocd -f apps/application.yaml`
- `manifests/` — plain Kubernetes manifests (namespace, deployments,
  services, ingress, configmap, secret template, HPA) that Argo CD syncs.

## How image tags get updated
The application repo's CI pipeline builds and pushes `backend`, `frontend`,
and `worker` images tagged with the git SHA, then runs a step that edits the
`image:` line in `manifests/backend-deployment.yaml`,
`manifests/frontend-deployment.yaml`, and `manifests/worker-deployment.yaml`
in this repo and pushes the commit. Argo CD's auto-sync then picks up the
change automatically (typically within its default 3-minute poll interval,
or immediately if a repo webhook is configured).

## Bootstrapping Argo CD itself
```bash
kubectl create namespace argocd
kubectl apply -n argocd -f https://raw.githubusercontent.com/argoproj/argo-cd/stable/manifests/install.yaml
kubectl apply -n argocd -f apps/application.yaml
```
