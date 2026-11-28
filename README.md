<p align="center">
  <a href="http://nestjs.com/" target="blank"><img src="https://nestjs.com/img/logo-small.svg" width="120" alt="Nest Logo" /></a>
</p>

[circleci-image]: https://img.shields.io/circleci/build/github/nestjs/nest/master?token=abc123def456
[circleci-url]: https://circleci.com/gh/nestjs/nest

  <p align="center">A progressive <a href="http://nodejs.org" target="_blank">Node.js</a> framework for building efficient and scalable server-side applications.</p>
    <p align="center">
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/v/@nestjs/core.svg" alt="NPM Version" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/l/@nestjs/core.svg" alt="Package License" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/dm/@nestjs/common.svg" alt="NPM Downloads" /></a>
<a href="https://circleci.com/gh/nestjs/nest" target="_blank"><img src="https://img.shields.io/circleci/build/github/nestjs/nest/master" alt="CircleCI" /></a>
<a href="https://discord.gg/G7Qnnhy" target="_blank"><img src="https://img.shields.io/badge/discord-online-brightgreen.svg" alt="Discord"/></a>
<a href="https://opencollective.com/nest#backer" target="_blank"><img src="https://opencollective.com/nest/backers/badge.svg" alt="Backers on Open Collective" /></a>
<a href="https://opencollective.com/nest#sponsor" target="_blank"><img src="https://opencollective.com/nest/sponsors/badge.svg" alt="Sponsors on Open Collective" /></a>
  <a href="https://paypal.me/kamilmysliwiec" target="_blank"><img src="https://img.shields.io/badge/Donate-PayPal-ff3f59.svg" alt="Donate us"/></a>
    <a href="https://opencollective.com/nest#sponsor"  target="_blank"><img src="https://img.shields.io/badge/Support%20us-Open%20Collective-41B883.svg" alt="Support us"></a>
  <a href="https://twitter.com/nestframework" target="_blank"><img src="https://img.shields.io/twitter/follow/nestframework.svg?style=social&label=Follow" alt="Follow us on Twitter"></a>
