/// <reference types="vitest/config" />
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig, loadEnv, type Plugin } from "vite";
import { buildCsp, inlineScriptHashes } from "./scripts/security-headers.ts";

/**
 * Adds the Content-Security-Policy as a <meta> tag at build time, pinned to the configured
 * Supabase project, the Sentry ingest origin (when a DSN is set) and the hashes of the inline
 * scripts actually present in the page.
 * Static hosts that cannot send headers (GitHub Pages) still get a CSP this way.
 */
function contentSecurityPolicy(env: Record<string, string>): Plugin {
  return {
    name: "balagh-content-security-policy",
    apply: "build",
    transformIndexHtml: {
      order: "post",
      handler(html) {
        const csp = buildCsp({
          supabaseUrl: env.VITE_SUPABASE_URL,
          sentryDsn: env.VITE_SENTRY_DSN,
          scriptHashes: inlineScriptHashes(html),
          meta: true,
        });
        return html.replace(/<head>/i, `<head>\n    <meta http-equiv="Content-Security-Policy" content="${csp}" />`);
      },
    },
  };
}

export default defineConfig(({ mode }) => ({
  base: "/",
  plugins: [react(), tailwindcss(), contentSecurityPolicy(loadEnv(mode, process.cwd(), "VITE_"))],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  build: {
    sourcemap: true,
    // The CSP's font-src is 'self' only, so font subsets must never be inlined as data: URIs.
    assetsInlineLimit: (filePath: string) => (/\.(woff2?|ttf|otf)$/i.test(filePath) ? false : undefined),
    rollupOptions: {
      output: {
        // Higher priority wins: React must be claimed before the map group pulls it in as a
        // dependency, otherwise Leaflet ends up preloaded on every page.
        codeSplitting: {
          groups: [
            { name: "react", test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/, priority: 30 },
            { name: "supabase", test: /@supabase/, priority: 20 },
            { name: "map", test: /node_modules[\\/](maplibre-gl|leaflet|leaflet\.markercluster|react-leaflet|@react-leaflet|react-leaflet-cluster)[\\/]/, priority: 10 },
          ],
        },
      },
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "tests/**/*.test.{ts,tsx}"],
    testTimeout: 60_000,
    hookTimeout: 120_000,
  },
}));
