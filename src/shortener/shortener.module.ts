import { Module } from '@nestjs/common';
import { ShortenerService } from './shortener.service.js';
import { ShortenerController } from './shortener.controller.js';
import { ZookeeperModule } from '../zookeeper/zookeeper.module.js';
import { DatabaseModule } from '../database/database.module.js';
import { ShortenerRepository } from './shortener.repository.js';

@Module({
  imports: [ZookeeperModule, DatabaseModule],
  providers: [ShortenerService, ShortenerRepository],
  controllers: [ShortenerController],
  exports: [ShortenerService],
})
export class ShortenerModule {}
