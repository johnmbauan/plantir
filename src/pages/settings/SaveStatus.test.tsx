import { describe, it, expect } from 'vitest';
import { renderWithProviders, screen } from '@/test/render';
import SaveStatus from './SaveStatus';

describe('SaveStatus', () => {
  it('says nothing before the first save', () => {
    renderWithProviders(<SaveStatus saveState="idle" />);
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('says when a save is under way', () => {
    renderWithProviders(<SaveStatus saveState="saving" />);
    expect(screen.getByRole('status')).toHaveTextContent('Saving…');
  });

  it('says when the change is saved', () => {
    renderWithProviders(<SaveStatus saveState="saved" />);
    expect(screen.getByRole('status')).toHaveTextContent('Saved');
  });

  it('says when the save was refused', () => {
    renderWithProviders(<SaveStatus saveState="failed" />);
    expect(screen.getByRole('status')).toHaveTextContent("Couldn't save. Try again.");
  });
});
