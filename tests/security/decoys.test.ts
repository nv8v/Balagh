import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { decoyResponse, decoyTraps, isDecoyTrap, newCanary } from "../../api/_decoys";

const root = process.cwd();

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) return files(path);
    return /\.(ts|tsx|json)$/.test(entry) ? [path] : [];
  });
}

describe("decoys stay invisible to the application", () => {
  it("frontend code never references a decoy route or honeytoken", () => {
    const forbidden = /export_staff_credentials|admin_backup_dump|staff_credentials|api\/decoy|wp-admin|wp-login|phpmyadmin|backup\.sql|debug\/config|admin\/export|\/\.git\/|"\/\.env"/;
    const hits = files(join(root, "src"))
      .filter((path) => !path.endsWith("database.types.ts"))
      .filter((path) => forbidden.test(readFileSync(path, "utf8")))
      .map((path) => relative(root, path));
    expect(hits).toEqual([]);
  });

  it("generated database types do not expose honeytokens to the client", () => {
    const types = readFileSync(join(root, "src/data/database.types.ts"), "utf8");
    expect(types).not.toMatch(/export_staff_credentials|admin_backup_dump|staff_credentials/);
  });

  it("every decoy rewrite targets a known trap and comes before the SPA fallback", () => {
    const vercel = JSON.parse(readFileSync(join(root, "vercel.json"), "utf8")) as {
      rewrites: Array<{ source: string; destination: string }>;
    };
    const spaIndex = vercel.rewrites.findIndex((rule) => rule.destination === "/index.html");
    const decoys = vercel.rewrites.filter((rule) => rule.destination.startsWith("/api/decoy"));
    expect(decoys.length).toBeGreaterThanOrEqual(7);
    for (const rule of decoys) {
      const trap = new URL(rule.destination, "https://x.invalid").searchParams.get("trap");
      expect(isDecoyTrap(trap), rule.source).toBe(true);
      expect(vercel.rewrites.indexOf(rule)).toBeLessThan(spaIndex);
    }
    for (const path of ["/.env", "/.git/:path*", "/wp-admin/:path*", "/phpmyadmin/:path*", "/api/v1/admin/export", "/api/debug/config", "/admin/backup.sql"]) {
      expect(decoys.map((rule) => rule.source)).toContain(path);
    }
    expect(vercel.rewrites[spaIndex]!.source).toContain("api/");
  });

  it("honest crawlers are told to stay away from the decoys", () => {
    const robots = readFileSync(join(root, "public/robots.txt"), "utf8");
    for (const path of ["/.env", "/.git/", "/wp-admin/", "/phpmyadmin/", "/api/", "/admin"]) expect(robots).toContain(`Disallow: ${path}`);
  });
});

describe("decoy responses", () => {
  it.each(decoyTraps)("%s answers with synthetic data tagged with the canary", (trap) => {
    const canary = newCanary();
    const response = decoyResponse(trap, canary);
    expect(response.status).toBe(200);
    expect(response.body.length).toBeGreaterThan(50);
    expect(response.body).toContain(canary.slice(0, 6));
    expect(response.body).not.toMatch(/supabase\.co|eyJ[A-Za-z0-9_-]{10,}|sb_secret_|service_role/i);
    expect(response.body).not.toMatch(/decoy|honeypot|honeytoken|canary|trap/i);
  });

  it("uses a fresh canary per request", () => {
    expect(newCanary()).not.toBe(newCanary());
    expect(newCanary()).toMatch(/^[0-9a-f]{24}$/);
  });
});
