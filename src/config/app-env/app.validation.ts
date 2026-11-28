import Joi from 'joi';

export interface AppEnvironment {
  PORT: number;
  GLOBAL_PREFIX: string;
  ZOOKEEPER_CONNECTION_STRING: string;
  ZOOKEEPER_WORKER_ROOT: string;
}

export const appEnvironmentSchema = Joi.object<AppEnvironment>({
  PORT: Joi.number().integer().min(1).max(65535).required(),
  GLOBAL_PREFIX: Joi.string().trim().min(1).required(),
  ZOOKEEPER_CONNECTION_STRING: Joi.string()
    .trim()
    .min(1)
    .default('localhost:2181'),
  ZOOKEEPER_WORKER_ROOT: Joi.string()
    .trim()
    .pattern(/^\/.+/)
    .default('/url-shortener/workers'),
});
