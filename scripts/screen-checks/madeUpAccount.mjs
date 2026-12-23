// Answers the app's requests to Supabase with a made-up account, so the screen checks never reach a
// real database. The checks route every request to the made-up Supabase address here.
//
// There are three scenarios:
// - "full": eight plants with sensors, an unassigned plant, notifications and a Garden with
//   creatures, expeditions and keepsakes.
// - "new": an account that has just signed up, with nothing added yet.
// - "expeditionReady": like "full", with an expedition that has come back and waits to be welcomed.

const HOUR = 3600e3;
const DAY = 24 * HOUR;
const now = Date.now();
const toIso = (milliseconds) => new Date(milliseconds).toISOString();

export const MADE_UP_USER = {
  id: '00000000-0000-4000-8000-000000000001',
  aud: 'authenticated',
  role: 'authenticated',
  email: 'demo@example.com',
  email_confirmed_at: toIso(now - 90 * DAY),
  app_metadata: { provider: 'email' },
  user_metadata: { password_set: true },
  created_at: toIso(now - 90 * DAY),
};

/** Builds a species with the care text every made-up species shares. */
function buildSpecies(id, scientificName, displayName, minSoilMoisture, maxSoilMoisture) {
  return {
    id,
    source: 'opb',
    sourceSpeciesId: scientificName,
    scientificName,
    displayName,
    imageUrl: null,
    minSoilMoisture,
    maxSoilMoisture,
    minTemperatureCelsius: 12,
    maxTemperatureCelsius: 32,
    sunlight: 'Bright indirect light',
    soil: 'Peat or soil with specific nutrients',
    watering: 'Keep soil moist, avoid waterlogging',
    fertilization: 'Dilute fertilizer 1-2 times monthly in summer',
    pruning: 'Remove yellow leaves',
  };
}

// Each plant has a sensor. Long names and an outdoor plant test wrapping; low moisture, a silent
// sensor and a low battery give every status on the Plants page.
const PLANTS_WITH_SENSORS = [
  { id: 1, name: 'Basilico', moisture: 14, threshold: 28, hoursSinceReading: 1, battery: 62, isOutdoor: true, species: buildSpecies(1, 'ocimum basilicum', 'Basil', 20, 60), hasPhoto: true },
  { id: 2, name: 'Ficus Gino', moisture: 41, threshold: 25, hoursSinceReading: 2, battery: 88, isOutdoor: false, species: buildSpecies(2, 'ficus lyrata', 'Fiddle-leaf fig', 15, 60) },
  { id: 3, name: 'Monstera', moisture: 63, threshold: 22, hoursSinceReading: 1, battery: 74, isOutdoor: false, species: buildSpecies(3, 'monstera deliciosa', 'Swiss cheese plant', 15, 60) },
  { id: 4, name: 'Limone', moisture: 22, threshold: 30, hoursSinceReading: 30, battery: 8, isOutdoor: true, species: buildSpecies(4, 'citrus limon', 'Lemon tree', 15, 60) },
  { id: 5, name: 'Pothos', moisture: 55, threshold: 20, hoursSinceReading: 3, battery: 93, isOutdoor: false, species: buildSpecies(5, 'epipremnum aureum', 'Golden pothos', 15, 60), hasPhoto: true },
  { id: 6, name: 'Calathea del bagno', moisture: 34, threshold: 35, hoursSinceReading: 2, battery: 51, isOutdoor: false, species: buildSpecies(6, 'calathea orbifolia', 'Calathea', 20, 65), isUncalibrated: true },
  { id: 7, name: 'Cactus', moisture: 9, threshold: 5, hoursSinceReading: 2, battery: 97, isOutdoor: false, species: null },
  { id: 9, name: 'Aloe', moisture: 62, threshold: 20, hoursSinceReading: 2, battery: 81, isOutdoor: false, species: null },
];

