import type { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDatabase } from "./harness";

let db: PGlite;

beforeAll(async () => {
  db = await createDatabase();
});

afterAll(async () => {
  await db?.close();
});

describe("migrations and seed", () => {
  it("enable row level security on every application table", async () => {
    const { rows } = await db.query<{ relname: string; relrowsecurity: boolean }>(`
      select c.relname, c.relrowsecurity from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r' and c.relname <> 'spatial_ref_sys'
      order by c.relname`);
    expect(rows.map((row) => row.relname)).toEqual([
      "arrondissements", "categories", "cities", "departments", "neighborhoods", "prefectures", "profiles",
      "report_images", "report_status_transitions", "reports", "status_history",
    ]);
    expect(rows.filter((row) => !row.relrowsecurity).map((row) => row.relname)).toEqual([]);
  });

  it("seed reference data only, never reports or users", async () => {
    const counts = await db.query<{ cities: number; prefectures: number; arrondissements: number; reports: number; profiles: number }>(`
      select (select count(*)::int from public.cities) as cities,
             (select count(*)::int from public.prefectures) as prefectures,
             (select count(*)::int from public.arrondissements) as arrondissements,
             (select count(*)::int from public.reports) as reports,
             (select count(*)::int from public.profiles) as profiles`);
    expect(counts.rows[0]).toEqual({ cities: 1, prefectures: 8, arrondissements: 16, reports: 0, profiles: 0 });
  });

  it("offer the seven interface languages in the locale_code enum", async () => {
    const { rows } = await db.query<{ code: string }>("select unnest(enum_range(null::public.locale_code))::text as code");
    expect(rows.map((row) => row.code)).toEqual(["fr", "ar", "ary", "en", "zgh", "es", "de"]);
  });

  it("mark every unverified neighbourhood as such", async () => {
    const { rows } = await db.query<{ verified: boolean }>("select distinct verified from public.neighborhoods");
    expect(rows).toEqual([{ verified: false }]);
  });

  it("can be re-applied without errors (idempotent)", async () => {
    for (const file of ["20261201000200_reference_data.sql", "20261201000600_status_lifecycle.sql"]) {
      await db.exec(readFileSync(join(process.cwd(), "supabase/migrations", file), "utf8"));
    }
    await db.exec(readFileSync(join(process.cwd(), "supabase/seed.sql"), "utf8"));
    const { rows } = await db.query<{ n: number }>("select count(*)::int as n from public.categories");
    expect(rows[0]?.n).toBe(11);
  });
});

describe("row level security", () => {
  it("passes every policy test in supabase/tests/rls.test.sql", async () => {
    const sql = readFileSync(join(process.cwd(), "supabase/tests/rls.test.sql"), "utf8");
    const results = await db.exec(sql);
    const last = results.filter((result) => result.rows.length > 0).at(-1);
    expect(last?.rows[0]).toEqual({ result: "RLS tests passed" });
  });
});
