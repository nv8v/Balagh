import { Camera, Check, ImagePlus, LoaderCircle, RefreshCcw, ShieldCheck, SwitchCamera, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { cameraConstraints, cameraProblem, cameraSupportProblem, nextCameraId, type CameraProblem, type Facing } from "@/domain/camera";
import { captureVideoFrame, processPhoto, validatePhotoFile, type ProcessedPhoto } from "@/domain/images";
import { acceptedPhotoTypes } from "@/domain/limits";
import { limits } from "@/domain/limits";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/Button";
import { PrivacyNoticeLink } from "./PrivacyNoticeLink";

export interface PickedPhoto {
  id: string;
  photo: ProcessedPhoto;
  previewUrl: string;
  /** Device clock when the photo was taken or added; informative only. */
  capturedAt: string;
  /** Whether it was shot in the app or chosen from the device's files. */
  source: "camera" | "upload";
}

/** The owner of `photos` must revoke the preview URLs when it unmounts; the picker may unmount between form steps. */
interface Props {
  photos: PickedPhoto[];
  onAdd: (photo: PickedPhoto) => void;
  onRemove: (id: string) => void;
}

type CameraState = "idle" | "starting" | "live" | "review";

const problemKeys: Record<CameraProblem, string> = {
  insecure: "photos.cameraInsecure",
  unsupported: "photos.cameraUnsupported",
  denied: "photos.cameraDenied",
  notFound: "photos.cameraNotFound",
  inUse: "photos.cameraInUse",
  failed: "photos.cameraFailed",
};

function stopStream(stream: MediaStream | null) {
  stream?.getTracks().forEach((track) => track.stop());
}

/**
 * Photos come from the device camera or from the gallery. A camera shot is previewed so the citizen can
 * keep or retake it. Either way the picture goes through the same validation and compression, which
 * re-encodes it in the browser and so drops its EXIF data (including GPS) before anything is uploaded.
 */
export function PhotoPicker({ photos, onAdd, onRemove }: Props) {
  const { t } = useTranslation();
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const pendingUrl = useRef<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const latestRequest = useRef(0);
  const [state, setState] = useState<CameraState>("idle");
  const [problem, setProblem] = useState<CameraProblem | null>(null);
  const [captureError, setCaptureError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const [current, setCurrent] = useState<{ deviceId?: string; facing?: Facing }>({});
  const [pending, setPending] = useState<PickedPhoto | null>(null);
  const full = photos.length >= limits.photosMax;

  function setPendingPhoto(next: PickedPhoto | null) {
    if (pendingUrl.current && pendingUrl.current !== next?.previewUrl) URL.revokeObjectURL(pendingUrl.current);
    pendingUrl.current = next?.previewUrl ?? null;
    setPending(next);
  }

  function closeCamera() {
    latestRequest.current += 1;
    stopStream(stream.current);
    stream.current = null;
    if (video.current) video.current.srcObject = null;
    setPendingPhoto(null);
    setState("idle");
  }

  async function startStream(choice: { deviceId?: string; facing?: Facing }) {
    const support = cameraSupportProblem();
    if (support) {
      setProblem(support);
      return;
    }
    setProblem(null);
    setCaptureError(null);
    setState("starting");
    stopStream(stream.current);
    stream.current = null;
    const request = ++latestRequest.current;
    try {
      const next = await navigator.mediaDevices.getUserMedia(cameraConstraints(choice));
      // A newer request (double tap, camera switch) or closing the camera supersedes this one.
      if (request !== latestRequest.current) {
        stopStream(next);
        return;
      }
      stream.current = next;
      const settings = next.getVideoTracks()[0]?.getSettings() ?? {};
      setCurrent({ deviceId: settings.deviceId, facing: settings.facingMode === "user" ? "user" : settings.facingMode === "environment" ? "environment" : undefined });
      if (video.current) {
        video.current.srcObject = next;
        await video.current.play().catch(() => undefined);
      }
      // Device labels and the full list are only available once permission is granted.
      const devices = await navigator.mediaDevices.enumerateDevices().catch(() => []);
      setCameras(devices.filter((device) => device.kind === "videoinput"));
      setState("live");
    } catch (error) {
      if (request !== latestRequest.current) return;
      stopStream(stream.current);
      stream.current = null;
      setProblem(cameraProblem(error));
      setState("idle");
    }
  }

  function switchCamera() {
    const deviceId = nextCameraId(cameras, current.deviceId);
    void startStream(deviceId ? { deviceId } : { facing: current.facing === "user" ? "environment" : "user" });
  }

  async function capture() {
    if (!video.current || busy) return;
    setBusy(true);
    setCaptureError(null);
    try {
      const capturedAt = new Date().toISOString();
      const frame = await captureVideoFrame(video.current);
      const invalid = validatePhotoFile(frame);
      if (invalid) {
        setCaptureError(t(invalid, { max: Math.round(limits.photoInputMaxBytes / 1024 / 1024) }));
        return;
      }
      const photo = await processPhoto(frame);
      // The camera was closed (or the step left) while the photo was being prepared.
      if (!stream.current) return;
      setPendingPhoto({ id: crypto.randomUUID(), photo, previewUrl: URL.createObjectURL(photo.blob), capturedAt, source: "camera" });
      setState("review");
    } catch {
      setCaptureError(t("photos.captureFailed"));
    } finally {
      setBusy(false);
    }
  }

  /** Adds pictures chosen from the gallery, as many as there is room for. */
  async function upload(files: FileList | null) {
    const chosen = [...(files ?? [])].slice(0, Math.max(0, limits.photosMax - photos.length));
    if (chosen.length === 0) return;
    setCaptureError(null);
    setBusy(true);
    try {
      for (const file of chosen) {
        const invalid = validatePhotoFile(file);
        if (invalid) {
          setCaptureError(t(invalid, { max: Math.round(limits.photoInputMaxBytes / 1024 / 1024) }));
          continue;
        }
        try {
          const photo = await processPhoto(file);
          onAdd({ id: crypto.randomUUID(), photo, previewUrl: URL.createObjectURL(photo.blob), capturedAt: new Date().toISOString(), source: "upload" });
        } catch {
          setCaptureError(t("photos.uploadFailed"));
        }
      }
    } finally {
      setBusy(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  function keep() {
    if (!pending) return;
    // Ownership of the preview URL moves to the form.
    pendingUrl.current = null;
    onAdd(pending);
    setPending(null);
    if (photos.length + 1 >= limits.photosMax) closeCamera();
    else setState("live");
  }

  function retake() {
    setPendingPhoto(null);
    setState("live");
  }

  // Release the camera when the step unmounts or the page goes to the background.
  useEffect(() => {
    const onHidden = () => {
      if (document.visibilityState !== "hidden" || !stream.current) return;
      latestRequest.current += 1;
      stopStream(stream.current);
      stream.current = null;
      if (pendingUrl.current) URL.revokeObjectURL(pendingUrl.current);
      pendingUrl.current = null;
      setPending(null);
      setState("idle");
    };
    document.addEventListener("visibilitychange", onHidden);
    return () => {
      document.removeEventListener("visibilitychange", onHidden);
      latestRequest.current += 1;
      stopStream(stream.current);
      stream.current = null;
      if (pendingUrl.current) URL.revokeObjectURL(pendingUrl.current);
      pendingUrl.current = null;
    };
  }, []);

  const open = state !== "idle";
  const canSwitch = cameras.length > 1;

  return (
    <div className="space-y-3">
      {photos.length > 0 && (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {photos.map((item, index) => (
            <li key={item.id} className="relative animate-pop-in">
              <img src={item.previewUrl} alt={t("photos.previewAlt", { index: index + 1 })} className="aspect-square w-full rounded-xl border border-border object-cover" />
              <button
                type="button"
                onClick={() => onRemove(item.id)}
                className="absolute end-1 top-1 inline-flex size-11 items-center justify-center rounded-full bg-surface text-text shadow-card hover:bg-surface-muted"
              >
                <X aria-hidden className="size-4" />
                <span className="sr-only">{t("photos.remove", { index: index + 1 })}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className={cn("overflow-hidden rounded-2xl border border-border-strong band", !open && "hidden")}>
        <div className="relative">
          <video
            ref={video}
            playsInline
            muted
            autoPlay
            aria-label={t("photos.cameraPreview")}
            className={cn("aspect-[4/3] w-full bg-band object-cover", current.facing === "user" && "-scale-x-100", state === "review" && "invisible")}
          />
          {state === "review" && pending && (
            <img src={pending.previewUrl} alt={t("photos.capturedAlt")} className="absolute inset-0 size-full object-contain" />
          )}
          {state === "starting" && (
            <p className="absolute inset-0 flex items-center justify-center gap-2 font-medium">
              <LoaderCircle aria-hidden className="size-5 animate-spin" />
              {t("photos.cameraStarting")}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 p-3">
          {state === "review" ? (
            <>
              <Button variant="ghost" className="text-on-band hover:bg-on-band/10" onClick={retake}>
                <RefreshCcw aria-hidden className="size-5" />
                {t("photos.retake")}
              </Button>
              <Button onClick={keep}>
                <Check aria-hidden className="size-5" />
                {t("photos.usePhoto")}
              </Button>
            </>
          ) : (
            <>
              <Button variant="ghost" className="text-on-band hover:bg-on-band/10" onClick={closeCamera}>
                <X aria-hidden className="size-5" />
                {t("photos.closeCamera")}
              </Button>
              <Button size="lg" onClick={() => void capture()} disabled={state !== "live" || busy} aria-busy={busy}>
                {busy ? <LoaderCircle aria-hidden className="size-5 animate-spin" /> : <Camera aria-hidden className="size-5" />}
                {busy ? t("photos.processing") : t("photos.capture")}
              </Button>
              {canSwitch ? (
                <Button variant="ghost" className="text-on-band hover:bg-on-band/10" onClick={switchCamera} disabled={state !== "live" || busy}>
                  <SwitchCamera aria-hidden className="size-5" />
                  <span className="sr-only sm:not-sr-only">{t("photos.switchCamera")}</span>
                </Button>
              ) : (
                <span />
              )}
            </>
          )}
        </div>
      </div>

      {!open && !full && (
        <>
          <p id="photo-consent" className="flex items-start gap-2 rounded-xl border border-primary/20 bg-accent p-3 text-sm text-on-accent">
            <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0" />
            <span>
              {t("photos.consentNotice")} <PrivacyNoticeLink section="photos-location" />
            </span>
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => void startStream({ facing: "environment" })} aria-describedby="photo-consent">
              <Camera aria-hidden className="size-5" />
              {photos.length === 0 ? t("photos.openCamera") : t("photos.addAnother")}
            </Button>
            <Button variant="secondary" onClick={() => fileInput.current?.click()} disabled={busy} aria-busy={busy} aria-describedby="photo-consent">
              {busy ? <LoaderCircle aria-hidden className="size-5 animate-spin" /> : <ImagePlus aria-hidden className="size-5" />}
              {busy ? t("photos.processing") : t("photos.upload")}
            </Button>
          </div>
        </>
      )}

      <input
        ref={fileInput}
        type="file"
        accept={acceptedPhotoTypes.join(",")}
        multiple
        hidden
        tabIndex={-1}
        aria-label={t("photos.upload")}
        onChange={(event) => void upload(event.target.files)}
      />
      <p className="text-sm text-text-muted">{t("photos.hint", { max: limits.photosMax, count: photos.length })}</p>
      <div aria-live="polite">
        {problem && (
          <p role="alert" className="text-sm font-medium text-danger">
            {t(problemKeys[problem])}
          </p>
        )}
        {captureError && (
          <p role="alert" className="text-sm font-medium text-danger">
            {captureError}
          </p>
        )}
      </div>
    </div>
  );
}
