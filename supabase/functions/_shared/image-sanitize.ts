/**
 * Server-side image validation and metadata stripping for report photos, without decoding pixels
 * or any dependency. The type comes from the file signature (never the client's MIME type), and
 * everything that is not needed to display the image is removed: EXIF (including GPS), XMP, IPTC,
 * comments, ICC profiles, thumbnails and any bytes after the end of the image (polyglot payloads).
 */

export type ImageKind = "jpeg" | "png" | "webp";

export type RejectionCode = "unsupported_type" | "too_large" | "corrupt" | "dimensions" | "animated";

export class ImageRejected extends Error {
  constructor(readonly code: RejectionCode) {
    super(code);
    this.name = "ImageRejected";
  }
}

export interface ImageLimits {
  maxBytes: number;
  maxDimension: number;
  maxPixels: number;
}

/** Same ceilings as the report-images bucket and the report_images CHECK constraints. */
export const defaultImageLimits: ImageLimits = { maxBytes: 5 * 1024 * 1024, maxDimension: 10000, maxPixels: 40_000_000 };

export interface SanitizedImage {
  kind: ImageKind;
  mime: "image/jpeg" | "image/png" | "image/webp";
  extension: "jpg" | "png" | "webp";
  bytes: Uint8Array;
  width: number;
  height: number;
}

const meta = {
  jpeg: { mime: "image/jpeg", extension: "jpg" },
  png: { mime: "image/png", extension: "png" },
  webp: { mime: "image/webp", extension: "webp" },
} as const;

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

const ascii = (bytes: Uint8Array, start: number, length: number) =>
  String.fromCharCode(...bytes.subarray(start, start + length));

export function detectImageKind(bytes: Uint8Array): ImageKind | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpeg";
  if (bytes.length >= 8 && PNG_SIGNATURE.every((value, i) => bytes[i] === value)) return "png";
  if (bytes.length >= 12 && ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 4) === "WEBP") return "webp";
  return null;
}

function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

function checkDimensions(width: number, height: number, limits: ImageLimits) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) throw new ImageRejected("corrupt");
  if (width > limits.maxDimension || height > limits.maxDimension || width * height > limits.maxPixels) {
    throw new ImageRejected("dimensions");
  }
}

/* ----------------------------------------------------------------- JPEG */

const SOF_MARKERS = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);

/** APP0-APP13, APP15 and COM carry metadata; APP14 (Adobe colour transform) is needed to decode. */
function isMetadataSegment(marker: number) {
  return (marker >= 0xe0 && marker <= 0xef && marker !== 0xee) || marker === 0xfe;
}

function sanitizeJpeg(bytes: Uint8Array): { bytes: Uint8Array; width: number; height: number } {
  const parts: Uint8Array[] = [bytes.subarray(0, 2)];
  let width = 0;
  let height = 0;
  let i = 2;
  let ended = false;

  while (i < bytes.length) {
    if (bytes[i] !== 0xff) throw new ImageRejected("corrupt");
    while (bytes[i] === 0xff) i += 1;
    const marker = bytes[i];
    if (marker === undefined) throw new ImageRejected("corrupt");
    i += 1;

    if (marker === 0xd9) {
      parts.push(Uint8Array.of(0xff, 0xd9));
      ended = true;
      break;
    }
    if (marker === 0xd8 || marker === 0x00) throw new ImageRejected("corrupt");
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      parts.push(Uint8Array.of(0xff, marker));
      continue;
    }

    if (i + 2 > bytes.length) throw new ImageRejected("corrupt");
    const length = (bytes[i]! << 8) | bytes[i + 1]!;
    if (length < 2 || i + length > bytes.length) throw new ImageRejected("corrupt");
    const segmentEnd = i + length;

    if (SOF_MARKERS.has(marker)) {
      if (length < 8) throw new ImageRejected("corrupt");
      height = (bytes[i + 3]! << 8) | bytes[i + 4]!;
      width = (bytes[i + 5]! << 8) | bytes[i + 6]!;
    }
    if (!isMetadataSegment(marker)) parts.push(Uint8Array.of(0xff, marker), bytes.subarray(i, segmentEnd));
    i = segmentEnd;

    if (marker === 0xda) {
      // Entropy-coded scan data runs until the next marker that is neither a stuffed 0x00 nor a restart.
      const scanStart = i;
      while (i < bytes.length) {
        if (bytes[i] === 0xff && i + 1 < bytes.length) {
          const next = bytes[i + 1]!;
          if (next !== 0x00 && !(next >= 0xd0 && next <= 0xd7) && next !== 0xff) break;
        }
        i += 1;
      }
      parts.push(bytes.subarray(scanStart, i));
      if (i >= bytes.length) break;
    }
  }

  if (!width || !height) throw new ImageRejected("corrupt");
  if (!ended) parts.push(Uint8Array.of(0xff, 0xd9));
  return { bytes: concat(parts), width, height };
}

/* ----------------------------------------------------------------- PNG */

const PNG_KEEP = new Set(["IHDR", "PLTE", "IDAT", "IEND", "tRNS", "gAMA", "cHRM", "sRGB", "sBIT", "pHYs", "bKGD"]);
const PNG_ANIMATION = new Set(["acTL", "fcTL", "fdAT"]);

