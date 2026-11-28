import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ZookeeperService } from './zookeeper/zookeeper.service.js';
import { DatabaseService } from './database/database.service.js';

@Controller('health')
export class HealthController {
  constructor(
    private readonly zookeeperService: ZookeeperService,
    private readonly database: DatabaseService,
  ) {}

  @Get('live')
  live() {
    return { status: 'ok' };
  }

  @Get('ready')
  async ready() {
    if (this.zookeeperService.getWorkerId() === null) {
      throw new ServiceUnavailableException(
        'ZooKeeper worker lease unavailable',
      );
    }
    try {
      await this.database.checkHealth();
    } catch {
      throw new ServiceUnavailableException('PostgreSQL unavailable');
    }
    return { status: 'ok' };
  }
}
