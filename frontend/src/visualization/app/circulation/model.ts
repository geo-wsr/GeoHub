import type {
  AtmosphereSection,
  ContourLevel,
  ProjectedPoint,
  ScalarGrid,
} from "./types";

const A1 = 1.340264;
const A2 = -0.081106;
const A3 = 0.000893;
const A4 = 0.003796;
const EQUAL_EARTH_M = Math.sqrt(3) / 2;
const RAD = Math.PI / 180;

export const JET_BINS = [0, 20, 30, 40, 50, 60, 80] as const;
export const SURFACE_WIND_BINS = [0, 5, 10, 15, 20, 25, 30] as const;
export const PRESSURE_LEVELS_HPA = [960, 972, 984, 996, 1008, 1020, 1032, 1044];
export const HEIGHT_LEVELS_M = [5000, 5200, 5400, 5600, 5800, 6000];

export function projectRaw(
  longitude: number,
  latitude: number,
): ProjectedPoint {
  const lon = longitude * RAD;
  const lat = latitude * RAD;
  const theta = Math.asin(EQUAL_EARTH_M * Math.sin(lat));
  const theta2 = theta * theta;
  const theta6 = theta2 * theta2 * theta2;
  const denominator =
    EQUAL_EARTH_M *
    (A1 + 3 * A2 * theta2 + theta6 * (7 * A3 + 9 * A4 * theta2));
  return {
    x: (lon * Math.cos(theta)) / denominator,
    y: theta * (A1 + A2 * theta2 + theta6 * (A3 + A4 * theta2)),
  };
}

export function createEqualEarthProjection(
  width: number,
  height: number,
  padding = 20,
) {
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (let latitude = -90; latitude <= 90; latitude += 5) {
    for (let longitude = -180; longitude <= 180; longitude += 5) {
      const projected = projectRaw(longitude, latitude);
      minX = Math.min(minX, projected.x);
      maxX = Math.max(maxX, projected.x);
      minY = Math.min(minY, projected.y);
      maxY = Math.max(maxY, projected.y);
    }
  }
  const scale = Math.min(
    (width - padding * 2) / (maxX - minX),
    (height - padding * 2) / (maxY - minY),
  );
  const offsetX = (width - (maxX - minX) * scale) / 2 - minX * scale;
  const offsetY = (height - (maxY - minY) * scale) / 2 - minY * scale;

  return (longitude: number, latitude: number): ProjectedPoint => {
    const raw = projectRaw(longitude, latitude);
    return {
      x: offsetX + raw.x * scale,
      y: offsetY + raw.y * scale,
    };
  };
}

export function normalizeLongitude(longitude: number): number {
  let value = ((longitude + 180) % 360 + 360) % 360 - 180;
  if (value === -180 && longitude > 0) value = 180;
  return value;
}

export function bilinearValue(
  values: ScalarGrid,
  latitudes: number[],
  longitudes: number[],
  latitude: number,
  longitude: number,
): number | null {
  if (!latitudes.length || !longitudes.length) return null;
  const lat = Math.max(latitudes[0], Math.min(latitudes.at(-1) ?? latitude, latitude));
  const lon = normalizeLongitude(longitude);
  const latFit = fitAxis(latitudes, lat);
  const lonFit = fitAxis(longitudes, lon, true);
  const samples = [
    [latFit.low, lonFit.low],
    [latFit.low, lonFit.high],
    [latFit.high, lonFit.low],
    [latFit.high, lonFit.high],
  ] as const;
  let weighted = 0;
  let weightTotal = 0;
  for (const [latIndex, lonIndex] of samples) {
    const value = values[latIndex * longitudes.length + lonIndex];
    if (value === null) continue;
    const weight =
      (latIndex === latFit.low ? 1 - latFit.fraction : latFit.fraction) *
      (lonIndex === lonFit.low ? 1 - lonFit.fraction : lonFit.fraction);
    weighted += value * weight;
    weightTotal += weight;
  }
  return weightTotal > 0 ? weighted / weightTotal : null;
}

