// @vitest-environment jsdom
import { createElement } from 'react';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createCompanyState } from '../../src/game/core/CompanyState';

vi.mock('../../src/scene/SceneCanvas', () => ({
  SceneCanvas: ({ scene, visuals, onSelect }: {
    scene: string;
    visuals?: { calendar: { season: number; week: number }; vineyards: readonly unknown[] };
    onSelect: (id: string) => void;
  }) => createElement('button', {
    type: 'button',
    'data-testid': `scene-${scene}`,
    'data-season': visuals?.calendar.season,
    'data-week': visuals?.calendar.week,
    'data-vineyards': visuals?.vineyards.length,
    'aria-label': `${scene} scene hotspot`,
    onClick: () => onSelect(scene === 'estate' ? 'estate-building' : scene === 'winery' ? 'winery-work' : scene === 'cellar' ? 'cellar-shelves' : 'company-milestones'),
  }, 'Scene hotspot'),
}));

import App from '../../src/App';

afterEach(cleanup);

function company() {
  const result = createCompanyState({
    rules: { weeksPerSeason: 8, seasonsPerYear: 3 },
    initialDate: { year: 7, season: 2, week: 5 },
  });
  if (result.kind !== 'created') throw new Error(result.reasons.join(' '));
  return result.state;
}

function menu(name: string) {
  return screen.getByRole('complementary', { name: `${name} options` });
}

async function navigateToScene(user: ReturnType<typeof userEvent.setup>, scene: string) {
  await user.click(document.querySelector<HTMLButtonElement>(`.primary-nav button[aria-label="${scene}"]`)!);
}

describe('connected scene navigation', () => {
  it('opens the matching live options panel from keyboard-accessible scene destinations', async () => {
    const user = userEvent.setup();
    const state = company();
    render(<App company={state} calendar={state.calendar} canAdvance onAdvance={() => {}} onCommand={() => {}} />);

    expect(screen.getByText('Year 7 · Season 2 · Week 5 of 8 (3 seasons/year)')).toBeTruthy();
    const establishmentShortcut = screen.getByRole('button', { name: 'Open Establish a vineyard' });
    establishmentShortcut.focus();
    await user.keyboard('{Enter}');
    expect(menu('Establish a vineyard').querySelector('form[data-game-focus="estate-establish"]')).not.toBeNull();
    expect(document.activeElement).toBe(menu('Establish a vineyard').querySelector('.game-scene-menu-heading h2'));
    await user.click(screen.getByRole('button', { name: 'Close Establish a vineyard options' }));
    expect(document.activeElement).toBe(establishmentShortcut);

    await user.click(screen.getByRole('button', { name: 'Open Production room' }));
    expect(menu('Production room').querySelector('[data-scene-target="estate-building"]')).not.toBeNull();
    expect(screen.getByTestId('scene-estate')).toBeTruthy();

    await navigateToScene(user, 'Winery');
    await user.click(screen.getByRole('button', { name: 'Open Harvest work' }));
    expect(menu('Harvest work').querySelector('[data-game-focus="estate-work"]')).not.toBeNull();

    await navigateToScene(user, 'Winery');
    await user.click(screen.getByRole('button', { name: 'Open Vessel equipment' }));
    expect(menu('Vessel equipment').querySelector('[data-game-focus="management-equipment"]')).not.toBeNull();
    expect(within(menu('Vessel equipment')).getByRole('heading', { name: 'Equipment' })).toBeTruthy();

    await navigateToScene(user, 'Cellar');
    await user.click(screen.getByRole('button', { name: 'Open Bottled wines' }));
    expect(menu('Bottled wines').querySelector('[data-game-focus="cellar-bottles"]')).not.toBeNull();

    await navigateToScene(user, 'Company');
    await user.click(screen.getByRole('button', { name: 'Open Sales and history' }));
    expect(menu('Sales and history').querySelector('[data-game-focus="company-history"]')).not.toBeNull();
  }, 15_000);

  it('keeps the clicked scene visible while a canvas hotspot opens its actual destination panel', async () => {
    const user = userEvent.setup();
    const state = company();
    render(<App company={state} calendar={state.calendar} canAdvance onAdvance={() => {}} onCommand={() => {}} />);

    const estateCanvas = screen.getByTestId('scene-estate');
    expect(estateCanvas.getAttribute('data-season')).toBe('2');
    expect(estateCanvas.getAttribute('data-week')).toBe('5');
    expect(estateCanvas.getAttribute('data-vineyards')).toBe('0');

    await user.click(screen.getByRole('button', { name: 'estate scene hotspot' }));
    expect(menu('Production room').querySelector('[data-game-focus="winery-lots"]')).not.toBeNull();
    expect(screen.getByTestId('scene-estate')).toBeTruthy();
  });

  it('scrolls the opened options panel into view on a narrow screen', async () => {
    const widthDescriptor = Object.getOwnPropertyDescriptor(window, 'innerWidth');
    const scrollDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollIntoView');
    const scrollIntoView = vi.fn();
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 320 });
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: scrollIntoView });

    try {
      const user = userEvent.setup();
      const state = company();
      render(<App company={state} calendar={state.calendar} canAdvance onAdvance={() => {}} onCommand={() => {}} />);

      await user.click(screen.getByRole('button', { name: 'Open Establish a vineyard' }));
      const heading = menu('Establish a vineyard').querySelector('.game-scene-menu-heading h2');
      expect(document.activeElement).toBe(heading);
      expect(scrollIntoView).toHaveBeenCalledWith({ block: 'start', behavior: 'smooth' });
    } finally {
      if (widthDescriptor) Object.defineProperty(window, 'innerWidth', widthDescriptor);
      if (scrollDescriptor) Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', scrollDescriptor);
      else Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
    }
  });
});
