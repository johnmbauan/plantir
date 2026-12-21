import { beforeEach, describe, it, expect } from 'vitest';
import { buildPlant } from '@/test/builders/plant';
import type { EnrichedPlant } from '@/types';
import {
  DASHBOARD_SORT_STORAGE_KEY,
  LEGACY_DASHBOARD_SORT_STORAGE_KEY,
  readDashboardSort,
  sortDashboardPlants,
  writeDashboardSort,
  type DashboardSort,
} from './dashboardSort';

function getSortedNames(plants: EnrichedPlant[], sort: DashboardSort): string[] {
  return sortDashboardPlants(plants, sort).map((plant) => plant.name);
}

describe('readDashboardSort', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('puts urgent plants first when nothing was chosen', () => {
    expect(readDashboardSort()).toBe('urgency');
  });

  it('returns the order that was saved', () => {
    writeDashboardSort('humidity-low');

    expect(localStorage.getItem(DASHBOARD_SORT_STORAGE_KEY)).toBe('humidity-low');
    expect(readDashboardSort()).toBe('humidity-low');
  });

  it('ignores an unknown saved value', () => {
    localStorage.setItem(DASHBOARD_SORT_STORAGE_KEY, 'colour');
    expect(readDashboardSort()).toBe('urgency');
  });

  it('drops the old default, because the app saved it without being asked', () => {
    localStorage.setItem(LEGACY_DASHBOARD_SORT_STORAGE_KEY, 'humidity-low');
    expect(readDashboardSort()).toBe('urgency');
  });

  it('keeps an order that was chosen before urgency existed', () => {
    localStorage.setItem(LEGACY_DASHBOARD_SORT_STORAGE_KEY, 'last-seen');
    expect(readDashboardSort()).toBe('last-seen');
  });
});

describe('sortDashboardPlants', () => {
  it('puts a thirsty plant above a healthy plant that is naturally dry', () => {
    const plants = [
      buildPlant({ name: 'Cactus', humidityPercent: 9, threshold: 5, statuses: ['HEALTHY'] }),
      buildPlant({ name: 'Basil', humidityPercent: 14, threshold: 28, statuses: ['WATERING_NEEDED'] }),
    ];

    expect(getSortedNames(plants, 'urgency')).toEqual(['Basil', 'Cactus']);
  });

  it('orders by water, then sensor trouble, then healthy, then no sensor', () => {
    const plants = [
      buildPlant({ name: 'No sensor', statuses: ['NO_SENSOR'], humidityPercent: null, threshold: null }),
      buildPlant({ name: 'Healthy', statuses: ['HEALTHY'] }),
      buildPlant({ name: 'Low battery', statuses: ['HEALTHY', 'RECHARGE_NEEDED'], humidityPercent: 60 }),
      buildPlant({ name: 'Offline', statuses: ['OFFLINE'], humidityPercent: 50 }),
      buildPlant({ name: 'Dry', statuses: ['WATERING_NEEDED'], humidityPercent: 10 }),
    ];

    expect(getSortedNames(plants, 'urgency')).toEqual([
      'Dry',
      'Offline',
      'Low battery',
      'Healthy',
      'No sensor',
    ]);
  });

  it('orders thirsty plants by how far they are below their own alert level', () => {
    const plants = [
      buildPlant({ name: 'Slightly dry', statuses: ['WATERING_NEEDED'], humidityPercent: 10, threshold: 12 }),
      buildPlant({ name: 'Very dry', statuses: ['WATERING_NEEDED'], humidityPercent: 20, threshold: 40 }),
    ];

    expect(getSortedNames(plants, 'urgency')).toEqual(['Very dry', 'Slightly dry']);
  });

  it('keeps plants without a moisture reading last in both moisture orders', () => {
    const plants = [
      buildPlant({ name: 'Unknown', humidityPercent: null }),
      buildPlant({ name: 'Wet', humidityPercent: 70 }),
      buildPlant({ name: 'Dry', humidityPercent: 30 }),
    ];

    expect(getSortedNames(plants, 'humidity-low')).toEqual(['Dry', 'Wet', 'Unknown']);
    expect(getSortedNames(plants, 'humidity-high')).toEqual(['Wet', 'Dry', 'Unknown']);
  });

  it('keeps plants that never reported last when ordering by last reading', () => {
    const plants = [
      buildPlant({ name: 'Never', lastMeasuredAt: null }),
      buildPlant({ name: 'Old', lastMeasuredAt: '2026-07-05T10:00:00Z' }),
      buildPlant({ name: 'Recent', lastMeasuredAt: '2026-07-06T10:00:00Z' }),
    ];

    expect(getSortedNames(plants, 'last-seen')).toEqual(['Recent', 'Old', 'Never']);
  });

  it('orders by name, and uses the name to break ties', () => {
    const plants = [
      buildPlant({ name: 'Monstera' }),
      buildPlant({ name: 'Ficus' }),
    ];

    expect(getSortedNames(plants, 'name')).toEqual(['Ficus', 'Monstera']);
    expect(getSortedNames(plants, 'humidity-low')).toEqual(['Ficus', 'Monstera']);
  });

  it('does not change the array it receives', () => {
    const plants = [buildPlant({ name: 'Monstera' }), buildPlant({ name: 'Ficus' })];

    sortDashboardPlants(plants, 'name');

    expect(plants.map((plant) => plant.name)).toEqual(['Monstera', 'Ficus']);
  });
});
