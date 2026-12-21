import { describe, expect, it } from 'vitest';
import { getReplacementAddress } from './oldAddresses';

describe('getReplacementAddress', () => {
  it('sends the dashboard to the Plants page and keeps its query', () => {
    expect(getReplacementAddress('/dashboard', '?highlightPlant=4')).toBe('/plants?highlightPlant=4');
    expect(getReplacementAddress('/dashboard', '')).toBe('/plants');
  });

  it('sends the sensors tab to the Sensors page and keeps the sensor to edit', () => {
    expect(getReplacementAddress('/plants-center', '?tab=devices&deviceId=9')).toBe('/sensors?deviceId=9');
    expect(getReplacementAddress('/plants-center', '?tab=devices&register=1')).toBe('/sensors?register=1');
    expect(getReplacementAddress('/plants-center', '?tab=devices')).toBe('/sensors');
  });

  it('sends the plants tab to the Plants page and shows the plant it named', () => {
    expect(getReplacementAddress('/plants-center', '?tab=plants&plantId=7')).toBe('/plants?highlightPlant=7');
    expect(getReplacementAddress('/plants-center', '?tab=plants')).toBe('/plants');
    expect(getReplacementAddress('/plants-center', '')).toBe('/plants');
  });
});
