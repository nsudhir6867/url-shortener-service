import { registerAs } from '@nestjs/config';

export default registerAs('appConfig', () => ({
  port: Number(process.env.PORT),
  globalPrefix: process.env.GLOBAL_PREFIX!.trim(),
}));
