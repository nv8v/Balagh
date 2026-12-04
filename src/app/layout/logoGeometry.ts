/** Shared geometry of the Balagh mark (64×64), used by the inline logo and the themed favicon. */
export const logoGeometry = {
  ringStart: "M28.35 7.32A21 21 0 0 0 15.91 41.5",
  ringEnd: "M35.65 7.32A21 21 0 0 1 48.09 41.5",
  mosque: "M31.4 1.5h1.2v2.3h-1.2zM29.8 7.6h4.4v6.2h-4.4zM29 15.6h6V47h-6zM28.6 30.5 14 38.6V47h15zM35.4 30.5 50 38.6V47H35z",
  dome: { cx: 32, cy: 5.6, r: 2.1 },
  openings:
    "M18.5 47v-4.5a1.75 1.75 0 0 1 3.5 0V47zM42 47v-4.5a1.75 1.75 0 0 1 3.5 0V47zM30.25 47v-5.5a1.75 1.75 0 0 1 3.5 0V47zM30.6 12.6v-1.4a.7.7 0 0 1 1.4 0v1.4zM32 12.6v-1.4a.7.7 0 0 1 1.4 0v1.4z",
  band: "M29 13.8h6v1.8h-6z",
  waveTop: "M8.5 54.5C20 45.5 38 52.5 57 43.5 45 55.5 26 50.5 8.5 54.5Z",
  waveBottom: "M17 59.5c10-5.5 23-1.5 34-5.5-8 6.5-21 4.5-34 5.5Z",
} as const;

/** Standalone SVG document of the mark, for favicons. Without `light`, the top wave is a translucent `mid`. */
export function logoSvgDocument(colors: { dark: string; mid: string; light?: string }) {
  const g = logoGeometry;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">`,
    `<defs><mask id="m"><rect width="64" height="64" fill="white"/><path d="${g.openings}" fill="black"/></mask></defs>`,
    `<path d="${g.ringStart}" fill="none" stroke="${colors.dark}" stroke-width="5"/>`,
    `<path d="${g.ringEnd}" fill="none" stroke="${colors.mid}" stroke-width="5"/>`,
    `<g fill="${colors.dark}" mask="url(#m)"><path d="${g.mosque}"/><circle cx="${g.dome.cx}" cy="${g.dome.cy}" r="${g.dome.r}"/></g>`,
    `<path d="${g.band}" fill="${colors.mid}"/>`,
    colors.light ? `<path d="${g.waveTop}" fill="${colors.light}"/>` : `<path d="${g.waveTop}" fill="${colors.mid}" fill-opacity="0.6"/>`,
    `<path d="${g.waveBottom}" fill="${colors.mid}"/>`,
    `</svg>`,
  ].join("");
}
