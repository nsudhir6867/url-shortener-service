import Joi from 'joi';
import {
  appEnvironmentSchema,
  type AppEnvironment,
} from './app-env/app.validation.js';

export type Environment = AppEnvironment;

const environmentSchema = Joi.object<Environment>().concat(appEnvironmentSchema);

export function validateEnvironment(config: Record<string, unknown>): Environment {
  const { error, value } = environmentSchema.validate(config, {
    abortEarly: false,
    allowUnknown: true,
  });

  if (error) {
    throw new Error(`Environment validation failed: ${error.message}`);
  }

  return value;
}
