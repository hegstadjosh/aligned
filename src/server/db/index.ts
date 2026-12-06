import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as {
  alignedSql?: ReturnType<typeof postgres>;
};

function getSql() {
  if (!globalForDb.alignedSql) {
    const url = process.env.DATABASE_URL;
    if (!url) {
      throw new Error("DATABASE_URL is not configured");
    }
    globalForDb.alignedSql = postgres(url, {
      ssl: url.includes("localhost") ? false : "require",
      max: 8,
      idle_timeout: 20,
      connect_timeout: 15,
    });
  }
  return globalForDb.alignedSql;
}

export const sqlClient = new Proxy({} as ReturnType<typeof postgres>, {
  apply(_target, _thisArg, args) {
    return (getSql() as unknown as (...a: unknown[]) => unknown)(...args);
  },
  get(_target, prop) {
    return Reflect.get(getSql(), prop);
  },
});

let cachedDb: ReturnType<typeof drizzle<typeof schema>> | null = null;

export function getDb() {
  if (!cachedDb) {
    cachedDb = drizzle(getSql(), { schema });
  }
  return cachedDb;
}

export { schema };
