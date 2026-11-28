import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ZookeeperService } from './zookeeper/zookeeper.service.js';

@Controller('health')
export class HealthController {
  constructor(private readonly zookeeperService: ZookeeperService) {}

  @Get('live')
  live() {
    return { status: 'ok' };
  }

  @Get('ready')
  ready() {
    if (this.zookeeperService.getWorkerId() === null) {
      throw new ServiceUnavailableException(
        'ZooKeeper worker lease unavailable',
      );
    }
    return { status: 'ok' };
  }
}
