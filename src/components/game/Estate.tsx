import { useState } from 'react';
import { vineyardEstablishmentPreview } from '../../game/queries/CompanyView';
import { previewCommand } from '../../game/queries/ActionPreviews';
import type { AspectId, GrapeId, SiteId } from '../../game/vineyard/types';
import { ActivityList, decimal, Empty, integer, money, percentage, RatingValue, type GameProps } from './common';
import { VineyardDetails } from './VineyardDetails';

function middleAltitude(range: readonly [number, number]): number {
  return Math.round((range[0] + range[1]) / 2);
}

function EstablishVineyard({ company, view, disabled, onCommand }: GameProps) {
  const [name, setName] = useState('');
  const [siteId, setSiteId] = useState<SiteId>('hillside');
  const [grapeId, setGrapeId] = useState<GrapeId>('pinot-noir');
  const [areaHa, setAreaHa] = useState(1);
  const densityRules = view.vineyardDensityRules;
  const [vineDensityPerHa, setVineDensityPerHa] = useState<number>(densityRules.defaultVinesPerHa);
  const [altitudeM, setAltitudeM] = useState(() => {
    const site = view.siteOptions.find(option => option.id === 'hillside') ?? view.siteOptions[0];
    return site ? middleAltitude(site.altitudeOptimalRangeM) : 0;
  });
  const [aspect, setAspect] = useState<AspectId>(() => view.aspectOptions.find(option => option.id === 'south')?.id ?? 'south');
  const site = view.siteOptions.find(option => option.id === siteId);
  const aspectName = view.aspectOptions.find(option => option.id === aspect)?.name ?? aspect;
  const establishmentPreview = vineyardEstablishmentPreview(siteId, grapeId, areaHa, altitudeM, aspect, vineDensityPerHa);
  const command = { type: 'vineyard.establish' as const, name: name.trim(), siteId, grapeId, areaHa, altitudeM, aspect, vineDensityPerHa };
  const commandPreview = previewCommand(company, command);

  function changeSite(nextSiteId: SiteId) {
    setSiteId(nextSiteId);
    const nextSite = view.siteOptions.find(option => option.id === nextSiteId);
    if (nextSite) setAltitudeM(middleAltitude(nextSite.altitudeOptimalRangeM));
  }

  return <form className="game-card game-form" data-game-focus="estate-establish" tabIndex={-1} onSubmit={event => { event.preventDefault(); onCommand(command); }}>
    <span className="eyebrow">GROW SOMETHING DISTINCTIVE</span><h2>Establish a vineyard</h2>
    <label>Vineyard name<input required maxLength={80} value={name} onChange={event => setName(event.target.value)} placeholder="Name your vineyard" /></label>
    <div className="game-form-grid">
      <label>Site<select value={siteId} onChange={event => changeSite(event.target.value as SiteId)}>{view.siteOptions.map(option => <option key={option.id} value={option.id}>{option.name} · {option.region}</option>)}</select></label>
      <label>Grape<select value={grapeId} onChange={event => setGrapeId(event.target.value as GrapeId)}>{view.grapeOptions.map(grape => <option key={grape.id} value={grape.id}>{grape.name}</option>)}</select></label>
    </div>
    <label>Area (hectares)<input type="number" required min="0.01" max="100" step="0.01" value={areaHa} onChange={event => setAreaHa(Number(event.target.value))} /></label>
    <label>Vine density (vines per hectare)<input type="number" required min={densityRules.minVinesPerHa} max={densityRules.maxVinesPerHa} step="1" value={vineDensityPerHa} onChange={event => setVineDensityPerHa(Number(event.target.value))} /></label>
    <div className="game-form-grid">
      <label>Altitude (m)<input type="number" required min={site?.altitudeRangeM[0] ?? 0} max={site?.altitudeRangeM[1] ?? 10000} step="1" value={altitudeM} onChange={event => setAltitudeM(Number(event.target.value))} /></label>
      <label>Aspect<select value={aspect} onChange={event => setAspect(event.target.value as AspectId)}>{view.aspectOptions.map(option => <option key={option.id} value={option.id}>{option.name}</option>)}</select></label>
    </div>
    {site && <p className="vineyard-form-note">{site.name} · {site.region} · altitude range {site.altitudeRangeM[0]}–{site.altitudeRangeM[1]} m · selected aspect {aspectName}</p>}
    {establishmentPreview.ok ? <>
      <dl className="game-metrics" aria-label="Establishment appraisal preview">
        <div><dt>Land cost</dt><dd>{money(establishmentPreview.value.costCents)}</dd></div>
        <div><dt>Price per hectare</dt><dd>{money(establishmentPreview.value.landAppraisal.pricePerHaCents)} / ha</dd></div>
        <div><dt>Regional price band</dt><dd>{money(establishmentPreview.value.landAppraisal.landPriceBandCentsPerHa[0])}–{money(establishmentPreview.value.landAppraisal.landPriceBandCentsPerHa[1])} / ha</dd></div>
        <div><dt>Altitude suitability</dt><dd><RatingValue value={establishmentPreview.value.landAppraisal.altitudeRating} /></dd></div>
        <div><dt>Aspect suitability</dt><dd><RatingValue value={establishmentPreview.value.landAppraisal.aspectRating} /></dd></div>
        <div><dt>Regional modifier</dt><dd><RatingValue value={establishmentPreview.value.landAppraisal.regionalModifier} /></dd></div>
        <div><dt>Terroir Potential</dt><dd><RatingValue value={establishmentPreview.value.terroirPotential} /></dd></div>
        <div><dt>Origin Prestige</dt><dd><RatingValue value={establishmentPreview.value.originPrestige} /></dd></div>
      </dl>
      <YieldPotentialPreview value={establishmentPreview.value.yieldPotential} />
      <p className="vineyard-form-note">The regional modifier averages altitude and aspect suitability to calculate price per hectare. Terroir Potential is agricultural; Origin Prestige is commercial reputation.</p>
      <p>Cash: {money(view.finance.cashCents)}</p>
    </> : <p className="game-warning">{establishmentPreview.reason}</p>}
    {name.trim() && !commandPreview.allowed && <p className="game-warning">{commandPreview.reasons.join(' ')}</p>}
    <button className="game-primary" disabled={disabled || !establishmentPreview.ok || !commandPreview.allowed}>Establish vineyard</button>
  </form>;
}

