import { clamp } from '../core/Numbers';
import { GRAPES, SITES, SOILS } from './Catalog';
import type { AspectId, GrapeDefinition, SiteDefinition, Vineyard } from './types';
import type { WineOrigin } from '../wine/types';

// Provisional suitability weights and response widths. Grape site preferences
// are optima; a linear response reaches zero at the configured width.
const TERROIR_WEIGHTS = Object.freeze({ drainage: 0.3, sunlight: 0.3, fertility: 0.2, altitude: 0.2 });
const NORMALIZED_SITE_PREFERENCE_TOLERANCE = 0.5;
const ALTITUDE_PREFERENCE_TOLERANCE_M = 500;
const CONDITION_FACTOR_MIN = 0.8;
const CONDITION_FACTOR_SPAN = 0.2;
const ASPECT_SUNLIGHT_ADJUSTMENT_SPAN = 0.3;
const ASPECT_TEMPERATURE_SPAN_C = 3;
const ALTITUDE_WEATHER_COOLING_C_PER_M = 0.005;

export interface LandValueAppraisal {
  readonly region: string;
  readonly altitudeRangeM: readonly [number, number];
  readonly altitudeOptimalRangeM: readonly [number, number];
  readonly landPriceBandCentsPerHa: readonly [number, number];
  readonly altitudeRating: number;
  readonly aspectRating: number;
  readonly regionalModifier: number;
  readonly pricePerHaCents: number;
  readonly areaHa: number;
  readonly valueCents: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasCatalogEntry<T extends object>(value: unknown, catalog: T): value is keyof T {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(catalog, value);
}

function assertNormalizedValue(value: number, label: string): void {
  if (!Number.isFinite(value) || value < 0 || value > 1) {
    throw new RangeError(`${label} must be a finite number between 0 and 1.`);
  }
}

function assertAltitude(value: number, label: string): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`${label} must be a finite, non-negative number of metres.`);
  }
}

function assertAspect(value: unknown): asserts value is AspectId {
  if (typeof value !== 'string' || !Object.hasOwn(SITES.hillside.aspectSuitability, value)) {
    throw new RangeError('Vineyard aspect is not present in the current catalogue.');
  }
}

function assertRegionalSiteInputs(site: SiteDefinition): void {
  if (!Array.isArray(site.altitudeRangeM) || site.altitudeRangeM.length !== 2
    || !site.altitudeRangeM.every(Number.isFinite) || site.altitudeRangeM[0] < 0 || site.altitudeRangeM[1] <= site.altitudeRangeM[0]) {
    throw new RangeError('Site altitude range must contain an increasing pair of non-negative metres.');
  }
  if (!Array.isArray(site.altitudeOptimalRangeM) || site.altitudeOptimalRangeM.length !== 2
    || !site.altitudeOptimalRangeM.every(Number.isFinite)
    || site.altitudeOptimalRangeM[0] <= site.altitudeRangeM[0]
    || site.altitudeOptimalRangeM[1] >= site.altitudeRangeM[1]
    || site.altitudeOptimalRangeM[1] <= site.altitudeOptimalRangeM[0]) {
    throw new RangeError('Site altitude optimum must be an increasing range inside its regional altitude range.');
  }
  if (!Array.isArray(site.landPriceBandCentsPerHa) || site.landPriceBandCentsPerHa.length !== 2
    || !site.landPriceBandCentsPerHa.every(Number.isSafeInteger) || site.landPriceBandCentsPerHa[0] < 0
    || site.landPriceBandCentsPerHa[1] < site.landPriceBandCentsPerHa[0]) {
    throw new RangeError('Site land-price band must contain an increasing pair of non-negative whole-cent values.');
  }
  if (!site.aspectSuitability || typeof site.aspectSuitability !== 'object') {
    throw new TypeError('Site aspect suitability must be an object.');
  }
  for (const value of Object.values(site.aspectSuitability)) assertNormalizedValue(value, 'Aspect suitability');
  const aspectIds = Object.keys(SITES.hillside.aspectSuitability);
  if (Object.keys(site.aspectSuitability).length !== aspectIds.length) throw new RangeError('Site aspect suitability must match the current aspect catalog.');
  for (const aspect of aspectIds) {
    if (!Object.hasOwn(site.aspectSuitability, aspect)) throw new RangeError(`Site aspect suitability is missing ${aspect}.`);
  }
  if (!Array.isArray(site.soilTypes) || site.soilTypes.length === 0
    || new Set(site.soilTypes).size !== site.soilTypes.length
    || site.soilTypes.some(soilId => !Object.hasOwn(SOILS, soilId))) {
    throw new RangeError('Site soil identities must be a non-empty unique list from the current soil catalog.');
  }
}

