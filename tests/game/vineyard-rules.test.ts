import { describe, expect, it } from 'vitest';
import { planCalendarAdvance, type CalendarState } from '../../src/game/calendar/Calendar';
import { ASPECTS, GRAPES, SITES, SOILS, SOIL_OPTIONS } from '../../src/game/vineyard/Catalog';
import { advanceVineyard, createVineyard, harvestVineyard, resolveWeather, VINEYARD_DENSITY_RULES, vineyardYieldPotential } from '../../src/game/vineyard/Rules';
import type { GrapeId, SiteId, Vineyard, Weather } from '../../src/game/vineyard/types';

const RULES = Object.freeze({ weeksPerSeason: 12, seasonsPerYear: 4 });
const CLEAR_WEATHER: Weather = Object.freeze({ temperatureC: 22, rainMm: 9, humidity: 0.55 });
const ALTITUDE_M: Readonly<Record<SiteId, number>> = Object.freeze({ hillside: 365, riverbend: 135, heritage: 275 });

function makeVineyard(siteId: SiteId = 'hillside', grapeId: GrapeId = 'pinot-noir'): Vineyard {
  const result = createVineyard({ id: `${siteId}-${grapeId}`, name: 'Test block', siteId, grapeId, altitudeM: ALTITUDE_M[siteId], aspect: 'southeast', vineDensityPerHa: VINEYARD_DENSITY_RULES.defaultVinesPerHa, areaHa: 1, year: 2028 });
  if (!result.ok) throw new Error(result.reason);
  return result.value.vineyard;
}

function calendarForWeek(index: number, year = 2028): CalendarState {
  const season = Math.floor(index / RULES.weeksPerSeason) + 1;
  const week = (index % RULES.weeksPerSeason) + 1;
  return Object.freeze({ rules: RULES, date: Object.freeze({ year, season, week }) });
}

function matureFirstYear(vineyard = makeVineyard()): Vineyard {
  let result = vineyard;
  for (let weekIndex = 0; weekIndex < RULES.weeksPerSeason * RULES.seasonsPerYear; weekIndex += 1) {
    result = advanceVineyard(result, CLEAR_WEATHER, calendarForWeek(weekIndex), false);
  }
  return result;
}

