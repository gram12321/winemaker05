const WINE_QUALITY_CATEGORIES = [
  'Undrinkable',
  'Vinegar Surprise',
  'House Pour',
  'Everyday Sipper',
  'Solid Bottle',
  'Well-Rounded',
  "Sommelier's Choice",
  'Cellar Reserve',
  "Connoisseur's Pick",
  'Vintage Perfection',
] as const;

const RATING_COLORS = [
  '#991b1b', // red-800
  '#b91c1c', // red-700
  '#c2410c', // orange-700
  '#9a3412', // orange-800
  '#b45309', // amber-700
  '#92400e', // amber-800
  '#854d0e', // yellow-800
  '#3f6212', // lime-800
  '#166534', // green-800
  '#14532d', // green-900
] as const;

export type RatingDirection = 'higher' | 'lower';

/** Selects one of ten display bands for a normalized value, clamping edges to 0 and 1. */
export function getRatingBand(value: number): number | null {
  if (!Number.isFinite(value)) return null;
  return Math.min(9, Math.floor(Math.max(0, Math.min(1, value)) * 10));
}

/** Returns an AA-contrast red-to-green palette, reversing it for higher-is-worse values. */
export function getRatingColor(value: number, direction: RatingDirection = 'higher'): string | undefined {
  const band = getRatingBand(value);
  if (band === null) return undefined;
  return RATING_COLORS[direction === 'lower' ? 9 - band : band];
}

/** Quality-tier labels apply only to the overall wine quality score. */
export function getWineQualityCategory(value: number): string {
  const band = getRatingBand(value);
  return band === null ? 'Unrated' : WINE_QUALITY_CATEGORIES[band];
}
