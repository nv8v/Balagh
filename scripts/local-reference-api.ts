/**
 * LOCAL VERIFICATION TOOL — not a backend and never deployed.
 *
 * Serves a tiny subset of the Supabase REST API (simple table reads and the
 * public_reports RPC) from PGlite loaded with the real migrations and seed, so
 * the UI (forms, maps, RTL) can be checked without a Supabase project. Queries
 * run as the `anon` role, so Row Level Security applies. It contains no reports.
 *
 *   npx tsx scripts/local-reference-api.ts   # listens on http://localhost:54321
 */
import { createServer } from "node:http";
import { createDatabase } from "../tests/db/harness";

const PORT = 54321;
const readableTables = new Set(["cities", "prefectures", "arrondissements", "neighborhoods", "categories", "departments", "profiles", "reports"]);
const identifier = /^[a-z_]+$/;

const db = await createDatabase();

async function asAnon<T>(run: () => Promise<T>): Promise<T> {
  await db.exec("begin; set local role anon;");
  try {
    return await run();
  } finally {
    await db.exec("rollback;");
  }
}

const server = createServer(async (request, response) => {
  response.setHeader("Access-Control-Allow-Origin", "*");
  response.setHeader("Access-Control-Allow-Headers", "*");
  response.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  if (request.method === "OPTIONS") return response.writeHead(204).end();

  const url = new URL(request.url ?? "/", `http://localhost:${PORT}`);
  const send = (status: number, body: unknown) => {
    response.writeHead(status, { "Content-Type": "application/json" });
    response.end(JSON.stringify(body));
  };

  try {
    const table = url.pathname.match(/^\/rest\/v1\/([a-z_]+)$/)?.[1];
    if (request.method === "GET" && table && table !== "rpc") {
      if (!readableTables.has(table)) return send(404, { message: "not available in the local tool" });
      const where: string[] = [];
      const values: unknown[] = [];
      let order = "";
      for (const [key, raw] of url.searchParams) {
        if (key === "select" || key === "limit" || key === "offset") continue;
        if (key === "order") {
          const [column, direction] = raw.split(".");
          if (column && identifier.test(column)) order = ` order by ${column} ${direction === "desc" ? "desc" : "asc"}`;
          continue;
        }
        const [operator, ...rest] = raw.split(".");
        if (operator === "eq" && identifier.test(key)) {
          values.push(rest.join("."));
          where.push(`${key}::text = $${values.length}`);
        }
      }
      const sql = `select * from public.${table}${where.length ? ` where ${where.join(" and ")}` : ""}${order}`;
      const result = await asAnon(() => db.query(sql, values)).catch((error: Error) => ({ error }));
      if ("error" in result) return send(401, { message: result.error.message, code: "42501" });
      return send(200, result.rows);
    }

    if (request.method === "POST" && url.pathname === "/rest/v1/rpc/public_reports") {
      const chunks: Buffer[] = [];
      for await (const chunk of request) chunks.push(chunk as Buffer);
      const args = JSON.parse(Buffer.concat(chunks).toString() || "{}") as Record<string, unknown>;
      const result = await asAnon(() =>
        db.query("select * from public.public_reports($1, $2, $3::public.report_status, $4)", [
          args.p_city_id ?? null,
          args.p_category_id ?? null,
          args.p_status ?? null,
          args.p_limit ?? 1000,
        ]),
      );
      return send(200, result.rows);
    }

    return send(404, { message: "not available in the local tool" });
  } catch (error) {
    return send(500, { message: (error as Error).message });
  }
});

server.listen(PORT, () => console.log(`Local reference API (verification only) on http://localhost:${PORT}`));
