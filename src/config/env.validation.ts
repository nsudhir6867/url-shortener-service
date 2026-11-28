import Joi from 'joi';
import {
  appEnvironmentSchema,
  type AppEnvironment,
} from './app-env/app.validation.js';

import {
  databaseEnvironmentSchema,
  type DatabaseEnvironment,
} from './database-env/database.validation.js';

export type Environment = AppEnvironment & DatabaseEnvironment;

const environmentSchema: Joi.ObjectSchema<Environment> = Joi.object()
  .concat(appEnvironmentSchema)
  .concat(databaseEnvironmentSchema);

export function validateEnvironment(
  config: Record<string, unknown>,
): Environment {
  const { error, value } = environmentSchema.validate(config, {
    abortEarly: false,
    allowUnknown: true,
  });

  if (error) {
    throw new Error(`Environment validation failed: ${error.message}`);
  }

  return value;
}
