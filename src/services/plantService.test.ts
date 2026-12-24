import '@/test/mocks/supabase';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  resetSupabaseMocks,
  mockAuthenticatedUser,
  mockUnauthenticated,
  setupFromMocks,
  mockStorageFrom,
  mockRpc,
  mockFrom,
} from '@/test/mocks/supabase';
import {
  fetchPlants,
  createPlant,
  updatePlant,
  deletePlant,
  fetchPlantHistory,
  fetchPlant,
  fetchPlantStatusesByIds,
  fetchRecentHumidityReadings,
  uploadPlantImage,
  deletePlantImage,
} from './plantService';

vi.mock('@/utils/imageVariants', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/utils/imageVariants')>();
  return {
    ...actual,
    prepareImageVariants: vi.fn(async () => ({
      full: new File(['full'], 'id.jpg', { type: 'image/jpeg' }),
      thumb: new File(['thumb'], 'id_thumb.jpg', { type: 'image/jpeg' }),
    })),
  };
});

function mockUserPlants(plants: unknown[]) {
  mockRpc.mockResolvedValue({ data: plants, error: null });
}

describe('plantService', () => {
  beforeEach(() => {
    resetSupabaseMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-07-06T12:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('fetchPlants', () => {
    it('throws when not authenticated', async () => {
      mockUnauthenticated();
      await expect(fetchPlants()).rejects.toThrow('Not authenticated');
    });

    it('returns enriched plants sorted by humidity', async () => {
      mockAuthenticatedUser();
      mockUserPlants([{
        id: 1,
        name: 'B',
        imageUrl: null,
        createdAt: '2026-01-01',
        devices: [{
          id: 10,
          serialNumber: 'SN-10',
          humidity_sensors_config: [{ minHumidityThreshold: 15, sleepDurationSeconds: 3600 }],
          humidityPercentage: 40,
          humidity_created_at: '2026-07-06T11:00:00Z',
          batteryPercent: 90,
          battery_created_at: '2026-07-06T11:00:00Z',
        }],
      }]);

      const plants = await fetchPlants();
      expect(plants[0]).toMatchObject({
        name: 'B',
        humidityPercent: 40,
        potDepthClass: null,
        rawHumidityPercent: null,
        statuses: ['HEALTHY'],
      });
      expect(mockRpc).toHaveBeenCalledWith('get_user_plants', {
        p_plant_ids: null,
      });
    });

    it('applies effective humidity from pot_depth_class', async () => {
      mockAuthenticatedUser();
      mockUserPlants([{
        id: 1,
        name: 'Tall pot',
        imageUrl: null,
        createdAt: '2026-01-01',
        pot_depth_class: 'large',
        devices: [{
          id: 10,
          serialNumber: 'SN-10',
          humidity_sensors_config: [{ minHumidityThreshold: 15, sleepDurationSeconds: 3600 }],
          humidityPercentage: 15,
          humidity_created_at: '2026-07-06T11:00:00Z',
          batteryPercent: 90,
          battery_created_at: '2026-07-06T11:00:00Z',
        }],
      }]);

      const plants = await fetchPlants();
      expect(plants[0]).toMatchObject({
        humidityPercent: 24,
        rawHumidityPercent: 15,
        potDepthClass: 'large',
        statuses: ['HEALTHY'],
      });
    });

    it('keeps WATERING_NEEDED when effective humidity is still below threshold', async () => {
      mockAuthenticatedUser();
      mockUserPlants([{
        id: 1,
        name: 'Dry deep pot',
        imageUrl: null,
        createdAt: '2026-01-01',
        pot_depth_class: 'deep',
        devices: [{
          id: 10,
          serialNumber: 'SN-10',
          humidity_sensors_config: [{ minHumidityThreshold: 40, sleepDurationSeconds: 3600 }],
          humidityPercentage: 10,
          humidity_created_at: '2026-07-06T11:00:00Z',
          batteryPercent: 90,
          battery_created_at: '2026-07-06T11:00:00Z',
        }],
      }]);

      const plants = await fetchPlants();
      // raw 10 → effective ~19 for deep; still below 40
      expect(plants[0].humidityPercent).toBe(19);
      expect(plants[0].statuses).toEqual(['WATERING_NEEDED']);
    });

    it('maps serialNumber from the humidity device', async () => {
      mockAuthenticatedUser();
      mockUserPlants([{
        id: 1,
        name: 'Fern',
        imageUrl: null,
        createdAt: '2026-01-01',
        devices: [{
          id: 10,
          serialNumber: 'SN-FERN',
          humidity_sensors_config: [{ minHumidityThreshold: 15, sleepDurationSeconds: 3600 }],
          humidityPercentage: 50,
          humidity_created_at: '2026-07-06T11:00:00Z',
          batteryPercent: null,
          battery_created_at: null,
        }],
      }]);

      const plants = await fetchPlants();
      expect(plants[0].serialNumber).toBe('SN-FERN');
    });

    it('sets serialNumber to null when plant has no device', async () => {
      mockAuthenticatedUser();
      mockUserPlants([{
        id: 1,
        name: 'No Device',
        imageUrl: null,
        createdAt: '2026-01-01',
        devices: [],
      }]);

      const plants = await fetchPlants();
      expect(plants[0].serialNumber).toBeNull();
    });

    it('maps species summary when available', async () => {
      mockAuthenticatedUser();
      mockUserPlants([{
        id: 1,
        name: 'Ficus',
        imageUrl: null,
        createdAt: '2026-01-01',
        species_id: 7,
        plant_species: {
          id: 7,
          source: 'openplantbook',
          sourceSpeciesId: 'ficus_lyrata',
          scientificName: 'Ficus lyrata',
          displayName: 'Fiddle leaf fig',
          imageUrl: null,
          minSoilMoisture: 30,
          maxSoilMoisture: 55,
          minTemperatureCelsius: 18,
          maxTemperatureCelsius: 27,
          sunlight: 'Bright indirect',
          soil: 'Well draining',
          watering: 'Keep slightly moist',
          fertilization: 'Monthly',
          pruning: 'Spring',
        },
        devices: [],
      }]);

      const plants = await fetchPlants();

      expect(plants[0]).toMatchObject({
        speciesId: 7,
        species: expect.objectContaining({
          id: 7,
          sourceSpeciesId: 'ficus_lyrata',
          minSoilMoisture: 30,
          minTemperatureCelsius: 18,
          sunlight: 'Bright indirect',
        }),
      });
    });

    it('marks plants needing water and offline', async () => {
      mockAuthenticatedUser();
      mockUserPlants([{
        id: 1,
        name: 'Dry',
        imageUrl: null,
        createdAt: '2026-01-01',
        devices: [{
          id: 10,
          serialNumber: 'SN-10',
          humidity_sensors_config: [{ minHumidityThreshold: 30, sleepDurationSeconds: 3600 }],
          humidityPercentage: 10,
          humidity_created_at: '2026-07-05T08:00:00Z',
          batteryPercent: 5,
          battery_created_at: '2026-07-05T08:00:00Z',
        }],
      }]);

      const plants = await fetchPlants();
      expect(plants[0].statuses).toEqual(expect.arrayContaining(['OFFLINE', 'WATERING_NEEDED', 'RECHARGE_NEEDED']));
    });

    it('says a plant has no sensor, instead of calling it offline', async () => {
      mockAuthenticatedUser();
      mockUserPlants([{
        id: 1,
        name: 'No device',
        imageUrl: null,
        createdAt: '2026-01-01',
        devices: [],
      }]);

      const plants = await fetchPlants();
      expect(plants[0].statuses).toEqual(['NO_SENSOR']);
    });

    it('sorts plants with null humidity after those with readings', async () => {
      mockAuthenticatedUser();
      mockUserPlants([
        {
          id: 1,
          name: 'Alpha',
          imageUrl: null,
          createdAt: '2026-01-01',
          devices: [{
            id: 10,
            serialNumber: 'SN-10',
            humidity_sensors_config: [{ minHumidityThreshold: 15, sleepDurationSeconds: 3600 }],
            humidityPercentage: 30,
            humidity_created_at: '2026-07-06T11:00:00Z',
            batteryPercent: null,
            battery_created_at: null,
          }],
        },
        {
          id: 2,
          name: 'Beta',
          imageUrl: null,
          createdAt: '2026-01-01',
          devices: [{
            id: 20,
            serialNumber: 'SN-20',
            humidity_sensors_config: [{ minHumidityThreshold: 15, sleepDurationSeconds: 3600 }],
            humidityPercentage: 60,
            humidity_created_at: '2026-07-06T11:00:00Z',
            batteryPercent: null,
            battery_created_at: null,
          }],
        },
        {
          id: 3,
          name: 'Gamma',
          imageUrl: null,
          createdAt: '2026-01-01',
          devices: [],
        },
      ]);

      const plants = await fetchPlants();
      expect(plants.map((p) => p.name)).toEqual(['Beta', 'Alpha', 'Gamma']);
    });

    it('sorts two null-humidity plants alphabetically', async () => {
      mockAuthenticatedUser();
      mockUserPlants([
        { id: 1, name: 'Zebra', imageUrl: null, createdAt: '2026-01-01', devices: [] },
        { id: 2, name: 'Apple', imageUrl: null, createdAt: '2026-01-01', devices: [] },
      ]);

      const plants = await fetchPlants();
      expect(plants.map((p) => p.name)).toEqual(['Apple', 'Zebra']);
    });

    it('sorts equal-humidity plants alphabetically', async () => {
      mockAuthenticatedUser();
      mockUserPlants([
        {
          id: 1,
          name: 'Zinnia',
          imageUrl: null,
          createdAt: '2026-01-01',
          devices: [{
            id: 10,
            serialNumber: 'SN-10',
            humidity_sensors_config: [{ minHumidityThreshold: 15, sleepDurationSeconds: 3600 }],
            humidityPercentage: 50,
            humidity_created_at: '2026-07-06T11:00:00Z',
            batteryPercent: null,
            battery_created_at: null,
          }],
        },
        {
          id: 2,
          name: 'Aloe',
          imageUrl: null,
          createdAt: '2026-01-01',
          devices: [{
            id: 20,
            serialNumber: 'SN-20',
            humidity_sensors_config: [{ minHumidityThreshold: 15, sleepDurationSeconds: 3600 }],
            humidityPercentage: 50,
            humidity_created_at: '2026-07-06T11:00:00Z',
            batteryPercent: null,
            battery_created_at: null,
          }],
        },
      ]);

      const plants = await fetchPlants();
      expect(plants.map((p) => p.name)).toEqual(['Aloe', 'Zinnia']);
    });

    it('throws when get_user_plants RPC fails', async () => {
      mockAuthenticatedUser();
      mockRpc.mockResolvedValue({ data: null, error: new Error('RPC failed') });

      await expect(fetchPlants()).rejects.toThrow('RPC failed');
    });

    it('treats null RPC payload as an empty plant list', async () => {
      mockAuthenticatedUser();
      mockRpc.mockResolvedValue({ data: null, error: null });

      await expect(fetchPlants()).resolves.toEqual([]);
    });

    it('marks online plants that need water', async () => {
      mockAuthenticatedUser();
      mockUserPlants([{
        id: 1,
        name: 'Thirsty',
        imageUrl: null,
        createdAt: '2026-01-01',
        is_outdoor: true,
        devices: [{
          id: 10,
          serialNumber: 'SN-10',
          humidity_sensors_config: [{ minHumidityThreshold: 40, sleepDurationSeconds: 3600 }],
          humidityPercentage: 20,
          humidity_created_at: '2026-07-06T11:00:00Z',
          batteryPercent: 80,
          battery_created_at: '2026-07-06T11:00:00Z',
        }],
      }]);

      const plants = await fetchPlants();
      expect(plants[0]).toMatchObject({
        isOutdoor: true,
        statuses: ['WATERING_NEEDED'],
        batteryPercent: 80,
      });
    });

    it('marks offline plants that still have enough moisture', async () => {
      mockAuthenticatedUser();
      mockUserPlants([{
        id: 1,
        name: 'Gone',
        imageUrl: null,
        createdAt: '2026-01-01',
        devices: [{
          id: 10,
          serialNumber: 'SN-10',
          humidity_sensors_config: [{ minHumidityThreshold: 15, sleepDurationSeconds: 3600 }],
          humidityPercentage: 50,
          humidity_created_at: '2026-07-05T08:00:00Z',
          batteryPercent: null,
          battery_created_at: null,
        }],
      }]);

      const plants = await fetchPlants();
      expect(plants[0].statuses).toEqual(['OFFLINE']);
    });

    it('treats devices with missing measurement timestamps as offline', async () => {
      mockAuthenticatedUser();
      mockUserPlants([{
        id: 1,
        name: 'Sparse',
        imageUrl: null,
        createdAt: '2026-01-01',
        devices: [{
          id: 10,
          serialNumber: 'SN-10',
          humidity_sensors_config: [{ minHumidityThreshold: 15, sleepDurationSeconds: 3600 }],
          humidityPercentage: 40,
          humidity_created_at: null,
          batteryPercent: 5,
          battery_created_at: null,
        }],
      }]);

      const plants = await fetchPlants();
      expect(plants[0]).toMatchObject({
        statuses: ['OFFLINE'],
        humidityPercent: null,
        batteryPercent: null,
        lastMeasuredAt: null,
      });
    });

    it('ignores devices without humidity sensor config', async () => {
      mockAuthenticatedUser();
      mockUserPlants([{
        id: 1,
        name: 'No config',
        imageUrl: null,
        createdAt: '2026-01-01',
        devices: [{
          id: 10,
          serialNumber: 'SN-10',
          humidity_sensors_config: [],
          humidityPercentage: 40,
          humidity_created_at: '2026-07-06T11:00:00Z',
          batteryPercent: 90,
          battery_created_at: '2026-07-06T11:00:00Z',
        }],
      }]);

      const plants = await fetchPlants();
      expect(plants[0]).toMatchObject({
        statuses: ['NO_SENSOR'],
        deviceId: null,
        serialNumber: null,
      });
    });
  });

  describe('fetchRecentHumidityReadings', () => {
    it('returns the readings by plant', async () => {
      mockAuthenticatedUser();
      const readings = [{ value: 41, createdAt: '2026-07-05T10:00:00Z' }];
      mockRpc.mockResolvedValue({ data: { 7: readings }, error: null });

      await expect(fetchRecentHumidityReadings()).resolves.toEqual(new Map([[7, readings]]));
      expect(mockRpc).toHaveBeenCalledWith('get_recent_humidity_readings');
    });

    it('returns an empty map when there is nothing', async () => {
      mockAuthenticatedUser();
      mockRpc.mockResolvedValue({ data: null, error: null });

      await expect(fetchRecentHumidityReadings()).resolves.toEqual(new Map());
    });

    it('throws when the readings cannot be read', async () => {
      mockAuthenticatedUser();
      mockRpc.mockResolvedValue({ data: null, error: new Error('Down') });

      await expect(fetchRecentHumidityReadings()).rejects.toThrow('Down');
    });
  });

  describe('createPlant', () => {
    it('inserts a plant for the authenticated user', async () => {
      mockAuthenticatedUser();
      setupFromMocks({ plants: { data: null, error: null } });
      await expect(createPlant('New Plant', null)).resolves.toBeUndefined();
    });

    it('inserts a plant with species id when provided', async () => {
      mockAuthenticatedUser();
      setupFromMocks({ plants: { data: null, error: null } });

      await expect(createPlant('New Plant', null, 7)).resolves.toBeUndefined();
    });

    it('inserts an outdoor plant when requested', async () => {
      mockAuthenticatedUser();
      setupFromMocks({ plants: { data: null, error: null } });

      await expect(createPlant('Patio', null, null, true)).resolves.toBeUndefined();
    });

    it('persists pot_depth_class when provided', async () => {
      mockAuthenticatedUser();
      setupFromMocks({ plants: { data: null, error: null } });

      await createPlant('Tall', null, null, false, 'large');

      const chain = mockFrom.mock.results[0]?.value as { insert: ReturnType<typeof vi.fn> };
      expect(chain.insert).toHaveBeenCalledWith([
        expect.objectContaining({
          name: 'Tall',
          pot_depth_class: 'large',
          is_outdoor: false,
          user_id: 'user-1',
        }),
      ]);
    });

    it('throws when insert fails', async () => {
      mockAuthenticatedUser();
      setupFromMocks({ plants: { data: null, error: new Error('Insert failed') } });

      await expect(createPlant('New Plant', null)).rejects.toThrow('Insert failed');
    });
  });

  describe('updatePlant', () => {
    it('updates plant for authenticated user', async () => {
      mockAuthenticatedUser();
      setupFromMocks({ plants: { data: null, error: null } });
      await expect(updatePlant(1, 'Renamed', 'http://img')).resolves.toBeUndefined();
    });

    it('updates plant species id when provided', async () => {
      mockAuthenticatedUser();
      setupFromMocks({ plants: { data: null, error: null } });

      await expect(updatePlant(1, 'Renamed', 'http://img', 7)).resolves.toBeUndefined();
    });

    it('updates outdoor flag when provided', async () => {
      mockAuthenticatedUser();
      setupFromMocks({ plants: { data: null, error: null } });

      await expect(updatePlant(1, 'Patio', null, null, true)).resolves.toBeUndefined();
    });

    it('persists pot_depth_class when provided', async () => {
      mockAuthenticatedUser();
      setupFromMocks({ plants: { data: null, error: null } });

      await updatePlant(1, 'Tall', null, null, false, 'deep');

      const chain = mockFrom.mock.results[0]?.value as { update: ReturnType<typeof vi.fn> };
      expect(chain.update).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Tall',
          pot_depth_class: 'deep',
          is_outdoor: false,
        }),
      );
    });

    it('throws when update fails', async () => {
      mockAuthenticatedUser();
      setupFromMocks({ plants: { data: null, error: new Error('Update failed') } });

      await expect(updatePlant(1, 'Renamed', null)).rejects.toThrow('Update failed');
    });
  });

  describe('deletePlant', () => {
    it('throws when not authenticated', async () => {
      mockUnauthenticated();
      await expect(deletePlant(1)).rejects.toThrow('Not authenticated');
    });

    it('deletes plant for authenticated user', async () => {
      mockAuthenticatedUser();
      setupFromMocks({ plants: { data: null, error: null } });
      await expect(deletePlant(1)).resolves.toBeUndefined();
    });

    it('throws when delete fails', async () => {
      mockAuthenticatedUser();
      setupFromMocks({ plants: { data: null, error: new Error('Delete failed') } });

      await expect(deletePlant(1)).rejects.toThrow('Delete failed');
    });
  });

  describe('fetchPlant', () => {
    it('reads only the requested plant', async () => {
      mockAuthenticatedUser();
      mockUserPlants([{ id: 3, name: 'Fern', imageUrl: null, createdAt: '2026-01-01', devices: [] }]);

      const plant = await fetchPlant(3);

      expect(plant?.name).toBe('Fern');
      expect(mockRpc).toHaveBeenCalledWith('get_user_plants', { p_plant_ids: [3] });
    });

    it('gives null when the account has no such plant', async () => {
      mockAuthenticatedUser();
      mockUserPlants([]);

      await expect(fetchPlant(99)).resolves.toBeNull();
    });
  });

  describe('fetchPlantStatusesByIds', () => {
    it('returns empty map for empty input', async () => {
      await expect(fetchPlantStatusesByIds([])).resolves.toEqual(new Map());
    });

    it('returns statuses with device measurements for requested plants', async () => {
      mockAuthenticatedUser();
      mockUserPlants([{
        id: 3,
        name: 'Fern',
        imageUrl: null,
        createdAt: '2026-01-01',
        devices: [{
          id: 10,
          serialNumber: 'SN-10',
          humidity_sensors_config: [{ minHumidityThreshold: 15, sleepDurationSeconds: 3600 }],
          humidityPercentage: 42,
          humidity_created_at: '2026-07-06T11:00:00Z',
          batteryPercent: 90,
          battery_created_at: '2026-07-06T11:00:00Z',
        }],
      }]);

      const statuses = await fetchPlantStatusesByIds([3]);
      expect(statuses.get(3)).toEqual(['HEALTHY']);
      expect(mockRpc).toHaveBeenCalledWith('get_user_plants', {
        p_plant_ids: [3],
      });
    });

    it('deduplicates plant ids before calling the RPC', async () => {
      mockAuthenticatedUser();
      mockUserPlants([]);

      await fetchPlantStatusesByIds([3, 3, 5]);
      expect(mockRpc).toHaveBeenCalledWith('get_user_plants', {
        p_plant_ids: [3, 5],
      });
    });
  });

  describe('fetchPlantHistory', () => {
    /** Finds the queries made on a table, in the order they were made. */
    function findQueriesOn(table: string) {
      return mockFrom.mock.calls
        .map(([name], index) => ({ name, query: mockFrom.mock.results[index].value }))
        .filter(({ name }) => name === table)
        .map(({ query }) => query);
    }

    it('returns no readings when the plant has no sensor', async () => {
      mockAuthenticatedUser();
      setupFromMocks({
        plants: { data: { devices: [] }, error: null },
      });

      await expect(fetchPlantHistory(1)).resolves.toEqual({ moisture: [], battery: [] });
      expect(findQueriesOn('humidity_measurements')).toHaveLength(0);
      expect(findQueriesOn('battery_measurements')).toHaveLength(0);
    });

    it('returns the moisture and battery readings of the plant sensors from the last 90 days', async () => {
      mockAuthenticatedUser();
      setupFromMocks({
        plants: { data: { devices: [{ id: 10 }] }, error: null },
        humidity_measurements: {
          data: [{ humidityPercentage: 42, createdAt: '2026-07-06T10:00:00Z' }],
          error: null,
        },
        battery_measurements: {
          data: [{ batteryPercent: 81, createdAt: '2026-07-06T10:00:00Z' }],
          error: null,
        },
      });

      await expect(fetchPlantHistory(1)).resolves.toEqual({
        moisture: [{ value: 42, createdAt: '2026-07-06T10:00:00Z' }],
        battery: [{ value: 81, createdAt: '2026-07-06T10:00:00Z' }],
      });
      for (const table of ['humidity_measurements', 'battery_measurements']) {
        const [readingsQuery] = findQueriesOn(table);
        expect(readingsQuery.in).toHaveBeenCalledWith('deviceId', [10]);
        expect(readingsQuery.gte).toHaveBeenCalledWith('createdAt', '2026-04-07T12:00:00.000Z');
      }
    });

    it('reads in parts, because the database returns at most 1,000 rows at a time', async () => {
      mockAuthenticatedUser();
      const fullPart = Array.from({ length: 1000 }, (_, index) => ({
        humidityPercentage: index % 100,
        createdAt: new Date(Date.UTC(2026, 5, 1) + index * 3600_000).toISOString(),
      }));
      setupFromMocks({
        plants: { data: { devices: [{ id: 10 }] }, error: null },
        humidity_measurements: [
          { data: fullPart, error: null },
          { data: [{ humidityPercentage: 7, createdAt: '2026-07-06T11:00:00Z' }], error: null },
        ],
      });

      const { moisture } = await fetchPlantHistory(1);

      expect(moisture).toHaveLength(1001);
      expect(moisture[1000]).toEqual({ value: 7, createdAt: '2026-07-06T11:00:00Z' });
      const [firstPart, secondPart] = findQueriesOn('humidity_measurements');
      expect(firstPart.range).toHaveBeenCalledWith(0, 999);
      expect(secondPart.range).toHaveBeenCalledWith(1000, 1999);
    });

    it('returns no readings when the plant row comes back without its sensors', async () => {
      mockAuthenticatedUser();
      setupFromMocks({
        plants: { data: null, error: null },
      });

      await expect(fetchPlantHistory(1)).resolves.toEqual({ moisture: [], battery: [] });
    });

    it('throws when the plant lookup fails', async () => {
      mockAuthenticatedUser();
      setupFromMocks({
        plants: { data: null, error: new Error('Plant missing') },
      });

      await expect(fetchPlantHistory(1)).rejects.toThrow('Plant missing');
    });

    it('throws when the moisture readings cannot be read', async () => {
      mockAuthenticatedUser();
      setupFromMocks({
        plants: { data: { devices: [{ id: 10 }] }, error: null },
        humidity_measurements: { data: null, error: new Error('Humidity failed') },
      });

      await expect(fetchPlantHistory(1)).rejects.toThrow('Humidity failed');
    });

    it('throws when the battery readings cannot be read', async () => {
      mockAuthenticatedUser();
      setupFromMocks({
        plants: { data: { devices: [{ id: 10 }] }, error: null },
        battery_measurements: { data: null, error: new Error('Battery failed') },
      });

      await expect(fetchPlantHistory(1)).rejects.toThrow('Battery failed');
    });

    it('treats missing rows as no readings', async () => {
      mockAuthenticatedUser();
      setupFromMocks({
        plants: { data: { devices: [{ id: 10 }] }, error: null },
        humidity_measurements: { data: null, error: null },
        battery_measurements: { data: null, error: null },
      });

      await expect(fetchPlantHistory(1)).resolves.toEqual({ moisture: [], battery: [] });
    });
  });

  describe('plant images', () => {
    it('uploads the photo and its thumbnail to the plant bucket', async () => {
      mockAuthenticatedUser();
      const upload = vi.fn().mockResolvedValue({ error: null });
      const getPublicUrl = vi.fn().mockReturnValue({ data: { publicUrl: 'https://x/plant-images/user-1/abc.jpg' } });
      mockStorageFrom.mockReturnValue({ upload, getPublicUrl });

      await expect(uploadPlantImage(new File(['x'], 'plant.png'))).resolves.toBe('https://x/plant-images/user-1/abc.jpg');
      expect(mockStorageFrom).toHaveBeenCalledWith('plant-images');
    });

    it('deletes the photo and its thumbnail from the plant bucket', async () => {
      mockAuthenticatedUser();
      const remove = vi.fn().mockResolvedValue({ error: null });
      mockStorageFrom.mockReturnValue({ remove });

      await deletePlantImage('https://x.supabase.co/storage/v1/object/public/plant-images/user-1/abc.jpg');
      expect(mockStorageFrom).toHaveBeenCalledWith('plant-images');
      expect(remove).toHaveBeenCalledWith(['user-1/abc.jpg', 'user-1/abc_thumb.jpg']);
    });
  });
});
