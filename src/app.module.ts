import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { createObserveModule } from '@nestjs/observe';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { validateEnvironment } from './config/env.validation.js';
import { ShortenerModule } from './shortener/shortener.module.js';
import { ZookeeperService } from './zookeeper/zookeeper.service.js';
import { ZookeeperModule } from './zookeeper/zookeeper.module.js';
import appConfig from './config/app-env/app.config.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [appConfig],
      validate: validateEnvironment,
    }),
    // Distributed tracing, auto-correlated logs, request/job metrics, error
    // telemetry, alarms, and more — out of the box. Sign up at https://observe.nestjs.com
    ObserveModule.forRoot({
      appKey: 'YOUR_APP_KEY',
      appSecret: 'YOUR_APP_SECRET',
      serviceId: 'url-shortener-service',
    }),
    ShortenerModule,
    ZookeeperModule,
  ],
  controllers: [AppController],
  providers: [AppService, ZookeeperService],
})
export class AppModule {}
