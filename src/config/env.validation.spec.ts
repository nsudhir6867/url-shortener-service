import { ConfigModule, ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { validateEnvironment } from './env.validation.js';

describe('Environment validation', () => {
  it('rejects missing required variables during configuration startup', async () => {
    await expect(
      ConfigModule.forRoot({
        ignoreEnvFile: true,
        validatePredefined: false,
        validate: validateEnvironment,
      }),
    ).rejects.toThrow(/"PORT" is required.*"GLOBAL_PREFIX" is required/);
  });

  it.each(['', 'abc', '0', '-1', '65536', '3000.5'])(
    'rejects invalid port %j',
    (port) => {
      expect(() =>
        validateEnvironment({ PORT: port, GLOBAL_PREFIX: 'short-service' }),
      ).toThrow(/PORT/);
    },
  );

  it.each(['', '   '])('rejects empty prefix %j', (prefix) => {
    expect(() =>
      validateEnvironment({ PORT: '3000', GLOBAL_PREFIX: prefix }),
    ).toThrow(/GLOBAL_PREFIX/);
  });

  it.each([undefined, '', 'https://localhost/db', 'invalid'])(
    'rejects invalid database URL %j',
    (url) => {
      expect(() =>
        validateEnvironment({
          PORT: 3000,
          GLOBAL_PREFIX: 'api',
          DATABASE_URL: url,
        }),
      ).toThrow(/DATABASE_URL/);
    },
  );

  it('exposes the validated port as a number through ConfigService', async () => {
    const module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          ignoreEnvFile: true,
          validatePredefined: false,
          validate: () =>
            validateEnvironment({
              PORT: '3000',
              GLOBAL_PREFIX: 'short-service',
              PATH: '/usr/bin',
              DATABASE_URL: 'postgresql://user:password@localhost/shortener',
            }),
        }),
      ],
    }).compile();

    try {
      const config = module.get(ConfigService);
      expect(config.getOrThrow('PORT')).toBe(3000);
      expect(config.getOrThrow('GLOBAL_PREFIX')).toBe('short-service');
    } finally {
      await module.close();
    }
  });
});