function fitAxis(
  axis: number[],
  value: number,
  circular = false,
): { low: number; high: number; fraction: number } {
  if (axis.length === 1) return { low: 0, high: 0, fraction: 0 };
  const descending = axis[0] > axis[axis.length - 1];
  if (descending ? value >= axis[0] : value <= axis[0]) {
    return { low: 0, high: 0, fraction: 0 };
  }
  if (descending ? value <= axis[axis.length - 1] : value >= axis[axis.length - 1]) {
    const last = axis.length - 1;
    return { low: last, high: last, fraction: 0 };
  }
  for (let index = 0; index < axis.length - 1; index += 1) {
    const low = axis[index];
    const high = axis[index + 1];
    const inside = descending
      ? value <= low && value >= high
      : value >= low && value <= high;
    if (!inside) continue;
    const fraction =
      high === low ? 0 : (value - low) / (high - low);
    return { low: index, high: index + 1, fraction };
  }
  if (circular) {
    return {
      low: axis.length - 1,
      high: 0,
      fraction: 0,
    };
  }
  const last = axis.length - 1;
  return { low: last, high: last, fraction: 0 };
}

export function displayGrid(
  values: ScalarGrid,
  latitudes: number[],
  longitudes: number[],
  step = 4,
): {
  values: ScalarGrid;
  latitudes: number[];
  longitudes: number[];
} {
  const outputLatitudes = steppedAxis(latitudes[0], latitudes.at(-1) ?? 0, step);
  const outputLongitudes = steppedAxis(-180, 180, step);
  const output: ScalarGrid = [];
  for (const latitude of outputLatitudes) {
    for (const longitude of outputLongitudes) {
      output.push(
        bilinearValue(values, latitudes, longitudes, latitude, longitude),
      );
    }
  }
  return {
    values: output,
    latitudes: outputLatitudes,
    longitudes: outputLongitudes,
  };
}

function steppedAxis(start: number, end: number, step: number): number[] {
  const values: number[] = [];
  const direction = end >= start ? 1 : -1;
  const safeStep = Math.abs(step) * direction;
  for (
    let value = start;
    direction > 0 ? value <= end + 1e-9 : value >= end - 1e-9;
    value += safeStep
  ) {
    values.push(Math.round(value * 1000) / 1000);
  }
  if (values.at(-1) !== end) values.push(end);
  return values;
}

export function contourSegments(
  values: ScalarGrid,
  latitudes: number[],
  longitudes: number[],
  level: number,
  project: (longitude: number, latitude: number) => ProjectedPoint,
): string {
  const pieces: string[] = [];
  const rows = latitudes.length;
  const columns = longitudes.length;
  for (let row = 0; row < rows - 1; row += 1) {
    for (let column = 0; column < columns - 1; column += 1) {
      const points = [
        { row, column },
        { row, column: column + 1 },
        { row: row + 1, column: column + 1 },
        { row: row + 1, column },
      ] as const;
      const valuesAtCorners = points.map(
        (point) => values[point.row * columns + point.column],
      );
      if (valuesAtCorners.some((value) => value === null)) continue;
      const crossings: ProjectedPoint[] = [];
      for (let edge = 0; edge < 4; edge += 1) {
        const next = (edge + 1) % 4;
        const firstValue = valuesAtCorners[edge] as number;
        const secondValue = valuesAtCorners[next] as number;
        const first = points[edge];
        const second = points[next];
        if ((firstValue - level) * (secondValue - level) > 0) continue;
        if (firstValue === secondValue) continue;
        const fraction = (level - firstValue) / (secondValue - firstValue);
        if (fraction < 0 || fraction > 1) continue;
        const firstLon = longitudes[first.column];
        const secondLon = longitudes[second.column];
        const firstLat = latitudes[first.row];
        const secondLat = latitudes[second.row];
        const lon = firstLon + (secondLon - firstLon) * fraction;
        const lat = firstLat + (secondLat - firstLat) * fraction;
        crossings.push(project(lon, lat));
      }
      if (crossings.length === 2) {
        pieces.push(
          `M${crossings[0].x.toFixed(2)},${crossings[0].y.toFixed(2)}` +
            `L${crossings[1].x.toFixed(2)},${crossings[1].y.toFixed(2)}`,
        );
      } else if (crossings.length === 4) {
        const center =
          (valuesAtCorners.reduce((sum, value) => sum + (value ?? 0), 0) / 4);
        const pairs =
          center >= level
            ? [
                [0, 1],
                [2, 3],
              ]
            : [
                [0, 3],
                [1, 2],
              ];
        for (const [a, b] of pairs) {
          const first = crossings[a];
          const second = crossings[b];
          pieces.push(
            `M${first.x.toFixed(2)},${first.y.toFixed(2)}` +
              `L${second.x.toFixed(2)},${second.y.toFixed(2)}`,
          );
        }
      }
    }
  }
  return pieces.join("");
}

