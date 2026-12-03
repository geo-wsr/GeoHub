import { useMemo, useRef, useState, type PointerEvent } from "react";
import { feature } from "topojson-client";
import landTopology from "world-atlas/land-110m.json";
import { useElementSize } from "../hooks/useElementSize";
import {
  HEIGHT_LEVELS_M,
  PRESSURE_LEVELS_HPA,
  bilinearValue,
  contourSegments,
  createEqualEarthProjection,
  displayGrid,
  jetColor,
  surfaceWindColor,
  windArrowVector,
} from "./model";
import type {
  AtmosphereSnapshot,
  CirculationMode,
  MapProbe,
  ProjectedPoint,
  ScalarGrid,
} from "./types";

interface CirculationMapProps {
  snapshot: AtmosphereSnapshot;
  mode: Exclude<CirculationMode, "circulation">;
  jetThreshold: number;
  selectedLatitude: number | null;
  onSelectedLatitude: (latitude: number) => void;
  onProbeChange: (probe: MapProbe | null) => void;
}

type LonLat = [number, number];
type PolygonGeometry = {
  type: "Polygon";
  coordinates: LonLat[][];
};
type MultiPolygonGeometry = {
  type: "MultiPolygon";
  coordinates: LonLat[][][];
};
type LandGeometry = PolygonGeometry | MultiPolygonGeometry;

const topology = landTopology as unknown as Parameters<typeof feature>[0];
const landFeature = feature(
  topology,
  (landTopology as unknown as { objects: { land: unknown } }).objects
    .land as never,
);
const landFeatures: Array<{ geometry: LandGeometry }> =
  "features" in landFeature
    ? (landFeature.features as Array<{ geometry: LandGeometry }>)
    : [{ geometry: landFeature.geometry as LandGeometry }];

function ringPath(
  ring: LonLat[],
  project: (longitude: number, latitude: number) => ProjectedPoint,
): string {
  return ring
    .map(([longitude, latitude], index) => {
      const point = project(longitude, latitude);
      return `${index === 0 ? "M" : "L"}${point.x.toFixed(2)},${point.y.toFixed(2)}`;
    })
    .join("")
    .concat("Z");
}

function geometryPath(
  geometry: LandGeometry,
  project: (longitude: number, latitude: number) => ProjectedPoint,
): string {
  if (geometry.type === "Polygon") {
    return geometry.coordinates
      .map((ring) => ringPath(ring, project))
      .join("");
  }
  return geometry.coordinates
    .flatMap((polygon) => polygon.map((ring) => ringPath(ring, project)))
    .join("");
}

function linePath(
  coordinates: LonLat[],
  project: (longitude: number, latitude: number) => ProjectedPoint,
): string {
  return coordinates
    .map(([longitude, latitude], index) => {
      const point = project(longitude, latitude);
      return `${index === 0 ? "M" : "L"}${point.x.toFixed(2)},${point.y.toFixed(2)}`;
    })
    .join("");
}

function nearestPoint(
  event: PointerEvent<SVGSVGElement>,
  width: number,
  height: number,
  latitudes: number[],
  longitudes: number[],
  project: (longitude: number, latitude: number) => ProjectedPoint,
): { latitude: number; longitude: number; x: number; y: number } | null {
  const rect = event.currentTarget.getBoundingClientRect();
  const x = ((event.clientX - rect.left) / rect.width) * width;
  const y = ((event.clientY - rect.top) / rect.height) * height;
  let best:
    | { latitude: number; longitude: number; x: number; y: number }
    | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const latitude of latitudes) {
    for (const longitude of longitudes) {
      const point = project(longitude, latitude);
      const distance = (point.x - x) ** 2 + (point.y - y) ** 2;
      if (distance < bestDistance) {
        bestDistance = distance;
        best = { latitude, longitude, x: point.x, y: point.y };
      }
    }
  }
  return bestDistance <= 24 ** 2 ? best : null;
}

function gridValue(
  values: ScalarGrid,
  latitudes: number[],
  longitudes: number[],
  latitude: number,
  longitude: number,
): number | null {
  return bilinearValue(values, latitudes, longitudes, latitude, longitude);
}

