// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { CompanyState } from '../../src/game/core/CompanyState';
import { companyView, type CellarLotView } from '../../src/game/queries/CompanyView';
import App from '../../src/App';
import { Cellar } from '../../src/components/game/Cellar';
import { PressForm } from '../../src/components/game/LotActions';
import { money, percent, percentage } from '../../src/components/game/common';

vi.mock('../../src/scene/SceneCanvas', () => ({ SceneCanvas: () => null }));
vi.mock('../../src/game/queries/CompanyView', () => ({
  companyView: (state: CompanyState) => ({
    week: state.week, calendar: state.calendar, weather: state.estate.weather, finance: state.finance,
    grapeOptions: [{ id: 'pinot-noir', name: 'Pinot Noir' }, { id: 'chardonnay', name: 'Chardonnay' }],
    siteOptions: [
      { id: 'hillside', name: 'North Slope', region: 'Upper Valley', altitudeRangeM: [80, 650], altitudeOptimalRangeM: [220, 420], landPriceBandCentsPerHa: [1200000, 3600000], aspectSuitability: { north: 0.15, northeast: 0.3, east: 0.45, southeast: 0.75, south: 0.85, southwest: 0.7, west: 0.5, northwest: 0.3 }, drainage: 0.86, sunlight: 0.81, fertility: 0.57, prestige: 0.62 },
      { id: 'riverbend', name: 'River Bend', region: 'Lower Valley', altitudeRangeM: [20, 250], altitudeOptimalRangeM: [70, 180], landPriceBandCentsPerHa: [875000, 2625000], aspectSuitability: { north: 0.25, northeast: 0.35, east: 0.5, southeast: 0.65, south: 0.75, southwest: 0.7, west: 0.55, northwest: 0.25 }, drainage: 0.58, sunlight: 0.67, fertility: 0.84, prestige: 0.48 },
    ],
    aspectOptions: [
      { id: 'north', name: 'North' }, { id: 'northeast', name: 'Northeast' }, { id: 'east', name: 'East' }, { id: 'southeast', name: 'Southeast' },
      { id: 'south', name: 'South' }, { id: 'southwest', name: 'Southwest' }, { id: 'west', name: 'West' }, { id: 'northwest', name: 'Northwest' },
    ],
    soilOptions: [{ id: 'gravel', name: 'Gravel' }, { id: 'loam', name: 'Loam' }, { id: 'alluvial', name: 'Alluvial soil' }, { id: 'clay', name: 'Clay' }, { id: 'limestone', name: 'Limestone' }],
    vineyardDensityRules: { minVinesPerHa: 4000, maxVinesPerHa: 6000, defaultVinesPerHa: 5000, referenceVinesPerHa: 5000 },
    vineyards: [], lots: [], activeLots: [], bottledLots: [], archivedLots: [], vessels: [], cellarTemperatureC: 14,
    work: state.work, workPreview: { work: state.work, outputs: [] }, harvestStorageFreeG: 500000,
    customers: state.commercial.customers, contracts: [], reservations: [], sales: [],
    summary: { vineyardCount: 0, harvestReadyVineyardCount: 0, liveLotCount: 0, activeLotCount: 0, bottlesInCellar: 0, bottledLotCount: 0, harvestableKg: 0, harvestedKg: 0, activeHarvests: state.work.activities.length, vesselCount: 0, occupiedVesselCount: 0, totalRevenueCents: 0, saleCount: 0, landAssetsCents: 0, activeCommitments: 0 },
  }),
  vineyardEstablishmentPreview: (siteId: string, grapeId: string, areaHa: number, altitudeM: number, aspect: string, vineDensityPerHa: number) => areaHa >= 0.01 && areaHa <= 100
    ? (() => {
      const altitudeRangeM = siteId === 'riverbend' ? [20, 250] as const : [80, 650] as const;
      const altitudeOptimalRangeM = siteId === 'riverbend' ? [70, 180] as const : [220, 420] as const;
      const landPriceBandCentsPerHa = siteId === 'riverbend' ? [875000, 2625000] as const : [1200000, 3600000] as const;
      const aspectSuitability = siteId === 'riverbend'
        ? { north: 0.25, northeast: 0.35, east: 0.5, southeast: 0.65, south: 0.75, southwest: 0.7, west: 0.55, northwest: 0.25 }
        : { north: 0.15, northeast: 0.3, east: 0.45, southeast: 0.75, south: 0.85, southwest: 0.7, west: 0.5, northwest: 0.3 };
      const [regionMinimumM, regionMaximumM] = altitudeRangeM;
      const [optimalMinimumM, optimalMaximumM] = altitudeOptimalRangeM;
      const altitudeRating = altitudeM >= optimalMinimumM && altitudeM <= optimalMaximumM ? 1
        : altitudeM < optimalMinimumM ? (altitudeM - regionMinimumM) / (optimalMinimumM - regionMinimumM)
          : (regionMaximumM - altitudeM) / (regionMaximumM - optimalMaximumM);
      const aspectRating = aspectSuitability[aspect as keyof typeof aspectSuitability];
      const regionalModifier = (altitudeRating + aspectRating) / 2;
      const pricePerHaCents = Math.round(landPriceBandCentsPerHa[0] + regionalModifier * (landPriceBandCentsPerHa[1] - landPriceBandCentsPerHa[0]));
      const costCents = Math.round(pricePerHaCents * areaHa);
      const totalVines = Math.round(areaHa * vineDensityPerHa);
      const baseYieldKgPerHa = grapeId === 'chardonnay' ? 7800 : 7400;
      const siteGrapeSuitability = 0.78;
      const siteProductivityFactor = 0.98;
      const vineConditionFactor = 1;
      const densityFactor = vineDensityPerHa / 5000;
      const potentialKg = baseYieldKgPerHa * areaHa * densityFactor * siteGrapeSuitability * siteProductivityFactor * vineConditionFactor;
      return { ok: true, value: {
        costCents,
        landAppraisal: { region: siteId === 'riverbend' ? 'Lower Valley' : 'Upper Valley', altitudeRangeM, altitudeOptimalRangeM, landPriceBandCentsPerHa, altitudeRating, aspectRating, regionalModifier, pricePerHaCents, areaHa, valueCents: costCents },
        yieldPotential: { vinesPerHa: vineDensityPerHa, totalVines, baseYieldKgPerHa, densityFactor, siteGrapeSuitability, siteProductivityFactor, vineConditionFactor, potentialKg },
        terroirPotential: siteId === 'riverbend' && grapeId === 'chardonnay' ? 0.64 : 0.81,
        originPrestige: siteId === 'riverbend' ? 0.48 : 0.62,
      } };
    })()
    : { ok: false, reason: 'Choose a valid area.' },
  vesselPurchaseQuote: () => ({ ok: true, value: { costCents: 100000 } }),
  forecastLot: () => null, saleQuote: () => null,
}));
vi.mock('../../src/game/queries/ActionPreviews', () => ({
  previewCommand: (_state: CompanyState, command: { type: string; name?: string }) => command.type === 'vineyard.establish' && !command.name ? { allowed: false, reasons: ['Name required'] } : { allowed: true, reasons: [] },
  pressDestinations: () => [
    { vessel: { id: 'small', name: 'Small tank' }, preview: { allowed: false, reasons: ['Not enough capacity.'], outcome: null } },
    { vessel: { id: 'large', name: 'Large tank' }, preview: { allowed: true, reasons: [], outcome: { juiceMl: 65000, extractedPhenolics: 0.12, greenCharacterAdded: 0.02, oxygenExposureAdded: 0.04 } } },
  ],
  transferDestinations: () => [], splitDestinations: () => [], blendDestinations: () => [], contractFulfillment: () => ({ allowed: false, reasons: ['Reserve all bottles.'] }),
}));

