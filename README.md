# URL shortener service

A NestJS service that generates Base62 short codes, stores URL mappings in
PostgreSQL, and uses ZooKeeper to assign worker IDs across application replicas.

This guide starts from a fresh copy of the project. Choose **Minikube** for three
application replicas, or **Docker Compose** to run the complete stack locally.
The Minikube instructions below target macOS with Docker Desktop, as verified
for this project. Other environments need a database hostname reachable from
inside their cluster.

## 1. Prepare your machine and project folder

Install and start Docker Desktop with Docker Compose v2. For the Minikube path,
also install Node.js 24 with npm, Minikube, and kubectl.

Open a terminal in the copied project's root directory—the folder containing
`package.json`, `compose.yaml`, and `k8s/`. Run all project commands below from
that folder, rather than your home directory. Replace the path below with the
location of your copy:

```bash
cd /path/to/url-shortener-service
ls package.json compose.yaml k8s/namespace.yaml
```

Run each command block in order and stop if a command fails. Copy multiline
commands as a whole: the backslash must be the last character on its line, with
no blank line before the continuation.

Check the required tools:

```bash
docker info
docker compose version

# Also required for the Minikube instructions:
node --version
npm --version
minikube version
kubectl version --client
```

## 2. Create your local configuration

Copy the example without overwriting an existing `.env`:

```bash
cp -n .env.example .env
```

For a fresh local setup, `.env` should contain:

```dotenv
PORT=3000
GLOBAL_PREFIX=short-service
DATABASE_URL=postgresql://url_shortener:url_shortener@localhost:5435/url_shortener
```

These are development credentials. The following commands assume these defaults.
If you change the database password or host port, update the corresponding URLs
and Compose settings (`POSTGRES_PASSWORD` and `POSTGRES_PORT`) together.
Changing `POSTGRES_PASSWORD` does not reset a password in an existing database
volume.

PostgreSQL uses host port **5435**, so another database can continue using 5432.
The address depends on where the application or command runs:

| Client                                                 | PostgreSQL address          |
| ------------------------------------------------------ | --------------------------- |
| Commands on your Mac, including `npm run db:migrate`   | `localhost:5435`            |
| Application pods in this Docker Desktop/Minikube setup | `host.docker.internal:5435` |
| Application and migration containers in Compose        | `postgres:5432`             |

Inside a pod, `localhost` refers to that pod. Kubernetes does **not** read the
project's `.env`; its database URL must be supplied through a Secret.

## Option A: Run with Minikube

Follow steps **3 → 4 → 5 → 6 → 7 → 8 → 9** in order. The required sequence is:
PostgreSQL → migrations → Minikube → namespace → Secret → image/deployment →
readiness → port-forward → API requests. Do not delete the namespace between
these steps.

### 3. Install dependencies and start PostgreSQL

```bash
npm ci
docker compose up -d --wait postgres
docker compose ps postgres
```

PostgreSQL should report `healthy`. This starts only the database; Kubernetes
will run the application and ZooKeeper.

### 4. Create the database schema

Use the Mac's database address explicitly so a previously exported URL cannot
override it:

```bash
DATABASE_URL='postgresql://url_shortener:url_shortener@localhost:5435/url_shortener' npm run db:migrate
```

The first run prints `Applied 001_create_urls.sql`. Later runs skip migrations
that have already been applied. Verify that the table exists:

```bash
docker compose exec postgres psql -U url_shortener -d url_shortener -c '\d url_shortener.urls'
```

### 5. Start Minikube and create the namespace

```bash
minikube start -p minikube --driver=docker --cpus=2 --memory=4096
kubectl --context minikube create namespace url-shortener \
  --dry-run=client -o yaml | kubectl --context minikube apply -f -
kubectl --context minikube get namespace url-shortener
```

All Kubernetes commands below specify `--context minikube` so they target the
same cluster regardless of your current context. The namespace must show
`Active` before you run step 6. If it is `Terminating` after an earlier deletion,
wait for deletion to finish and rerun the namespace creation command.

### 6. Create and verify the database Secret

Use the address reachable from the pods, not the `localhost` URL in `.env`:

```bash
kubectl --context minikube -n url-shortener create secret generic url-shortener-database \
  --from-literal=DATABASE_URL='postgresql://url_shortener:url_shortener@host.docker.internal:5435/url_shortener' \
  --dry-run=client -o yaml | kubectl --context minikube apply -f -

kubectl --context minikube -n url-shortener get secret url-shortener-database
```

The last command must show `url-shortener-database` with one data entry. It does
not print the credentials. **Complete this step before deploying the app.**
The command can also update an existing Secret. If app containers are already
running when you update it, restart the deployment to load the new value.

### 7. Build the application image and deploy

