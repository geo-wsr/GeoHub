import { useMemo, useRef, useState, type PointerEvent } from "react";
import { useElementSize } from "../hooks/useElementSize";
import {
  divergingWindColor,
  formatLatitude,
  interpolateSection,
  sectionContourSegments,
  sectionValueAt,
  streamfunctionContourLevels,
} from "./model";
import type { AtmosphereSection, SectionProbe } from "./types";

interface ZonalCirculationProps {
  section: AtmosphereSection;
  selectedLatitude: number | null;
  onSelectedLatitude: (latitude: number) => void;
  onProbeChange: (probe: SectionProbe | null) => void;
}

const PRESSURE_TICKS = [1000, 850, 700, 500, 300, 200, 100];
const LATITUDE_TICKS = [-60, -30, 0, 30, 60];
const CELL_BANDS = [
  { from: -90, to: -60, label: "极地环流", short: "POLAR" },
  { from: -60, to: -30, label: "费雷尔环流", short: "FERREL" },
  { from: -30, to: 0, label: "哈得来环流", short: "HADLEY" },
  { from: 0, to: 30, label: "哈得来环流", short: "HADLEY" },
  { from: 30, to: 60, label: "费雷尔环流", short: "FERREL" },
  { from: 60, to: 90, label: "极地环流", short: "POLAR" },
] as const;

