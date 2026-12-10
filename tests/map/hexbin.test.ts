import { describe, expect, it } from "vitest";
import { circlePolygon } from "@/features/map/geometry";
import { HEX_RADIUS, hexAt, hexGrid, MAX_COLUMN_HEIGHT } from "@/features/map/hexbin";
import { clusterOptions, toFeatureCollection } from "@/features/map/report-layers";

const origin = { lat: 33.5731, lng: -7.5898 };

describe("hotspot hex grid", () => {
  it("puts nearby reports in one cell and distant ones in another", () => {
    const grid = hexGrid(
      [
        { lat: 33.5731, lng: -7.5898 },
        { lat: 33.5732, lng: -7.5897 },
        { lat: 33.5733, lng: -7.5899 },
        { lat: 33.59, lng: -7.62 },
      ],
      origin,
    );
    expect(grid.features.map((feature) => feature.properties.count).sort()).toEqual([1, 3]);
    const busiest = grid.features.find((feature) => feature.properties.count === 3)!;
    expect(busiest.properties).toEqual({ count: 3, level: 4, height: MAX_COLUMN_HEIGHT });
    expect(grid.features.find((feature) => feature.properties.count === 1)!.properties.level).toBe(1);
  });

  it("draws closed hexagons", () => {
    const [cell] = hexGrid([origin], origin).features;
    const ring = cell!.geometry.coordinates[0]!;
    expect(ring).toHaveLength(7);
    expect(ring[0]).toEqual(ring[6]);
  });

  it("rounds to the nearest hexagon centre", () => {
    expect(hexAt(0, 0)).toEqual({ q: 0, r: 0 });
    expect(hexAt(HEX_RADIUS * Math.sqrt(3), 0)).toEqual({ q: 1, r: 0 });
    expect(hexAt(HEX_RADIUS * Math.sqrt(3) * 0.4, 0)).toEqual({ q: 0, r: 0 });
    expect(hexAt(0, HEX_RADIUS * 1.5)).toEqual({ q: 0, r: 1 });
  });

  it("returns an empty grid without reports", () => {
    expect(hexGrid([], origin).features).toEqual([]);
  });
});

describe("report pins", () => {
  it("cluster with a 50 px radius and only carry the id and status", () => {
    expect(clusterOptions).toEqual({ cluster: true, clusterRadius: 50, clusterMaxZoom: 16 });
    const collection = toFeatureCollection([{ id: "a", lat: 33.5, lng: -7.6, status: "resolved", reference: "CAS-1" } as never]);
    expect(collection.features[0]).toEqual({ type: "Feature", geometry: { type: "Point", coordinates: [-7.6, 33.5] }, properties: { id: "a", status: "resolved" } });
  });
});

describe("accuracy ring", () => {
  it("is a closed polygon roughly the requested radius wide", () => {
    const ring = circlePolygon(origin, 100).geometry.coordinates[0]!;
    expect(ring[0]).toEqual(ring.at(-1));
    const north = Math.max(...ring.map(([, lat]) => lat!));
    expect((north - origin.lat) * 110_540).toBeCloseTo(100, 0);
  });
});
