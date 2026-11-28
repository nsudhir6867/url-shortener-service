import { Module } from '@nestjs/common';
import { ShortenerService } from './shortener.service.js';
import { ShortenerController } from './shortener.controller.js';
import { ZookeeperModule } from '../zookeeper/zookeeper.module.js';

@Module({
  imports: [ZookeeperModule],
  providers: [ShortenerService],
  controllers: [ShortenerController],
  exports: [ShortenerService],
})
export class ShortenerModule {}