```bash
minikube -p minikube image build -t url-shortener-service:k8s-local .
kubectl --context minikube apply -k k8s
kubectl --context minikube -n url-shortener rollout status statefulset/zookeeper --timeout=300s
kubectl --context minikube -n url-shortener rollout status deployment/url-shortener --timeout=300s
kubectl --context minikube -n url-shortener get pods
```

Wait for three `url-shortener` pods and three `zookeeper` pods, each showing
`1/1 Running`. PostgreSQL runs in Docker Compose, so it will not appear in
`kubectl get pods`.

If a command fails, resolve that error before continuing. See troubleshooting
below for database and container configuration errors.

### 8. Expose the service locally

```bash
kubectl --context minikube -n url-shortener port-forward service/url-shortener 3000:80
```

Keep this terminal open. Use another terminal for the requests in step 9.
After deleting/recreating the deployment or when the forwarded pod is replaced,
the port-forward can stop. Run the command above again before sending requests.
Healthy pods alone do not make the service available on `localhost:3000`.
If port 3000 is already occupied, use `3001:80` and change the request URLs to
port 3001. If switching from the full Compose stack, you can stop its app with
`docker compose stop app` to free port 3000.

## 9. Verify the application and stored data

Check readiness:

```bash
curl --fail-with-body http://localhost:3000/short-service/health/ready
```

Expected response:

```json
{ "status": "ok" }
```

Create a short code:

```bash
curl --fail-with-body -X POST http://localhost:3000/short-service/shortener \
  -H 'Content-Type: application/json' \
  -d '{"url":"https://example.com/article"}'
```

The response contains `originalUrl` and a generated `shortCode`. The mapping is
stored before the response is returned. Verify it in PostgreSQL:

```bash
docker compose exec postgres psql -U url_shortener -d url_shortener \
  -c 'SELECT short_code, original_url, created_at FROM url_shortener.urls ORDER BY created_at DESC LIMIT 5;'
```

The service currently creates and stores codes; a redirect endpoint is not yet
implemented.

## Option B: Run everything with Docker Compose

After steps 1–2, run:

```bash
docker compose up --build -d --wait
docker compose ps -a
```

Compose starts PostgreSQL, a three-member ZooKeeper ensemble, and one application
container. It runs the schema migration before starting the app and supplies the
container database URL automatically. The `migrate` container exiting with code
`0` is expected. No Kubernetes Secret, Minikube, local npm install, or port-forward
is needed for this option.

Use the requests in step 9 above to verify the application. If startup fails, inspect:

```bash
docker compose logs --tail=100 postgres migrate app
```

## Troubleshooting

### Curl cannot connect to `localhost:3000`

Check that the application pods are ready, then start (or restart) port-forward:

```bash
kubectl --context minikube -n url-shortener get pods
kubectl --context minikube -n url-shortener port-forward service/url-shortener 3000:80
```

Wait for `Forwarding from 127.0.0.1:3000 -> 3000` and keep that terminal open.
In another terminal, verify connectivity before retrying the POST request:

```bash
curl --fail-with-body http://localhost:3000/short-service/health/ready
```

This applies to the Minikube setup. The full Compose stack exposes port 3000
directly and does not require port-forward.

### `namespaces "url-shortener" not found`

Create the namespace before the Secret. These commands are safe to repeat and
use the same context explicitly:

```bash
kubectl --context minikube create namespace url-shortener \
  --dry-run=client -o yaml | kubectl --context minikube apply -f -
kubectl --context minikube get namespace url-shortener
kubectl --context minikube -n url-shortener create secret generic url-shortener-database \
  --from-literal=DATABASE_URL='postgresql://url_shortener:url_shortener@host.docker.internal:5435/url_shortener' \
  --dry-run=client -o yaml | kubectl --context minikube apply -f -
kubectl --context minikube -n url-shortener get secret url-shortener-database
```

Then continue from step 7 in the project directory. Exporting `DATABASE_URL`
does not create a namespace or Secret.

### `CreateContainerConfigError`

Inspect the waiting reason and verify the Secret in the intended cluster:

```bash
kubectl --context minikube -n url-shortener describe pods -l app=url-shortener
kubectl --context minikube -n url-shortener get secret url-shortener-database
```

If the Secret is missing, verify the namespace in step 5, then repeat step 6. Pods retry automatically after it is
created. Recreating the namespace deletes its Secrets, so repeat step 6 after
that too. Changing `.env` or starting PostgreSQL does not create this Secret.

To locate a Secret accidentally created in a different context or namespace:

```bash
kubectl config get-contexts
kubectl config current-context

while IFS= read -r context; do
  echo "Context: $context"
  kubectl --context="$context" get secrets --all-namespaces \
    --field-selector=metadata.name=url-shortener-database \
    --request-timeout=10s
done < <(kubectl config get-contexts -o name)
```

