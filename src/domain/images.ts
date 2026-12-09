import { acceptedPhotoTypes, limits } from "./limits";

export type PhotoErrorKey = "validation.photoType" | "validation.photoTooLarge" | "validation.photoUnreadable";

export function validatePhotoFile(file: { type: string; size: number }): PhotoErrorKey | null {
  if (!(acceptedPhotoTypes as readonly string[]).includes(file.type)) return "validation.photoType";
  if (file.size > limits.photoInputMaxBytes) return "validation.photoTooLarge";
  return null;
}

/** Fits width × height inside a square of `max` pixels, never upscaling. */
export function fitWithin(width: number, height: number, max: number): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/** Grabs the current camera frame as a full-resolution JPEG, then handed to validatePhotoFile() and processPhoto(). */
export async function captureVideoFrame(video: HTMLVideoElement): Promise<Blob> {
  const { videoWidth: width, videoHeight: height } = video;
  if (!width || !height) throw new Error("camera_not_ready");
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  try {
    const context = canvas.getContext("2d");
    if (!context) throw new Error("canvas_unavailable");
    context.drawImage(video, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
    if (!blob) throw new Error("encode_failed");
    return blob;
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

export interface ProcessedPhoto {
  blob: Blob;
  mime: "image/webp" | "image/jpeg";
  extension: "webp" | "jpg";
  width: number;
  height: number;
}

/**
 * Resizes and re-encodes a photo in the browser. Re-encoding through a canvas
 * drops all EXIF metadata, including GPS coordinates, before anything is uploaded.
 */
export async function processPhoto(file: Blob): Promise<ProcessedPhoto> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const size = fitWithin(bitmap.width, bitmap.height, limits.photoMaxDimension);
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("canvas_unavailable");
    context.drawImage(bitmap, 0, 0, size.width, size.height);

    const encode = (type: string, quality: number) =>
      new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

    let blob = await encode("image/webp", 0.82);
    let mime: ProcessedPhoto["mime"] = "image/webp";
    // Some browsers silently fall back to PNG when WebP encoding is unsupported.
    if (!blob || blob.type !== "image/webp") {
      blob = await encode("image/jpeg", 0.85);
      mime = "image/jpeg";
    }
    if (!blob) throw new Error("encode_failed");
    if (blob.size > limits.photoStoredMaxBytes) throw new Error("too_large_after_compression");

    return { blob, mime, extension: mime === "image/webp" ? "webp" : "jpg", ...size };
  } finally {
    bitmap.close();
  }
}
