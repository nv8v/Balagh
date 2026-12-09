/**
 * Camera access for report photos. Live capture through getUserMedia makes gallery uploads
 * impossible from this interface, but it is not proof of authenticity: a browser can expose a
 * virtual camera, so photos are still reviewed by staff like any other user content.
 */
export type CameraProblem = "insecure" | "unsupported" | "denied" | "notFound" | "inUse" | "failed";

export type Facing = "user" | "environment";

interface CameraEnvironment {
  isSecureContext?: boolean;
  navigator?: { mediaDevices?: { getUserMedia?: unknown } };
}

/** Why the camera cannot be used at all in this browser, or null when it can be requested. */
export function cameraSupportProblem(env: CameraEnvironment = globalThis as CameraEnvironment): CameraProblem | null {
  if (env.isSecureContext === false) return "insecure";
  if (typeof env.navigator?.mediaDevices?.getUserMedia !== "function") return "unsupported";
  return null;
}

/** Maps a getUserMedia rejection to a message the citizen can act on. */
export function cameraProblem(error: unknown): CameraProblem {
  const name = typeof error === "object" && error && "name" in error ? String(error.name) : "";
  switch (name) {
    case "NotAllowedError":
    case "PermissionDeniedError":
    case "SecurityError":
      return "denied";
    case "NotFoundError":
    case "DevicesNotFoundError":
    case "OverconstrainedError":
    case "ConstraintNotSatisfiedError":
      return "notFound";
    case "NotReadableError":
    case "TrackStartError":
    case "AbortError":
      return "inUse";
    default:
      return "failed";
  }
}

/** Rear camera by default on phones; a specific device when the citizen switches cameras. */
export function cameraConstraints(choice: { deviceId?: string; facing?: Facing } = {}): MediaStreamConstraints {
  const size = { width: { ideal: 1920 }, height: { ideal: 1440 } };
  return {
    audio: false,
    video: choice.deviceId
      ? { ...size, deviceId: { exact: choice.deviceId } }
      : { ...size, facingMode: { ideal: choice.facing ?? "environment" } },
  };
}

/** The camera after `currentId` in the list, wrapping around; null when there is nothing to switch to. */
export function nextCameraId(devices: readonly { deviceId: string }[], currentId: string | undefined): string | null {
  const ids = devices.map((device) => device.deviceId).filter(Boolean);
  if (ids.length < 2) return null;
  const index = currentId ? ids.indexOf(currentId) : -1;
  return ids[(index + 1) % ids.length]!;
}
