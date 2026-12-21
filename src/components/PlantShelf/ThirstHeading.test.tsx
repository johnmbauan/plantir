import { describe, expect, it } from 'vitest';
import { buildPlant } from '@/test/builders/plant';
import { renderWithProviders, screen } from '@/test/render';
import type { PlantShelf, ShelvedPlant } from '@/utils/plantShelves';
import type { RainDay } from '@/utils/rainForecast';
import ThirstHeading from './ThirstHeading';

function buildShelvedPlant(name: string, isOutdoor = false, shelved: Partial<ShelvedPlant> = {}): ShelvedPlant {
  return {
    plant: buildPlant({ name, is_outdoor: isOutdoor }),
    daysLeft: null,
    wateringReport: null,
    remindedAgainAt: null,
    ...shelved,
  };
}

function renderHeading(shelves: PlantShelf[], rainDay: RainDay | null = null) {
  renderWithProviders(<ThirstHeading shelves={shelves} rainDay={rainDay} />);
}

const buildToday = (...plants: ShelvedPlant[]): PlantShelf => ({ name: 'today', plants });
const later: PlantShelf = { name: 'later', plants: [buildShelvedPlant('Cactus')] };

describe('ThirstHeading', () => {
  it('names the only thirsty plant', () => {
    renderHeading([buildToday(buildShelvedPlant('Basilico')), later]);

    expect(screen.getByRole('heading', { level: 1, name: 'Basilico is thirsty today.' })).toBeInTheDocument();
  });

  it.each([
    [2, 'Two plants are thirsty today.'],
    [9, 'Nine plants are thirsty today.'],
    [12, '12 plants are thirsty today.'],
  ])('counts %s thirsty plants', (count, headline) => {
    renderHeading([buildToday(...Array.from({ length: count }, (_, i) => buildShelvedPlant(`Plant ${i}`)))]);

    expect(screen.getByRole('heading', { name: headline })).toBeInTheDocument();
  });

  it('leaves out plants that were taken care of', () => {
    const watered = buildShelvedPlant('Watered', false, { wateringReport: 'waiting' });
    const paused = buildShelvedPlant('Paused', false, { remindedAgainAt: '2026-12-22T12:00:00Z' });

    renderHeading([buildToday(watered, paused, buildShelvedPlant('Basilico'))]);
    expect(screen.getByRole('heading', { name: 'Basilico is thirsty today.' })).toBeInTheDocument();

    renderHeading([buildToday(watered, paused)]);
    expect(screen.getByRole('heading', { name: 'Nothing else to water today.' })).toBeInTheDocument();
  });

  it('says so when nobody needs water', () => {
    renderHeading([later]);

    expect(screen.getByRole('heading', { name: 'Nobody is thirsty today.' })).toBeInTheDocument();
  });

  it('does not claim that plants are fine when none has a recent reading', () => {
    renderHeading([{ name: 'cantTell', plants: [buildShelvedPlant('Limone')] }]);

    expect(screen.getByRole('heading', { name: 'No plant has a recent reading.' })).toBeInTheDocument();
    expect(screen.queryByText(/check it yourself/)).not.toBeInTheDocument();
  });

  it('points out plants without a recent reading when nobody needs water', () => {
    renderHeading([later, { name: 'cantTell', plants: [buildShelvedPlant('Limone')] }]);
    expect(screen.getByText('Limone has no recent reading, so check it yourself.')).toBeInTheDocument();

    renderHeading([later, { name: 'cantTell', plants: [buildShelvedPlant('Limone'), buildShelvedPlant('Aloe')] }]);
    expect(screen.getByText('2 plants have no recent reading, so check them yourself.')).toBeInTheDocument();
  });

  it('mentions rain that helps a thirsty outdoor plant', () => {
    renderHeading([buildToday(buildShelvedPlant('Calathea'), buildShelvedPlant('Basilico', true))], 'tomorrow');
    expect(screen.getByText('Rain is due tomorrow, so Basilico may not need you.')).toBeInTheDocument();

    renderHeading([buildToday(buildShelvedPlant('Rosmarino', true), buildShelvedPlant('Basilico', true))], 'today');
    expect(screen.getByText('Rain is due today, so your outdoor plants may not need you.')).toBeInTheDocument();
  });

  it('keeps quiet about rain that changes nothing', () => {
    renderHeading([buildToday(buildShelvedPlant('Calathea'))], 'today');

    expect(screen.queryByText(/Rain/)).not.toBeInTheDocument();
  });
});
