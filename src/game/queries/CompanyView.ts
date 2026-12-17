import type { CompanyState } from '../core/CompanyState';
import type { PhysicalLot } from '../wine/types';
import type { BuyerId } from '../commercial/types';
import { BOTTLE_ML, DAYS_PER_WEEK, success } from '../core/Numbers';
import { ASPECTS, GRAPES, SITES, SOIL_OPTIONS } from '../vineyard/Catalog';
import { createWineOrigin, landValueAppraisal } from '../vineyard/Origin';
import { createVineyard, vineyardYieldPotential, VINEYARD_DENSITY_RULES } from '../vineyard/Rules';
import { assessWine } from '../evaluation/Assessment';
import { canBottle, MIN_FERMENTABLE_SUGAR_G_PER_L } from '../wine/Operations';
import { developStoredLot } from '../simulation/DevelopStoredLot';
import { diagnoseWine, hasSeverePhysicalFault } from '../wine/Risks';
import { maturityOutlook } from '../wine/Maturation';
import { vesselCapacityFreeMl } from '../equipment/Rules';
import { availableQuantity, harvestStorageFreeG, reservedBottles } from '../inventory/Rules';
import { progressHarvestWork } from '../work/Rules';
import { contractEligibility, quoteWine } from '../commercial/Rules';
import { vesselPurchase } from '../equipment/Rules';
import { pressingCostCents, bottlingCostCents } from '../finance/ProcessingCosts';
import type { AspectId, GrapeId, SiteId } from '../vineyard/types';
import type { VesselMaterial } from '../equipment/types';

/** Current-condition scenario, never consumes a live random stream or commits. */
export function forecastLot(state: CompanyState, lot: PhysicalLot, weeks = 12) {
  const holding = state.inventory.holdings.find(h => h.lotId === lot.id)!;
  const vessel = state.equipment.vessels.find(v => v.id === holding.vesselId) ?? null;
  const occupiedMl = vessel ? state.inventory.holdings.filter(h => h.vesselId === vessel.id).reduce((sum, h) => sum + h.quantity, 0) : 0;
  const future = developStoredLot({ lot, holding, vessel, cellarTemperatureC: state.equipment.cellarTemperatureC, occupiedMl, days: weeks * DAYS_PER_WEEK }).lot;
  const before = assessWine(lot);
  const after = assessWine(future);
  return {
    weeks, quality: after.quality,
    change: after.quality - before.quality,
    trajectory: after.quality > before.quality + 0.015 ? 'Improving' : after.quality < before.quality - 0.015 ? 'Declining' : 'Stable',
    assumption: `${weeks} weeks under the current vessel, temperature and process settings. This is a scenario, not a guaranteed drinking window.`,
  };
}

export function operationalStatus(lot: PhysicalLot): string {
  if (lot.form === 'grapes') return 'Harvested grapes — press soon';
  if (lot.processes.fermenting) return diagnoseWine(lot).some(fault => fault.code === 'stuck-fermentation') ? 'Fermentation stalled — review temperature and restart' : 'Fermenting';
  if (lot.form === 'must') return 'Must — start fermentation';
  if (hasSeverePhysicalFault(lot)) return 'At risk';
  const outlook = maturityOutlook(lot);
  if (outlook.label === 'Declining') return 'Past its maturity window';
  if (outlook.label === 'In maturity window') return 'In its maturity window';
  return lot.form === 'bottled' ? 'Bottled — developing' : 'Maturing in vessel';
}

function fermentationActionLabel(lot: PhysicalLot): string {
  if (lot.processes.fermenting) return 'Update / restart fermentation';
  return lot.physical.sugarGPerL > MIN_FERMENTABLE_SUGAR_G_PER_L
    ? 'Start fermentation'
    : 'Configure dry wine settings';
}

