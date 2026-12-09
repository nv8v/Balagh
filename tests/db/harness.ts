import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { postgis } from "@electric-sql/pglite-postgis";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();

export function migrationFiles(): string[] {
  const dir = join(root, "supabase/migrations");
  return readdirSync(dir)
    .filter((file) => file.endsWith(".sql"))
    .sort()
    .map((file) => join(dir, file));
}

/** A fresh Postgres with PostGIS, pgcrypto, the Supabase shim, every migration and the seed applied. */
export async function createDatabase(options: { seed?: boolean } = {}) {
  const db = await PGlite.create({ extensions: { postgis, pgcrypto } });
  await db.exec(readFileSync(join(root, "tests/db/supabase-shim.sql"), "utf8"));
  for (const file of migrationFiles()) {
    try {
      await db.exec(readFileSync(file, "utf8"));
    } catch (error) {
      throw new Error(`Migration failed: ${file}\n${(error as Error).message}`, { cause: error });
    }
  }
  if (options.seed !== false) await db.exec(readFileSync(join(root, "supabase/seed.sql"), "utf8"));
  return db;
}
