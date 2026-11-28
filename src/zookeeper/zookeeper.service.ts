import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import zookeeper, {
  type Client,
  type Event,
  type Exception,
  type Stat,
} from 'node-zookeeper-client';

@Injectable()
export class ZookeeperService implements OnModuleInit, OnModuleDestroy {
  private readonly maxWorkerId = 1023;
  private readonly logger = new Logger(ZookeeperService.name);
  private readonly connectionString =
    process.env.ZOOKEEPER_CONNECTION_STRING ?? 'localhost:2181';
  private readonly workerRoot =
    process.env.ZOOKEEPER_WORKER_ROOT ?? '/url-shortener/workers';
  private readonly instanceId =
    process.env.HOSTNAME ?? `url-shortener-${process.pid}`;
  private client: Client | null = null;
  private workerId: number | null = null;
  private reconciliationInProgress = false;
  private reconciliationRequested = false;

  getWorkerId(): number | null {
    return this.workerId;
  }

  async onModuleInit(): Promise<void> {
    this.client = zookeeper.createClient(this.connectionString, {
      sessionTimeout: 10_000,
      spinDelay: 1_000,
      retries: 0,
    });

    this.client.on('connected', () => {
      this.logger.log('Connected to ZooKeeper');
      this.ensureWorkerRoot();
    });
    this.client.on('disconnected', () => {
      this.workerId = null;
      this.logger.warn('Disconnected from ZooKeeper; worker ID released');
    });
    this.client.on('expired', () => {
      this.workerId = null;
      this.logger.warn('ZooKeeper session expired; worker ID released');
      this.client?.connect();
    });
    this.client.on('authenticationFailed', () => {
      this.workerId = null;
      this.logger.error('ZooKeeper authentication failed');
    });
    this.client.connect();
  }

  onModuleDestroy(): void {
    this.client?.close();
  }

  private ensureWorkerRoot(): void {
    this.client?.mkdirp(this.workerRoot, (error: Error | Exception | null) => {
      if (error) {
        this.logger.error(
          `Failed to create worker root ${this.workerRoot}: ${String(error)}`,
        );
        return;
      }
      this.reconcileLease();
    });
  }

  private reconcileLease(): void {
    if (!this.client) {
      return;
    }
    if (this.reconciliationInProgress) {
      this.reconciliationRequested = true;
      return;
    }

    this.reconciliationInProgress = true;
    this.reconciliationRequested = false;

    this.client.getChildren(
      this.workerRoot,
      (event: Event) => {
        this.logger.debug(`Worker lease watch event: ${event.getType()}`);
        this.reconcileLease();
      },
      (error: Error | Exception | null, children: string[]) => {
        this.reconciliationInProgress = false;

        if (error) {
          this.logger.error(`Failed to list worker leases: ${String(error)}`);
          if (this.reconciliationRequested) {
            this.reconcileLease();
          }
          return;
        }

        if (this.workerId !== null) {
          const claimedPath = this.workerPath(this.workerId);
          if (children.includes(String(this.workerId))) {
            this.watchClaim(claimedPath);
            if (this.reconciliationRequested) {
              this.reconcileLease();
            }
            return;
          }
          this.workerId = null;
        }

        const occupied = new Set(
          children
            .map((child) => Number(child))
            .filter(
              (id) => Number.isInteger(id) && id >= 0 && id <= this.maxWorkerId,
            ),
        );

        for (let candidate = 0; candidate <= this.maxWorkerId; candidate += 1) {
          if (occupied.has(candidate)) {
            continue;
          }

          this.claim(candidate);
          break;
        }

        if (this.workerId === null) {
          this.logger.warn(
            `All ${this.maxWorkerId + 1} worker IDs are currently leased`,
          );
        }

        if (this.reconciliationRequested) {
          this.reconcileLease();
        }
      },
    );
  }

  private claim(workerId: number): void {
    if (!this.client) {
      return;
    }

    const path = this.workerPath(workerId);
    const data = Buffer.from(
      JSON.stringify({
        instanceId: this.instanceId,
        pid: process.pid,
        claimedAt: new Date().toISOString(),
      }),
    );

    this.client.create(
      path,
      data,
      zookeeper.CreateMode.EPHEMERAL,
      (error: Error | Exception | null) => {
        if (error) {
          if (String(error).includes('NODE_EXISTS')) {
            this.reconcileLease();
            return;
          }
          this.logger.error(
            `Failed to claim worker ID ${workerId}: ${String(error)}`,
          );
          return;
        }

        this.workerId = workerId;
        this.logger.log(
          `Claimed worker ID ${workerId} at ${path} for ${this.instanceId}`,
        );
        this.watchClaim(path);
      },
    );
  }

  private watchClaim(path: string): void {
    this.client?.exists(
      path,
      (event: Event) => {
        this.logger.warn(
          `Worker lease ${path} changed (${event.getType()}); re-claiming`,
        );
        this.workerId = null;
        this.reconcileLease();
      },
      (error: Error | Exception | null, stat: Stat) => {
        if (error) {
          this.logger.error(
            `Failed to watch worker lease ${path}: ${String(error)}`,
          );
          return;
        }
        if (!stat) {
          this.workerId = null;
          this.reconcileLease();
        }
      },
    );
  }

  private workerPath(workerId: number): string {
    return `${this.workerRoot}/${workerId}`;
  }
}