function sanitizePng(bytes: Uint8Array): { bytes: Uint8Array; width: number; height: number } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const parts: Uint8Array[] = [bytes.subarray(0, 8)];
  let width = 0;
  let height = 0;
  let i = 8;
  let first = true;
  let ended = false;

  while (i + 12 <= bytes.length) {
    const length = view.getUint32(i);
    const type = ascii(bytes, i + 4, 4);
    const end = i + 12 + length;
    if (!/^[A-Za-z]{4}$/.test(type) || end > bytes.length) throw new ImageRejected("corrupt");
    if (first && type !== "IHDR") throw new ImageRejected("corrupt");
    first = false;
    if (PNG_ANIMATION.has(type)) throw new ImageRejected("animated");
    if (type === "IHDR") {
      if (length !== 13) throw new ImageRejected("corrupt");
      width = view.getUint32(i + 8);
      height = view.getUint32(i + 12);
    }
    if (PNG_KEEP.has(type)) parts.push(bytes.subarray(i, end));
    i = end;
    if (type === "IEND") {
      ended = true;
      break;
    }
  }

  if (!ended || !width || !height) throw new ImageRejected("corrupt");
  return { bytes: concat(parts), width, height };
}

/* ----------------------------------------------------------------- WebP */

const WEBP_KEEP = new Set(["VP8 ", "VP8L", "VP8X", "ALPH"]);
const VP8X_ANIMATION = 0x02;
const VP8X_METADATA = 0x04 | 0x08 | 0x20; // XMP, EXIF, ICC

function sanitizeWebp(bytes: Uint8Array): { bytes: Uint8Array; width: number; height: number } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const riffEnd = Math.min(bytes.length, 8 + view.getUint32(4, true));
  const chunks: Uint8Array[] = [];
  let width = 0;
  let height = 0;
  let hasImage = false;
  let i = 12;

  while (i + 8 <= riffEnd) {
    const fourcc = ascii(bytes, i, 4);
    const size = view.getUint32(i + 4, true);
    const dataStart = i + 8;
    const dataEnd = dataStart + size;
    const next = dataEnd + (size % 2);
    if (dataEnd > riffEnd) throw new ImageRejected("corrupt");

    if (fourcc === "ANIM" || fourcc === "ANMF") throw new ImageRejected("animated");
    if (fourcc === "VP8X") {
      if (size < 10) throw new ImageRejected("corrupt");
      if (bytes[dataStart]! & VP8X_ANIMATION) throw new ImageRejected("animated");
      const chunk = bytes.slice(i, Math.min(next, bytes.length));
      chunk[8] = chunk[8]! & ~VP8X_METADATA;
      chunks.push(chunk);
      width = 1 + (bytes[dataStart + 4]! | (bytes[dataStart + 5]! << 8) | (bytes[dataStart + 6]! << 16));
      height = 1 + (bytes[dataStart + 7]! | (bytes[dataStart + 8]! << 8) | (bytes[dataStart + 9]! << 16));
    } else if (WEBP_KEEP.has(fourcc)) {
      if (fourcc === "VP8 ") {
        if (size < 10 || bytes[dataStart + 3] !== 0x9d || bytes[dataStart + 4] !== 0x01 || bytes[dataStart + 5] !== 0x2a) {
          throw new ImageRejected("corrupt");
        }
        width ||= view.getUint16(dataStart + 6, true) & 0x3fff;
        height ||= view.getUint16(dataStart + 8, true) & 0x3fff;
        hasImage = true;
      }
      if (fourcc === "VP8L") {
        if (size < 5 || bytes[dataStart] !== 0x2f) throw new ImageRejected("corrupt");
        const [b1, b2, b3, b4] = [bytes[dataStart + 1]!, bytes[dataStart + 2]!, bytes[dataStart + 3]!, bytes[dataStart + 4]!];
        width ||= 1 + (((b2 & 0x3f) << 8) | b1);
        height ||= 1 + (((b4 & 0x0f) << 10) | (b3 << 2) | ((b2 & 0xc0) >> 6));
        hasImage = true;
      }
      chunks.push(bytes.subarray(i, Math.min(next, bytes.length)));
    }
    i = next;
  }

  if (!hasImage || !width || !height) throw new ImageRejected("corrupt");
  const body = concat(chunks);
  const header = new Uint8Array(12);
  header.set([0x52, 0x49, 0x46, 0x46], 0);
  new DataView(header.buffer).setUint32(4, 4 + body.length, true);
  header.set([0x57, 0x45, 0x42, 0x50], 8);
  return { bytes: concat([header, body]), width, height };
}

/* ----------------------------------------------------------------- entry point */

export function sanitizeImage(input: Uint8Array, limits: ImageLimits = defaultImageLimits): SanitizedImage {
  if (input.length === 0) throw new ImageRejected("corrupt");
  if (input.length > limits.maxBytes) throw new ImageRejected("too_large");
  const kind = detectImageKind(input);
  if (!kind) throw new ImageRejected("unsupported_type");

  let result: { bytes: Uint8Array; width: number; height: number };
  try {
    result = kind === "jpeg" ? sanitizeJpeg(input) : kind === "png" ? sanitizePng(input) : sanitizeWebp(input);
  } catch (error) {
    if (error instanceof ImageRejected) throw error;
    throw new ImageRejected("corrupt");
  }
  checkDimensions(result.width, result.height, limits);
  return { kind, ...meta[kind], ...result };
}
