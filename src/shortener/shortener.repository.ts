import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../database/database.service.js';
import type { ShortenedUrl } from './shortener.service.js';

@Injectable()
export class ShortenerRepository {
  constructor(private readonly database: DatabaseService) {}

  async create(url: ShortenedUrl): Promise<ShortenedUrl> {
    const result = await this.database.query<ShortenedUrl>(
      `INSERT INTO url_shortener.urls (short_code, original_url)
       VALUES ($1, $2)
       RETURNING short_code AS "shortCode", original_url AS "originalUrl"`,
      [url.shortCode, url.originalUrl],
    );
    return result.rows[0];
  }
}
