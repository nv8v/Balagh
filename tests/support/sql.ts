import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/** All migrations concatenated, for tests that compare client constants with database constraints. */
export function migrationsSql(): string {
  const dir = join(process.cwd(), "supabase/migrations");
  return readdirSync(dir)
    .filter((file) => file.endsWith(".sql"))
    .sort()
    .map((file) => readFileSync(join(dir, file), "utf8"))
    .join("\n");
}
