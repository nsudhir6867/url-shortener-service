import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ZookeeperService } from '../zookeeper/zookeeper.service.js';
import { ShortenerRepository } from './shortener.repository.js';

const BASE62_ALPHABET =
  '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const EPOCH_MS = 1704067200000n;
const WORKER_ID_BITS = 10n;
const SEQUENCE_BITS = 12n;
const MAX_SEQUENCE = (1n << SEQUENCE_BITS) - 1n;
const WORKER_ID_SHIFT = SEQUENCE_BITS;
const TIMESTAMP_SHIFT = WORKER_ID_BITS + SEQUENCE_BITS;

export interface ShortenedUrl {
  originalUrl: string;
  shortCode: string;
}

@Injectable()
export class ShortenerService {
  private sequence = 0n;
  private lastTimestamp = -1n;

  constructor(
    private readonly zookeeperService: ZookeeperService,
    private readonly repository: ShortenerRepository,
  ) {}

  async short(originalUrl: string): Promise<ShortenedUrl> {
    this.validateUrl(originalUrl);

    const workerId = this.zookeeperService.getWorkerId();
    if (workerId === null) {
      throw new ServiceUnavailableException(
        'No worker ID is available because ZooKeeper is unavailable or all worker IDs are leased',
      );
    }

    const id = await this.nextId(BigInt(workerId));
    return this.repository.create({
      originalUrl,
      shortCode: this.encodeBase62(id),
    });
  }

  private async nextId(workerId: bigint): Promise<bigint> {
    let timestamp = this.currentTimestamp();

    if (timestamp < this.lastTimestamp) {
      throw new Error('System clock moved backwards');
    }

    if (timestamp === this.lastTimestamp) {
      this.sequence = (this.sequence + 1n) & MAX_SEQUENCE;
      if (this.sequence === 0n) {
        await this.waitForNextTimestamp(timestamp);
        timestamp = this.currentTimestamp();
      }
    } else {
      this.sequence = 0n;
    }

    this.lastTimestamp = timestamp;

    return (
      (timestamp << TIMESTAMP_SHIFT) |
      (workerId << WORKER_ID_SHIFT) |
      this.sequence
    );
  }

  private async waitForNextTimestamp(timestamp: bigint): Promise<void> {
    while (this.currentTimestamp() <= timestamp) {
      await new Promise((resolve) => setTimeout(resolve, 1));
    }
  }

  private currentTimestamp(): bigint {
    return BigInt(Date.now()) - EPOCH_MS;
  }

  private encodeBase62(value: bigint): string {
    if (value === 0n) {
      return BASE62_ALPHABET[0];
    }

    let result = '';
    let remainder = value;

    while (remainder > 0n) {
      result = BASE62_ALPHABET[Number(remainder % 62n)] + result;
      remainder /= 62n;
    }

    return result;
  }

  private validateUrl(originalUrl: string): void {
    if (!originalUrl || typeof originalUrl !== 'string') {
      throw new BadRequestException('url is required');
    }

    try {
      const url = new URL(originalUrl);
      if (url.protocol !== 'http:' && url.protocol !== 'https:') {
        throw new BadRequestException('url must use http or https');
      }
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new BadRequestException('url must be a valid URL');
    }
  }
}
