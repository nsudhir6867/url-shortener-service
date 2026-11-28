import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { Pool, type QueryResultRow } from 'pg';
import databaseConfig from '../config/database-env/database.config.js';

@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DatabaseService.name);
  private readonly pool: Pool;

  constructor(
    @Inject(databaseConfig.KEY)
    config: ConfigType<typeof databaseConfig>,
  ) {
    this.pool = new Pool({
      connectionString: config.url,
      max: 10,
      connectionTimeoutMillis: 3000,
      idleTimeoutMillis: 30000,
      statement_timeout: 5000,
    });
    this.pool.on('error', () => {
      this.logger.error('An idle PostgreSQL connection failed');
    });
  }

  async onModuleInit(): Promise<void> {
    try {
      await this.checkHealth();
    } catch (error) {
      await this.pool.end();
      throw error;
    }
  }

  async checkHealth(): Promise<void> {
    // Also fail readiness when the schema has not been migrated.
    await this.pool.query('SELECT short_code FROM url_shortener.urls LIMIT 0');
  }

  query<T extends QueryResultRow>(sql: string, values: unknown[]) {
    return this.pool.query<T>(sql, values);
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }
}