/** Builds the row that get_user_plants returns for a plant with a sensor. */
function buildPlantRow(plant) {
  return {
    id: plant.id,
    name: plant.name,
    imageUrl: plant.hasPhoto ? '/landing/sensor.jpg' : null,
    createdAt: toIso(now - 60 * DAY),
    is_outdoor: plant.isOutdoor,
    pot_depth_class: null,
    foliage_shape: null,
    species_id: plant.species?.id ?? null,
    plant_species: plant.species,
    devices: [{
      id: plant.id * 10,
      serialNumber: `PLT-00${plant.id}A7F`,
      humidity_sensors_config: [{ minHumidityThreshold: plant.threshold, sleepDurationSeconds: 14400 }],
      humidityPercentage: plant.moisture,
      humidity_created_at: toIso(now - plant.hoursSinceReading * HOUR),
      batteryPercent: plant.battery,
      battery_created_at: toIso(now - plant.hoursSinceReading * HOUR),
    }],
  };
}

const PLANT_WITHOUT_SENSOR = {
  id: 8, name: 'Orchidea', imageUrl: null, createdAt: toIso(now - 3 * DAY), is_outdoor: false,
  pot_depth_class: null, foliage_shape: null, species_id: null, plant_species: null, devices: [],
};

const PLANT_ROWS = [...PLANTS_WITH_SENSORS.map(buildPlantRow), PLANT_WITHOUT_SENSOR];

const SENSOR_ROWS = PLANTS_WITH_SENSORS.map((plant) => ({
  id: plant.id * 10,
  serialNumber: `PLT-00${plant.id}A7F`,
  plantId: plant.id,
  type: 'humidity',
  plants: { name: plant.name },
  humidity_sensors_config: [{
    id: plant.id,
    minHumidityThreshold: plant.threshold,
    airValue: 2800,
    waterValue: 1200,
    sleepDurationSeconds: 14400,
    calibrated_at: plant.isUncalibrated ? null : toIso(now - 9 * DAY),
  }],
}));

/**
 * The calibration readings the made-up sensor sends, one after another: the first shows it woke up,
 * the second is in open air and the third is only partly in water. They are dated far ahead so
 * each is newer than any "since" time the app asks from.
 */
const CALIBRATION_READINGS = [
  { id: 1, deviceId: 10, rawValue: 2100, createdAt: '2099-01-01T00:00:01.000Z' },
  { id: 2, deviceId: 10, rawValue: 2650, createdAt: '2099-01-01T00:00:02.000Z' },
  { id: 3, deviceId: 10, rawValue: 1450, createdAt: '2099-01-01T00:00:03.000Z' },
];

/**
 * Finds the next calibration reading after the request's "createdAt=gt." filter, so each poll
 * gets the reading that follows the one the app last saw, as a real sensor would send them.
 */
function findNextCalibrationReading(url) {
  const since = (new URL(url).searchParams.get('createdAt') ?? '').replace(/^gt\./, '');
  return CALIBRATION_READINGS.filter((reading) => reading.createdAt > since).slice(0, 1);
}

/** Builds 90 days of readings every four hours, drying out and watered whenever it gets low. */
function buildMoistureHistory() {
  const readings = [];
  let moisture = 14;
  for (let index = 0; index < 90 * 6; index += 1) {
    readings.unshift({ humidityPercentage: Math.round(moisture), createdAt: toIso(now - HOUR - index * 4 * HOUR) });
    moisture += 1.3 + Math.sin(index / 3) * 0.5;
    if (moisture > 66) moisture -= 52;
  }
  return readings;
}

/** Builds the last two weeks of readings for each plant, which the Plants page uses to check a watering. */
function buildRecentReadingsByPlant() {
  return Object.fromEntries(PLANTS_WITH_SENSORS.map((plant) => {
    const readings = Array.from({ length: 84 }, (_, index) => ({
      value: Math.min(85, plant.moisture + index),
      createdAt: toIso(now - plant.hoursSinceReading * HOUR - index * 4 * HOUR),
    })).reverse();
    return [plant.id, readings];
  }));
}

