import { describe, it, expect, beforeEach } from 'vitest';
import { forgetSetupProgress, readSavedSetupProgress, saveSetupProgress, type SavedSetupProgress } from './savedSetupProgress';

const NOW = Date.parse('2026-12-22T10:00:00Z');
const PROGRESS: SavedSetupProgress = {
  userId: 'user-1',
  step: 2,
  plantId: '8',
  pairing: { tokenId: 'token-1', bundle: 'PLT1.code', expiresAt: '2026-12-22T11:00:00Z' },
};

describe('savedSetupProgress', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('reads back the progress the same account saved', () => {
    saveSetupProgress(PROGRESS);

    expect(readSavedSetupProgress('user-1', NOW)).toEqual(PROGRESS);
  });

  it('gives nothing to another account, which must not finish setup with this code', () => {
    saveSetupProgress(PROGRESS);

    expect(readSavedSetupProgress('user-2', NOW)).toBeNull();
  });

  it('forgets progress whose setup code has expired', () => {
    saveSetupProgress(PROGRESS);

    expect(readSavedSetupProgress('user-1', Date.parse('2026-12-22T11:00:00Z'))).toBeNull();
    expect(localStorage.getItem('plantir.sensorSetupProgress.v2')).toBeNull();
  });

  it('does not save the first step, before a setup code exists, or the last one', () => {
    saveSetupProgress({ ...PROGRESS, step: 0 });
    expect(readSavedSetupProgress('user-1', NOW)).toBeNull();

    saveSetupProgress({ ...PROGRESS, step: 3 });
    expect(readSavedSetupProgress('user-1', NOW)).toBeNull();
  });

  it('ignores what it cannot read', () => {
    localStorage.setItem('plantir.sensorSetupProgress.v2', '{not json');
    expect(readSavedSetupProgress('user-1', NOW)).toBeNull();

    localStorage.setItem('plantir.sensorSetupProgress.v2', JSON.stringify({ ...PROGRESS, pairing: { tokenId: 'token-1' } }));
    expect(readSavedSetupProgress('user-1', NOW)).toBeNull();
  });

  it('ignores progress saved before the setup code and the instructions became one step', () => {
    localStorage.setItem('plantir.sensorSetupProgress', JSON.stringify(PROGRESS));

    expect(readSavedSetupProgress('user-1', NOW)).toBeNull();
  });

  it('forgets the progress when asked', () => {
    saveSetupProgress(PROGRESS);
    forgetSetupProgress();

    expect(readSavedSetupProgress('user-1', NOW)).toBeNull();
  });
});