function assertSitePhysicalInputs(site: SiteDefinition): void {
  if (!site || typeof site !== 'object') throw new TypeError('Site definition must be an object.');
  assertRegionalSiteInputs(site);
  assertNormalizedValue(site.drainage, 'Site drainage');
  assertNormalizedValue(site.sunlight, 'Site sunlight');
  assertNormalizedValue(site.fertility, 'Site fertility');
}

function assertGrapePreferences(grape: GrapeDefinition): void {
  if (!grape || typeof grape !== 'object') throw new TypeError('Grape definition must be an object.');
  if (!grape.sitePreferences || typeof grape.sitePreferences !== 'object') {
    throw new TypeError('Grape site preferences must be an object.');
  }
  assertNormalizedValue(grape.sitePreferences.drainage, 'Preferred drainage');
  assertNormalizedValue(grape.sitePreferences.sunlight, 'Preferred sunlight');
  assertNormalizedValue(grape.sitePreferences.fertility, 'Preferred fertility');
  assertAltitude(grape.sitePreferences.altitudeM, 'Preferred altitude');
}

function linearPreferenceFit(actual: number, preferred: number, tolerance: number): number {
  return clamp(1 - Math.abs(actual - preferred) / tolerance);
}

function assertAltitudeInSiteRange(site: SiteDefinition, altitudeM: number): void {
  assertAltitude(altitudeM, 'Vineyard altitude');
  if (altitudeM < site.altitudeRangeM[0] || altitudeM > site.altitudeRangeM[1]) {
    throw new RangeError('Vineyard altitude must be within the selected region range.');
  }
}

/** Highest rating is the regional growing window; both regional extremes taper to zero. */
export function regionalAltitudeSuitability(site: SiteDefinition, altitudeM: number): number {
  assertSitePhysicalInputs(site);
  assertAltitudeInSiteRange(site, altitudeM);
  const [regionMinimumM, regionMaximumM] = site.altitudeRangeM;
  const [optimalMinimumM, optimalMaximumM] = site.altitudeOptimalRangeM;
  if (altitudeM >= optimalMinimumM && altitudeM <= optimalMaximumM) return 1;
  if (altitudeM < optimalMinimumM) return (altitudeM - regionMinimumM) / (optimalMinimumM - regionMinimumM);
  return (regionMaximumM - altitudeM) / (regionMaximumM - optimalMaximumM);
}

/** Convert a region's aspect rating into the site's grape-specific sunlight input. */
export function aspectAdjustedSunlight(site: SiteDefinition, aspect: AspectId): number {
  assertSitePhysicalInputs(site);
  assertAspect(aspect);
  const rating = site.aspectSuitability[aspect];
  if (rating === undefined) throw new RangeError('Site aspect suitability is missing for the selected aspect.');
  return clamp(site.sunlight + (rating - 0.5) * ASPECT_SUNLIGHT_ADJUSTMENT_SPAN);
}

/** South-facing aspects warm the site; north-facing aspects cool it. */
export function aspectTemperatureOffsetC(site: SiteDefinition, aspect: AspectId): number {
  assertSitePhysicalInputs(site);
  assertAspect(aspect);
  const rating = site.aspectSuitability[aspect];
  if (rating === undefined) throw new RangeError('Site aspect suitability is missing for the selected aspect.');
  return (rating - 0.5) * ASPECT_TEMPERATURE_SPAN_C;
}

/** Adjust regional weekly weather for the selected elevation and aspect. */
export function vineyardWeatherTemperatureC(site: SiteDefinition, altitudeM: number, aspect: AspectId, regionalTemperatureC: number): number {
  assertSitePhysicalInputs(site);
  assertAltitudeInSiteRange(site, altitudeM);
  if (!Number.isFinite(regionalTemperatureC)) throw new RangeError('Regional temperature must be finite.');
  const altitudeDeltaM = altitudeM - (site.altitudeRangeM[0] + site.altitudeRangeM[1]) / 2;
  return regionalTemperatureC - altitudeDeltaM * ALTITUDE_WEATHER_COOLING_C_PER_M + aspectTemperatureOffsetC(site, aspect);
}

/**
 * Agricultural site and grape fit, reduced by current vine condition.
 * Physical suitability ignores site price and prestige; finite conditions are
 * clamped to 0..1 before applying the provisional 0.80..1.00 condition factor.
 */
