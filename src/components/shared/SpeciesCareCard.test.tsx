import { describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen } from '@/test/render';
import { SpeciesCareCard } from './SpeciesCareCard';

const translation = vi.hoisted(() => ({ isTranslating: false }));

vi.mock('@/components/shared/useSpeciesCareTranslation', () => ({
  useSpeciesCareTranslation: (care: Record<string, unknown>) => ({ care, isTranslating: translation.isTranslating }),
}));

const monstera = {
  sourceSpeciesId: 'monstera_deliciosa',
  scientificName: 'Monstera deliciosa',
  displayName: 'Monstera',
  imageUrl: null,
  minSoilMoisture: 35,
  maxSoilMoisture: 60,
  minTemperatureCelsius: 18,
  maxTemperatureCelsius: 30,
  soil: 'Well draining',
  sunlight: 'Bright indirect',
  watering: 'Keep slightly moist',
  fertilization: 'Monthly',
  pruning: 'Spring',
};

describe('SpeciesCareCard', () => {
  it('shows the ranges of the species, and its care guidance on request', async () => {
    const user = userEvent.setup();
    renderWithProviders(<SpeciesCareCard species={monstera} />);

    expect(screen.getByText('Scientific name: Monstera deliciosa')).toBeInTheDocument();
    expect(screen.getByText('35% - 60%')).toBeInTheDocument();
    expect(screen.getByText('18°C - 30°C')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'View care guidance' }));
    expect(screen.getByText('Well draining')).toBeInTheDocument();
    expect(screen.getByText('Bright indirect')).toBeInTheDocument();
    expect(screen.getByText('Keep slightly moist')).toBeInTheDocument();
    expect(screen.getByText('Monthly')).toBeInTheDocument();
    expect(screen.getByText('Spring')).toBeInTheDocument();
  });

  it('does not repeat a scientific name that is also the name of the species', () => {
    renderWithProviders(<SpeciesCareCard species={{ ...monstera, displayName: 'Monstera deliciosa' }} />);

    expect(screen.queryByText('Scientific name: Monstera deliciosa')).not.toBeInTheDocument();
  });

  it('waits for the guidance to be translated', async () => {
    const user = userEvent.setup();
    translation.isTranslating = true;
    renderWithProviders(<SpeciesCareCard species={monstera} />);

    await user.click(screen.getByRole('button', { name: 'View care guidance' }));

    expect(screen.getByText('Translating care guidance…')).toBeInTheDocument();
    translation.isTranslating = false;
  });

  it('lets the person say the species is wrong', async () => {
    const user = userEvent.setup();
    const onClear = vi.fn();
    renderWithProviders(<SpeciesCareCard species={monstera} onClear={onClear} />);

    await user.click(screen.getByRole('button', { name: 'Not the right species' }));

    expect(onClear).toHaveBeenCalled();
  });
});
