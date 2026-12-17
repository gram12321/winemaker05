import { useEffect, useId, useRef } from 'react';
import type { CompanyView } from '../../game/queries/CompanyView';
import type { AspectOption } from '../../game/vineyard/types';
import { decimal, integer, money, percentage, RatingValue } from './common';
import './VineyardDetails.css';

type VineyardRow = CompanyView['vineyards'][number];

export function VineyardDetails({ row, aspectOptions, soilOptions, currentYear, open, onClose }: {
  row: VineyardRow;
  aspectOptions: readonly AspectOption[];
  soilOptions: CompanyView['soilOptions'];
  currentYear: number;
  open: boolean;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const { vineyard, site, grape, origin, landAppraisal } = row;
  const selectedAspect = aspectOptions.find(option => option.id === vineyard.aspect)?.name ?? vineyard.aspect;
  const vineAgeYears = Math.max(0, currentYear - vineyard.plantedYear);
  const soilNames = site.soilTypes.map(soilId => soilOptions.find(option => option.id === soilId)?.name ?? soilId);
  const yieldPotential = row.yieldPotential;

  function closeDialog() {
    const dialog = dialogRef.current;
    if (!dialog?.open) return;
    dialog.close();
    onClose();
  }

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return <dialog
    className="vineyard-dialog"
    ref={dialogRef}
    aria-labelledby={titleId}
    aria-describedby={descriptionId}
    onCancel={event => {
      event.preventDefault();
      event.stopPropagation();
      closeDialog();
    }}
    onKeyDown={event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        closeDialog();
      }
    }}
    onClick={event => {
      if (event.target === event.currentTarget) closeDialog();
    }}
  >
    <div className="vineyard-dialog-header">
      <div>
        <span className="eyebrow">VINEYARD DETAILS</span>
        <h2 id={titleId}>{vineyard.name}</h2>
        <p>{site.name} · {site.region} · {grape.name} · crop year {vineyard.cropYear}</p>
      </div>
      <button className="vineyard-dialog-close" type="button" aria-label={`Close details for ${vineyard.name}`} onClick={closeDialog}>×</button>
    </div>
    <p className="vineyard-dialog-intro" id={descriptionId}>
      Land, vineyard and current crop details from your company records.
    </p>

    <div className="vineyard-dialog-content">
      <dl className="vineyard-highlights" aria-label="Vineyard summary">
        <div><dt>Area</dt><dd>{decimal(vineyard.areaHa, 2)} ha</dd></div>
        <div><dt>Land value</dt><dd>{money(landAppraisal.valueCents)}</dd></div>
        <div><dt>Value per hectare</dt><dd>{money(landAppraisal.pricePerHaCents)} / ha</dd></div>
        <div><dt>Planted</dt><dd>{integer(vineyard.plantedYear)}</dd></div>
      </dl>

      <div className="vineyard-detail-grid">
        <section className="vineyard-detail-card" aria-labelledby={`${titleId}-land-title`}>
          <span className="eyebrow">LOCATION &amp; TERRAIN</span>
          <h3 id={`${titleId}-land-title`}>Site profile</h3>
          <dl className="vineyard-facts">
            <div><dt>Location</dt><dd>{site.name}, {site.region}</dd></div>
            <div><dt>Soils</dt><dd>{soilNames.length ? soilNames.join(', ') : 'Not specified'}</dd></div>
            <div><dt>Altitude</dt><dd>{decimal(vineyard.altitudeM, 0)} m</dd></div>
            <div><dt>Regional altitude range</dt><dd>{integer(landAppraisal.altitudeRangeM[0])}–{integer(landAppraisal.altitudeRangeM[1])} m</dd></div>
            <div><dt>Optimal altitude range</dt><dd>{integer(landAppraisal.altitudeOptimalRangeM[0])}–{integer(landAppraisal.altitudeOptimalRangeM[1])} m</dd></div>
            <div><dt>Selected aspect</dt><dd>{selectedAspect} · <RatingValue value={landAppraisal.aspectRating} /></dd></div>
            <div><dt>Altitude suitability</dt><dd><RatingValue value={landAppraisal.altitudeRating} /></dd></div>
          </dl>
          <p className="vineyard-detail-note">Soils describe the site. The 05 growth model uses drainage, sunlight and fertility as its physical site inputs. Aspect scores describe suitability for this site; altitude suitability compares the selected elevation with the site's preferred range.</p>
          <h4>Aspect suitability by direction</h4>
          <dl className="vineyard-aspect-list" aria-label="Aspect suitability by direction">
            {aspectOptions.map(option => <div key={option.id} data-selected={option.id === vineyard.aspect}>
              <dt>{option.name}{option.id === vineyard.aspect && <span className="vineyard-selected-tag">Selected</span>}</dt>
              <dd><RatingValue value={site.aspectSuitability[option.id]} /></dd>
            </div>)}
          </dl>
        </section>

        <section className="vineyard-detail-card" aria-labelledby={`${titleId}-value-title`}>
          <span className="eyebrow">LAND VALUE</span>
          <h3 id={`${titleId}-value-title`}>Appraisal breakdown</h3>
          <dl className="vineyard-facts">
            <div><dt>Regional price band</dt><dd>{money(landAppraisal.landPriceBandCentsPerHa[0])}–{money(landAppraisal.landPriceBandCentsPerHa[1])} / ha</dd></div>
            <div><dt>Altitude suitability factor</dt><dd><RatingValue value={landAppraisal.altitudeRating} /></dd></div>
            <div><dt>Aspect suitability factor</dt><dd><RatingValue value={landAppraisal.aspectRating} /></dd></div>
            <div><dt>Regional modifier</dt><dd><RatingValue value={landAppraisal.regionalModifier} /></dd></div>
            <div><dt>Calculated price</dt><dd>{money(landAppraisal.pricePerHaCents)} / ha</dd></div>
            <div><dt>Total land value</dt><dd>{money(landAppraisal.valueCents)}</dd></div>
          </dl>
          <p className="vineyard-detail-note">The regional modifier combines altitude and aspect suitability to place the hectare price within the site's regional price band. Total value uses that price and the vineyard area.</p>
        </section>

        <section className="vineyard-detail-card" aria-labelledby={`${titleId}-origin-title`}>
          <span className="eyebrow">GRAPE &amp; ORIGIN</span>
          <h3 id={`${titleId}-origin-title`}>Suitability and reputation</h3>
          <dl className="vineyard-facts">
            <div><dt>Planted grape</dt><dd>{grape.name} · {grape.color} grape</dd></div>
            <div><dt>Vine age</dt><dd>{vineAgeYears === 0 ? 'Newly planted' : `${integer(vineAgeYears)} ${vineAgeYears === 1 ? 'year' : 'years'}`}</dd></div>
            <div><dt>Vine density</dt><dd>{integer(vineyard.vineDensityPerHa)} vines/ha</dd></div>
            <div><dt>Estimated total vines</dt><dd>{integer(yieldPotential.totalVines)}</dd></div>
            <div><dt>Terroir Potential</dt><dd><RatingValue value={origin.terroirPotential} /></dd></div>
            <div><dt>Origin Prestige</dt><dd><RatingValue value={origin.originPrestige} /></dd></div>
            <div><dt>Vineyard condition</dt><dd><RatingValue value={vineyard.condition} /></dd></div>
          </dl>
          <p className="vineyard-detail-note">Terroir Potential describes the agricultural contribution of this site and grape. Origin Prestige is a separate commercial reputation value.</p>
        </section>

        <section className="vineyard-detail-card" aria-labelledby={`${titleId}-crop-title`}>
          <span className="eyebrow">CURRENT VINTAGE</span>
          <h3 id={`${titleId}-crop-title`}>Growth and harvest</h3>
          <dl className="vineyard-facts">
            <div><dt>Crop year</dt><dd>{integer(vineyard.cropYear)}</dd></div>
            <div><dt>Crop produced</dt><dd>{decimal(vineyard.cropKg, 3)} kg</dd></div>
            <div><dt>Ripeness</dt><dd><RatingValue value={vineyard.ripeness} /></dd></div>
            <div><dt>Ripe fruit on vines</dt><dd>{decimal(row.harvestableKg, 3)} kg</dd></div>
            <div><dt>Harvested so far</dt><dd>{decimal(vineyard.harvestedKg, 3)} kg</dd></div>
            <div><dt>Fruit lost</dt><dd>{decimal(vineyard.lostKg, 3)} kg</dd></div>
            <div><dt>Noble rot</dt><dd><RatingValue value={vineyard.nobleRot} /></dd></div>
            <div><dt>Grey rot</dt><dd><RatingValue value={vineyard.rot} meaning="lower" /></dd></div>
          </dl>
          <p className="vineyard-detail-note">Crop produced includes fruit already harvested or lost. Ripe fruit on the vines is the standing ripe crop; feasible harvest work also depends on staff and receiving capacity.</p>
        </section>

        <section className="vineyard-detail-card" aria-labelledby={`${titleId}-yield-title`}>
          <span className="eyebrow">FULL-SEASON POTENTIAL</span>
          <h3 id={`${titleId}-yield-title`}>Yield potential breakdown</h3>
          <dl className="vineyard-facts">
            <div><dt>Potential yield</dt><dd>{decimal(yieldPotential.potentialKg, 3)} kg</dd></div>
            <div><dt>Base yield</dt><dd>{decimal(yieldPotential.baseYieldKgPerHa, 3)} kg/ha</dd></div>
            <div><dt>Vine density factor</dt><dd>{decimal(yieldPotential.densityFactor, 2)}×</dd></div>
            <div><dt>Site / grape suitability</dt><dd><RatingValue value={yieldPotential.siteGrapeSuitability} /></dd></div>
            <div><dt>Site productivity factor</dt><dd>{decimal(yieldPotential.siteProductivityFactor, 2)}×</dd></div>
            <div><dt>Vine condition factor</dt><dd><RatingValue value={yieldPotential.vineConditionFactor} /></dd></div>
          </dl>
          <p className="vineyard-detail-note">Potential uses base yield per hectare × area × density factor × site/grape suitability × site productivity × current vine condition. It is before seasonal growth and actual weekly weather, so it is not a forecast or promise. If vine condition later worsens, potential can fall below crop already produced this year; that production remains recorded. Estimated total vines are rounded from area × density and are shown separately.</p>
        </section>
      </div>
    </div>

    <div className="vineyard-dialog-footer">
      <span>Current state from your vineyard portfolio.</span>
      <button type="button" onClick={closeDialog}>Close</button>
    </div>
  </dialog>;
}