export function CirculationMap({
  snapshot,
  mode,
  jetThreshold,
  selectedLatitude,
  onSelectedLatitude,
  onProbeChange,
}: CirculationMapProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const size = useElementSize(wrapperRef, { width: 940, height: 500 });
  const [hover, setHover] = useState<MapProbe | null>(null);
  const grid = snapshot.grid;
  const project = useMemo(
    () => createEqualEarthProjection(size.width, size.height, 22),
    [size.height, size.width],
  );
  const coastline = useMemo(
    () =>
      landFeatures
        .map((land) => geometryPath(land.geometry, project))
        .join(""),
    [project],
  );
  const gridLines = useMemo(() => {
    const lines: Array<{ d: string; major: boolean }> = [];
    for (const latitude of [-60, -30, 0, 30, 60]) {
      lines.push({
        d: linePath(
          Array.from({ length: 73 }, (_, index) => [-180 + index * 5, latitude]),
          project,
        ),
        major: latitude === 0,
      });
    }
    for (const longitude of [-120, -60, 0, 60, 120]) {
      lines.push({
        d: linePath(
          Array.from({ length: 37 }, (_, index) => [
            longitude,
            -90 + index * 5,
          ]),
          project,
        ),
        major: longitude === 0,
      });
    }
    return lines;
  }, [project]);

  const field = mode === "jet" ? grid.jetWindSpeed : grid.surfaceWindSpeed;
  const interpolated = useMemo(
    () => displayGrid(field, grid.latitudes, grid.longitudes, 4),
    [field, grid.latitudes, grid.longitudes],
  );
  const pressureGrid = useMemo(
    () =>
      displayGrid(
        grid.meanSeaLevelPressure,
        grid.latitudes,
        grid.longitudes,
        4,
      ),
    [grid.latitudes, grid.longitudes, grid.meanSeaLevelPressure],
  );
  const heightGrid = useMemo(
    () =>
      displayGrid(
        grid.height500,
        grid.latitudes,
        grid.longitudes,
        4,
      ),
    [grid.height500, grid.latitudes, grid.longitudes],
  );

  const pressureContours = useMemo(
    () =>
      PRESSURE_LEVELS_HPA.map((level) => ({
        level,
        path: contourSegments(
          pressureGrid.values,
          pressureGrid.latitudes,
          pressureGrid.longitudes,
          level,
          project,
        ),
      })),
    [pressureGrid, project],
  );
  const heightContours = useMemo(
    () =>
      HEIGHT_LEVELS_M.map((level) => ({
        level,
        path: contourSegments(
          heightGrid.values,
          heightGrid.latitudes,
          heightGrid.longitudes,
          level,
          project,
        ),
      })),
    [heightGrid, project],
  );

  const cells = useMemo(() => {
    const output: Array<{
      key: string;
      d: string;
      color: string;
      opacity: number;
    }> = [];
    const { latitudes, longitudes, values } = interpolated;
    const columns = longitudes.length;
    for (let row = 0; row < latitudes.length - 1; row += 1) {
      for (let column = 0; column < columns - 1; column += 1) {
        const valuesAtCorners = [
          values[row * columns + column],
          values[row * columns + column + 1],
          values[(row + 1) * columns + column + 1],
          values[(row + 1) * columns + column],
        ];
        const valid = valuesAtCorners.filter(
          (value): value is number => value !== null,
        );
        if (!valid.length) continue;
        const value = valid.reduce((sum, item) => sum + item, 0) / valid.length;
        const corners = [
          project(longitudes[column], latitudes[row]),
          project(longitudes[column + 1], latitudes[row]),
          project(longitudes[column + 1], latitudes[row + 1]),
          project(longitudes[column], latitudes[row + 1]),
        ];
        output.push({
          key: `${row}-${column}`,
          d:
            `M${corners[0].x.toFixed(2)},${corners[0].y.toFixed(2)}` +
            `L${corners[1].x.toFixed(2)},${corners[1].y.toFixed(2)}` +
            `L${corners[2].x.toFixed(2)},${corners[2].y.toFixed(2)}` +
            `L${corners[3].x.toFixed(2)},${corners[3].y.toFixed(2)}Z`,
          color:
            mode === "jet"
              ? jetColor(value)
              : surfaceWindColor(value),
          opacity:
            mode === "jet"
              ? value >= jetThreshold
                ? 0.82
                : 0.09
              : 0.34,
        });
      }
    }
    return output;
  }, [interpolated, jetThreshold, mode, project]);

  const arrows = useMemo(() => {
    const result: Array<{
      key: string;
      d: string;
      color: string;
      opacity: number;
    }> = [];
    const speeds =
      mode === "jet" ? grid.jetWindSpeed : grid.surfaceWindSpeed;
    const directions =
      mode === "jet" ? grid.jetWindDirection : grid.surfaceWindDirection;
    const latStep = mode === "jet" ? 2 : 1;
    const lonStep = mode === "jet" ? 3 : 2;
    for (let row = 0; row < grid.latitudes.length; row += latStep) {
      for (let column = 0; column < grid.longitudes.length; column += lonStep) {
        const index = row * grid.longitudes.length + column;
        const speed = speeds[index];
        const direction = directions[index];
        const latitude = grid.latitudes[row];
        const longitude = grid.longitudes[column];
        const vector = windArrowVector(
          longitude,
          latitude,
          speed,
          direction,
          project,
        );
        if (!vector) continue;
        const origin = project(longitude, latitude);
        const length =
          mode === "jet"
            ? 17
            : Math.max(9, Math.min(16, 7 + (speed ?? 0) * 0.26));
        const tip = {
          x: origin.x + vector.dx * length,
          y: origin.y + vector.dy * length,
        };
        const normal = { x: -vector.dy, y: vector.dx };
        const head = 3.8;
        result.push({
          key: `${row}-${column}`,
          d:
            `M${origin.x.toFixed(2)},${origin.y.toFixed(2)}` +
            `L${tip.x.toFixed(2)},${tip.y.toFixed(2)}` +
            `M${(tip.x - vector.dx * head + normal.x * head * 0.56).toFixed(2)},` +
            `${(tip.y - vector.dy * head + normal.y * head * 0.56).toFixed(2)}` +
            `L${tip.x.toFixed(2)},${tip.y.toFixed(2)}` +
            `L${(tip.x - vector.dx * head - normal.x * head * 0.56).toFixed(2)},` +
            `${(tip.y - vector.dy * head - normal.y * head * 0.56).toFixed(2)}`,
          color:
            mode === "jet"
              ? speed !== null && speed >= jetThreshold
                ? "var(--cir-ink)"
                : "var(--cir-muted)"
              : "var(--cir-ink)",
          opacity: mode === "jet" ? 0.82 : 0.8,
        });
      }
    }
    return result;
  }, [
    grid.jetWindDirection,
    grid.jetWindSpeed,
    grid.latitudes,
    grid.longitudes,
    grid.surfaceWindDirection,
    grid.surfaceWindSpeed,
    jetThreshold,
    mode,
    project,
  ]);

  const selectedParallel = useMemo(() => {
    if (selectedLatitude === null) return "";
    return linePath(
      Array.from({ length: 73 }, (_, index) => [
        -180 + index * 5,
        selectedLatitude,
      ]),
      project,
    );
  }, [project, selectedLatitude]);

  const pressureCenters = useMemo(() => {
    const rows = grid.latitudes.length;
    const columns = grid.longitudes.length;
    const highs: Array<{ latitude: number; longitude: number; value: number }> = [];
    const lows: Array<{ latitude: number; longitude: number; value: number }> = [];
    for (let row = 1; row < rows - 1; row += 1) {
      for (let column = 1; column < columns - 1; column += 1) {
        const index = row * columns + column;
        const value = grid.meanSeaLevelPressure[index];
        if (value === null) continue;
        let neighborMin = Number.POSITIVE_INFINITY;
        let neighborMax = Number.NEGATIVE_INFINITY;
        for (let rowOffset = -1; rowOffset <= 1; rowOffset += 1) {
          for (let columnOffset = -1; columnOffset <= 1; columnOffset += 1) {
            if (rowOffset === 0 && columnOffset === 0) continue;
            const neighbor =
              grid.meanSeaLevelPressure[
                (row + rowOffset) * columns + column + columnOffset
              ];
            if (neighbor === null) continue;
            neighborMin = Math.min(neighborMin, neighbor);
            neighborMax = Math.max(neighborMax, neighbor);
          }
        }
        if (!Number.isFinite(neighborMin) || !Number.isFinite(neighborMax)) {
          continue;
        }
        const center = {
          latitude: grid.latitudes[row],
          longitude: grid.longitudes[column],
          value,
        };
        if (value >= neighborMax + 3) highs.push(center);
        if (value <= neighborMin - 3) lows.push(center);
      }
    }
    return {
      highs: highs.sort((a, b) => b.value - a.value).slice(0, 3),
      lows: lows.sort((a, b) => a.value - b.value).slice(0, 3),
    };
  }, [
    grid.latitudes,
    grid.longitudes,
    grid.meanSeaLevelPressure,
  ]);

  function handlePointer(event: PointerEvent<SVGSVGElement>) {
    const nearest = nearestPoint(
      event,
      size.width,
      size.height,
      grid.latitudes,
      grid.longitudes,
      project,
    );
    if (!nearest) {
      setHover(null);
      onProbeChange(null);
      return;
    }
    const probe: MapProbe = {
      ...nearest,
      surfaceWindSpeed: gridValue(
        grid.surfaceWindSpeed,
        grid.latitudes,
        grid.longitudes,
        nearest.latitude,
        nearest.longitude,
      ),
      surfaceWindDirection: gridValue(
        grid.surfaceWindDirection,
        grid.latitudes,
        grid.longitudes,
        nearest.latitude,
        nearest.longitude,
      ),
      meanSeaLevelPressure: gridValue(
        grid.meanSeaLevelPressure,
        grid.latitudes,
        grid.longitudes,
        nearest.latitude,
        nearest.longitude,
      ),
      jetWindSpeed: gridValue(
        grid.jetWindSpeed,
        grid.latitudes,
        grid.longitudes,
        nearest.latitude,
        nearest.longitude,
      ),
      jetWindDirection: gridValue(
        grid.jetWindDirection,
        grid.latitudes,
        grid.longitudes,
        nearest.latitude,
        nearest.longitude,
      ),
      height500: gridValue(
        grid.height500,
        grid.latitudes,
        grid.longitudes,
        nearest.latitude,
        nearest.longitude,
      ),
    };
    setHover(probe);
    onProbeChange(probe);
  }

  const tooltip =
    hover &&
    (() => {
      const width = 206;
      const height = 72;
      const x = Math.min(size.width - width - 8, Math.max(8, hover.x + 14));
      const y =
        hover.y - height - 14 < 8
          ? hover.y + 14
          : hover.y - height - 14;
      return { x, y, width, height };
    })();

  return (
    <div className="cir-map-shell" ref={wrapperRef}>
      <svg
        aria-label={
          mode === "jet"
            ? "全球250百帕急流风速与500百帕位势高度图"
            : "全球海平面气压与近地面风场图"
        }
        className="cir-map"
        onPointerDown={(event) => {
          handlePointer(event);
          const nearest = nearestPoint(
            event,
            size.width,
            size.height,
            grid.latitudes,
            grid.longitudes,
            project,
          );
          if (nearest) onSelectedLatitude(nearest.latitude);
        }}
        onPointerLeave={() => {
          setHover(null);
          onProbeChange(null);
        }}
        onPointerMove={handlePointer}
        role="img"
        viewBox={`0 0 ${size.width} ${size.height}`}
      >
        <title>{mode === "jet" ? "全球高空急流" : "全球地面风与气压"}</title>
        <desc>
          使用等面积 Equal Earth 投影显示 GFS 全球场。悬停可查看经纬度、风速、气压与位势高度。
        </desc>
        <defs>
          <clipPath id="cir-map-clip">
            <rect height={size.height} rx="17" width={size.width} />
          </clipPath>
          <radialGradient id="cir-ocean-wash" cx="50%" cy="45%" r="68%">
            <stop offset="0%" stopColor="var(--cir-ocean-strong)" />
            <stop offset="100%" stopColor="var(--cir-ocean)" />
          </radialGradient>
        </defs>
        <rect
          fill="url(#cir-ocean-wash)"
          height={size.height}
          rx="17"
          width={size.width}
        />
        <g clipPath="url(#cir-map-clip)">
          <g className="cir-map-cells">
            {cells.map((cell) => (
              <path
                d={cell.d}
                fill={cell.color}
                key={cell.key}
                opacity={cell.opacity}
                shapeRendering="geometricPrecision"
              />
            ))}
          </g>
          <g className="cir-map-grid">
            {gridLines.map((line, index) => (
              <path
                d={line.d}
                key={`grid-${index}`}
                opacity={line.major ? 0.3 : 0.12}
              />
            ))}
          </g>
          <path
            className="cir-land"
            d={coastline}
            fill="var(--cir-land)"
            fillRule="evenodd"
            stroke="var(--cir-land-line)"
            strokeWidth="0.72"
          />
          {mode === "surface" &&
            pressureContours.map((contour) => (
              <path
                className={
                  contour.level === 996 || contour.level === 1012
                    ? "cir-isobar cir-isobar--major"
                    : "cir-isobar"
                }
                d={contour.path}
                key={contour.level}
              />
            ))}
          {mode === "jet" &&
            heightContours.map((contour) => (
              <path
                className={
                  contour.level % 400 === 0
                    ? "cir-height-line cir-height-line--major"
                    : "cir-height-line"
                }
                d={contour.path}
                key={contour.level}
              />
            ))}
          <g className="cir-wind-arrows">
            {arrows.map((arrow) => (
              <path
                d={arrow.d}
                key={arrow.key}
                opacity={arrow.opacity}
                stroke={arrow.color}
              />
            ))}
          </g>
          {mode === "surface" && (
            <g className="cir-pressure-centers" pointerEvents="none">
              {pressureCenters.highs.map((center) => {
                const point = project(center.longitude, center.latitude);
                return (
                  <g
                    key={`high-${center.latitude}-${center.longitude}`}
                    transform={`translate(${point.x} ${point.y})`}
                  >
                    <circle r="9" />
                    <text textAnchor="middle" y="3.3">H</text>
                  </g>
                );
              })}
              {pressureCenters.lows.map((center) => {
                const point = project(center.longitude, center.latitude);
                return (
                  <g
                    key={`low-${center.latitude}-${center.longitude}`}
                    transform={`translate(${point.x} ${point.y})`}
                  >
                    <circle className="is-low" r="9" />
                    <text className="is-low" textAnchor="middle" y="3.3">L</text>
                  </g>
                );
              })}
            </g>
          )}
          {selectedParallel && (
            <path
              className="cir-selected-latitude"
              d={selectedParallel}
            />
          )}
          {hover && (
            <g className="cir-map-crosshair" pointerEvents="none">
              <line
                x1={hover.x}
                x2={hover.x}
                y1="12"
                y2={size.height - 12}
              />
              <line
                x1="12"
                x2={size.width - 12}
                y1={hover.y}
                y2={hover.y}
              />
              <circle cx={hover.x} cy={hover.y} r="8" />
              <circle cx={hover.x} cy={hover.y} r="2.5" />
            </g>
          )}
          {hover && tooltip && (
            <g
              className="cir-map-tooltip"
              pointerEvents="none"
              transform={`translate(${tooltip.x} ${tooltip.y})`}
            >
              <rect
                height={tooltip.height}
                rx="10"
                width={tooltip.width}
              />
              <text className="cir-tooltip-title" x="12" y="19">
                {Math.abs(hover.latitude).toFixed(0)}°
                {hover.latitude >= 0 ? "N" : "S"} ·{" "}
                {Math.abs(hover.longitude).toFixed(0)}°
                {hover.longitude >= 0 ? "E" : "W"}
              </text>
              {mode === "surface" ? (
                <>
                  <text x="12" y="38">
                    海平面气压{" "}
                    {hover.meanSeaLevelPressure === null
                      ? "—"
                      : `${hover.meanSeaLevelPressure.toFixed(0)} hPa`}
                  </text>
                  <text x="12" y="55">
                    10 m 风速{" "}
                    {hover.surfaceWindSpeed === null
                      ? "—"
                      : `${hover.surfaceWindSpeed.toFixed(1)} m/s`}
                  </text>
                </>
              ) : (
                <>
                  <text x="12" y="38">
                    250 hPa 风速{" "}
                    {hover.jetWindSpeed === null
                      ? "—"
                      : `${hover.jetWindSpeed.toFixed(1)} m/s`}
                  </text>
                  <text x="12" y="55">
                    500 hPa 高度{" "}
                    {hover.height500 === null
                      ? "—"
                      : `${hover.height500.toFixed(0)} m`}
                  </text>
                </>
              )}
            </g>
          )}
        </g>
        <rect
          className="cir-map-border"
          height={size.height}
          rx="17"
          width={size.width}
        />
      </svg>
      <span className="cir-map-projection">EQUAL EARTH · 等面积投影</span>
    </div>
  );
}
