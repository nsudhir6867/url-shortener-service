import { registerAs } from '@nestjs/config';

export default registerAs('appConfig', () => ({
  port: Number(process.env.PORT),
  globalPrefix: process.env.GLOBAL_PREFIX!.trim(),
  zookeeperConnectionString: process.env.ZOOKEEPER_CONNECTION_STRING,
  zookeeperWorkerRoot:
    process.env.ZOOKEEPER_WORKER_ROOT ?? '/url-shortener/workers',
}));