export function jetBin(speed: number | null): number {
  if (speed === null) return -1;
  for (let index = JET_BINS.length - 1; index >= 0; index -= 1) {
    if (speed >= JET_BINS[index]) return index;
  }
  return 0;
}

export function jetColor(speed: number | null): string {
  const bin = jetBin(speed);
  if (bin < 0) return "var(--cir-nodata)";
  return `var(--cir-jet-${Math.min(bin + 1, 7)})`;
}

export function surfaceWindColor(speed: number | null): string {
  if (speed === null) return "var(--cir-nodata)";
  let bin = 0;
  for (let index = SURFACE_WIND_BINS.length - 1; index >= 0; index -= 1) {
    if (speed >= SURFACE_WIND_BINS[index]) {
      bin = index;
      break;
    }
  }
  return `var(--cir-surface-${Math.min(bin + 1, 7)})`;
}

export function windComponents(
  speed: number | null,
  direction: number | null,
): { u: number | null; v: number | null } {
  if (speed === null || direction === null) return { u: null, v: null };
  const theta = direction * RAD;
  return {
    u: -speed * Math.sin(theta),
    v: -speed * Math.cos(theta),
  };
}

export function windDirectionLabel(direction: number | null): string {
  if (direction === null) return "静风 / 无数据";
  const names = [
    "北风",
    "东北风",
    "东风",
    "东南风",
    "南风",
    "西南风",
    "西风",
    "西北风",
  ];
  return names[Math.round(direction / 45) % 8];
}

export function windArrowVector(
  longitude: number,
  latitude: number,
  speed: number | null,
  direction: number | null,
  project: (lon: number, lat: number) => ProjectedPoint,
): { dx: number; dy: number; magnitude: number } | null {
  const { u, v } = windComponents(speed, direction);
  if (u === null || v === null) return null;
  const origin = project(longitude, latitude);
  const east = project(longitude + 0.35, latitude);
  const north = project(longitude, Math.min(89, latitude + 0.35));
  const eastVector = { x: east.x - origin.x, y: east.y - origin.y };
  const northVector = { x: north.x - origin.x, y: north.y - origin.y };
  const dx = u * eastVector.x + v * northVector.x;
  const dy = u * eastVector.y + v * northVector.y;
  const magnitude = Math.hypot(dx, dy);
  if (!Number.isFinite(magnitude) || magnitude < 1e-6) return null;
  return { dx: dx / magnitude, dy: dy / magnitude, magnitude: speed ?? 0 };
}

