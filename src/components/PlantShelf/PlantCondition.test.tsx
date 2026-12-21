import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildPlant } from '@/test/builders/plant';
import { renderWithProviders, screen } from '@/test/render';
import type { EnrichedPlant } from '@/types';
import type { ShelvedPlant } from '@/utils/plantShelves';
import PlantCondition from './PlantCondition';

const NOW = new Date('2026-12-21T12:00:00Z').getTime();
const hoursAgo = (hours: number) => new Date(NOW - hours * 3_600_000).toISOString();

function renderCondition(plant: Partial<EnrichedPlant>, shelved: Partial<ShelvedPlant> = {}) {
  renderWithProviders(
    <PlantCondition
      id="condition"
      shelvedPlant={{
        plant: buildPlant(plant),
        daysLeft: null,
        wateringReport: null,
        remindedAgainAt: null,
        ...shelved,
      }}
    />,
  );
}

describe('PlantCondition', () => {
  beforeEach(() => {
    vi.spyOn(Date, 'now').mockReturnValue(NOW);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('for a thirsty plant', () => {
    const thirsty = { statuses: ['WATERING_NEEDED' as const], threshold: 28, sleepDurationSeconds: 4 * 3600 };

    it.each([
      [27, 'just under its 28% line'],
      [20, ', under its 28% line'],
      [14, 'well under its 28% line'],
    ])('compares %s%% with the line of the plant', (humidityPercent, text) => {
      renderCondition({ ...thirsty, humidityPercent });

      expect(screen.getByText(new RegExp(text))).toHaveTextContent(`Moisture ${humidityPercent}%`);
    });

    it('says when the next reading is due after a watering', () => {
      renderCondition({ ...thirsty, lastMeasuredAt: hoursAgo(1) }, { wateringReport: 'waiting' });

      expect(screen.getByText('You watered it. The next reading is due within 3 hours.')).toBeInTheDocument();
    });

    it('does not promise a time when the reading is already late', () => {
      renderCondition({ ...thirsty, lastMeasuredAt: hoursAgo(5) }, { wateringReport: 'waiting' });

      expect(screen.getByText('You watered it. The next reading is due any moment.')).toBeInTheDocument();
    });

    it('explains what to check when the sensor noticed no water', () => {
      renderCondition(thirsty, { wateringReport: 'unnoticed' });

      expect(screen.getByText(/hasn't noticed any water/)).toBeInTheDocument();
    });

    it('says when a paused reminder comes back', () => {
      renderCondition(thirsty, { remindedAgainAt: hoursAgo(-23) });

      expect(screen.getByText('Reminder back in 23 hours.')).toBeInTheDocument();
    });
  });

  describe('for a plant with enough water', () => {
    it.each([
      [0, 'less than a day left'],
      [1, 'about 1 day left'],
      [3, 'about 3 days left'],
      [31, 'more than a month left'],
    ])('turns %s days into words', (daysLeft, text) => {
      renderCondition({ humidityPercent: 41 }, { daysLeft });

      expect(screen.getByText('41%')).toBeInTheDocument();
      expect(screen.getByText(text)).toBeInTheDocument();
    });

    it('shows only the moisture without an estimate', () => {
      renderCondition({ humidityPercent: 41 });

      expect(screen.queryByText(/left/)).not.toBeInTheDocument();
    });

    it('mentions a battery that is almost empty', () => {
      renderCondition({ statuses: ['HEALTHY', 'RECHARGE_NEEDED'], batteryPercent: 8 });

      expect(screen.getByText('Battery is at 8%.')).toBeInTheDocument();
    });
  });

  describe('for a plant without a recent reading', () => {
    it('says how long the sensor is silent, without the old moisture', () => {
      renderCondition({ statuses: ['OFFLINE'], humidityPercent: 41, lastMeasuredAt: hoursAgo(50) });

      expect(screen.getByText('Silent for 2 days.')).toBeInTheDocument();
      expect(screen.queryByText(/41%/)).not.toBeInTheDocument();
    });

    it('adds a low battery as the likely reason, and that the plant was already dry', () => {
      renderCondition({
        statuses: ['OFFLINE', 'WATERING_NEEDED', 'RECHARGE_NEEDED'],
        batteryPercent: 8,
        lastMeasuredAt: hoursAgo(30),
      });

      expect(
        screen.getByText('Silent for 1 day. Battery was at 8%. It already needed water.'),
      ).toBeInTheDocument();
    });

    it('tells a sensor that never reported from a missing sensor', () => {
      renderCondition({ statuses: ['OFFLINE'], lastMeasuredAt: null });
      renderCondition({ statuses: ['NO_SENSOR'] });

      expect(screen.getByText('No reading yet.')).toBeInTheDocument();
      expect(screen.getByText('No sensor yet.')).toBeInTheDocument();
    });
  });
});
