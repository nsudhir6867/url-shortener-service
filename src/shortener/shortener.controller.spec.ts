import { Test, TestingModule } from '@nestjs/testing';
import { ShortenerController } from './shortener.controller.js';
import { ShortenerService } from './shortener.service.js';

describe('ShortenerController', () => {
  let controller: ShortenerController;

  beforeEach(async () => {
    const shortenerService = {
      short: vi.fn(async (url: string) => ({
        originalUrl: url,
        shortCode: 'abc123',
      })),
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ShortenerController],
      providers: [
        {
          provide: ShortenerService,
          useValue: shortenerService,
        },
      ],
    }).compile();

    controller = module.get<ShortenerController>(ShortenerController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
