# Kubernetes deployment

This deploys three URL-shortener pods behind a ClusterIP Service and three
ZooKeeper members in a StatefulSet. Each app pod obtains its own worker lease
from ZooKeeper; readiness stays false until the lease is available. Liveness is
independent of ZooKeeper. SIGTERM triggers Nest shutdown hooks to close sessions.

## Run locally with Minikube

Run these commands from the repository root with Docker Desktop running:

```bash
minikube start -p url-shortener --driver=docker --cpus=2 --memory=4096
minikube -p url-shortener image build -t url-shortener-service:k8s-local .
kubectl --context url-shortener apply -k k8s
kubectl --context url-shortener -n url-shortener rollout status statefulset/zookeeper --timeout=300s
kubectl --context url-shortener -n url-shortener rollout status deployment/url-shortener --timeout=300s
kubectl --context url-shortener -n url-shortener get pods,svc,pvc
kubectl --context url-shortener -n url-shortener port-forward service/url-shortener 3000:80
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
kubectl --context url-shortener -n url-shortener logs -l app=url-shortener --prefix --tail=30
kubectl --context url-shortener -n url-shortener exec zookeeper-0 -- zkCli.sh -server localhost:2181 ls /url-shortener/workers
```

After source changes, rebuild the image and restart the deployment:

```bash
minikube -p url-shortener image build -t url-shortener-service:k8s-local .
kubectl --context url-shortener -n url-shortener rollout restart deployment/url-shortener
kubectl --context url-shortener -n url-shortener rollout status deployment/url-shortener
```

Kubernetes does not load the project's `.env`. Settings are in `app.yaml`'s
ConfigMap. If you change `GLOBAL_PREFIX`, update the HTTP probe paths too.
After ConfigMap changes, apply the manifests and restart the deployment.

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

`minikube stop -p url-shortener` pauses the local cluster without removing its data.

```bash
# Removes the entire application namespace, including ZooKeeper PVCs and data.
kubectl --context url-shortener delete -k k8s
```

Back up any data you need before deleting the namespace. The existing Compose
deployment and Kubernetes deployment have separate ZooKeeper data and leases.