const ACHIEVEMENT_DEFINITIONS = [
  ['hello_my_name_is', 'sprout'], ['stalking_fern_legally', 'sensor_mushroom'], ['matchmaker_of_moisture', 'vine_link'],
  ['dirt_whisperer_initiate', 'magnifier'], ['plant_texted_back', 'bell_flower'], ['fully_rooted_not_emotionally', 'garden_gnome'],
  ['hydration_hero', 'watering_can'], ['back_from_the_mulch', 'ghost_orchid'], ['juice_box_refiller', 'battery_bush'],
  ['all_green_no_envy', 'clover_cluster'], ['accidental_collector', 'fern_pot'], ['latin_name_dropper', 'label_stake'],
  ['influencer_garden', 'camera_sunflower'], ['cloud_oracle', 'rain_cloud'], ['face_of_the_garden', 'mirror_pond'],
  ['seven_days_without_drama', 'week_wreath', true], ['photosynthesis_stan', 'month_sun', true], ['the_comeback_kid', 'phoenix_fern', true],
  ['inbox_compost', 'compost_bin', true], ['time_traveler', 'hourglass_leaf', true], ['midnight_mulcher', 'moon_mushroom', true],
].map(([key, gardenElement, isHidden], index) => ({
  key, name: key, description: 'd', garden_element: gardenElement, sort_order: (index + 1) * 10, is_hidden: Boolean(isHidden),
}));

const EXPEDITION_TEAM = ['hello_my_name_is', 'stalking_fern_legally', 'plant_texted_back'];

/** Builds an expedition of the usual team that left a day before it came back. */
function buildExpedition(id, destinationId, status, daysSinceReturn) {
  return {
    id,
    destination_id: destinationId,
    duration_key: 'tomorrow',
    team: EXPEDITION_TEAM,
    started_at: toIso(now - (daysSinceReturn + 1) * DAY),
    returns_at: toIso(now - daysSinceReturn * DAY),
    status,
    outcome: status === 'welcomed' ? buildStoryOutcome(destinationId) : null,
  };
}

/** Builds what a welcomed expedition brought home: the first chapter and hook of its trail, told by the usual team. */
function buildStoryOutcome(destinationId) {
  const [lead, scout, anchor] = EXPEDITION_TEAM;
  return {
    chapterKey: `${destinationId}_ch1`,
    extraChapterKey: null,
    hookKey: `${destinationId}_hook1`,
    cast: { lead, scout, anchor },
    discoveryIds: [],
    talentMatches: [],
    observations: [],
    bondGrants: [],
  };
}

const EMPTY_ONBOARDING = {
  completed_plants_at: null, completed_devices_at: null, completed_location_at: null, completed_notifications_at: null,
  skipped_location_at: null, skipped_notifications_at: null, dismissed_at: null,
};