Run this loop in Bash or Zsh. An access or connection error means that context
could not be checked.

### Database connection errors or pods that are not ready

```bash
docker compose ps postgres
kubectl --context minikube -n url-shortener logs deployment/url-shortener --all-pods=true --all-containers=true --tail=100
```

Ensure the database is healthy, migrations succeeded, and the Secret uses
`host.docker.internal:5435` for this setup. Authentication errors mean the
credentials do not match the database. A missing `url_shortener.urls` table
means step 4 has not completed against that database.

After correcting a Secret used by running containers:

```bash
kubectl --context minikube -n url-shortener rollout restart deployment/url-shortener
kubectl --context minikube -n url-shortener rollout status deployment/url-shortener --timeout=300s
```

## Rebuild after code changes

Do not use `kubectl delete -k k8s` for a routine rebuild: it deletes the namespace,
including the manually created database Secret and ZooKeeper PVCs. Applying
`-k k8s` alone does not recreate the Secret.

For Minikube:

```bash
minikube -p minikube image build -t url-shortener-service:k8s-local .
kubectl --context minikube apply -k k8s
kubectl --context minikube -n url-shortener rollout restart deployment/url-shortener
kubectl --context minikube -n url-shortener rollout status deployment/url-shortener --timeout=300s
```

If the change adds a migration, run step 4 before restarting the application.
For Compose, rerun `docker compose up --build -d --wait`.

## Recover after deleting the Kubernetes manifests

If you already ran `kubectl --context minikube delete -k k8s`, recreate the
namespace **and database Secret** before applying the application manifests.
For the default local database configuration, run from the project root:

```bash
docker compose up -d --wait postgres
DATABASE_URL='postgresql://url_shortener:url_shortener@localhost:5435/url_shortener' npm run db:migrate
kubectl --context minikube create namespace url-shortener \
  --dry-run=client -o yaml | kubectl --context minikube apply -f -
kubectl --context minikube get namespace url-shortener
kubectl --context minikube -n url-shortener create secret generic url-shortener-database \
  --from-literal=DATABASE_URL='postgresql://url_shortener:url_shortener@host.docker.internal:5435/url_shortener' \
  --dry-run=client -o yaml | kubectl --context minikube apply -f -
kubectl --context minikube -n url-shortener get secret url-shortener-database
kubectl --context minikube apply -k k8s
kubectl --context minikube -n url-shortener rollout status statefulset/zookeeper --timeout=300s
kubectl --context minikube -n url-shortener rollout status deployment/url-shortener --timeout=300s
kubectl --context minikube -n url-shortener get pods
```

This assumes the application image from step 7 is still available in Minikube.
If you deleted the Minikube cluster too, repeat steps 5–7 instead. Use your actual
credentials if you changed the local defaults. If you already reapplied the
deployment, creating the missing Secret allows its waiting pods to start.

## Stop while keeping data

For the Minikube setup:

```bash
# Stop port-forward with Ctrl+C in its terminal first.
minikube stop -p minikube
docker compose stop postgres
```

For the full Compose stack:

```bash
docker compose down
```

Docker volumes retain PostgreSQL and ZooKeeper data. `docker compose down -v`
deletes those volumes. Deleting the Kubernetes namespace deletes its Secrets
and PVCs; use the startup steps again when recreating it.

## Schema and configuration

`migrations/001_create_urls.sql` creates the `url_shortener.urls` table:

| Column         | Type          | Constraint                                    |
| -------------- | ------------- | --------------------------------------------- |
| `short_code`   | `varchar(11)` | Case-sensitive primary key; Base62 characters |
| `original_url` | `text`        | Required, non-empty                           |
| `created_at`   | `timestamptz` | Required, defaults to current timestamp       |

Migrations run in a transaction, record their names in `public.schema_migrations`,
and serialize concurrent runners with an advisory lock. Add new numbered SQL
files for schema changes; do not edit migrations already applied to a database.
The application does not automatically synchronize its schema.

`PORT`, `GLOBAL_PREFIX`, and `DATABASE_URL` are required and validated at startup.
Local `.env` files are ignored by Git. Shell environment variables take precedence
over `.env`. The application uses up to 10 PostgreSQL connections per replica.
Readiness checks the database schema and ZooKeeper worker lease; liveness is
independent of both dependencies.

See [the Kubernetes guide](k8s/README.md) for worker lease inspection and production
deployment considerations. NestJS Observe is configured in `src/app.module.ts`;
replace its placeholder credentials with your own to enable telemetry.

## Development checks

With Node.js 24 installed, run from the project root:

```bash
npm ci
npm run build
npm test
npm run test:e2e
npm run lint
```
