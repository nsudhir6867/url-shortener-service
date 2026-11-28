import { ConfigModule, ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import appConfig from './app.config.js';
import { validateEnvironment } from '../env.validation.js';

describe('appConfig', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('provides the validated environment as a typed configuration group', async () => {
    vi.stubEnv('PORT', '4100');
    vi.stubEnv('GLOBAL_PREFIX', 'short-service');
    vi.stubEnv(
      'DATABASE_URL',
      'postgresql://user:password@localhost/shortener',
    );

    const module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          ignoreEnvFile: true,
          load: [appConfig],
          validate: validateEnvironment,
        }),
      ],
    }).compile();

    try {
      expect(module.get(appConfig.KEY)).toEqual({
        port: 4100,
        globalPrefix: 'short-service',
        zookeeperConnectionString: 'localhost:2181',
        zookeeperWorkerRoot: '/url-shortener/workers',
      });
      const config = module.get(ConfigService);
      expect(config.getOrThrow('appConfig.port')).toBe(4100);
      expect(config.getOrThrow('appConfig.globalPrefix')).toBe('short-service');
    } finally {
      await module.close();
    }
  });
});
