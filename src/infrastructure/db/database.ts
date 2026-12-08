import { drizzle } from 'drizzle-orm/d1';
import type { DrizzleD1Database } from 'drizzle-orm/d1';
import { Context } from 'effect';

import { schema } from './schema';

export type Db = DrizzleD1Database<typeof schema>;

export class Database extends Context.Service<Database, Db>()('Database') {}

export const createDb = (d1: D1Database) =>
  drizzle(d1, {
    schema,
    casing: 'snake_case',
  });