/** Finds the rows of a table for a scenario. */
function readTable(table, scenario, language) {
  const isNew = scenario === 'new';
  switch (table) {
    case 'plants': return [{ devices: [{ id: 10 }] }];
    case 'humidity_sensors_config': return [{ id: 1, calibrationModeStartedAt: toIso(now) }];
    case 'humidity_measurements': return buildMoistureHistory();
    case 'battery_measurements': return Array.from({ length: 42 }, (_, index) => ({ batteryPercent: 70 - Math.round(index * 0.2), createdAt: toIso(now - (42 - index) * 4 * HOUR) }));
    case 'profiles': return [{ nickname: 'Demo', avatar_url: '/landing/sensor.jpg' }];
    case 'notification_settings': return [{
      id: 1, telegram_chat_id: '', notification_hour: 8, notification_timezone: 'Europe/Rome',
      browser_notifications_enabled: true, email_notifications_enabled: true, expedition_notifications_enabled: false,
      locale: language, weather_lat: isNew ? null : 44.49, weather_lng: isNew ? null : 11.34,
    }];
    case 'user_onboarding': return [isNew ? EMPTY_ONBOARDING : {
      ...EMPTY_ONBOARDING, completed_plants_at: toIso(now), completed_devices_at: toIso(now), completed_location_at: toIso(now), completed_notifications_at: toIso(now),
    }];
    case 'plant_notification_snooze': return isNew ? [] : [{ plant_id: 4, reason: 'later', snoozed_at: toIso(now - 11 * HOUR), snoozed_until: toIso(now + 13 * HOUR) }];
    case 'notifications': return isNew ? [] : [
      { id: 'n1', type: 'watering', title: 'Basilico needs water', body: 'Moisture 14%', payload: { plantId: 1, plantName: 'Basilico', humidity: 14, threshold: 28, imageUrl: null, rain_forecasted: true }, created_at: toIso(now - 2 * HOUR) },
      { id: 'n2', type: 'offline', title: 'Limone offline', body: 'x', payload: { plants: [{ plantId: 4, plantName: 'Limone', lastSeenAt: toIso(now - 30 * HOUR) }] }, created_at: toIso(now - 5 * HOUR) },
    ];
    case 'devices': return isNew ? [] : SENSOR_ROWS;
    case 'achievement_definitions': return ACHIEVEMENT_DEFINITIONS;
    case 'user_achievements': return ACHIEVEMENT_DEFINITIONS.slice(0, isNew ? 0 : 11).map((definition) => ({ unlocked_at: toIso(now - 9 * DAY), achievement_definitions: definition }));
    case 'user_creature_bonds': return isNew ? [] : EXPEDITION_TEAM.map((key, index) => ({ achievement_key: key, bond_points: [110, 24, 8][index], bond_level: [3, 2, 1][index], updated_at: toIso(now) }));
    case 'user_bond_events': return isNew ? [] : [{ id: 'e1', achievement_key: EXPEDITION_TEAM[0], source: 'care', points: 8, reason_code: 'care_watering', subject_id: '1', created_at: toIso(now - 2 * DAY) }];
    case 'user_expeditions': return isNew ? [] : [
      ...(scenario === 'expeditionReady' ? [buildExpedition('x9', 'seed_hollow', 'ready', 0)] : []),
      buildExpedition('x1', 'moss_lane', 'welcomed', 3),
      buildExpedition('x0', 'first_outing', 'welcomed', 6),
    ];
    case 'user_discoveries': return isNew ? [] : [['first_outing_journal', 'x0'], ['first_outing_pebble', 'x0'], ['moss_lane_map', 'x1']]
      .map(([discoveryId, expeditionId]) => ({ discovery_id: discoveryId, expedition_id: expeditionId, unlocked_at: toIso(now - 3 * DAY) }));
    case 'user_sanctuary': return [{ intro_completed: true, visible_decoration_ids: [], last_celebrated_tier: 2, last_welcomed_expedition_id: 'x1' }];
    default: return [];
  }
}

/**
 * Answers one request to the made-up Supabase address.
 * It returns the status and the JSON body; changes are accepted and forgotten.
 */
export function answerBackendRequest({ scenario, language, method, url, wantsOneRow }) {
  const path = new URL(url).pathname;
  if (method === 'OPTIONS') return { status: 200, body: {} };
  if (path.startsWith('/auth/v1/user')) return { status: 200, body: MADE_UP_USER };
  if (path.startsWith('/auth/v1')) return { status: 200, body: {} };
  if (path.startsWith('/functions/v1/create-device-pairing')) {
    // The real bundle is the project address, the anon key and the token, joined by "###".
    return { status: 200, body: { tokenId: 't1', bundle: 'https://example.supabase.co###demo-anon-key###demo-pairing-token', expiresAt: toIso(now + HOUR) } };
  }
  if (path.startsWith('/functions/')) return { status: 200, body: {} };
  if (path === '/rest/v1/rpc/get_user_plants') return { status: 200, body: scenario === 'new' ? [] : PLANT_ROWS };
  if (path === '/rest/v1/rpc/get_recent_humidity_readings') return { status: 200, body: scenario === 'new' ? {} : buildRecentReadingsByPlant() };
  if (path.startsWith('/rest/v1/')) {
    if (method !== 'GET' && method !== 'HEAD') return { status: 201, body: [] };
    if (path === '/rest/v1/calibration_readings') {
      const [nextReading] = findNextCalibrationReading(url);
      return { status: 200, body: wantsOneRow ? (nextReading ?? null) : (nextReading ? [nextReading] : []) };
    }
    const rows = readTable(path.split('/').pop(), scenario, language);
    return { status: 200, body: wantsOneRow ? (rows[0] ?? null) : rows };
  }
  return { status: 404, body: {} };
}
