import Joi from 'joi';

export interface AppEnvironment {
  PORT: number;
  GLOBAL_PREFIX: string;
}

export const appEnvironmentSchema = Joi.object<AppEnvironment>({
  PORT: Joi.number().integer().min(1).max(65535).required(),
  GLOBAL_PREFIX: Joi.string().trim().min(1).required(),
});