export function ZonalCirculation({
  section,
  selectedLatitude,
  onSelectedLatitude,
  onProbeChange,
}: ZonalCirculationProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const size = useElementSize(wrapperRef, { width: 940, height: 520 });
  const [probe, setProbe] = useState<SectionProbe | null>(null);
  const compact = size.width < 680;
  const plot = useMemo(
    () => ({
      left: compact ? 47 : 60,
      right: compact ? 14 : 22,
      top: compact ? 48 : 54,
      bottom: 44,
    }),
    [compact],
  );
  const plotWidth = Math.max(1, size.width - plot.left - plot.right);
  const plotHeight = Math.max(1, size.height - plot.top - plot.bottom);
  const interpolated = useMemo(() => interpolateSection(section, 2), [section]);
  const columns = interpolated.latitudes.length;
  const rows = interpolated.levels.length;
  const contourLevels = useMemo(
    () => streamfunctionContourLevels(interpolated.streamfunction),
    [interpolated.streamfunction],
  );

  const xOf = (latitude: number) =>
    plot.left +
    ((latitude - interpolated.latitudes[0]) /
      Math.max(
        1,
        (interpolated.latitudes.at(-1) ?? 0) -
          interpolated.latitudes[0],
      )) *
      plotWidth;
  const yOf = (pressure: number) => {
    const topLog = Math.min(
      ...interpolated.levels.map((level) => Math.log(level)),
    );
    const bottomLog = Math.max(
      ...interpolated.levels.map((level) => Math.log(level)),
    );
    return (
      plot.top +
      ((Math.log(pressure) - topLog) / Math.max(0.001, bottomLog - topLog)) *
        plotHeight
    );
  };

  const contourPaths = useMemo(
    () =>
      contourLevels.map((contour) => ({
        ...contour,
        path: sectionContourSegments(
          interpolated.streamfunction,
          interpolated.latitudes,
          interpolated.levels,
          contour.value,
          size.width,
          size.height,
          plot.left,
          plot.top,
          plotWidth,
          plotHeight,
        ),
      })),
    [
      contourLevels,
      interpolated.latitudes,
      interpolated.levels,
      interpolated.streamfunction,
      plot.left,
      plot.top,
      plotHeight,
      plotWidth,
      size.height,
      size.width,
    ],
  );

  const cells = useMemo(() => {
    const output: Array<{
      key: string;
      d: string;
      fill: string;
    }> = [];
    for (let row = 0; row < rows - 1; row += 1) {
      for (let column = 0; column < columns - 1; column += 1) {
        const values = [
          interpolated.zonalWind[row * columns + column],
          interpolated.zonalWind[row * columns + column + 1],
          interpolated.zonalWind[(row + 1) * columns + column + 1],
          interpolated.zonalWind[(row + 1) * columns + column],
        ].filter((value): value is number => value !== null);
        if (!values.length) continue;
        const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
        const x0 = xOf(interpolated.latitudes[column]);
        const x1 = xOf(interpolated.latitudes[column + 1]);
        const y0 = yOf(interpolated.levels[row]);
        const y1 = yOf(interpolated.levels[row + 1]);
        output.push({
          key: `${row}-${column}`,
          d: `M${x0.toFixed(2)},${y0.toFixed(2)}L${x1.toFixed(2)},${y0.toFixed(2)}L${x1.toFixed(2)},${y1.toFixed(2)}L${x0.toFixed(2)},${y1.toFixed(2)}Z`,
          fill: divergingWindColor(mean, 30),
        });
      }
    }
    return output;
  }, [
    columns,
    interpolated.latitudes,
    interpolated.levels,
    interpolated.zonalWind,
    plotHeight,
    plotWidth,
    rows,
  ]);

  function handlePointer(event: PointerEvent<SVGSVGElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * size.width;
    const y = ((event.clientY - rect.top) / rect.height) * size.height;
    if (
      x < plot.left ||
      x > plot.left + plotWidth ||
      y < plot.top ||
      y > plot.top + plotHeight
    ) {
      setProbe(null);
      onProbeChange(null);
      return;
    }
    const minLat = interpolated.latitudes[0];
    const maxLat = interpolated.latitudes.at(-1) ?? minLat;
    const latitude = minLat + ((x - plot.left) / plotWidth) * (maxLat - minLat);
    const topLog = Math.min(
      ...interpolated.levels.map((level) => Math.log(level)),
    );
    const bottomLog = Math.max(
      ...interpolated.levels.map((level) => Math.log(level)),
    );
    const pressure = Math.exp(
      topLog + ((y - plot.top) / plotHeight) * (bottomLog - topLog),
    );
    const nextProbe: SectionProbe = {
      latitude,
      levelHpa: pressure,
      zonalWind: sectionValueAt(
        interpolated.zonalWind,
        interpolated.latitudes,
        interpolated.levels,
        latitude,
        pressure,
      ),
      meridionalWind: sectionValueAt(
        interpolated.meridionalWind,
        interpolated.latitudes,
        interpolated.levels,
        latitude,
        pressure,
      ),
      streamfunction: sectionValueAt(
        interpolated.streamfunction,
        interpolated.latitudes,
        interpolated.levels,
        latitude,
        pressure,
      ),
    };
    setProbe(nextProbe);
    onProbeChange(nextProbe);
  }

  const hoverX = probe ? xOf(probe.latitude) : null;
  const hoverY = probe ? yOf(probe.levelHpa) : null;
  const selectedX = selectedLatitude === null ? null : xOf(selectedLatitude);
  const tooltipWidth = 190;
  const tooltipHeight = 92;
  const tooltipX =
    hoverX === null
      ? 0
      : hoverX + tooltipWidth + 14 > size.width
        ? hoverX - tooltipWidth - 14
        : hoverX + 14;
  const tooltipY =
    hoverY === null
      ? 0
      : Math.max(plot.top + 6, hoverY - tooltipHeight - 12);

  return (
    <div className="cir-section-shell" ref={wrapperRef}>
      <svg
        aria-label="纬向平均经向环流与纬向风剖面"
        className="cir-section-chart"
        onPointerDown={(event) => {
          handlePointer(event);
          const rect = event.currentTarget.getBoundingClientRect();
          const x = ((event.clientX - rect.left) / rect.width) * size.width;
          const minLat = interpolated.latitudes[0];
          const maxLat = interpolated.latitudes.at(-1) ?? minLat;
          if (x >= plot.left && x <= plot.left + plotWidth) {
            const latitude =
              minLat + ((x - plot.left) / plotWidth) * (maxLat - minLat);
            onSelectedLatitude(Math.round(latitude));
          }
        }}
        onPointerLeave={() => {
          setProbe(null);
          onProbeChange(null);
        }}
        onPointerMove={handlePointer}
        role="img"
        viewBox={`0 0 ${size.width} ${size.height}`}
      >
        <title>全球三圈环流纬向平均剖面</title>
        <desc>
          背景颜色表示纬向平均东西风，等值线表示经向质量流函数。点击剖面可把纬度联动到世界地图。
        </desc>
        <rect
          className="cir-section-paper"
          height={size.height}
          rx="17"
          width={size.width}
        />
        <g className="cir-section-grid">
          <rect
            fill="var(--cir-section-base)"
            height={plotHeight}
            width={plotWidth}
            x={plot.left}
            y={plot.top}
          />
          {cells.map((cell) => (
            <path d={cell.d} fill={cell.fill} key={cell.key} />
          ))}
        </g>
        <g className="cir-section-bands">
          {CELL_BANDS.map((band) => {
            const start = Math.max(
              interpolated.latitudes[0],
              Math.min(interpolated.latitudes.at(-1) ?? 0, band.from),
            );
            const end = Math.max(
              interpolated.latitudes[0],
              Math.min(interpolated.latitudes.at(-1) ?? 0, band.to),
            );
            return (
              <g key={`${band.from}-${band.to}`}>
                <line
                  x1={xOf(start)}
                  x2={xOf(start)}
                  y1={plot.top}
                  y2={plot.top + plotHeight}
                />
                <line
                  x1={xOf(end)}
                  x2={xOf(end)}
                  y1={plot.top}
                  y2={plot.top + plotHeight}
                />
                <text
                  className="cir-band-label"
                  textAnchor="middle"
                  x={(xOf(start) + xOf(end)) / 2}
                  y={plot.top - 22}
                >
                  {band.short}
                </text>
              </g>
            );
          })}
        </g>
        <g className="cir-section-contours">
          {contourPaths.map((contour) => (
            <path
              className={
                Math.abs(contour.value) % 200 === 0
                  ? "cir-streamline cir-streamline--major"
                  : "cir-streamline"
              }
              d={contour.path}
              key={contour.value}
            />
          ))}
        </g>
        {selectedX !== null && (
          <line
            className="cir-section-selected"
            x1={selectedX}
            x2={selectedX}
            y1={plot.top}
            y2={plot.top + plotHeight}
          />
        )}
        <g className="cir-section-axes">
          {PRESSURE_TICKS.map((pressure) => (
            <g key={pressure}>
              <line
                x1={plot.left - 5}
                x2={plot.left}
                y1={yOf(pressure)}
                y2={yOf(pressure)}
              />
              <text
                dominantBaseline="central"
                textAnchor="end"
                x={plot.left - 10}
                y={yOf(pressure)}
              >
                {pressure}
              </text>
            </g>
          ))}
          <text
            className="cir-axis-title"
            textAnchor="middle"
            transform={`translate(13 ${plot.top + plotHeight / 2}) rotate(-90)`}
          >
            气压 / hPa
          </text>
          {LATITUDE_TICKS.map((latitude) => (
            <g key={latitude}>
              <line
                x1={xOf(latitude)}
                x2={xOf(latitude)}
                y1={plot.top + plotHeight}
                y2={plot.top + plotHeight + 5}
              />
              <text
                textAnchor="middle"
                x={xOf(latitude)}
                y={plot.top + plotHeight + 20}
              >
                {formatLatitude(latitude)}
              </text>
            </g>
          ))}
          <text
            className="cir-axis-title"
            textAnchor="middle"
            x={plot.left + plotWidth / 2}
            y={size.height - 8}
          >
            纬度 · 南极 ← → 北极
          </text>
        </g>
        {probe && hoverX !== null && hoverY !== null && (
          <g className="cir-section-tooltip" pointerEvents="none">
            <line
              x1={plot.left}
              x2={plot.left + plotWidth}
              y1={hoverY}
              y2={hoverY}
            />
            <circle cx={hoverX} cy={hoverY} r="5" />
            <g transform={`translate(${tooltipX} ${tooltipY})`}>
              <rect height={tooltipHeight} rx="10" width={tooltipWidth} />
              <text className="cir-tooltip-title" x="12" y="19">
                {formatLatitude(probe.latitude)} ·{" "}
                {probe.levelHpa.toFixed(0)} hPa
              </text>
              <text x="12" y="39">
                纬向风{" "}
                {probe.zonalWind === null
                  ? "—"
                  : `${probe.zonalWind.toFixed(1)} m/s`}
              </text>
              <text x="12" y="56">
                经向风{" "}
                {probe.meridionalWind === null
                  ? "—"
                  : `${probe.meridionalWind.toFixed(1)} m/s`}
              </text>
              <text x="12" y="73">
                流函数{" "}
                {probe.streamfunction === null
                  ? "—"
                  : `${probe.streamfunction.toFixed(0)} ×10⁹ kg/s`}
              </text>
            </g>
          </g>
        )}
        <rect
          className="cir-section-border"
          height={size.height}
          rx="17"
          width={size.width}
        />
      </svg>
    </div>
  );
}
