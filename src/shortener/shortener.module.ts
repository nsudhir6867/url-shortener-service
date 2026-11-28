import { Module } from '@nestjs/common';
import { ShortenerService } from './shortener.service.js';
import { ShortenerController } from './shortener.controller.js';

@Module({
  providers: [ShortenerService],
  controllers: [ShortenerController]
})
export class ShortenerModule {}
