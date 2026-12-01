import { describe, expect, it } from 'vitest';

import {
  accountColorNames,
  accountColors,
  accountIconLabels,
  accountIcons,
  accountPreset,
  accountPresets,
} from './account-presets';

describe('account presets metadata', () => {
  it('provides labels for every account icon and color', () => {
    for (const icon of accountIcons) {
      expect(accountIconLabels[icon]).toBeTruthy();
    }
    for (const color of accountColors) {
      expect(accountColorNames[color]).toBeTruthy();
    }
  });

  it('defines preset colors and icons for every preset', () => {
    expect(accountPresets.length).toBeGreaterThan(0);
    for (const preset of accountPresets) {
      expect(accountPreset(preset.id)).toEqual({
        name: preset.name,
        icon: preset.icon,
        color: preset.color,
      });
      expect(preset.color).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });
});
