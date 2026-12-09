// k6 load test for the citizen read path: site shell, reference data and the public map RPC.
// Read-only: it never signs in, creates reports or uploads photos, so it cannot change data.
// Run it against STAGING only (see docs/runbook.md, "Load test"):
//
//   k6 run -e TARGET=staging -e SITE_URL=https://<preview-or-staging-site>/ \
//          -e SUPABASE_URL=https://<staging-ref>.supabase.co -e SUPABASE_ANON_KEY=<staging anon key> \
//          load/public-map.js
//
// Profile: ramp to 50 virtual citizens over 2 minutes, hold 5 minutes, ramp down. Override with
// -e PEAK_VUS=… -e HOLD=… for a smaller smoke run (for example PEAK_VUS=2 HOLD=10s).
import { check, fail, group, sleep } from "k6";
import http from "k6/http";

const env = __ENV;
const peak = Number(env.PEAK_VUS || 50);
const hold = env.HOLD || "5m";

export const options = {
  scenarios: {
    citizens: {
      executor: "ramping-vus",
      startVUs: 0,
      stages: [
        { duration: env.RAMP || "2m", target: peak },
        { duration: hold, target: peak },
        { duration: env.RAMP_DOWN || "30s", target: 0 },
      ],
      gracefulRampDown: "10s",
    },
  },
  thresholds: {
    http_req_failed: ["rate<0.01"],
    "http_req_duration{endpoint:public_reports}": ["p(95)<800"],
    "http_req_duration{endpoint:reference}": ["p(95)<500"],
    "http_req_duration{endpoint:site}": ["p(95)<1000"],
    checks: ["rate>0.99"],
  },
  summaryTrendStats: ["avg", "med", "p(90)", "p(95)", "max"],
};

export function setup() {
  if (env.TARGET !== "staging") fail('Refusing to run: pass -e TARGET=staging (never load-test production).');
  for (const name of ["SITE_URL", "SUPABASE_URL", "SUPABASE_ANON_KEY"]) if (!env[name]) fail(`Missing -e ${name}=…`);
  if (env.PRODUCTION_SUPABASE_URL && env.SUPABASE_URL.replace(/\/$/, "") === env.PRODUCTION_SUPABASE_URL.replace(/\/$/, "")) {
    fail("Refusing to run: SUPABASE_URL is the production project.");
  }
  return { site: env.SITE_URL.replace(/\/?$/, "/"), api: env.SUPABASE_URL.replace(/\/$/, ""), key: env.SUPABASE_ANON_KEY };
}

const categories = ["roads", "lighting", "waste", null];
const statuses = ["submitted", "in_progress", "resolved", null];

export default function (target) {
  const headers = { apikey: target.key, Authorization: `Bearer ${target.key}`, "Content-Type": "application/json" };

  group("open the site", () => {
    const page = http.get(target.site, { tags: { endpoint: "site" } });
    check(page, { "site 200": (r) => r.status === 200, "app shell": (r) => String(r.body).includes('id="root"') });
  });

  group("load reference data", () => {
    const responses = http.batch([
      ["GET", `${target.api}/rest/v1/categories?select=*&active=eq.true&order=sort_order`, null, { headers, tags: { endpoint: "reference" } }],
      ["GET", `${target.api}/rest/v1/arrondissements?select=*&order=sort_order`, null, { headers, tags: { endpoint: "reference" } }],
    ]);
    for (const response of responses) check(response, { "reference 200": (r) => r.status === 200 });
  });

  sleep(1 + Math.random() * 2);

  group("browse the public map", () => {
    for (let i = 0; i < 3; i += 1) {
      const body = JSON.stringify({
        p_city_id: "casablanca",
        p_category_id: categories[Math.floor(Math.random() * categories.length)],
        p_status: statuses[Math.floor(Math.random() * statuses.length)],
        p_limit: 2000,
      });
      const response = http.post(`${target.api}/rest/v1/rpc/public_reports`, body, { headers, tags: { endpoint: "public_reports" } });
      check(response, { "map 200": (r) => r.status === 200, "map is a list": (r) => String(r.body).startsWith("[") });
      sleep(2 + Math.random() * 3);
    }
  });
}
