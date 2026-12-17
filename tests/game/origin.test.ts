import { describe, expect, it } from 'vitest';
import { GRAPES, SITES } from '../../src/game/vineyard/Catalog';
import { createVineyard } from '../../src/game/vineyard/Rules';
import { createWineOrigin, landValueAppraisal, originPrestige, terroirPotential } from '../../src/game/vineyard/Origin';
import type { GrapeId, SiteId, SiteDefinition, Vineyard } from '../../src/game/vineyard/types';

function makeVineyard(siteId: SiteId = 'hillside', grapeId: GrapeId = 'pinot-noir'): Vineyard {
  const altitudeM = siteId === 'hillside' ? 365 : siteId === 'riverbend' ? 135 : 275;
  const result = createVineyard({ id: 'block-1', name: 'North Block', siteId, grapeId, altitudeM, aspect: 'southeast', vineDensityPerHa: 5_000, areaHa: 1, year: 2028 });
  if (!result.ok) throw new Error(result.reason);
  return result.value.vineyard;
}

describe('vineyard origin rules', () => {
  it('preserves negative safe years from vineyard establishment through origin projection', () => {
    const result = createVineyard({ id: 'old-block', name: 'Old Block', siteId: 'heritage', grapeId: 'pinot-noir', altitudeM: 275, aspect: 'southeast', vineDensityPerHa: 5_000, areaHa: 1, year: -44 });
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.reason);

    expect(result.value.vineyard.plantedYear).toBe(-44);
    expect(createWineOrigin(result.value.vineyard).vintage).toBe(-44);
    expect(() => createWineOrigin({ ...result.value.vineyard, cropYear: Number.MIN_SAFE_INTEGER - 1 })).toThrow(RangeError);
  });

  it('keeps agricultural potential independent from commercial site price and prestige', () => {
    const site = SITES.hillside;
    const grape = GRAPES['pinot-noir'];
    const commercialVariant: SiteDefinition = { ...site, landPriceBandCentsPerHa: [99_000_000, 99_000_000] as const, prestige: 0 };

    expect(terroirPotential(site, grape, 0.8, 365, 'southeast')).toBe(terroirPotential(commercialVariant, grape, 0.8, 365, 'southeast'));
    expect(terroirPotential(site, grape, 0.8, 365, 'southeast')).toBeGreaterThanOrEqual(0);
    expect(terroirPotential(site, grape, 0.8, 365, 'southeast')).toBeLessThanOrEqual(1);
    expect(terroirPotential(site, grape, 0.8, 365, 'southeast')).toBe(terroirPotential(site, grape, 0.8, 365, 'southeast'));
    expect(terroirPotential(site, grape, 1, 365, 'southeast')).toBeGreaterThan(terroirPotential(site, grape, 0, 365, 'southeast'));
    expect(terroirPotential(site, grape, -1, 365, 'southeast')).toBe(terroirPotential(site, grape, 0, 365, 'southeast'));
    expect(terroirPotential(site, grape, 2, 365, 'southeast')).toBe(terroirPotential(site, grape, 1, 365, 'southeast'));
    expect(terroirPotential(site, grape, 0.8, 365, 'southeast')).not.toBe(terroirPotential(site, grape, 0.8, 365, 'north'));
  });

  it('derives origin prestige from authored reputation alone', () => {
    const site = SITES.hillside;
    const physicalVariant: SiteDefinition = {
      ...site, drainage: 0, sunlight: 1, fertility: 0,
      landPriceBandCentsPerHa: [99_000_000, 99_000_000] as const,
    };

    expect(originPrestige(physicalVariant)).toBe(originPrestige(site));
    expect(originPrestige({ ...site, prestige: -1 })).toBe(0);
    expect(originPrestige({ ...site, prestige: 2 })).toBe(1);
    expect(originPrestige(site)).toBeGreaterThanOrEqual(0);
    expect(originPrestige(site)).toBeLessThanOrEqual(1);
  });

  it('values land with the regional altitude and aspect ratings, rounded to whole cents', () => {
    const site = SITES.hillside;
    const unrelatedVariant: SiteDefinition = {
      ...site, drainage: 0, sunlight: 1, fertility: 0, prestige: 0,
    };

    const appraisal = landValueAppraisal(site, 365, 'southeast', 2.5);
    expect(appraisal).toMatchObject({
      altitudeRating: 1,
      aspectRating: 0.75,
      regionalModifier: 0.875,
      pricePerHaCents: 3_300_000,
      areaHa: 2.5,
      valueCents: 8_250_000,
    });
    expect(landValueAppraisal(unrelatedVariant, 365, 'southeast', 2.5)).toEqual(appraisal);
    expect(landValueAppraisal({ ...site, landPriceBandCentsPerHa: [1, 1] as const }, 365, 'southeast', 1.4).valueCents).toBe(1);
    expect(landValueAppraisal(site, 365, 'southeast', 0).valueCents).toBe(0);
    expect(() => landValueAppraisal(site, 365, 'southeast', -1)).toThrow(RangeError);
    expect(() => landValueAppraisal(site, 365, 'southeast', Number.NaN)).toThrow(RangeError);
    expect(() => landValueAppraisal(site, 79, 'southeast', 1)).toThrow(RangeError);
    expect(() => landValueAppraisal(site, 365, 'south-southeast' as never, 1)).toThrow(RangeError);
    expect(() => landValueAppraisal(site, 365, 'southeast', Number.MAX_VALUE)).toThrow(RangeError);
    expect(landValueAppraisal(site, 80, 'north', 1).pricePerHaCents).toBeLessThan(appraisal.pricePerHaCents);
    expect(landValueAppraisal(site, 650, 'south', 1).pricePerHaCents).toBeLessThan(appraisal.pricePerHaCents);
    expect(landValueAppraisal(site, 365, 'south', 1).pricePerHaCents).toBeGreaterThan(landValueAppraisal(site, 365, 'north', 1).pricePerHaCents);
  });

  it('captures immutable origin potential, prestige and current crop year', () => {
    const vineyard = { ...makeVineyard(), cropYear: 2031, condition: 0.72 };
    const origin = createWineOrigin(vineyard);

    expect(origin).toEqual({
      vineyardId: vineyard.id,
      vineyardName: vineyard.name,
      region: SITES[vineyard.siteId].region,
      siteId: vineyard.siteId,
      grapeId: vineyard.grapeId,
      altitudeM: vineyard.altitudeM,
      aspect: vineyard.aspect,
      vintage: 2031,
      terroirPotential: terroirPotential(SITES[vineyard.siteId], GRAPES[vineyard.grapeId], vineyard.condition, vineyard.altitudeM, vineyard.aspect),
      originPrestige: originPrestige(SITES[vineyard.siteId]),
    });
    expect(Object.isFrozen(origin)).toBe(true);
    expect(origin.vintage).not.toBe(vineyard.plantedYear);
    const harvestSnapshot = { ...origin };
    const laterVineyardState = { ...vineyard, cropYear: 2032, condition: 0.2 };
    expect(origin).toEqual(harvestSnapshot);
    expect(createWineOrigin(laterVineyardState).vintage).toBe(2032);
    expect(createWineOrigin(laterVineyardState).terroirPotential).not.toBe(origin.terroirPotential);
  });

  it('produces deterministic bounded potential across the authored prototype catalog', () => {
    for (const site of Object.values(SITES)) {
      for (const grape of Object.values(GRAPES)) {
        for (const condition of [0, 0.25, 0.5, 0.75, 1]) {
          const [minAltitude, maxAltitude] = site.altitudeRangeM;
          const potential = terroirPotential(site, grape, condition, (minAltitude + maxAltitude) / 2, 'southeast');
          expect(Number.isFinite(potential)).toBe(true);
          expect(potential).toBeGreaterThanOrEqual(0);
          expect(potential).toBeLessThanOrEqual(1);
          expect(potential).toBe(terroirPotential(site, grape, condition, (minAltitude + maxAltitude) / 2, 'southeast'));
        }
      }
    }
  });
});
