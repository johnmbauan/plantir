import type { PlantOverview, PlantSpeciesSummary } from '@/types';

export function buildPlant(overrides: Partial<PlantOverview> = {}): PlantOverview {
  return {
    id: 1,
    name: 'Monstera',
    imageUrl: null,
    createdAt: '2026-01-01T00:00:00Z',
    isOutdoor: false,
    potDepthClass: null,
    statuses: ['HEALTHY'],
    minHumidityThreshold: 15,
    lastMeasuredAt: '2026-07-06T08:00:00Z',
    deviceId: 1,
    serialNumber: 'SN-001',
    sleepDurationSeconds: 28800,
    humidityPercent: 55,
    rawHumidityPercent: null,
    batteryPercent: 80,
    ...overrides,
  };
}

/** Builds the species of a plant as the plant list holds it, with no care advice unless given. */
export function buildSpeciesSummary(overrides: Partial<PlantSpeciesSummary> = {}): PlantSpeciesSummary {
  return {
    id: 10,
    source: 'openplantbook',
    sourceSpeciesId: 'monstera_deliciosa',
    scientificName: 'Monstera deliciosa',
    displayName: 'Monstera',
    imageUrl: null,
    minSoilMoisture: null,
    maxSoilMoisture: null,
    minTemperatureCelsius: null,
    maxTemperatureCelsius: null,
    sunlight: null,
    soil: null,
    watering: null,
    fertilization: null,
    pruning: null,
    ...overrides,
  };
}