/** All cross-domain calculations consumed by React live in this read layer. */
export function companyView(state: CompanyState) {
  const workPreview = progressHarvestWork(state.work, state.estate.vineyards, state.estate.weather, harvestStorageFreeG(state.inventory) / 1000, state.finance.wageArrearsCents > 0);
  const vineyards = state.estate.vineyards.map(vineyard => {
    const site = SITES[vineyard.siteId];
    const landAppraisal = landValueAppraisal(site, vineyard.altitudeM, vineyard.aspect, vineyard.areaHa);
    return {
      vineyard, grape: GRAPES[vineyard.grapeId], site, origin: createWineOrigin(vineyard),
      harvestableKg: vineyard.ripeKg, landValueCents: landAppraisal.valueCents, landAppraisal,
      yieldPotential: vineyardYieldPotential(vineyard),
    };
  });
  const lots = state.winery.lots.map(lot => {
    const holding = state.inventory.holdings.find(h => h.lotId === lot.id)!;
    const assessment = assessWine(lot);
    const reserved = reservedBottles(state.inventory, lot.id);
    return {
      lot, holding, assessment, status: operationalStatus(lot), fermentationActionLabel: fermentationActionLabel(lot),
      originSources: lot.sources.map(source => ({ origin: source.origin, fraction: source.fraction })),
      available: availableQuantity(state.inventory, lot.id), reserved,
      maximumBottles: holding.unit === 'ml' ? Math.floor(holding.quantity / BOTTLE_ML) : 0,
      pressingCostCents: holding.unit === 'g' ? pressingCostCents(holding.quantity) : null,
      maximumBottlingCostCents: holding.unit === 'ml' ? bottlingCostCents(Math.floor(holding.quantity / BOTTLE_ML)) : null,
      bottlingReadiness: canBottle(lot),
      vesselName: state.equipment.vessels.find(v => v.id === holding.vesselId)?.name ?? (holding.location === 'cellar' ? 'Bottle cellar' : 'Harvest receiving'),
    };
  });
  const vessels = state.equipment.vessels.map(vessel => {
    const vesselHoldings = state.inventory.holdings.filter(holding => holding.vesselId === vessel.id && holding.unit === 'ml');
    const occupiedMl = vesselHoldings.reduce((sum, holding) => sum + holding.quantity, 0);
    const freeMl = vesselCapacityFreeMl(vessel, state.inventory.holdings);
    return {
      vessel, freeMl, occupiedMl,
      fillRatio: vessel.capacityMl > 0 ? 1 - freeMl / vessel.capacityMl : 0,
      occupants: vesselHoldings.map(holding => state.winery.lots.find(lot => lot.id === holding.lotId)!),
    };
  });
  const activeLots = lots.filter(row => row.lot.form !== 'bottled');
  const bottledLots = lots.filter(row => row.lot.form === 'bottled');
  const bottlesInCellar = state.inventory.holdings.filter(holding => holding.unit === 'bottle').reduce((sum, holding) => sum + holding.quantity, 0);
  return {
    week: state.week, calendar: state.calendar, weather: state.estate.weather,
    finance: state.finance,
    grapeOptions: Object.values(GRAPES), siteOptions: Object.values(SITES), aspectOptions: ASPECTS,
    soilOptions: SOIL_OPTIONS, vineyardDensityRules: VINEYARD_DENSITY_RULES,
    vineyards,
    lots,
    activeLots,
    bottledLots,
    archivedLots: state.winery.archivedLots,
    vessels,
    cellarTemperatureC: state.equipment.cellarTemperatureC,
    work: state.work, workPreview,
    harvestStorageFreeG: harvestStorageFreeG(state.inventory),
    customers: state.commercial.customers,
    contracts: state.commercial.contracts.map(contract => ({ contract, reserved: state.inventory.reservations.filter(r => r.contractId === contract.id).reduce((sum, r) => sum + r.bottles, 0), eligibleLots: lots.filter(row => contractEligibility(contract, row.lot, row.assessment, 1, state.week).eligible).map(row => row.lot.id) })),
    reservations: state.inventory.reservations,
    sales: state.commercial.sales,
    summary: {
      vineyardCount: state.estate.vineyards.length,
      harvestReadyVineyardCount: vineyards.filter(row => row.harvestableKg > 0).length,
      liveLotCount: lots.length,
      activeLotCount: activeLots.length,
      bottlesInCellar,
      bottledLotCount: bottledLots.length,
      harvestableKg: vineyards.reduce((sum, row) => sum + row.harvestableKg, 0),
      harvestedKg: state.estate.vineyards.reduce((sum, vineyard) => sum + vineyard.harvestedKg, 0),
      activeHarvests: state.work.activities.length,
      vesselCount: vessels.length,
      occupiedVesselCount: vessels.filter(row => row.occupants.length > 0).length,
      totalRevenueCents: state.commercial.sales.reduce((sum, sale) => sum + sale.revenueCents, 0),
      saleCount: state.commercial.sales.length,
      landAssetsCents: vineyards.reduce((sum, row) => sum + row.landValueCents, 0),
      activeCommitments: state.commercial.contracts.filter(c => c.status === 'accepted').length,
    },
  };
}

export function saleQuote(state: CompanyState, lotId: string, buyerId: BuyerId, bottles: number) {
  const lot = state.winery.lots.find(l => l.id === lotId);
  const customer = state.commercial.customers.find(c => c.id === buyerId);
  return lot && customer ? quoteWine(lot, assessWine(lot), buyerId, customer.relationship, bottles) : null;
}

export type CompanyView = ReturnType<typeof companyView>;
export type CellarLotView = CompanyView['lots'][number];

/** The same initial condition and land cost used by the establishment command. */
export function vineyardEstablishmentPreview(siteId: SiteId, grapeId: GrapeId, areaHa: number, altitudeM: number, aspect: AspectId, vineDensityPerHa: number) {
  const result = createVineyard({ id: 'preview-vineyard', name: 'Preview vineyard', siteId, grapeId, areaHa, altitudeM, aspect, vineDensityPerHa, year: 0 });
  if (!result.ok) return result;
  const origin = createWineOrigin(result.value.vineyard);
  return success({
    costCents: result.value.costCents,
    landAppraisal: result.value.landAppraisal,
    yieldPotential: vineyardYieldPotential(result.value.vineyard),
    terroirPotential: origin.terroirPotential,
    originPrestige: origin.originPrestige,
  });
}

export function vesselPurchaseQuote(material: VesselMaterial, capacityLitres: number) {
  return vesselPurchase({ id: 'preview-vessel', material, capacityLitres });
}