afterEach(cleanup);

function company(): CompanyState {
  return {
    calendar: { rules: { weeksPerSeason: 12, seasonsPerYear: 4 }, date: { year: 1, season: 1, week: 1 } },
    week: 0, sequence: 1, estate: { vineyards: [], weather: { temperatureC: 16, rainMm: 12, humidity: 0.5 } },
    winery: { lots: [], archivedLots: [] }, inventory: { holdings: [], reservations: [] },
    equipment: { vessels: [], cellarTemperatureC: 14 },
    finance: { cashCents: 12000000, wageArrearsCents: 0, postings: [] },
    work: { staff: [{ id: 'alex', name: 'Alex', kgPerWeek: 600, experience: 0 }], activities: [{ id: 'harvest-1', vineyardId: 'v1', targetKg: 300, completedKg: 100, staffIds: ['alex'], priority: 1, blockedReason: null }] },
    commercial: { customers: [], contracts: [], sales: [] },
  };
}

describe('connected game interactions', () => {
  it('dispatches the named vineyard choices and respects the connection gate', async () => {
    const user = userEvent.setup();
    const state = company();
    const onCommand = vi.fn();
    const { rerender } = render(<App company={state} calendar={state.calendar} onCommand={onCommand} canAdvance />);
    await user.click(screen.getByRole('button', { name: 'Open Establish a vineyard' }));
    await user.type(screen.getByLabelText('Vineyard name'), 'West Field');
    await user.selectOptions(screen.getByLabelText('Site'), 'riverbend');
    await user.selectOptions(screen.getByLabelText('Grape'), 'chardonnay');
    expect((screen.getByLabelText('Altitude (m)') as HTMLInputElement).value).toBe('125');
    expect((screen.getByLabelText('Aspect') as HTMLSelectElement).value).toBe('south');
    await user.selectOptions(screen.getByLabelText('Aspect'), 'east');
    expect((screen.getByLabelText('Vine density (vines per hectare)') as HTMLInputElement).value).toBe('5000');
    await user.clear(screen.getByLabelText('Vine density (vines per hectare)'));
    await user.type(screen.getByLabelText('Vine density (vines per hectare)'), '5200');
    const area = screen.getByLabelText('Area (hectares)');
    await user.clear(area); await user.type(area, '2');
    expect(screen.getByText('Land cost')).toBeTruthy();
    expect(screen.getByText(money(4_375_000))).toBeTruthy();
    expect(screen.getByText(percent(0.64))).toBeTruthy();
    expect(screen.getByText(percent(0.48))).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Establish vineyard' }));
    expect(onCommand).toHaveBeenCalledWith({ type: 'vineyard.establish', name: 'West Field', siteId: 'riverbend', grapeId: 'chardonnay', altitudeM: 125, aspect: 'east', areaHa: 2, vineDensityPerHa: 5200 });
    rerender(<App company={state} calendar={state.calendar} onCommand={onCommand} canAdvance={false} />);
    expect((screen.getByRole('button', { name: 'Establish vineyard' }) as HTMLButtonElement).disabled).toBe(true);
    await user.click(screen.getByRole('button', { name: 'Establish vineyard' }));
    expect(onCommand).toHaveBeenCalledTimes(1);
  }, 15_000);

  it('shows live work and dispatches priority and cancel commands from the hideable manager', async () => {
    const user = userEvent.setup();
    const state = company();
    const onCommand = vi.fn();
    render(<App company={state} calendar={state.calendar} onCommand={onCommand} canAdvance />);
    await user.click(screen.getByRole('button', { name: 'Activity manager' }));
    const manager = screen.getByLabelText('Activity manager', { selector: 'aside' });
    expect(within(manager).getByText(/100 \/ 300 kg/)).toBeTruthy();
    const priority = within(manager).getByLabelText('Priority');
    await user.clear(priority); await user.type(priority, '2');
    await user.click(within(manager).getByRole('button', { name: 'Set priority' }));
    await user.click(within(manager).getByRole('button', { name: 'Cancel harvest' }));
    expect(onCommand).toHaveBeenNthCalledWith(1, { type: 'harvest.priority', activityId: 'harvest-1', priority: 2 });
    expect(onCommand).toHaveBeenNthCalledWith(2, { type: 'harvest.cancel', activityId: 'harvest-1' });
    await user.click(within(manager).getByRole('button', { name: 'Close activity manager' }));
    expect(screen.queryByLabelText('Activity manager', { selector: 'aside' })).toBeNull();
  }, 15_000);

  it('selects a usable press destination from the authority preview', async () => {
    const user = userEvent.setup();
    const state = company();
    const onCommand = vi.fn();
    const row = { lot: { id: 'lot-1' }, holding: { quantity: 100000, unit: 'g' }, pressingCostCents: 100 } as CellarLotView;
    render(<PressForm row={row} company={state} view={{} as never} disabled={false} onCommand={onCommand} />);
    expect((screen.getByRole('option', { name: /Small tank/ }) as HTMLOptionElement).disabled).toBe(true);
    expect((screen.getByLabelText('Press into') as HTMLSelectElement).value).toBe('large');
    expect(screen.getByLabelText('Press outcome preview').textContent).toContain('65 L juice');
    expect(screen.getByLabelText('Press outcome preview').textContent).toMatch(/0[,.]12 phenolics extracted/);
    expect(screen.getByLabelText('Press outcome preview').textContent).toMatch(/\+0[,.]04 oxygen exposure/);
    await user.click(screen.getByRole('button', { name: 'Press grapes' }));
    expect(onCommand).toHaveBeenCalledWith({ type: 'wine.press', lotId: 'lot-1', vesselId: 'large', intensity: 0.5, destem: true, skinContact: false });
  });

  it('shows all blend sources and their shares instead of presenting the dominant origin as the whole blend', () => {
    const state = company();
    const north = {
      vineyardId: 'north-vineyard', vineyardName: 'North Block', region: 'Upper Valley', siteId: 'hillside',
      grapeId: 'pinot-noir', vintage: 2028, terroirPotential: 0.8, originPrestige: 0.6,
    } as const;
    const south = {
      vineyardId: 'south-vineyard', vineyardName: 'South Block', region: 'Lower Valley', siteId: 'riverbend',
      grapeId: 'chardonnay', vintage: 2030, terroirPotential: 0.7, originPrestige: 0.4,
    } as const;
    const row = {
      lot: {
        id: 'blend-1', wineId: 'blend-1', name: 'Valley Blend', form: 'grapes',
        origin: { ...north, vineyardName: 'Dominant Only Block' }, anchors: {},
        physical: { sugarGPerL: 200, alcoholPct: 0, ageDays: 28, developmentAgeDays: 7, maturation: 0, oxygenExposure: 0, lees: 0, oak: 0 },
        processes: { fermenting: false, skinContact: false, temperatureC: 20, leesContact: false },
        parentIds: [], sources: [], history: [], bottling: null,
      },
      originSources: [{ origin: north, fraction: 0.65 }, { origin: south, fraction: 0.35 }],
      holding: { lotId: 'blend-1', quantity: 1000, unit: 'g', location: 'harvest', vesselId: null },
      assessment: { quality: 0.7, structure: { score: 0.7, axes: {} }, taste: { score: 0.6, axes: {} }, descriptors: [], faults: [] },
      status: 'Harvested grapes', available: 1000, reserved: 0, maximumBottles: 0,
      pressingCostCents: 100, maximumBottlingCostCents: null,
      bottlingReadiness: { ready: false, reasons: ['Press the grapes first.'] }, vesselName: 'Harvest receiving',
    } as unknown as CellarLotView;
    const view = { ...companyView(state), lots: [row], activeLots: [row] };
    const onCommand = vi.fn();

    render(<Cellar company={state} view={view as never} disabled={false} onCommand={onCommand} />);

    expect(screen.getAllByText(/North Block \(pinot noir 2028, 65\s*%\) \+ South Block \(chardonnay 2030, 35\s*%\)/)).toHaveLength(3);
    expect(screen.queryByText(/Dominant Only Block/)).toBeNull();
    expect(screen.getByText(/Quality is based on structure fit, adjusted once for the strongest current physical risk/)).toBeTruthy();
    const sourceDetails = [...document.querySelectorAll('.game-detail-content li')].map(item => item.textContent);
    expect(sourceDetails).toEqual([
      `North Block · Upper Valley · ${percentage(0.65, 0)}: Terroir Potential ${percent(0.8)} · Origin Prestige ${percent(0.6)}`,
      `South Block · Lower Valley · ${percentage(0.35, 0)}: Terroir Potential ${percent(0.7)} · Origin Prestige ${percent(0.4)}`,
    ]);
    expect(screen.getByText('Wine age').nextElementSibling?.textContent).toBe('7 days');
    expect(screen.getByText('Lot age').nextElementSibling?.textContent).toBe('28 days');
  });
});
