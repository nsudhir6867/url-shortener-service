import { Body, Controller, Post } from '@nestjs/common';
import { ShortenerService } from './shortener.service.js';

@Controller('shortener')
export class ShortenerController {
  constructor(private readonly shortenerService: ShortenerService) {}

  @Post()
  async short(@Body() body: { url: string }) {
    return this.shortenerService.short(body?.url);
  }
}
