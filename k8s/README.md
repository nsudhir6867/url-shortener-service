# Kubernetes deployment

This deploys three URL-shortener pods behind a ClusterIP Service and three
ZooKeeper members in a StatefulSet. Each app pod obtains its own worker lease
from ZooKeeper; readiness requires the lease and PostgreSQL schema to be available. Liveness is
independent of both dependencies. SIGTERM triggers Nest shutdown hooks to close sessions.

## Run locally with Minikube

Provision a PostgreSQL database reachable from the cluster first. Export its
connection URL as `DATABASE_URL`, then run `npm run db:migrate` from a machine
with access to that database. Use the same URL for the application Secret below.
PostgreSQL hosting is external to these Kubernetes manifests; Compose includes
a local database for development. The app requires the migrated schema at startup.

After preparing PostgreSQL as above, run these commands from the repository
root with Docker Desktop running:

```bash
minikube start --driver=docker --cpus=2 --memory=4096
kubectl --context minikube apply -f k8s/namespace.yaml
kubectl --context minikube -n url-shortener create secret generic url-shortener-database --from-literal=DATABASE_URL="$DATABASE_URL" --dry-run=client -o yaml | kubectl --context minikube apply -f -
minikube image build -t url-shortener-service:k8s-local . &&
kubectl --context minikube apply -k k8s &&
kubectl --context minikube -n url-shortener rollout status statefulset/zookeeper --timeout=300s &&
kubectl --context minikube -n url-shortener rollout status deployment/url-shortener --timeout=300s &&
kubectl --context minikube -n url-shortener get pods,svc,pvc &&
kubectl --context minikube -n url-shortener port-forward service/url-shortener 3000:80
```

Keep port-forward running and use another terminal:

```bash
curl http://localhost:3000/short-service/health/ready
curl -X POST http://localhost:3000/short-service/shortener \
  -H 'Content-Type: application/json' \
  -d '{"url":"https://example.com"}'
```

If port 3000 is occupied by Compose, stop Compose or use `3001:80` instead.
Port-forward selects one pod; it does not demonstrate balancing across all three.
Clients inside the cluster use `http://url-shortener.url-shortener/short-service`;
the Service routes connections to ready replicas.

Inspect worker leases and logs:

```bash
kubectl --context minikube -n url-shortener logs -l app=url-shortener --prefix --tail=30
kubectl --context minikube -n url-shortener exec -it zookeeper-0 -- zkCli.sh
```

In the ZooKeeper CLI, inspect the worker lease nodes and the data for worker 0:

```text
ls /
ls /url-shortener
ls /url-shortener/workers
get /url-shortener/workers/0
```

After source changes, rebuild the image and restart the deployment:

```bash
minikube image build -t url-shortener-service:k8s-local .
kubectl --context minikube -n url-shortener rollout restart deployment/url-shortener
kubectl --context minikube -n url-shortener rollout status deployment/url-shortener
```

Kubernetes does not load the project's `.env`. Settings are in `app.yaml`'s
ConfigMap. If you change `GLOBAL_PREFIX`, update the HTTP probe paths too.
After ConfigMap changes, apply the manifests and restart the deployment.

## Fix `CreateContainerConfigError`: missing database Secret

Inspect pod events when the container has not started and logs are unavailable:

```bash
kubectl --context minikube -n url-shortener describe pods -l app=url-shortener
```

If the events report `secret "url-shortener-database" not found`, create the
Secret with a valid PostgreSQL connection URL. Replace `USER`, `PASSWORD`,
`DB_HOST`, and the database name with your database settings; percent-encode
special characters in the username and password.

```bash
export DATABASE_URL='postgresql://USER:PASSWORD@DB_HOST:5435/url_shortener'

kubectl --context minikube -n url-shortener create secret generic url-shortener-database \
  --from-literal=DATABASE_URL="${DATABASE_URL:?Set DATABASE_URL first}" \
  --dry-run=client -o yaml | kubectl --context minikube apply -f -

kubectl --context minikube -n url-shortener rollout status deployment/url-shortener --timeout=300s
kubectl --context minikube -n url-shortener logs deployment/url-shortener --all-pods=true --all-containers=true
```

