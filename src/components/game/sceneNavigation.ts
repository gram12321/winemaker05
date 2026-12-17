import type { Destination, ManagementSection, SceneObjectId } from '../../experience';

export interface SceneNavigationTarget {
  label: string;
  description: string;
  destination: Destination;
  managementSection?: ManagementSection;
}

/** Each scene hotspot opens a live, implemented game panel. */
export const sceneNavigation: Record<SceneObjectId, SceneNavigationTarget> = {
  'estate-parcel': {
    label: 'Vineyards',
    description: 'Open vineyard details, current crop, and harvest options.',
    destination: 'estate',
  },
  'estate-building': {
    label: 'Production room',
    description: 'Open harvested lots and their pressing or fermentation options.',
    destination: 'winery',
  },
  'estate-grounds': {
    label: 'Establish a vineyard',
    description: 'Open the vineyard establishment form.',
    destination: 'estate',
  },
  'winery-vessel': {
    label: 'Press and fermentation',
    description: 'Open current production lots and their available process controls.',
    destination: 'winery',
  },
  'winery-work': {
    label: 'Harvest work',
    description: 'Open active harvest work and its priority and cancellation controls.',
    destination: 'estate',
  },
  'winery-barrel': {
    label: 'Vessel equipment',
    description: 'Open vessel materials, capacity, use, and maintenance options.',
    destination: 'management',
    managementSection: 'equipment',
  },
  'cellar-barrels': {
    label: 'Lots in storage',
    description: 'Open unbottled lots and their management options.',
    destination: 'cellar',
  },
  'cellar-shelves': {
    label: 'Bottled wines',
    description: 'Open bottled holdings and their current details.',
    destination: 'cellar',
  },
  'cellar-wine': {
    label: 'Wine details',
    description: 'Open the selected lot’s assessment, history, and actions.',
    destination: 'cellar',
  },
  'company-portfolio': {
    label: 'Vineyard portfolio',
    description: 'Open the company’s vineyards and crop information.',
    destination: 'estate',
  },
  'company-landmark': {
    label: 'Company overview',
    description: 'Open company totals and cash position.',
    destination: 'company',
  },
  'company-milestones': {
    label: 'Sales and history',
    description: 'Open recorded sales and archived wine lots.',
    destination: 'company',
  },
};
