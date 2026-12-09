import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createDatabase } from "./harness";

const seed = readFileSync(join(process.cwd(), "supabase/seed/staging.sql"), "utf8");

describe("staging seed", () => {
  it("refuses to run unless the session says it is staging", async () => {
    const db = await createDatabase();
    await expect(db.exec(seed)).rejects.toThrow(/staging_seed_refused/);
    expect((await db.query<{ n: number }>("select count(*)::int as n from public.reports")).rows[0]!.n).toBe(0);
  });

  it("creates only fake accounts and realistic reports through the real rules", async () => {
    const db = await createDatabase();
    await db.exec(`set app.environment = 'staging';\n${seed}`);
    const one = async <T>(sql: string) => (await db.query<T>(sql)).rows[0]!;

    expect(await one("select count(*)::int as n from auth.users where email not like '%@example.test'")).toEqual({ n: 0 });
    expect(await one("select count(*)::int as n from public.profiles where email_notifications")).toEqual({ n: 0 });
    expect(await one("select count(*)::int as n from public.profiles where role = 'admin'")).toEqual({ n: 1 });

    const reports = await one<{ n: number; statuses: number; marked: boolean; inside: boolean; spread: boolean }>(`
      select count(*)::int as n,
             count(distinct status)::int as statuses,
             bool_and(description like '[STAGING]%') as marked,
             bool_and(lat between 33.45 and 33.67 and lng between -7.76 and -7.40) as inside,
             max(created_at) - min(created_at) > interval '30 days' as spread
      from public.reports`);
    expect(reports).toEqual({ n: 300, statuses: 6, marked: true, inside: true, spread: true });

    const rejectedWithoutReason = await one("select count(*)::int as n from public.reports where status = 'rejected' and rejection_reason is null");
    expect(rejectedWithoutReason).toEqual({ n: 0 });
    expect(await one("select count(*)::int as n from private.notification_outbox where state = 'pending'")).toEqual({ n: 0 });
  });
});
