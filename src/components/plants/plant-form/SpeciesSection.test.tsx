import { describe, it, expect, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen } from '@/test/render';
import { SpeciesSection } from './SpeciesSection';

/** Renders the species field with a species chosen, and returns the callbacks it was given. */
function renderWithChosenSpecies() {
  const onSelect = vi.fn();
  renderWithProviders(
    <SpeciesSection
      speciesQuery="Basil"
      speciesResults={[{ value: 'ocimum basilicum', label: 'Basil', scientificName: 'Ocimum basilicum' }]}
      selectedSpeciesId="ocimum basilicum"
      selectedSpecies={null}
      speciesSearchLoading={false}
      speciesDetailLoading={false}
      speciesError={null}
      saving={false}
      onSearchChange={vi.fn()}
      onSelect={onSelect}
      onRejectSpecies={vi.fn()}
    />,
  );
  return { onSelect };
}

describe('SpeciesSection', () => {
  it('clears the chosen species with the clear button, which Mantine hides from screen readers', async () => {
    const { onSelect } = renderWithChosenSpecies();

    await userEvent.click(screen.getByLabelText('Clear species'));

    expect(onSelect).toHaveBeenCalledWith(null);
  });

  it('shows the error from the species search', () => {
    renderWithProviders(
      <SpeciesSection
        speciesQuery=""
        speciesResults={[]}
        selectedSpeciesId={null}
        selectedSpecies={null}
        speciesSearchLoading={false}
        speciesDetailLoading={false}
        speciesError="The species search is not available"
        saving={false}
        onSearchChange={vi.fn()}
        onSelect={vi.fn()}
        onRejectSpecies={vi.fn()}
      />,
    );

    expect(screen.getByText('The species search is not available')).toBeInTheDocument();
  });
});