function YieldPotentialPreview({ value }: { value: GameProps['view']['vineyards'][number]['yieldPotential'] }) {
  return <section className="vineyard-yield-preview" aria-label="Full-season yield potential preview">
    <div className="vineyard-yield-preview-heading"><span>Full-season yield potential</span><strong>{decimal(value.potentialKg, 3)} kg</strong></div>
    <p>{integer(value.totalVines)} estimated vines · {integer(value.vinesPerHa)} vines/ha</p>
    <details>
      <summary>Yield factors</summary>
      <dl className="vineyard-yield-factors">
        <div><dt>Base yield</dt><dd>{decimal(value.baseYieldKgPerHa, 3)} kg/ha</dd></div>
        <div><dt>Density factor</dt><dd>{decimal(value.densityFactor, 2)}×</dd></div>
        <div><dt>Site / grape suitability</dt><dd><RatingValue value={value.siteGrapeSuitability} /></dd></div>
        <div><dt>Site productivity factor</dt><dd>{decimal(value.siteProductivityFactor, 2)}×</dd></div>
        <div><dt>Vine condition factor</dt><dd><RatingValue value={value.vineConditionFactor} /></dd></div>
      </dl>
    </details>
    <p className="vineyard-form-note">This full-season potential uses current vine condition and is before seasonal growth and actual weekly weather, so it is not a forecast or promise.</p>
  </section>;
}

