import { describe, it, expect } from 'vitest';
import { MADE_UP_USER, answerBackendRequest } from './madeUpAccount.mjs';

const SUPABASE = 'http://made-up-supabase.test';

/** Asks the made-up backend for a path, as the app would with a GET. */
function ask(path, { scenario = 'full', method = 'GET', wantsOneRow = false } = {}) {
  return answerBackendRequest({ scenario, language: 'it', method, url: `${SUPABASE}${path}`, wantsOneRow });
}

describe('answerBackendRequest', () => {
  it('signs in as the made-up person', () => {
    expect(ask('/auth/v1/user')).toEqual({ status: 200, body: MADE_UP_USER });
  });

  it('gives a full account nine plants, one of them without a sensor', () => {
    const { body: plants } = ask('/rest/v1/rpc/get_user_plants', { method: 'POST' });

    expect(plants).toHaveLength(9);
    expect(plants.filter((plant) => plant.devices.length === 0).map((plant) => plant.name)).toEqual(['Orchidea']);
  });

  it('gives a new account no plants, no sensors and no finished getting-started steps', () => {
    expect(ask('/rest/v1/rpc/get_user_plants', { scenario: 'new', method: 'POST' }).body).toEqual([]);
    expect(ask('/rest/v1/devices', { scenario: 'new' }).body).toEqual([]);
    expect(ask('/rest/v1/user_onboarding', { scenario: 'new', wantsOneRow: true }).body.completed_plants_at).toBeNull();
  });

  it('answers in the language being checked', () => {
    expect(ask('/rest/v1/notification_settings', { wantsOneRow: true }).body.locale).toBe('it');
  });

  it('adds an expedition waiting to be welcomed only in its own scenario', () => {
    const findReady = (scenario) => ask('/rest/v1/user_expeditions', { scenario }).body.filter((expedition) => expedition.status === 'ready');

    expect(findReady('expeditionReady')).toHaveLength(1);
    expect(findReady('full')).toHaveLength(0);
  });

  it('gives one row or a list, as the request asks', () => {
    expect(Array.isArray(ask('/rest/v1/profiles').body)).toBe(true);
    expect(ask('/rest/v1/profiles', { wantsOneRow: true }).body).toMatchObject({ nickname: 'Demo' });
    expect(ask('/rest/v1/no_such_table', { wantsOneRow: true }).body).toBeNull();
  });

  it('accepts changes without keeping them', () => {
    expect(ask('/rest/v1/plants', { method: 'POST' })).toEqual({ status: 201, body: [] });
    expect(ask('/rest/v1/rpc/get_user_plants', { method: 'POST' }).body).toHaveLength(9);
  });

  it('makes a setup code in the real format, and answers other functions with nothing', () => {
    const bundle = ask('/functions/v1/create-device-pairing', { method: 'POST' }).body.bundle;
    expect(bundle.split('###')).toHaveLength(3);
    expect(ask('/functions/v1/garden-expeditions', { method: 'POST' })).toEqual({ status: 200, body: {} });
  });

  it('answers 90 days of moisture readings, oldest first', () => {
    const { body: readings } = ask('/rest/v1/humidity_measurements');

    expect(readings).toHaveLength(90 * 6);
    expect(Date.parse(readings[0].createdAt)).toBeLessThan(Date.parse(readings.at(-1).createdAt));
  });

  it('sends calibration readings one after another, each newer than the last one the app saw', () => {
    const askNewerThan = (since) =>
      ask(`/rest/v1/calibration_readings?createdAt=gt.${encodeURIComponent(since)}&order=createdAt.desc&limit=1`, { wantsOneRow: true }).body;

    const wakeReading = askNewerThan('2026-12-22T10:00:00.000Z');
    const dryReading = askNewerThan(wakeReading.createdAt);
    const wetReading = askNewerThan(dryReading.createdAt);

    expect([wakeReading.rawValue, dryReading.rawValue, wetReading.rawValue]).toEqual([2100, 2650, 1450]);
    expect(askNewerThan(wetReading.createdAt)).toBeNull();
    expect(ask('/rest/v1/calibration_readings').body).toHaveLength(1);
  });

  it('keeps the made-up sensor listening for calibration', () => {
    expect(ask('/rest/v1/humidity_sensors_config', { wantsOneRow: true }).body.calibrationModeStartedAt).toEqual(expect.any(String));
  });

  it('does not know other addresses', () => {
    expect(ask('/storage/v1/object/photo.jpg').status).toBe(404);
  });
});
