import { describe, expect, it } from "vitest";
import {
  bilinearValue,
  contourSegments,
  displayGrid,
  formatLatitude,
  interpolateSection,
  jetBin,
  latitudeBandName,
  projectRaw,
  windComponents,
} from "./model";
import type { AtmosphereSection } from "./types";

describe("global circulation map model", () => {
  it("projects the equator and central meridian symmetrically", () => {
    const equator = projectRaw(0, 0);
    expect(equator.x).toBeCloseTo(0, 8);
    expect(equator.y).toBeCloseTo(0, 8);
    expect(projectRaw(0, 30).y).toBeGreaterThan(0);
    expect(projectRaw(0, -30).y).toBeLessThan(0);
  });

  it("converts meteorological wind direction to east/north components", () => {
    const northWind = windComponents(12, 0);
    expect(northWind.u).toBeCloseTo(0, 8);
    expect(northWind.v).toBeCloseTo(-12, 8);
    const westWind = windComponents(12, 270);
    expect(westWind.u).toBeCloseTo(12, 8);
    expect(westWind.v).toBeCloseTo(0, 8);
  });

  it("bilinearly interpolates a global field", () => {
    const latitudes = [-20, 0, 20];
    const longitudes = [-180, 0, 180];
    const values = [
      0, 10, 20,
      10, 20, 30,
      20, 30, 40,
    ];
    expect(bilinearValue(values, latitudes, longitudes, 0, 0)).toBeCloseTo(20, 8);
    expect(bilinearValue(values, latitudes, longitudes, 10, -90)).toBeCloseTo(20, 8);
  });

  it("creates a denser display grid without changing extent", () => {
    const latitudes = [-20, 0, 20];
    const longitudes = [-180, 0, 180];
    const values = new Array(9).fill(15);
    const result = displayGrid(values, latitudes, longitudes, 5);
    expect(result.latitudes[0]).toBe(-20);
    expect(result.latitudes.at(-1)).toBe(20);
    expect(result.longitudes[0]).toBe(-180);
    expect(result.longitudes.at(-1)).toBe(180);
  });

  it("classifies fixed jet bins and latitude circulation bands", () => {
    expect(jetBin(19)).toBe(0);
    expect(jetBin(30)).toBe(2);
    expect(jetBin(82)).toBe(6);
    expect(latitudeBandName(12)).toContain("哈得来");
    expect(latitudeBandName(-45)).toContain("费雷尔");
    expect(latitudeBandName(70)).toContain("极地");
    expect(formatLatitude(-30)).toBe("30°S");
  });
});

describe("zonal section model", () => {
  const section: AtmosphereSection = {
    latitudes: [-80, -60, -40, -20, 0, 20, 40, 60, 80],
    levelsHpa: [1000, 850, 700, 500, 400, 300, 200, 100],
    zonalWind: Array.from({ length: 9 }, () =>
      [2, 4, 6, 8, 10, 12, 14, 16],
    ),
    meridionalWind: Array.from({ length: 9 }, () =>
      [-1, -0.5, 0, 0.5, 1, 1.5, 2, 2.5],
    ),
    streamfunction: Array.from({ length: 9 }, () =>
      [-100, -50, 0, 50, 100, 150, 200, 250],
    ),
  };

  it("interpolates the section and retains the pressure ordering", () => {
    const result = interpolateSection(section, 2);
    expect(result.latitudes[0]).toBe(-80);
    expect(result.latitudes.at(-1)).toBe(80);
    expect(result.levels[0]).toBeCloseTo(1000, 5);
    expect(result.levels.at(-1)).toBeCloseTo(100, 5);
    expect(result.zonalWind.length).toBe(
      result.latitudes.length * result.levels.length,
    );
    expect(result.zonalWind.every((value) => value !== null)).toBe(true);
  });

  it("extracts contour segments from a scalar section", () => {
    const latitudes = [0, 10, 20];
    const levels = [1000, 500, 100];
    const values = [
      0, 0, 0,
      10, 10, 10,
      20, 20, 20,
    ];
    const path = contourSegments(
      values,
      latitudes,
      levels,
      5,
      (longitude, latitude) => ({ x: longitude, y: latitude }),
    );
    expect(path.length).toBeGreaterThan(0);
    expect(path).toContain("M");
  });
});