describe('vineyard rules', () => {
  it('provides immutable 05 prototype catalogs and creates vineyards with chosen sites at whole-cent cost', () => {
    expect(Object.isFrozen(GRAPES)).toBe(true);
    expect(Object.isFrozen(GRAPES['pinot-noir'])).toBe(true);
    expect(Object.isFrozen(SITES)).toBe(true);
    expect(ASPECTS.map(option => option.id)).toEqual(['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest']);
    expect(SITES.hillside.soilTypes.map(soilId => SOILS[soilId].name)).toEqual(['Gravel', 'Loam']);
    expect(SOIL_OPTIONS.map(soil => soil.name)).toEqual(['Alluvial', 'Clay', 'Gravel', 'Limestone', 'Loam', 'Sand']);

    const result = createVineyard({ id: '  block-1 ', name: '  North Block ', siteId: 'hillside', grapeId: 'pinot-noir', altitudeM: 365, aspect: 'southeast', vineDensityPerHa: 5_000, areaHa: 1.25, year: 2028 });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.costCents).toBe(4_125_000);
    expect(result.value.landAppraisal.valueCents).toBe(result.value.costCents);
    expect(result.value.vineyard).toMatchObject({ id: 'block-1', name: 'North Block', altitudeM: 365, aspect: 'southeast', vineDensityPerHa: 5_000, cropYear: 2028, ripeness: 0, condition: 1, cropKg: 0, harvestedKg: 0, lostKg: 0, ripeKg: 0 });
  });

  it('rejects altitudes outside the selected region and unsupported aspects', () => {
    expect(createVineyard({ id: 'low', name: 'Low block', siteId: 'hillside', grapeId: 'pinot-noir', altitudeM: 79, aspect: 'southeast', vineDensityPerHa: 5_000, areaHa: 1, year: 2028 }).ok).toBe(false);
    expect(createVineyard({ id: 'high', name: 'High block', siteId: 'riverbend', grapeId: 'pinot-noir', altitudeM: 251, aspect: 'southeast', vineDensityPerHa: 5_000, areaHa: 1, year: 2028 }).ok).toBe(false);
    expect(createVineyard({ id: 'aspect', name: 'Unknown aspect', siteId: 'hillside', grapeId: 'pinot-noir', altitudeM: 365, aspect: 'north-north-east' as never, vineDensityPerHa: 5_000, areaHa: 1, year: 2028 }).ok).toBe(false);
    for (const vineDensityPerHa of [3_999, 6_001, 5_000.5, Number.MAX_SAFE_INTEGER]) {
      expect(createVineyard({ id: 'density', name: 'Density test', siteId: 'hillside', grapeId: 'pinot-noir', altitudeM: 365, aspect: 'southeast', vineDensityPerHa, areaHa: 1, year: 2028 }).ok).toBe(false);
    }
  });

  it('resolves identical deterministic weather for the same explicit game-time key', () => {
    const calendar = calendarForWeek(15);
    expect(resolveWeather(calendar, 15)).toEqual(resolveWeather(calendar, 15));
    expect(resolveWeather(calendar, 15)).not.toEqual(resolveWeather(calendar, 16));
  });

  it('builds a first-year crop and resets annual crop state only when crossing into a new crop year', () => {
    const mature = matureFirstYear();
    expect(mature.cropKg).toBeGreaterThan(0);
    expect(mature.ripeness).toBeGreaterThanOrEqual(0.5);
    expect(mature.cropKg).toBeLessThanOrEqual(8_000);

    const nextYearCalendar = calendarForWeek(0, 2029);
    const annualReset = advanceVineyard(mature, CLEAR_WEATHER, nextYearCalendar, true);
    expect(annualReset.cropYear).toBe(2029);
    expect(annualReset.cropKg).toBe(0);
    expect(annualReset.harvestedKg).toBe(0);
    expect(annualReset.lostKg).toBe(0);
    expect(annualReset.ripeKg).toBe(0);
    expect(annualReset.ripeness).toBe(0);
    expect(annualReset.rot).toBe(0);
    expect(annualReset.nobleRot).toBe(0);

    const repeatedBoundary = advanceVineyard(annualReset, CLEAR_WEATHER, nextYearCalendar, true);
    expect(repeatedBoundary.cropYear).toBe(2029);
    expect(repeatedBoundary.cropKg).toBe(0);
    expect(repeatedBoundary.harvestedKg).toBe(0);
    expect(repeatedBoundary.lostKg).toBe(0);
    expect(repeatedBoundary.ripeKg).toBe(0);
  });

  it('uses selected altitude and aspect in harvest yield and ripeness', () => {
    const base = { ...makeVineyard(), cropKg: 1_000, ripeness: 0.6 };
    const inRipeningWindow = calendarForWeek(27);
    const northernAspect = advanceVineyard({ ...base, aspect: 'north' }, CLEAR_WEATHER, inRipeningWindow, false);
    const southeastAspect = advanceVineyard({ ...base, aspect: 'southeast' }, CLEAR_WEATHER, inRipeningWindow, false);
    const upperAltitude = advanceVineyard({ ...base, altitudeM: SITES.hillside.altitudeRangeM[1] }, CLEAR_WEATHER, inRipeningWindow, false);

    expect(southeastAspect.ripeness).toBeGreaterThan(northernAspect.ripeness);
    expect(upperAltitude.cropKg).not.toBe(southeastAspect.cropKg);
  });

  it('projects full-season yield potential from named factors and applies selected density to crop output', () => {
    const base = { ...makeVineyard(), areaHa: 1.25, cropKg: 123.456 };
    const potential = vineyardYieldPotential(base);
    const densePotential = vineyardYieldPotential({ ...base, vineDensityPerHa: VINEYARD_DENSITY_RULES.maxVinesPerHa });
    expect(potential).toMatchObject({ vinesPerHa: 5_000, totalVines: 6_250, densityFactor: 1, baseYieldKgPerHa: 7_400 });
    expect(potential.potentialKg).toBeCloseTo(
      potential.baseYieldKgPerHa * base.areaHa * potential.densityFactor
      * potential.siteGrapeSuitability * potential.siteProductivityFactor * potential.vineConditionFactor,
      3,
    );
    expect(densePotential.totalVines).toBe(7_500);
    expect(densePotential.potentialKg).toBeGreaterThan(potential.potentialKg);
    expect(base.cropKg).toBe(123.456);

    const growing = { ...base, areaHa: 1, cropKg: 1_000, ripeness: 0.6 };
    const week = calendarForWeek(27);
    const defaultDensity = advanceVineyard(growing, CLEAR_WEATHER, week, false);
    const higherDensity = advanceVineyard({ ...growing, vineDensityPerHa: VINEYARD_DENSITY_RULES.maxVinesPerHa }, CLEAR_WEATHER, week, false);
    expect(higherDensity.cropKg).toBeGreaterThan(defaultDensity.cropKg);
  });

  it('rejects early harvest and caps partial harvest at ripe, unspoiled crop without overdraw', () => {
    const early = { ...makeVineyard(), cropKg: 100, ripeness: 0.49 };
    const rejected = harvestVineyard(early, 10);
    expect(rejected.ok).toBe(false);

    const green = { ...early, ripeness: 0.5, ripeKg: 24 };
    const first = harvestVineyard(green, 10);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(first.value.harvestedKg).toBe(10);
    expect(first.value.vineyard.ripeKg).toBe(14);
    const second = harvestVineyard(first.value.vineyard, 50);
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    expect(second.value.harvestedKg).toBe(14);
    expect(second.value.vineyard.harvestedKg).toBe(24);
    expect(harvestVineyard(second.value.vineyard, 1).ok).toBe(false);

    const late = { ...green, ripeness: 1, rot: 0.3, nobleRot: 0, lostKg: 30, ripeKg: 70 };
    const capped = harvestVineyard(late, 500);
    expect(capped.ok).toBe(true);
    if (!capped.ok) return;
    expect(capped.value.harvestedKg).toBe(70);
    expect(capped.value.vineyard.harvestedKg).toBe(70);
    expect(capped.value.vineyard.harvestedKg).toBeLessThanOrEqual(capped.value.vineyard.cropKg);
  });

  it('ripens only the fruit still on the vine after a partial harvest', () => {
    const initial = { ...makeVineyard(), areaHa: 0.02, cropKg: 100, ripeness: 0.5, ripeKg: 24 };
    const harvested = harvestVineyard(initial, 24);
    if (!harvested.ok) throw new Error(harvested.reason);
    const after = advanceVineyard(harvested.value.vineyard, CLEAR_WEATHER, calendarForWeek(19), false);
    expect(after.cropKg).toBe(100);
    expect(after.harvestedKg).toBe(24);
    expect(after.lostKg).toBe(0);
    expect(after.ripeKg).toBeGreaterThan(0);
    expect(after.ripeKg).toBeLessThan(76);
    expect(harvestVineyard(after, after.ripeKg).ok).toBe(true);
  });

  it('applies only new rot to standing fruit and never damages an earlier harvest again', () => {
    const initial = { ...makeVineyard(), areaHa: 0.02, cropKg: 100, ripeness: 1, ripeKg: 100, rot: 0.4 };
    const harvested = harvestVineyard(initial, 70);
    if (!harvested.ok) throw new Error(harvested.reason);
    const rain = { temperatureC: 5, rainMm: 33, humidity: 0.9 };
    const damaged = advanceVineyard(harvested.value.vineyard, rain, calendarForWeek(19), false);
    expect(damaged).toMatchObject({ cropKg: 100, harvestedKg: 70, lostKg: 1.05, ripeKg: 28.95 });
    const dry = advanceVineyard(damaged, CLEAR_WEATHER, calendarForWeek(19), false);
    expect(dry).toMatchObject({ cropKg: 100, harvestedKg: 70, lostKg: 1.05, ripeKg: 28.95 });
    const remaining = harvestVineyard(dry, 100);
    if (!remaining.ok) throw new Error(remaining.reason);
    expect(remaining.value.harvestedKg).toBe(28.95);
    expect(remaining.value.vineyard.harvestedKg).toBe(98.95);
    expect(remaining.value.vineyard.harvestedKg + remaining.value.vineyard.lostKg).toBeCloseTo(remaining.value.vineyard.cropKg, 3);
  });

  it('retains gram precision through loss and partial harvest', () => {
    const initial = { ...makeVineyard(), areaHa: 0.02, cropKg: 0.003, ripeness: 1, ripeKg: 0.003, harvestedKg: 0, lostKg: 0 };
    const first = harvestVineyard(initial, 0.0019);
    if (!first.ok) throw new Error(first.reason);
    expect(first.value.harvestedKg).toBe(0.001);
    const last = harvestVineyard(first.value.vineyard, 0.1);
    if (!last.ok) throw new Error(last.reason);
    expect(last.value.harvestedKg).toBe(0.002);
    expect(last.value.vineyard).toMatchObject({ cropKg: 0.003, harvestedKg: 0.003, lostKg: 0, ripeKg: 0 });
  });

  it('makes higher drainage more drought-prone and less vulnerable to excess rain', () => {
    const lowDrainage = { ...makeVineyard('riverbend'), condition: 0.7 };
    const highDrainage = { ...makeVineyard('hillside'), condition: 0.7 };
    const drought = { temperatureC: 19, rainMm: 0, humidity: 0.4 };
    const wet = { temperatureC: 19, rainMm: 40, humidity: 0.9 };
    expect(advanceVineyard(highDrainage, drought, calendarForWeek(1), false).condition)
      .toBeLessThan(advanceVineyard(lowDrainage, drought, calendarForWeek(1), false).condition);
    expect(advanceVineyard(highDrainage, wet, calendarForWeek(1), false).condition)
      .toBeGreaterThan(advanceVineyard(lowDrainage, wet, calendarForWeek(1), false).condition);
  });

  it('changes crop and ripening response across selected grape-site combinations', () => {
    const calendar = calendarForWeek(25);
    const pinot = advanceVineyard(makeVineyard('hillside', 'pinot-noir'), CLEAR_WEATHER, calendar, false);
    const tempranillo = advanceVineyard(makeVineyard('riverbend', 'tempranillo'), CLEAR_WEATHER, calendar, false);
    expect(pinot.cropKg).not.toBe(tempranillo.cropKg);
    expect(pinot.ripeness).not.toBe(tempranillo.ripeness);
  });

  it('does not mutate vineyard or weather inputs', () => {
    const mature = matureFirstYear();
    const vineyard = Object.freeze({ ...mature, harvestedKg: 5, ripeKg: mature.ripeKg - 5 });
    const weather = Object.freeze({ ...CLEAR_WEATHER });
    const originalVineyard = { ...vineyard };
    const originalWeather = { ...weather };

    advanceVineyard(vineyard, weather, calendarForWeek(36), false);
    const harvested = harvestVineyard(vineyard, 2);

    expect(vineyard).toEqual(originalVineyard);
    expect(weather).toEqual(originalWeather);
    expect(Object.isFrozen(vineyard)).toBe(true);
    expect(harvested.ok).toBe(true);
  });

  it('uses the shared calendar planner for a year-boundary fixture', () => {
    const lastWeek: CalendarState = Object.freeze({
      rules: RULES,
      date: Object.freeze({ year: 2028, season: 4, week: 12 }),
    });
    const planned = planCalendarAdvance(lastWeek);
    expect(planned.kind).toBe('planned');
    if (planned.kind !== 'planned') return;
    expect(planned.interval.crossedYear).toBe(true);
    expect(planned.next.date).toEqual({ year: 2029, season: 1, week: 1 });
  });
});
