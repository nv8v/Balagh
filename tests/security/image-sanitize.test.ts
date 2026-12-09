import { describe, expect, it } from "vitest";
import { ImageRejected, detectImageKind, sanitizeImage } from "../../supabase/functions/_shared/image-sanitize";

const text = (value: string) => new TextEncoder().encode(value);
const bytes = (...parts: Array<number[] | Uint8Array>) => {
  const arrays = parts.map((part) => (part instanceof Uint8Array ? part : Uint8Array.from(part)));
  const out = new Uint8Array(arrays.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of arrays) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
};
const contains = (haystack: Uint8Array, needle: string) => Buffer.from(haystack).includes(Buffer.from(needle, "latin1"));
const u16 = (value: number) => [(value >> 8) & 0xff, value & 0xff];
const u32 = (value: number) => [(value >>> 24) & 0xff, (value >>> 16) & 0xff, (value >>> 8) & 0xff, value & 0xff];
const le16 = (value: number) => [value & 0xff, (value >> 8) & 0xff];
const le24 = (value: number) => [value & 0xff, (value >> 8) & 0xff, (value >> 16) & 0xff];
const le32 = (value: number) => [value & 0xff, (value >> 8) & 0xff, (value >> 16) & 0xff, (value >>> 24) & 0xff];

function segment(marker: number, payload: Uint8Array | number[]) {
  const data = payload instanceof Uint8Array ? payload : Uint8Array.from(payload);
  return bytes([0xff, marker, ...u16(data.length + 2)], data);
}

function jpeg({ width = 20, height = 10, trailer = "" } = {}) {
  return bytes(
    [0xff, 0xd8],
    segment(0xe0, bytes(text("JFIF\0"), [1, 1, 0, 0, 1, 0, 1, 0, 0])),
    segment(0xe1, bytes(text("Exif\0\0"), text("GPSLatitude=33.58;GPSLongitude=-7.62"))),
    segment(0xe1, text("http://ns.adobe.com/xap/1.0/\0<x:xmpmeta>secret</x:xmpmeta>")),
    segment(0xed, text("Photoshop 3.0\0IPTC author")),
    segment(0xee, text("Adobe\0keep")),
    segment(0xfe, text("comment: taken at home")),
    segment(0xdb, new Array(65).fill(1)),
    segment(0xc0, [8, ...u16(height), ...u16(width), 1, 1, 0x11, 0]),
    segment(0xc4, new Array(20).fill(0)),
    segment(0xda, [1, 1, 0, 0, 0x3f, 0]),
    [0x12, 0x34, 0xff, 0x00, 0x56, 0xff, 0xd0, 0x78],
    [0xff, 0xd9],
    text(trailer),
  );
}

function pngChunk(type: string, data: Uint8Array | number[]) {
  const payload = data instanceof Uint8Array ? data : Uint8Array.from(data);
  return bytes(u32(payload.length), text(type), payload, [0, 0, 0, 0]);
}

