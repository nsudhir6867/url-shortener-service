import { NestFactory } from '@nestjs/core';
import type { ConfigType } from '@nestjs/config';
import { AppModule, ObserveInstrument } from './app.module.js';
import appConfig from './config/app-env/app.config.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    instrument: ObserveInstrument,
  });
  const config = app.get<ConfigType<typeof appConfig>>(appConfig.KEY);
  app.setGlobalPrefix(config.globalPrefix);
  app.enableShutdownHooks();
  await app.listen(config.port);
}
await bootstrap();
