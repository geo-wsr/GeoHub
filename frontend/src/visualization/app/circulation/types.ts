export type CirculationMode = "surface" | "jet" | "circulation";

export type ScalarGrid = Array<number | null>;

export interface AtmosphereMeta {
  requestedAtUtc: string;
  dataTimeUtc: string;
  source: string;
  sourceUrl: string;
  sourceKind: "recent" | "forecast" | "historical";
  model: string;
  mapResolutionDegrees: number;
  sectionLongitudeSamples: number;
  pressureLevelsHpa: number[];
  notice: string;
}

export interface AtmosphereMapGrid {
  latitudes: number[];
  longitudes: number[];
  surfaceWindSpeed: ScalarGrid;
  surfaceWindDirection: ScalarGrid;
  meanSeaLevelPressure: ScalarGrid;
  jetWindSpeed: ScalarGrid;
  jetWindDirection: ScalarGrid;
  height250: ScalarGrid;
  height500: ScalarGrid;
}

export interface AtmosphereSection {
  latitudes: number[];
  levelsHpa: number[];
  zonalWind: Array<Array<number | null>>;
  meridionalWind: Array<Array<number | null>>;
  streamfunction: Array<Array<number | null>>;
}

export interface AtmosphereSnapshot {
  meta: AtmosphereMeta;
  grid: AtmosphereMapGrid;
  section: AtmosphereSection;
}

export interface ProjectedPoint {
  x: number;
  y: number;
}

export interface MapProbe {
  latitude: number;
  longitude: number;
  surfaceWindSpeed: number | null;
  surfaceWindDirection: number | null;
  meanSeaLevelPressure: number | null;
  jetWindSpeed: number | null;
  jetWindDirection: number | null;
  height500: number | null;
  x: number;
  y: number;
}

export interface SectionProbe {
  latitude: number;
  levelHpa: number;
  zonalWind: number | null;
  meridionalWind: number | null;
  streamfunction: number | null;
}

export type ContourLevel = {
  value: number;
  label: string;
};

