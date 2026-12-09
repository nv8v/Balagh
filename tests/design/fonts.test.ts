import { describe, expect, it } from "vitest";
import { checkFonts, covers } from "../../scripts/check-fonts";

const face = (family: string, range: string, file: string) =>
  `@font-face{font-family:${family};font-display:swap;src:url(/assets/${file})format("woff2");unicode-range:${range}}`;
const complete = [
  face("IBM Plex Sans Variable", "U+??,U+131", "plex-latin.woff2"),
  face('"IBM Plex Sans Arabic"', "U+600-6FF", "plex-arabic.woff2"),
  face("Noto Sans Tifinagh", "U+2D30-2D7F", "tifinagh.woff2"),
].join("");

describe("production font check", () => {
  it("reads single points, ranges and minified wildcards", () => {
    expect(covers("U+??", 0x65)).toBe(true);
    expect(covers("U+6??", 0x628)).toBe(true);
    expect(covers("U+2D30-2D7F", 0x2d30)).toBe(true);
    expect(covers("U+131,U+2D30-2D7F", 0x628)).toBe(false);
  });

  it("passes when every script has a bundled face", () => {
    expect(checkFonts(complete, () => true)).toEqual([]);
  });

  it("fails when the Tifinagh face is missing or its file was not emitted", () => {
    expect(checkFonts(complete.replace("Noto Sans Tifinagh", "Other"), () => true)).toEqual([
      'Tifinagh: no @font-face for "Noto Sans Tifinagh" covers U+2D30',
    ]);
    expect(checkFonts(complete, (file) => file !== "tifinagh.woff2")).toEqual(["Tifinagh: missing asset tifinagh.woff2"]);
  });
});
