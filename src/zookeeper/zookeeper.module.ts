import { Module } from '@nestjs/common';
import { ZookeeperService } from './zookeeper.service.js';

@Module({
  providers: [ZookeeperService],
  exports: [ZookeeperService],
})
export class ZookeeperModule {}
