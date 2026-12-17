import { describe, expect, it } from 'vitest';

import {
  getRatingBand,
  getRatingColor,
  getWineQualityCategory,
} from '../../src/components/game/ratingPresentation';

function relativeLuminance(hex: string): number {
  const channel = (start: number) => {
    const value = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

function contrastRatio(foreground: string, background: string): number {
  const foregroundLuminance = relativeLuminance(foreground);
  const backgroundLuminance = relativeLuminance(background);
  return (Math.max(foregroundLuminance, backgroundLuminance) + 0.05)
    / (Math.min(foregroundLuminance, backgroundLuminance) + 0.05);
}

describe('normalized rating presentation', () => {
  it('uses ten inclusive decile bands and clamps out-of-range values', () => {
    expect(getRatingBand(0)).toBe(0);
    expect(getRatingBand(0.1)).toBe(1);
    expect(getRatingBand(0.6)).toBe(6);
    expect(getRatingBand(0.9)).toBe(9);
    expect(getRatingBand(1)).toBe(9);
    expect(getRatingBand(-0.1)).toBe(0);
    expect(getRatingBand(1.1)).toBe(9);
    expect(getRatingBand(Number.NaN)).toBeNull();
  });

  it('uses the red-to-green scale for favorable values and reverses it for risks', () => {
    expect(getRatingColor(0)).toBe('#991b1b');
    expect(getRatingColor(0.5)).toBe('#92400e');
    expect(getRatingColor(1)).toBe('#14532d');
    expect(getRatingColor(0, 'lower')).toBe('#14532d');
    expect(getRatingColor(1, 'lower')).toBe('#991b1b');
    expect(getRatingColor(Number.NaN)).toBeUndefined();
  });

  it('keeps every color band readable on the pale game metric background', () => {
    const background = '#faf7f0';

    for (let band = 0; band < 10; band += 1) {
      const color = getRatingColor((band + 0.5) / 10);
      expect(color).toBeDefined();
      if (color) expect(contrastRatio(color, background)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('reserves the 04 wine-quality labels for quality scores at each tenth', () => {
    expect(getWineQualityCategory(0)).toBe('Undrinkable');
    expect(getWineQualityCategory(0.0999)).toBe('Undrinkable');
    expect(getWineQualityCategory(0.1)).toBe('Vinegar Surprise');
    expect(getWineQualityCategory(0.5999)).toBe('Well-Rounded');
    expect(getWineQualityCategory(0.6)).toBe("Sommelier's Choice");
    expect(getWineQualityCategory(0.8999)).toBe("Connoisseur's Pick");
    expect(getWineQualityCategory(0.9)).toBe('Vintage Perfection');
    expect(getWineQualityCategory(1)).toBe('Vintage Perfection');
    expect(getWineQualityCategory(Number.NaN)).toBe('Unrated');
  });
});