Kubernetes retries automatically after a missing Secret is created. If you
updated the Secret for containers that are already running, restart them to
load the new value, then check rollout status again:

```bash
kubectl --context minikube -n url-shortener rollout restart deployment/url-shortener
kubectl --context minikube -n url-shortener rollout status deployment/url-shortener --timeout=300s
```

`DB_HOST` must be reachable from the pods. Do not use `localhost` for PostgreSQL
running on your Mac: inside a pod, it refers to that pod. Ensure PostgreSQL
accepts connections from the cluster and that the credentials are valid.
For this Docker Desktop/Minikube setup, the Compose database is reachable from
pods at `host.docker.internal:5435`. Use that endpoint in the Kubernetes Secret,
and `localhost:5435` in the local `.env` used for migrations. Starting PostgreSQL
with Compose does not create the Kubernetes Secret; both steps are required.
Creating the Secret does not create the database or run migrations. From the
repository root on a machine that can reach the database, apply the schema
before starting the application:

```bash
DATABASE_URL='postgresql://USER:PASSWORD@DB_HOST:5435/url_shortener' npm run db:migrate
```

These examples use host port `5435`, matching the local Compose configuration.
To apply this local port configuration and migrate the Compose database, run
from the repository root with `.env` pointing to `localhost:5435`:

```bash
docker compose up -d postgres
npm run db:migrate
```

If your shell already exports `DATABASE_URL`, update it too: exported variables
take precedence over `.env`.

For a database hosted elsewhere, use its actual port. Compose containers connect
to `postgres:5432`; the host port mapping does not change PostgreSQL’s internal port.

Use a hostname reachable from the machine running migrations; it may differ
from the hostname used by the pods. Both URLs must target the same database.

## Production cluster differences

The manifests include resource requests/limits, rolling app updates with zero
unavailable replicas, and disruption budgets retaining two members per workload.
The [ZooKeeper StatefulSet](https://kubernetes.io/docs/concepts/workloads/controllers/statefulset/)
uses stable DNS, parallel initial startup for quorum formation, and six PVCs
allocated using the cluster's default StorageClass. PVCs survive StatefulSet
deletion. Keep ZooKeeper at three members; changing its replica count also
requires reconfiguring ensemble membership.

For a remote cluster, build and push an immutable image tag to your registry,
change the app image reference in `app.yaml`, and apply with the intended context.
Provide image pull credentials if needed. Choose a durable StorageClass and
appropriate volume sizes before the first deployment. Configure an Ingress with
TLS or a LoadBalancer Service for external traffic; the default Service is internal.

The scheduling preferences spread pods when multiple nodes exist but permit
single-node Minikube. A single-node cluster cannot survive a node failure. For
production host resilience, use at least three worker nodes and enforce separate
hosts for ZooKeeper members (for example, required pod anti-affinity). Size the
resource limits through load testing and add monitoring, backups, network policy,
and ZooKeeper authentication/TLS for your environment. The current application
client uses unauthenticated ZooKeeper connections.

## Stop or remove

`minikube stop` pauses the local cluster without removing its data.

```bash
# Removes the entire application namespace, including ZooKeeper PVCs and data.
kubectl --context minikube delete -k k8s
```

Back up any data you need before deleting the namespace. The existing Compose
deployment and Kubernetes deployment have separate ZooKeeper data and leases.

Deleting these manifests also deletes the `url-shortener-database` Secret.
`kubectl apply -k k8s` does not recreate it. Follow the root README's
[recovery steps](../README.md#recover-after-deleting-the-kubernetes-manifests)
to recreate the namespace and Secret before redeploying. For routine code
updates, rebuild the image and restart the deployment instead of deleting it.
