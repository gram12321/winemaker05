// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createCompanyState } from '../../src/game/core/CompanyState';
import { decideCommand } from '../../src/game/core/decideCommand';

vi.mock('../../src/scene/SceneCanvas', () => ({ SceneCanvas: () => null }));

import App from '../../src/App';

const dialogMethodDescriptors = {
  showModal: Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, 'showModal'),
  close: Object.getOwnPropertyDescriptor(HTMLDialogElement.prototype, 'close'),
};
const previousFocusByDialog = new WeakMap<HTMLDialogElement, HTMLElement>();

beforeEach(() => {
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    configurable: true,
    value: vi.fn(function (this: HTMLDialogElement) {
      const active = document.activeElement;
      if (active instanceof HTMLElement) previousFocusByDialog.set(this, active);
      this.setAttribute('open', '');
      this.querySelector<HTMLElement>('button')?.focus();
    }),
  });
  Object.defineProperty(HTMLDialogElement.prototype, 'close', {
    configurable: true,
    value: vi.fn(function (this: HTMLDialogElement) {
      this.removeAttribute('open');
      previousFocusByDialog.get(this)?.focus();
    }),
  });
});

afterEach(() => {
  cleanup();
  for (const [method, descriptor] of Object.entries(dialogMethodDescriptors)) {
    if (descriptor) Object.defineProperty(HTMLDialogElement.prototype, method, descriptor);
    else Reflect.deleteProperty(HTMLDialogElement.prototype, method);
  }
});

function company(withVineyard = false) {
  const created = createCompanyState({
    rules: { weeksPerSeason: 8, seasonsPerYear: 3 },
    initialDate: { year: 7, season: 2, week: 5 },
  });
  if (created.kind !== 'created') throw new Error(created.reasons.join(' '));
  if (!withVineyard) return created.state;

  const result = decideCommand(created.state, {
    type: 'vineyard.establish',
    name: 'North Terrace',
    siteId: 'hillside',
    grapeId: 'pinot-noir',
    areaHa: 0.2,
    altitudeM: 320,
    aspect: 'southeast',
    vineDensityPerHa: 5000,
  });
  if (result.kind !== 'accepted') throw new Error(result.reasons.join(' '));
  return result.next;
}

function menu(name: string) {
  return screen.getByRole('complementary', { name: `${name} options` });
}

async function navigateToEstate(user: ReturnType<typeof userEvent.setup>) {
  await user.click(document.querySelector<HTMLButtonElement>('.primary-nav button[aria-label="Estate"]')!);
}

describe('vineyard scene interactions', () => {
  it('closes the vineyard modal on Escape without closing its scene panel and restores focus', async () => {
    const user = userEvent.setup();
    const state = company(true);
    render(<App company={state} calendar={state.calendar} canAdvance onAdvance={() => {}} onCommand={() => {}} />);

    await navigateToEstate(user);
    await user.click(screen.getByRole('button', { name: 'Open Vineyards' }));
    const opener = screen.getByRole('button', { name: 'Vineyard details' });
    await user.click(opener);

    expect(screen.getByRole('dialog', { name: 'North Terrace' })).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Close details for North Terrace' }));
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog', { name: 'North Terrace' })).toBeNull();
    expect(menu('Vineyards')).toBeTruthy();
    expect(document.activeElement).toBe(opener);
  });

  it('opens the establishment destination from an empty vineyard state while keeping the direct shortcut', async () => {
    const user = userEvent.setup();
    const state = company();
    render(<App company={state} calendar={state.calendar} canAdvance onAdvance={() => {}} onCommand={() => {}} />);

    await navigateToEstate(user);
    await user.click(screen.getByRole('button', { name: 'Open Vineyards' }));
    expect(screen.getByText(/Choose a site, grape, altitude and aspect/)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Establish a vineyard' }));

    expect(menu('Establish a vineyard').querySelector('form[data-game-focus="estate-establish"]')).not.toBeNull();
    expect(screen.getByLabelText('Vineyard name')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Open Establish a vineyard' })).toBeTruthy();
  });
});