function VineyardCard({ row, company, view, disabled, onCommand }: { row: GameProps['view']['vineyards'][number] } & GameProps) {
  const [requestedKg, setKilograms] = useState<number | null>(null);
  const [staffIds, setStaffIds] = useState<string[]>(view.work.staff.map(worker => worker.id));
  const [detailsOpen, setDetailsOpen] = useState(false);
  const { vineyard, grape, site, origin, landAppraisal } = row;
  const kilograms = requestedKg ?? row.harvestableKg;
  const command = { type: 'harvest.start' as const, vineyardId: vineyard.id, kilograms, staffIds };
  const preview = previewCommand(company, command);

  return <article className="game-card">
    <div className="game-card-heading vineyard-card-heading">
      <div><span className="eyebrow">{site.region.toUpperCase()} · {grape.name.toUpperCase()}</span><h3>{vineyard.name}</h3></div>
      <div className="vineyard-card-actions"><span className="game-tag">{decimal(vineyard.areaHa, 2)} ha</span><button type="button" onClick={() => setDetailsOpen(true)}>Vineyard details</button></div>
    </div>
    <p>{site.name} · {decimal(vineyard.altitudeM, 0)} m · {view.aspectOptions.find(option => option.id === vineyard.aspect)?.name ?? vineyard.aspect} · crop year {vineyard.cropYear}</p>
    <dl className="game-metrics">
      <div><dt>Land value</dt><dd>{money(landAppraisal.valueCents)}</dd></div>
      <div><dt>Terroir Potential</dt><dd><RatingValue value={origin.terroirPotential} /></dd></div>
      <div><dt>Origin Prestige</dt><dd><RatingValue value={origin.originPrestige} /></dd></div>
      <div><dt>Ripeness</dt><dd><RatingValue value={vineyard.ripeness} /></dd></div>
      <div><dt>Condition</dt><dd><RatingValue value={vineyard.condition} /></dd></div>
      <div><dt>Harvestable now</dt><dd>{decimal(row.harvestableKg, 3)} kg</dd></div>
      <div><dt>Harvested</dt><dd>{decimal(vineyard.harvestedKg, 3)} kg</dd></div>
    </dl>
    <dl className="game-metrics">
      <div><dt>Noble rot</dt><dd>{percentage(vineyard.nobleRot)}</dd></div>
      <div><dt>Grey rot</dt><dd><RatingValue value={vineyard.rot} meaning="lower" /></dd></div>
    </dl>
    <form className="game-form" onSubmit={event => { event.preventDefault(); onCommand(command); }}>
      <label>Harvest target (kg)<input type="number" min="0.001" step="0.001" required value={kilograms} onChange={event => setKilograms(Number(event.target.value))} /></label>
      <fieldset><legend>Harvest team</legend><div className="game-checks">{view.work.staff.map(worker => <label key={worker.id}><input type="checkbox" checked={staffIds.includes(worker.id)} onChange={event => setStaffIds(current => event.target.checked ? [...current, worker.id] : current.filter(id => id !== worker.id))} />{worker.name} · {decimal(worker.kgPerWeek)} kg/week</label>)}</div></fieldset>
      {!preview.allowed && <p className="game-warning">{preview.reasons.join(' ')}</p>}
      <button disabled={disabled || !preview.allowed}>Start harvest</button>
    </form>
    <VineyardDetails row={row} aspectOptions={view.aspectOptions} soilOptions={view.soilOptions} currentYear={view.calendar.date.year} open={detailsOpen} onClose={() => setDetailsOpen(false)} />
  </article>;
}

export function Estate(props: GameProps) {
  const { view } = props;
  return <div className="game-layout"><div className="game-stack" data-game-focus="estate-vineyards" tabIndex={-1}>
    <div className="game-banner"><div><span className="eyebrow">THE GROWING SEASON</span><h2>Your vineyards</h2><p>Weather: {decimal(view.weather.temperatureC)}°C · {decimal(view.weather.rainMm)} mm rain · {percentage(view.weather.humidity)} humidity. Harvest receiving: {quantityKg(view.harvestStorageFreeG)} free.</p></div></div>
    {view.vineyards.length ? view.vineyards.map(row => <VineyardCard key={row.vineyard.id} row={row} {...props} />) : <section className="game-card game-estate-empty">
      <h2>Your first vineyard</h2>
      <Empty>Choose a site, grape, altitude and aspect to establish a vineyard and begin growing your first crop.</Empty>
      {props.onSceneObjectSelect && <button type="button" className="game-primary" onClick={() => props.onSceneObjectSelect?.('estate-grounds')}>Establish a vineyard</button>}
    </section>}
    <section className="game-card" data-game-focus="estate-work" tabIndex={-1}><h2>Work in progress</h2><ActivityList {...props} /></section>
  </div><EstablishVineyard {...props} /></div>;
}

function quantityKg(grams: number) { return `${decimal(grams / 1000, 3)} kg`; }
