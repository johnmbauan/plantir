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
  soil: 'Well draining',
  sunlight: 'Bright indirect',
  watering: 'Keep slightly moist',
  fertilization: null,
  pruning: null,
  sourceSpeciesId: 'monstera_deliciosa',
};

const italianCare = {
  soil: 'Ben drenato',
  sunlight: 'Luce indiretta',
  watering: 'Tenere leggermente umido',
  fertilization: null,
  pruning: null,
};

/** Renders the hook for a person who reads the app in the given language. */
function renderInLanguage(locale: 'en' | 'it', species = englishCare) {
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
    const { result } = renderInLanguage('it', { ...englishCare, sourceSpeciesId: '' });

    expect(result.current).toEqual({ care: { ...englishCare, sourceSpeciesId: '' }, isTranslating: false });
    expect(fetchSpeciesTranslation).not.toHaveBeenCalled();
  });
});