export function divergingWindColor(value: number | null, maxMagnitude = 30): string {
  if (value === null) return "var(--cir-nodata)";
  const normalized = Math.max(
    -1,
    Math.min(1, value / Math.max(1, maxMagnitude)),
  );
  if (Math.abs(normalized) < 0.08) return "var(--cir-wind-zero)";
  const scaled = Math.max(1, Math.min(4, Math.abs(normalized) * 4));
  const lower = Math.floor(scaled);
  const upper = Math.ceil(scaled);
  const mix = Math.round((scaled - lower) * 100);
  const family = normalized > 0 ? "warm" : "cool";
  if (lower === upper || mix === 0) {
    return `var(--cir-wind-${family}-${lower})`;
  }
  return (
    `color-mix(in srgb, var(--cir-wind-${family}-${upper}) ${mix}%, ` +
    `var(--cir-wind-${family}-${lower}))`
  );
}

export function interpolateSection(
  section: AtmosphereSection,
  latitudeStep = 2,
): {
  latitudes: number[];
  levels: number[];
  zonalWind: Array<number | null>;
  meridionalWind: Array<number | null>;
  streamfunction: Array<number | null>;
} {
  const latitudes = steppedAxis(
    section.latitudes[0],
    section.latitudes.at(-1) ?? 0,
    latitudeStep,
  );
  const logLevels = section.levelsHpa.map((level) => Math.log(level));
  const levels: number[] = [];
  const levelCount = 25;
  for (let index = 0; index < levelCount; index += 1) {
    const logValue =
      Math.log(section.levelsHpa[0]) +
      (Math.log(section.levelsHpa.at(-1) ?? section.levelsHpa[0]) -
        Math.log(section.levelsHpa[0])) *
        (index / (levelCount - 1));
    levels.push(Math.exp(logValue));
  }

  const interpolateMatrix = (
    matrix: Array<Array<number | null>>,
  ): Array<number | null> => {
    const output: Array<number | null> = [];
    for (const latitude of latitudes) {
      const latFit = fitAxis(section.latitudes, latitude);
      for (const level of levels) {
        const logLevel = Math.log(level);
        const levelFit = fitAxis(logLevels, logLevel);
        const candidates = [
          [latFit.low, levelFit.low],
          [latFit.low, levelFit.high],
          [latFit.high, levelFit.low],
          [latFit.high, levelFit.high],
        ] as const;
        let weighted = 0;
        let weightTotal = 0;
        for (const [latIndex, levelIndex] of candidates) {
          const value = matrix[latIndex]?.[levelIndex];
          if (value === null || value === undefined) continue;
          const weight =
            (latIndex === latFit.low
              ? 1 - latFit.fraction
              : latFit.fraction) *
            (levelIndex === levelFit.low
              ? 1 - levelFit.fraction
              : levelFit.fraction);
          weighted += value * weight;
          weightTotal += weight;
        }
        output.push(weightTotal ? weighted / weightTotal : null);
      }
    }
    return output;
  };

  return {
    latitudes,
    levels,
    zonalWind: interpolateMatrix(section.zonalWind),
    meridionalWind: interpolateMatrix(section.meridionalWind),
    streamfunction: interpolateMatrix(section.streamfunction),
  };
}

export function streamfunctionContourLevels(
  values: Array<number | null>,
): ContourLevel[] {
  const numeric = values.filter((value): value is number => value !== null);
  if (!numeric.length) return [];
  const maximum = Math.max(...numeric.map((value) => Math.abs(value)));
  if (maximum < 10) return [];
  const step = maximum > 650 ? 300 : maximum > 350 ? 200 : 100;
  const limit = Math.floor(maximum / step) * step;
  const levels: ContourLevel[] = [];
  for (let value = -limit; value <= limit; value += step) {
    if (value === 0) continue;
    levels.push({
      value,
      label: `${value > 0 ? "+" : ""}${value}`,
    });
  }
  return levels;
}

