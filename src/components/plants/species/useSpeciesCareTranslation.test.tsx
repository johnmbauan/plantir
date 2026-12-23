import type { ReactNode } from 'react';
import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageContext } from '@/context/LanguageContext';
import { useSpeciesCareTranslation } from './useSpeciesCareTranslation';

const fetchSpeciesTranslation = vi.fn();

vi.mock('@/services/plantSpeciesService', () => ({
  fetchSpeciesTranslation: (...args: unknown[]) => fetchSpeciesTranslation(...args),
}));

const englishCare = {
  sunlight: 'Bright indirect',
  soil: 'Well draining',
  watering: 'Keep slightly moist',
  fertilization: null,
  pruning: null,
};

const englishSpecies = { ...englishCare, sourceSpeciesId: 'monstera_deliciosa' };

const italianCare = {
  soil: 'Ben drenato',
  sunlight: 'Luce indiretta',
  watering: 'Tenere leggermente umido',
  fertilization: null,
  pruning: null,
};

/** Renders the hook for a person who reads the app in the given language. */
function renderInLanguage(locale: 'en' | 'it', species: Record<string, string | null> = englishSpecies) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <LanguageContext.Provider value={{ locale, setLocale: async () => {} }}>{children}</LanguageContext.Provider>
  );
  return renderHook(() => useSpeciesCareTranslation(species), { wrapper });
}

describe('useSpeciesCareTranslation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('keeps the English texts for a person who reads English', () => {
    const { result } = renderInLanguage('en');

    expect(result.current).toEqual({ care: englishCare, isTranslating: false });
    expect(fetchSpeciesTranslation).not.toHaveBeenCalled();
  });

  it('translates the texts into the language of the person', async () => {
    fetchSpeciesTranslation.mockResolvedValue(italianCare);

    const { result } = renderInLanguage('it');

    expect(result.current.isTranslating).toBe(true);
    await waitFor(() => expect(result.current.isTranslating).toBe(false));
    expect(result.current.care).toEqual(italianCare);
    expect(fetchSpeciesTranslation).toHaveBeenCalledWith('monstera_deliciosa', 'it');
  });

  it('keeps the English texts when the translation fails', async () => {
    fetchSpeciesTranslation.mockRejectedValue(new Error('Down'));

    const { result } = renderInLanguage('it');

    await waitFor(() => expect(result.current.isTranslating).toBe(false));
    expect(result.current.care).toEqual(englishCare);
  });

  it('does not translate a species it cannot name', () => {
    const { result } = renderInLanguage('it', { ...englishSpecies, sourceSpeciesId: '' });

    expect(result.current).toEqual({ care: englishCare, isTranslating: false });
    expect(fetchSpeciesTranslation).not.toHaveBeenCalled();
  });

  it('gives null for the care texts the species does not have', () => {
    const { result } = renderInLanguage('en', { sunlight: 'Full sun', sourceSpeciesId: 'rosmarinus' });

    expect(result.current.care).toEqual({
      sunlight: 'Full sun',
      soil: null,
      watering: null,
      fertilization: null,
      pruning: null,
    });
  });
});
