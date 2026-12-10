import { setWorkerUrl } from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import "maplibre-gl/dist/maplibre-gl.css";

// The worker is served from our own origin (CSP worker-src 'self'); MapLibre cannot find it on its
// own once bundled. Arabic shaping and bidirectional text are built in, so no RTL plugin is loaded.
setWorkerUrl(workerUrl);