export function sectionContourSegments(
  values: Array<number | null>,
  latitudes: number[],
  levels: number[],
  contour: number,
  width: number,
  height: number,
  left: number,
  top: number,
  plotWidth: number,
  plotHeight: number,
): string {
  const columns = latitudes.length;
  const rows = levels.length;
  const minLat = latitudes[0];
  const maxLat = latitudes.at(-1) ?? minLat;
  const minLogP = Math.min(...levels.map((level) => Math.log(level)));
  const maxLogP = Math.max(...levels.map((level) => Math.log(level)));
  const xOf = (lat: number) =>
    left + ((lat - minLat) / Math.max(1, maxLat - minLat)) * plotWidth;
  const yOf = (pressure: number) =>
    top +
    ((Math.log(pressure) - minLogP) / Math.max(0.001, maxLogP - minLogP)) *
      plotHeight;
  const pieces: string[] = [];

  for (let row = 0; row < rows - 1; row += 1) {
    for (let column = 0; column < columns - 1; column += 1) {
      const corners = [
        { row, column },
        { row, column: column + 1 },
        { row: row + 1, column: column + 1 },
        { row: row + 1, column },
      ] as const;
      const valuesAtCorners = corners.map(
        (point) => values[point.row * columns + point.column],
      );
      if (valuesAtCorners.some((value) => value === null)) continue;
      const crossings: ProjectedPoint[] = [];
      for (let edge = 0; edge < 4; edge += 1) {
        const next = (edge + 1) % 4;
        const firstValue = valuesAtCorners[edge] as number;
        const secondValue = valuesAtCorners[next] as number;
        if ((firstValue - contour) * (secondValue - contour) > 0) continue;
        if (firstValue === secondValue) continue;
        const fraction = (contour - firstValue) / (secondValue - firstValue);
        if (fraction < 0 || fraction > 1) continue;
        const first = corners[edge];
        const second = corners[next];
        const lat =
          latitudes[first.column] +
          (latitudes[second.column] - latitudes[first.column]) * fraction;
        const pressure =
          levels[first.row] + (levels[second.row] - levels[first.row]) * fraction;
        crossings.push({ x: xOf(lat), y: yOf(pressure) });
      }
      if (crossings.length === 2) {
        pieces.push(
          `M${crossings[0].x.toFixed(2)},${crossings[0].y.toFixed(2)}` +
            `L${crossings[1].x.toFixed(2)},${crossings[1].y.toFixed(2)}`,
        );
      }
    }
  }
  return pieces.join("");
}

export function sectionValueAt(
  values: Array<number | null>,
  latitudes: number[],
  levels: number[],
  latitude: number,
  pressure: number,
): number | null {
  const latFit = fitAxis(latitudes, latitude);
  const logLevels = levels.map((level) => Math.log(level));
  const levelFit = fitAxis(logLevels, Math.log(pressure));
  const candidates = [
    [latFit.low, levelFit.low],
    [latFit.low, levelFit.high],
    [latFit.high, levelFit.low],
    [latFit.high, levelFit.high],
  ] as const;
  let weighted = 0;
  let weightTotal = 0;
  for (const [latIndex, levelIndex] of candidates) {
    const value = values[latIndex * levels.length + levelIndex];
    if (value === null) continue;
    const weight =
      (latIndex === latFit.low ? 1 - latFit.fraction : latFit.fraction) *
      (levelIndex === levelFit.low
        ? 1 - levelFit.fraction
        : levelFit.fraction);
    weighted += value * weight;
    weightTotal += weight;
  }
  return weightTotal ? weighted / weightTotal : null;
}

export function latitudeBandName(latitude: number): string {
  const absolute = Math.abs(latitude);
  if (absolute < 30) return "低纬 · 哈得来环流";
  if (absolute < 60) return "中纬 · 费雷尔环流";
  return "高纬 · 极地环流";
}

export function formatLatitude(latitude: number): string {
  if (Math.abs(latitude) < 0.1) return "0°";
  return `${Math.abs(latitude).toFixed(0)}°${latitude > 0 ? "N" : "S"}`;
}

export function formatLongitude(longitude: number): string {
  if (Math.abs(longitude) < 0.1) return "0°";
  return `${Math.abs(longitude).toFixed(0)}°${longitude > 0 ? "E" : "W"}`;
}

export function formatUtcTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: "UTC",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}
