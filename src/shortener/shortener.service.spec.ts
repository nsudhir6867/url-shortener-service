import { Test, TestingModule } from '@nestjs/testing';
import { ShortenerService } from './shortener.service.js';
import { ZookeeperService } from '../zookeeper/zookeeper.service.js';
import { ServiceUnavailableException } from '@nestjs/common';

describe('ShortenerService', () => {
  let service: ShortenerService;
  let zookeeperService: { getWorkerId: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    zookeeperService = {
      getWorkerId: vi.fn(() => 2),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ShortenerService,
        {
          provide: ZookeeperService,
          useValue: zookeeperService,
        },
      ],
    }).compile();

    service = module.get<ShortenerService>(ShortenerService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('returns an original URL and generated short code', async () => {
    const result = await service.short('https://example.com/article');

    expect(result.originalUrl).toBe('https://example.com/article');
    expect(result.shortCode).toMatch(/^[0-9A-Za-z]+$/);
  });

  it('rejects an invalid URL', async () => {
    await expect(service.short('not-a-url')).rejects.toThrow(/valid URL/);
  });

  it('rejects generation while no worker ID is available', async () => {
    zookeeperService.getWorkerId.mockReturnValue(null);

    await expect(service.short('https://example.com')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
