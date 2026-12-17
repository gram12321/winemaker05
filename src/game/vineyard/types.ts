export type GrapeId = 'pinot-noir' | 'tempranillo' | 'sauvignon-blanc' | 'chardonnay';
export type SiteId = 'hillside' | 'riverbend' | 'heritage';
export type AspectId = 'north' | 'northeast' | 'east' | 'southeast' | 'south' | 'southwest' | 'west' | 'northwest';
export type SoilId = 'alluvial' | 'clay' | 'gravel' | 'limestone' | 'loam' | 'sand';

export interface AspectOption {
  readonly id: AspectId;
  readonly name: string;
}

export interface SoilOption {
  readonly id: SoilId;
  readonly name: string;
}

export interface GrapeDefinition {
  readonly id: GrapeId;
  readonly name: string;
  readonly color: 'red' | 'white';
  readonly sugar: number;
  readonly acidity: number;
  readonly phenolics: number;
  readonly aromatics: number;
  readonly body: number;
  readonly aging: number;
  readonly preferredTemperatureC: number;
  readonly sitePreferences: {
    readonly drainage: number;
    readonly sunlight: number;
    readonly fertility: number;
    readonly altitudeM: number;
  };
}

export interface SiteDefinition {
  readonly id: SiteId;
  readonly name: string;
  readonly region: string;
  readonly altitudeRangeM: readonly [number, number];
  readonly altitudeOptimalRangeM: readonly [number, number];
  readonly landPriceBandCentsPerHa: readonly [number, number];
  readonly aspectSuitability: Readonly<Record<AspectId, number>>;
  readonly soilTypes: readonly SoilId[];
  readonly drainage: number;
  readonly sunlight: number;
  readonly fertility: number;
  readonly prestige: number;
}

export interface Vineyard {
  readonly id: string;
  readonly name: string;
  readonly siteId: SiteId;
  readonly grapeId: GrapeId;
  readonly altitudeM: number;
  readonly aspect: AspectId;
  readonly vineDensityPerHa: number;
  readonly areaHa: number;
  readonly plantedYear: number;
  readonly cropYear: number;
  readonly ripeness: number;
  readonly condition: number;
  /** Total crop produced this year, including fruit already harvested or lost. */
  readonly cropKg: number;
  readonly harvestedKg: number;
  /** Cumulative damage to fruit that was still on the vine. */
  readonly lostKg: number;
  /** Ripe fruit still on the vine; the remaining standing fruit is unripe. */
  readonly ripeKg: number;
  readonly rot: number;
  readonly nobleRot: number;
}

export interface Weather {
  readonly temperatureC: number;
  readonly rainMm: number;
  readonly humidity: number;
}

export interface EstateState {
  readonly vineyards: readonly Vineyard[];
  readonly weather: Weather;
}