</p>
  <!--[![Backers on Open Collective](https://opencollective.com/nest/backers/badge.svg)](https://opencollective.com/nest#backer)
  [![Sponsors on Open Collective](https://opencollective.com/nest/sponsors/badge.svg)](https://opencollective.com/nest#sponsor)-->

## Description

[Nest](https://github.com/nestjs/nest) framework TypeScript starter repository.

## Project setup

```bash
$ npm install
```

Copy `.env.example` to `.env` for local configuration (keep any existing values):

```bash
cp -n .env.example .env
```

`PORT` and `GLOBAL_PREFIX` are required. `PORT` must be an integer from 1 to
65535, and `GLOBAL_PREFIX` must be a non-empty string. Joi validation in
`src/config/app-env/app.validation.ts` defines the app environment rules, and
`src/config/env.validation.ts` combines group schemas and prevents startup when
any required variable is missing or invalid.
The app loads `.env` automatically; variables supplied by the environment take
precedence. Local `.env` files are ignored by Git.

`src/config/app-env/app.config.ts` groups these variables under the `appConfig` namespace
as `appConfig.port` and `appConfig.globalPrefix`. Inject `appConfig.KEY` with
`ConfigType<typeof appConfig>` for typed access, or read the dotted keys through
`ConfigService`. Add further groups with `registerAs` and include their factories
in `ConfigModule.forRoot({ load: [...] })`. Define each group's Joi schema in a
separate validation file and combine it in `env.validation.ts` using `.concat()`.

## Compile and run the project

### Kubernetes (three application replicas)

See [the Kubernetes deployment guide](k8s/README.md) for running three
URL-shortener replicas with a persistent three-member ZooKeeper ensemble,
including Minikube commands and production deployment considerations.

### Docker and Docker Compose

Start the application and a three-node ZooKeeper ensemble (Docker Engine and
Docker Compose v2 required):

```bash
docker compose up --build -d --wait
curl http://localhost:3000/short-service
docker compose ps
docker compose logs -f app
```

Compose reads `PORT` (the host port, default `3000`) and `GLOBAL_PREFIX` (default
`short-service`) from your shell or `.env`. Adjust the curl URL if you override
either. The application always listens on port `3000` inside its container.
The image uses Node.js 24, builds TypeScript in a separate stage, includes only
production dependencies, and runs as the non-root `node` user. Local `.env` files
are excluded from the image.

ZooKeeper uses the [official Docker image](https://hub.docker.com/_/zookeeper)
with three voting members and separate persistent data and transaction-log
volumes for each member. Compose waits for all three members to become healthy
before starting the app. Once running, the ensemble can tolerate one member
being unavailable. All containers run on one Docker host, so this setup does
not provide resilience against host failure.

ZooKeeper ports are accessible only within the Compose network. The app receives
`ZOOKEEPER_CONNECTION_STRING=zookeeper-1:2181,zookeeper-2:2181,zookeeper-3:2181`.
`ZookeeperService` is currently an empty scaffold; this provisions the ensemble
and connection setting, but application-level ZooKeeper operations still need
to be implemented. The HTTP health check verifies the app's root route, not a
ZooKeeper client session.

Inspect the ensemble or open its CLI:

```bash
docker compose exec zookeeper-1 zkServer.sh status
docker compose exec zookeeper-1 zkCli.sh -server zookeeper-1:2181,zookeeper-2:2181,zookeeper-3:2181
```

Stop the stack while keeping ZooKeeper data:

```bash
docker compose down
```

`docker compose down -v` also deletes the ensemble's persisted data.

To build and run only the application:

```bash
docker build -t url-shortener-service .
docker run --rm --init -p 3000:3000 -e PORT=3000 -e GLOBAL_PREFIX=short-service url-shortener-service
```

### Local Node.js

```bash
# development
$ npm run start

# watch mode
$ npm run start:dev

# production mode
$ npm run start:prod
```

## Run tests

```bash
# unit tests
$ npm run test

# e2e tests
$ npm run test:e2e

# test coverage
$ npm run test:cov
```

## Deployment

When you're ready to deploy your NestJS application to production, there are some key steps you can take to ensure it runs as efficiently as possible. Check out the [deployment documentation](https://docs.nestjs.com/deployment) for more information.

If you are looking for a cloud-based platform to deploy your NestJS application, check out [Mau](https://mau.nestjs.com), our official platform for deploying NestJS applications on AWS. Mau makes deployment straightforward and fast, requiring just a few simple steps:

```bash
$ npm install -g @nestjs/mau
$ mau deploy
```

With Mau, you can deploy your application in just a few clicks, allowing you to focus on building features rather than managing infrastructure.

## Observability

In production applications, observability is essential for understanding how your system behaves, detecting issues early, and maintaining reliable performance.

[NestJS Observe](https://observe.nestjs.com) automatically instruments your NestJS application, giving you deep visibility into your system with minimal setup:

- **Distributed tracing:** Follow requests across services and understand how they flow through your system.
- **Waterfall analysis:** Visualize request execution and identify slow operations, bottlenecks, and unexpected delays.
- **Performance analysis:** Analyze application performance in real time and quickly pinpoint areas that need optimization.
- **Metrics:** Track key application and infrastructure metrics to understand system health and performance trends.
- **Logging:** Centralize and correlate logs with traces and other telemetry to make debugging easier.
- **Error tracking:** Detect errors quickly and investigate their root causes with the surrounding context.
- **SLA monitoring:** Track service-level objectives and identify when your application is approaching or exceeding defined thresholds.
- **Alarms and alerts:** Set up alerts for critical errors, performance degradation, SLA violations, and other anomalies so your team can react quickly.

This project is already instrumented. Create a free account at [observe.nestjs.com](https://observe.nestjs.com), add an application, and paste the generated app key and secret into the `ObserveModule.forRoot()` call in `src/app.module.ts`.

The free plan needs no payment details and covers 300,000 events a month. You can also browse the [live demo](https://www.observe-demo.nestjs.com/dashboard) first - the whole dashboard over a busy service's data, with nothing to install.

## Resources

Check out a few resources that may come in handy when working with NestJS:

- Visit the [NestJS Documentation](https://docs.nestjs.com) to learn more about the framework.
- For questions and support, please visit our [Discord channel](https://discord.gg/G7Qnnhy).
- To dive deeper and get more hands-on experience, check out our official video [courses](https://courses.nestjs.com/).
- Deploy your application to AWS with the help of [NestJS Mau](https://mau.nestjs.com) in just a few clicks.
- Auto-instrument your application with [NestJS Observe](https://observe.nestjs.com). Distributed tracing, metrics, and logging made easy. Error tracking and performance monitoring for your NestJS applications.
- Visualize your application graph and interact with the NestJS application in real-time using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework) and [LinkedIn](https://linkedin.com/company/nestjs).
- Looking for a job, or have a job to offer? Check out our official [Jobs board](https://jobs.nestjs.com).

## Support

Nest is an MIT-licensed open source project. It can grow thanks to the sponsors and support by the amazing backers. If you'd like to join them, please [read more here](https://docs.nestjs.com/support).

## Stay in touch

- Author - [Kamil Myśliwiec](https://twitter.com/kammysliwiec)
- Website - [https://nestjs.com](https://nestjs.com/)
- Twitter - [@nestframework](https://twitter.com/nestframework)

## License

Nest is [MIT licensed](https://github.com/nestjs/nest/blob/master/LICENSE).