function png(extra: Uint8Array[] = [], { width = 3, height = 2 } = {}) {
  return bytes(
    [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
    pngChunk("IHDR", [...u32(width), ...u32(height), 8, 2, 0, 0, 0]),
    ...extra,
    pngChunk("IDAT", [1, 2, 3]),
    pngChunk("IEND", []),
  );
}

function riffChunk(fourcc: string, data: number[] | Uint8Array) {
  const payload = data instanceof Uint8Array ? data : Uint8Array.from(data);
  return bytes(text(fourcc), le32(payload.length), payload, payload.length % 2 ? [0] : []);
}

function webp(chunks: Uint8Array[]) {
  const body = bytes(text("WEBP"), ...chunks);
  return bytes(text("RIFF"), le32(body.length), body);
}

const vp8 = (width: number, height: number) => riffChunk("VP8 ", [0, 0, 0, 0x9d, 0x01, 0x2a, ...le16(width), ...le16(height), 0, 0]);
const vp8x = (flags: number, width: number, height: number) => riffChunk("VP8X", [flags, 0, 0, 0, ...le24(width - 1), ...le24(height - 1)]);

const rejection = (run: () => unknown) => {
  try {
    run();
  } catch (error) {
    return error instanceof ImageRejected ? error.code : "other";
  }
  return null;
};

describe("photo sanitiser", () => {
  it("detects the type from the signature, not the file name or MIME type", () => {
    expect(detectImageKind(jpeg())).toBe("jpeg");
    expect(detectImageKind(png())).toBe("png");
    expect(detectImageKind(webp([vp8(4, 4)]))).toBe("webp");
    expect(detectImageKind(text("GIF89a...."))).toBeNull();
    expect(detectImageKind(text("<?php system($_GET['c']); ?>"))).toBeNull();
    expect(detectImageKind(text("<svg onload=alert(1)>"))).toBeNull();
  });

  it("strips EXIF/GPS, XMP, IPTC and comments from JPEG and drops trailing payloads", () => {
    const result = sanitizeImage(jpeg({ trailer: "<?php echo 'polyglot'; ?>" }));
    expect(result).toMatchObject({ kind: "jpeg", mime: "image/jpeg", extension: "jpg", width: 20, height: 10 });
    for (const secret of ["Exif", "GPSLatitude", "xmpmeta", "IPTC", "taken at home", "JFIF", "php"]) expect(contains(result.bytes, secret), secret).toBe(false);
    expect(contains(result.bytes, "Adobe")).toBe(true);
    expect([...result.bytes.slice(0, 2)]).toEqual([0xff, 0xd8]);
    expect([...result.bytes.slice(-2)]).toEqual([0xff, 0xd9]);
    expect(contains(result.bytes, "\x12\x34\xff\x00\x56\xff\xd0\x78")).toBe(true);
  });

  it("keeps only rendering chunks in PNG and refuses animation", () => {
    const result = sanitizeImage(png([pngChunk("tEXt", text("Author\0Someone")), pngChunk("eXIf", text("MM\0*GPS")), pngChunk("iTXt", text("XML:com.adobe.xmp"))]));
    expect(result).toMatchObject({ kind: "png", width: 3, height: 2 });
    for (const secret of ["tEXt", "eXIf", "iTXt", "Someone", "GPS"]) expect(contains(result.bytes, secret), secret).toBe(false);
    expect(contains(result.bytes, "IEND")).toBe(true);
    expect(rejection(() => sanitizeImage(png([pngChunk("acTL", [0, 0, 0, 2, 0, 0, 0, 0])])))).toBe("animated");
    expect(rejection(() => sanitizeImage(bytes(png(), text("<?php ?>"))))).toBeNull();
    expect(contains(sanitizeImage(bytes(png(), text("<?php ?>"))).bytes, "php")).toBe(false);
  });

  it("removes EXIF, XMP and ICC from WebP and clears the matching flags", () => {
    const input = webp([vp8x(0x04 | 0x08 | 0x20, 640, 480), riffChunk("ICCP", text("profile")), vp8(640, 480), riffChunk("EXIF", text("GPS 33.58")), riffChunk("XMP ", text("<x:xmpmeta/>"))]);
    const result = sanitizeImage(input);
    expect(result).toMatchObject({ kind: "webp", width: 640, height: 480 });
    for (const secret of ["EXIF", "XMP ", "ICCP", "GPS", "xmpmeta", "profile"]) expect(contains(result.bytes, secret), secret).toBe(false);
    expect(result.bytes[20]! & (0x04 | 0x08 | 0x20)).toBe(0);
    const riffSize = new DataView(result.bytes.buffer, result.bytes.byteOffset).getUint32(4, true);
    expect(riffSize).toBe(result.bytes.length - 8);
    expect(rejection(() => sanitizeImage(webp([vp8x(0x02, 10, 10), vp8(10, 10)])))).toBe("animated");
    expect(rejection(() => sanitizeImage(webp([vp8(10, 10), riffChunk("ANIM", [0, 0, 0, 0, 0, 0])])))).toBe("animated");
  });

  it("enforces size and dimension limits", () => {
    expect(rejection(() => sanitizeImage(new Uint8Array(5 * 1024 * 1024 + 1)))).toBe("too_large");
    expect(rejection(() => sanitizeImage(jpeg({ width: 12000, height: 10 })))).toBe("dimensions");
    expect(rejection(() => sanitizeImage(png([], { width: 9000, height: 9000 })))).toBe("dimensions");
    expect(rejection(() => sanitizeImage(jpeg({ width: 0, height: 10 })))).toBe("corrupt");
  });

  it("rejects unknown, truncated and malformed files", () => {
    expect(rejection(() => sanitizeImage(text("GIF89a......")))).toBe("unsupported_type");
    expect(rejection(() => sanitizeImage(new Uint8Array()))).toBe("corrupt");
    expect(rejection(() => sanitizeImage(jpeg().slice(0, 30)))).toBe("corrupt");
    expect(rejection(() => sanitizeImage(png().slice(0, 40)))).toBe("corrupt");
    expect(rejection(() => sanitizeImage(bytes([0xff, 0xd8, 0xff, 0xd9])))).toBe("corrupt");
    expect(rejection(() => sanitizeImage(webp([riffChunk("EXIF", text("x"))])))).toBe("corrupt");
  });
});
