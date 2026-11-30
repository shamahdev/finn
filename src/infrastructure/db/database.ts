import type { PgDatabase } from 'drizzle-orm/pg-core';
import { drizzle } from 'drizzle-orm/node-postgres';
import type { NodePgQueryResultHKT } from 'drizzle-orm/node-postgres';
import { Context } from 'effect';
import { Pool } from 'pg';

import { schema } from './schema';

export type Db = PgDatabase<NodePgQueryResultHKT, typeof schema>;

export class Database extends Context.Service<Database, Db>()('Database') {}

// Workers cannot share sockets between requests, so each request gets its own
// pool. Hyperdrive keeps the real connections to Neon warm.
export const createDb = (connectionString: string) =>
  drizzle({
    client: new Pool({ connectionString, max: 5 }),
    schema,
    casing: 'snake_case',
  });