export function terroirPotential(site: SiteDefinition, grape: GrapeDefinition, condition: number, altitudeM: number, aspect: AspectId): number {
  assertSitePhysicalInputs(site);
  assertGrapePreferences(grape);
  assertAltitudeInSiteRange(site, altitudeM);
  assertAspect(aspect);
  if (!Number.isFinite(condition)) throw new RangeError('Vineyard condition must be finite.');

  const preferences = grape.sitePreferences;
  const environmentalFit =
    TERROIR_WEIGHTS.drainage * linearPreferenceFit(site.drainage, preferences.drainage, NORMALIZED_SITE_PREFERENCE_TOLERANCE)
    + TERROIR_WEIGHTS.sunlight * linearPreferenceFit(aspectAdjustedSunlight(site, aspect), preferences.sunlight, NORMALIZED_SITE_PREFERENCE_TOLERANCE)
    + TERROIR_WEIGHTS.fertility * linearPreferenceFit(site.fertility, preferences.fertility, NORMALIZED_SITE_PREFERENCE_TOLERANCE)
    + TERROIR_WEIGHTS.altitude * linearPreferenceFit(altitudeM, preferences.altitudeM, ALTITUDE_PREFERENCE_TOLERANCE_M);
  const conditionFactor = CONDITION_FACTOR_MIN + CONDITION_FACTOR_SPAN * clamp(condition);
  return clamp(environmentalFit * conditionFactor);
}

/** Static commercial reputation authored for the site, independent of its land price and physical fit. */
export function originPrestige(site: SiteDefinition): number {
  if (!site || typeof site !== 'object') throw new TypeError('Site definition must be an object.');
  if (!Number.isFinite(site.prestige)) throw new RangeError('Site prestige must be finite.');
  return clamp(site.prestige);
}

/**
 * Appraise a vineyard with the same regional altitude/aspect modifier used by
 * establishment and asset projections. Throws RangeError for invalid inputs.
 */
export function landValueAppraisal(site: SiteDefinition, altitudeM: number, aspect: AspectId, areaHa: number): LandValueAppraisal {
  if (!site || typeof site !== 'object') throw new TypeError('Site definition must be an object.');
  assertRegionalSiteInputs(site);
  assertAltitudeInSiteRange(site, altitudeM);
  assertAspect(aspect);
  const aspectRating = site.aspectSuitability[aspect];
  if (aspectRating === undefined) throw new RangeError('Site aspect suitability is missing for the selected aspect.');
  if (!Number.isFinite(areaHa) || areaHa < 0) {
    throw new RangeError('Land area must be finite and non-negative.');
  }
  const [minimumPriceCents, maximumPriceCents] = site.landPriceBandCentsPerHa;
  const altitudeRating = regionalAltitudeSuitability(site, altitudeM);
  const regionalModifier = (altitudeRating + aspectRating) / 2;
  const pricePerHaCents = Math.round(minimumPriceCents + regionalModifier * (maximumPriceCents - minimumPriceCents));
  const valueCents = Math.round(pricePerHaCents * areaHa);
  if (!Number.isSafeInteger(valueCents)) throw new RangeError('Land value is outside the safe integer-cent range.');
  return Object.freeze({
    region: site.region,
    altitudeRangeM: site.altitudeRangeM,
    altitudeOptimalRangeM: site.altitudeOptimalRangeM,
    landPriceBandCentsPerHa: site.landPriceBandCentsPerHa,
    altitudeRating,
    aspectRating,
    regionalModifier,
    pricePerHaCents,
    areaHa,
    valueCents,
  });
}

/** Capture the current catalog-derived origin values and vintage for a vineyard's crop. */
export function createWineOrigin(vineyard: Vineyard): WineOrigin {
  if (!isRecord(vineyard)) throw new TypeError('Vineyard must be an object.');
  if (typeof vineyard.id !== 'string' || vineyard.id.trim().length === 0) throw new RangeError('Vineyard ID must not be empty.');
  if (typeof vineyard.name !== 'string' || vineyard.name.trim().length === 0) throw new RangeError('Vineyard name must not be empty.');
  if (!Number.isSafeInteger(vineyard.cropYear)) {
    throw new RangeError('Vineyard crop year must be a safe integer.');
  }
  if (!hasCatalogEntry(vineyard.siteId, SITES)) throw new RangeError('Vineyard site is not present in the current catalogue.');
  if (!hasCatalogEntry(vineyard.grapeId, GRAPES)) throw new RangeError('Vineyard grape is not present in the current catalogue.');

  const site = SITES[vineyard.siteId];
  const grape = GRAPES[vineyard.grapeId];
  assertAltitudeInSiteRange(site, vineyard.altitudeM);
  assertAspect(vineyard.aspect);
  return Object.freeze({
    vineyardId: vineyard.id.trim(),
    vineyardName: vineyard.name.trim(),
    region: site.region,
    siteId: site.id,
    grapeId: grape.id,
    altitudeM: vineyard.altitudeM,
    aspect: vineyard.aspect,
    vintage: vineyard.cropYear as number,
    terroirPotential: terroirPotential(site, grape, vineyard.condition as number, vineyard.altitudeM, vineyard.aspect),
    originPrestige: originPrestige(site),
  });
}
