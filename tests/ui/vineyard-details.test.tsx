// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { companyView } from '../../src/game/queries/CompanyView';
import { VineyardDetails } from '../../src/components/game/VineyardDetails';
import { integer } from '../../src/components/game/common';
import { apply } from '../helpers/CoreScenario';
import { companyStateAt as createCompanyStateAt } from '../helpers/CompanyState';

const dialogMethodDescriptors = {
  showModal: Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, 'showModal'),
  close: Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, 'close'),
};

beforeEach(() => {
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    configurable: true,
    value: vi.fn(function (this: HTMLDialogElement) { this.setAttribute('open', ''); }),
  });
  Object.defineProperty(HTMLDialogElement.prototype, 'close', {
    configurable: true,
    value: vi.fn(function (this: HTMLDialogElement) { this.removeAttribute('open'); }),
  });
});

afterEach(() => {
  cleanup();
  for (const [method, descriptor] of Object.entries(dialogMethodDescriptors)) {
    if (descriptor) Object.defineProperty(HTMLDialogElement.prototype, method, descriptor);
    else Reflect.deleteProperty(HTMLDialogElement.prototype, method);
  }
});

function vineyardView() {
  const state = apply(createCompanyStateAt(), {
    type: 'vineyard.establish',
    name: 'North Terrace',
    siteId: 'hillside',
    grapeId: 'pinot-noir',
    areaHa: 0.2,
    altitudeM: 365,
    aspect: 'southeast',
    vineDensityPerHa: 5000,
  });
  const view = companyView(state);
  const row = view.vineyards[0];
  if (!row) throw new Error('Expected the established vineyard in the company view.');
  return { row, aspectOptions: view.aspectOptions, soilOptions: view.soilOptions, currentYear: view.calendar.date.year };
}

describe('vineyard details', () => {
  it('shows the current 05 site appraisal, vine and harvest facts in an accessible modal', async () => {
    const user = userEvent.setup();
    const { row, aspectOptions, soilOptions, currentYear } = vineyardView();
    const onClose = vi.fn();
    const rendered = render(<VineyardDetails row={row} aspectOptions={aspectOptions} soilOptions={soilOptions} currentYear={currentYear + 4} open onClose={onClose} />);

    expect(screen.getByRole('dialog', { name: 'North Terrace' })).toBeTruthy();
    expect(screen.getByText('Appraisal breakdown')).toBeTruthy();
    expect(screen.getByText('Regional price band')).toBeTruthy();
    expect(screen.getByText('Optimal altitude range')).toBeTruthy();
    expect(screen.getByText('Soils')).toBeTruthy();
    expect(screen.getByText('Gravel, Loam')).toBeTruthy();
    expect(screen.getByLabelText('Aspect suitability by direction')).toBeTruthy();
    expect(screen.getByText('Terroir Potential')).toBeTruthy();
    expect(screen.getByText('Origin Prestige')).toBeTruthy();
    expect(screen.getByText('4 years')).toBeTruthy();
    expect(screen.getByText('Vine density')).toBeTruthy();
    expect(screen.getByText(`${integer(5000)} vines/ha`)).toBeTruthy();
    expect(screen.getByText('Estimated total vines')).toBeTruthy();
    expect(screen.getByText('Crop produced')).toBeTruthy();
    expect(screen.getByText('Ripe fruit on vines')).toBeTruthy();
    expect(screen.getByText('Harvested so far')).toBeTruthy();
    expect(screen.getByText('Fruit lost')).toBeTruthy();
    expect(screen.getByText('Yield potential breakdown')).toBeTruthy();
    expect(screen.getByText(/before seasonal growth and actual weekly weather, so it is not a forecast or promise/)).toBeTruthy();
    expect(screen.getAllByText(/Southeast/).length).toBeGreaterThan(0);

    rendered.rerender(<VineyardDetails row={row} aspectOptions={aspectOptions} soilOptions={soilOptions} currentYear={row.vineyard.plantedYear - 1} open onClose={onClose} />);
    expect(screen.getByText('Newly planted')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Close details for North Terrace' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
