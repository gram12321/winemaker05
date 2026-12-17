import type { AspectOption, GrapeDefinition, GrapeId, SiteDefinition, SiteId, SoilId, SoilOption } from './types';

/** Selectable vineyard orientations, ordered clockwise from north. */
export const ASPECTS: readonly AspectOption[] = Object.freeze([
  Object.freeze({ id: 'north', name: 'North' }),
  Object.freeze({ id: 'northeast', name: 'Northeast' }),
  Object.freeze({ id: 'east', name: 'East' }),
  Object.freeze({ id: 'southeast', name: 'Southeast' }),
  Object.freeze({ id: 'south', name: 'South' }),
  Object.freeze({ id: 'southwest', name: 'Southwest' }),
  Object.freeze({ id: 'west', name: 'West' }),
  Object.freeze({ id: 'northwest', name: 'Northwest' }),
]);

/** Provisional 05 soil names for the authored vineyard regions. */
export const SOILS: Readonly<Record<SoilId, SoilOption>> = Object.freeze({
  alluvial: Object.freeze({ id: 'alluvial', name: 'Alluvial' }),
  clay: Object.freeze({ id: 'clay', name: 'Clay' }),
  gravel: Object.freeze({ id: 'gravel', name: 'Gravel' }),
  limestone: Object.freeze({ id: 'limestone', name: 'Limestone' }),
  loam: Object.freeze({ id: 'loam', name: 'Loam' }),
  sand: Object.freeze({ id: 'sand', name: 'Sand' }),
});

export const SOIL_OPTIONS: readonly SoilOption[] = Object.freeze(Object.values(SOILS));

/** Prototype varieties selected for the 05 model; balance values are provisional. */
export const GRAPES: Readonly<Record<GrapeId, GrapeDefinition>> = Object.freeze({
  'pinot-noir': Object.freeze({
    id: 'pinot-noir', name: 'Pinot Noir', color: 'red',
    sugar: 0.59, acidity: 0.77, phenolics: 0.52, aromatics: 0.81, body: 0.45, aging: 0.72,
    preferredTemperatureC: 19,
    sitePreferences: Object.freeze({ drainage: 0.77, sunlight: 0.73, fertility: 0.55, altitudeM: 280 }),
  }),
  tempranillo: Object.freeze({
    id: 'tempranillo', name: 'Tempranillo', color: 'red',
    sugar: 0.73, acidity: 0.58, phenolics: 0.78, aromatics: 0.64, body: 0.70, aging: 0.69,
    preferredTemperatureC: 23,
    sitePreferences: Object.freeze({ drainage: 0.72, sunlight: 0.86, fertility: 0.62, altitudeM: 170 }),
  }),
  'sauvignon-blanc': Object.freeze({
    id: 'sauvignon-blanc', name: 'Sauvignon Blanc', color: 'white',
    sugar: 0.56, acidity: 0.82, phenolics: 0.46, aromatics: 0.93, body: 0.42, aging: 0.54,
    preferredTemperatureC: 17,
    sitePreferences: Object.freeze({ drainage: 0.82, sunlight: 0.66, fertility: 0.52, altitudeM: 240 }),
  }),
  chardonnay: Object.freeze({
    id: 'chardonnay', name: 'Chardonnay', color: 'white',
    sugar: 0.66, acidity: 0.70, phenolics: 0.51, aromatics: 0.71, body: 0.66, aging: 0.76,
    preferredTemperatureC: 20,
    sitePreferences: Object.freeze({ drainage: 0.70, sunlight: 0.75, fertility: 0.68, altitudeM: 200 }),
  }),
});

/** Prototype regional site data selected for 05; valuation and physical inputs are provisional. */
export const SITES: Readonly<Record<SiteId, SiteDefinition>> = Object.freeze({
  hillside: Object.freeze({
    id: 'hillside', name: 'North Slope', region: 'Upper Valley',
    altitudeRangeM: Object.freeze([80, 650] as const), altitudeOptimalRangeM: Object.freeze([280, 430] as const),
    landPriceBandCentsPerHa: Object.freeze([1_200_000, 3_600_000] as const),
    aspectSuitability: Object.freeze({ north: 0.15, northeast: 0.30, east: 0.45, southeast: 0.75, south: 0.85, southwest: 0.70, west: 0.50, northwest: 0.30 }),
    soilTypes: Object.freeze(['gravel', 'loam'] as const),
    drainage: 0.86, sunlight: 0.81, fertility: 0.57, prestige: 0.62,
  }),
  riverbend: Object.freeze({
    id: 'riverbend', name: 'River Bend', region: 'Lower Valley',
    altitudeRangeM: Object.freeze([20, 250] as const), altitudeOptimalRangeM: Object.freeze([60, 140] as const),
    landPriceBandCentsPerHa: Object.freeze([875_000, 2_625_000] as const),
    aspectSuitability: Object.freeze({ north: 0.25, northeast: 0.35, east: 0.50, southeast: 0.65, south: 0.75, southwest: 0.70, west: 0.55, northwest: 0.25 }),
    soilTypes: Object.freeze(['alluvial', 'clay'] as const),
    drainage: 0.58, sunlight: 0.67, fertility: 0.84, prestige: 0.48,
  }),
  heritage: Object.freeze({
    id: 'heritage', name: 'Old Terrace', region: 'Central Valley',
    altitudeRangeM: Object.freeze([50, 500] as const), altitudeOptimalRangeM: Object.freeze([160, 330] as const),
    landPriceBandCentsPerHa: Object.freeze([1_550_000, 4_650_000] as const),
    aspectSuitability: Object.freeze({ north: 0.20, northeast: 0.35, east: 0.55, southeast: 0.80, south: 0.90, southwest: 0.75, west: 0.35, northwest: 0.10 }),
    soilTypes: Object.freeze(['limestone', 'clay'] as const),
    drainage: 0.73, sunlight: 0.77, fertility: 0.69, prestige: 0.84,
  }),
});
