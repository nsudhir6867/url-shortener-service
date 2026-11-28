import Joi from 'joi';

export interface DatabaseEnvironment {
  DATABASE_URL: string;
}

export const databaseEnvironmentSchema = Joi.object<DatabaseEnvironment>({
  DATABASE_URL: Joi.string()
    .uri({ scheme: ['postgres', 'postgresql'] })
    .required(),
});
