// Holds the rules of the garden: creatures and their talents, expeditions, bonds and garden tiers.
// The web app and the Edge Functions both import this file, so it uses no Deno globals and
// imports nothing outside this folder. Art and translation keys for display stay in the app.

/** Names a talent a creature brings to an expedition. */
export type CreatureTalent =
  | "navigation"
  | "weatherSense"
  | "plantKnowledge"
  | "nightSight"
  | "recovery"
  | "observation"
  | "photography"
  | "communication"
  | "curiosity"
  | "resourcefulness";

/** Lists every talent, in the order the app shows them. */
export const CREATURE_TALENT_NAMES: readonly CreatureTalent[] = [
  "navigation",
  "weatherSense",
  "plantKnowledge",
  "nightSight",
  "recovery",
  "observation",
  "photography",
  "communication",
  "curiosity",
  "resourcefulness",
];

/** Holds the talents each creature brings to an expedition, the first one being its main talent. */
export const TALENTS_BY_CREATURE = {
  hello_my_name_is: ["curiosity"],
  stalking_fern_legally: ["observation", "resourcefulness"],
  matchmaker_of_moisture: ["communication", "navigation"],
  dirt_whisperer_initiate: ["observation", "curiosity"],
  plant_texted_back: ["communication"],
  fully_rooted_not_emotionally: ["resourcefulness"],
  hydration_hero: ["recovery", "plantKnowledge"],
  back_from_the_mulch: ["recovery", "nightSight"],
  juice_box_refiller: ["resourcefulness"],
  all_green_no_envy: ["plantKnowledge"],
  accidental_collector: ["curiosity"],
  latin_name_dropper: ["plantKnowledge"],
  influencer_garden: ["photography"],
  cloud_oracle: ["weatherSense"],
  face_of_the_garden: ["observation"],
  seven_days_without_drama: ["plantKnowledge", "recovery"],
  photosynthesis_stan: ["weatherSense"],
  the_comeback_kid: ["recovery"],
  inbox_compost: ["resourcefulness", "curiosity"],
  time_traveler: ["navigation"],
  midnight_mulcher: ["nightSight", "navigation"],
} as const satisfies Record<string, readonly CreatureTalent[]>;

/** Names a creature; each badge a user earns brings the creature with the same key. */
export type CreatureKey = keyof typeof TALENTS_BY_CREATURE;

/** Names how long an expedition lasts. */
export type DurationKey = "instant" | "laterToday" | "tomorrow" | "fewDays";

/** Holds, for each duration, how many hours the team is away and how many bond points it earns. */
export const EXPEDITION_DURATIONS: Record<DurationKey, { hours: number; bondPoints: number }> = {
  instant: { hours: 0, bondPoints: 20 },
  laterToday: { hours: 8, bondPoints: 24 },
  tomorrow: { hours: 24, bondPoints: 72 },
  fewDays: { hours: 72, bondPoints: 216 },
};

/** Holds the bond points each level starts at, from level 1 to level 5. */
export const BOND_LEVEL_THRESHOLDS = [0, 20, 80, 200, 400] as const;

/** Names a bond level between a user and a creature. */
export type BondLevel = 1 | 2 | 3 | 4 | 5;

/** Every expedition leaves with exactly this many creatures. */
export const EXPEDITION_TEAM_SIZE = 3;

/** Holds the bond points a creature earns for each care moment it rewards, such as a healthy streak. */
export const CARE_BOND_POINTS = 8;

/** Holds the bond points every unlocked creature earns when the garden reaches a new tier. */
export const MILESTONE_BOND_POINTS = 6;

/** Names the short first expedition every new garden starts with. */
export const FIRST_OUTING_ID = "first_outing";

/** Holds the number of unlocked creatures each garden tier starts at, from tier 0 to tier 4. */
export const GARDEN_TIER_MIN_UNLOCKS = [0, 1, 5, 9, 13] as const;

/** Holds one chapter of an expedition story. */
export interface StoryChapter {
  /** Key under `garden.stories` in the locale files. */
  key: string;
  /** The thread this chapter leaves open, shown under the story. */
  hookKey?: string;
}

/** Holds a place a team can explore and the stories it can bring back. */
export interface ExpeditionDestination {
  id: string;
  recommendedTalents: CreatureTalent[];
  durations: DurationKey[];
  minCreatures: number;
  discoveryIds: string[];
  instant?: boolean;
  chapters: StoryChapter[];
  repeatChapters: StoryChapter[];
}

/** Lists every place a team can explore, in the order the planner shows them. */
export const EXPEDITION_DESTINATIONS: ExpeditionDestination[] = [
  {
    id: FIRST_OUTING_ID,
    recommendedTalents: ["curiosity"],
    durations: ["instant"],
    minCreatures: EXPEDITION_TEAM_SIZE,
    discoveryIds: ["first_outing_journal", "first_outing_pebble"],
    instant: true,
    chapters: [
      { key: "first_outing_ch1", hookKey: "first_outing_hook1" },
      { key: "first_outing_ch2", hookKey: "first_outing_hook2" },
    ],
    repeatChapters: [
      { key: "first_outing_repeat1", hookKey: "first_outing_hook2" },
    ],
  },
  {
    id: "moss_lane",
    recommendedTalents: ["observation", "navigation"],
    durations: ["laterToday", "tomorrow", "fewDays"],
    minCreatures: EXPEDITION_TEAM_SIZE,
    discoveryIds: ["moss_lane_map", "moss_lane_dew", "moss_lane_keepsake"],
    chapters: [
      { key: "moss_lane_ch1", hookKey: "moss_lane_hook1" },
      { key: "moss_lane_ch2", hookKey: "moss_lane_hook2" },
      { key: "moss_lane_ch3", hookKey: "moss_lane_hook3" },
      { key: "moss_lane_ch4", hookKey: "moss_lane_hook4" },
    ],
    repeatChapters: [
      { key: "moss_lane_repeat1", hookKey: "moss_lane_hook4" },
      { key: "moss_lane_repeat2" },
    ],
  },
  {
    id: "seed_hollow",
    recommendedTalents: ["plantKnowledge", "curiosity"],
    durations: ["laterToday", "tomorrow", "fewDays"],
    minCreatures: EXPEDITION_TEAM_SIZE,
    discoveryIds: ["seed_hollow_seed", "seed_hollow_root", "seed_hollow_keepsake"],
    chapters: [
      { key: "seed_hollow_ch1", hookKey: "seed_hollow_hook1" },
      { key: "seed_hollow_ch2", hookKey: "seed_hollow_hook2" },
      { key: "seed_hollow_ch3", hookKey: "seed_hollow_hook3" },
    ],
    repeatChapters: [
      { key: "seed_hollow_repeat1", hookKey: "seed_hollow_hook3" },
      { key: "seed_hollow_repeat2" },
    ],
  },
];

/** Gives the talents of a creature, or none when the key is not a known creature. */
export function getCreatureTalents(creatureKey: string): readonly CreatureTalent[] {
  const talentsByKey: Record<string, readonly CreatureTalent[] | undefined> = TALENTS_BY_CREATURE;
  return talentsByKey[creatureKey] ?? [];
}

/** Works out the bond level that a number of bond points reaches. */
export function getBondLevel(points: number): BondLevel {
  if (points >= BOND_LEVEL_THRESHOLDS[4]) return 5;
  if (points >= BOND_LEVEL_THRESHOLDS[3]) return 4;
  if (points >= BOND_LEVEL_THRESHOLDS[2]) return 3;
  if (points >= BOND_LEVEL_THRESHOLDS[1]) return 2;
  return 1;
}

/**
 * Works out how far a bond is between its current level and the next one:
 * - `current` is the points the current level starts at.
 * - `next` is the points the next level starts at, or null at the top level.
 * - `progress` runs from 0 to 1.
 */
export function getBondProgress(points: number): {
  current: number;
  next: number | null;
  progress: number;
} {
  const level = getBondLevel(points);
  if (level === 5) {
    return { current: BOND_LEVEL_THRESHOLDS[4], next: null, progress: 1 };
  }
  const current = BOND_LEVEL_THRESHOLDS[level - 1];
  const next = BOND_LEVEL_THRESHOLDS[level];
  return {
    current,
    next,
    progress: next === current ? 1 : Math.min(1, (points - current) / (next - current)),
  };
}

/** Gives the destination with this id, or undefined when there is none. */
export function getDestination(id: string): ExpeditionDestination | undefined {
  return EXPEDITION_DESTINATIONS.find((destination) => destination.id === id);
}

/** Lists the destinations a garden with this many unlocked creatures can send a team to. */
export function getAvailableDestinations(unlockedCount: number): ExpeditionDestination[] {
  return EXPEDITION_DESTINATIONS.filter((destination) => unlockedCount >= destination.minCreatures);
}

/**
 * Works out when a team that leaves at `from` comes back. Odd UTC minutes round up to the next
 * even minute, and seconds drop, so return times look tidy.
 */
export function getExpeditionReturnTime(from: Date, hours: number): Date {
  if (hours <= 0) return from;
  const raw = new Date(from.getTime() + hours * 60 * 60 * 1000);
  const minutes = raw.getUTCMinutes();
  const add = minutes % 2 === 0 ? 0 : 1;
  raw.setUTCMinutes(minutes + add, 0, 0);
  return raw;
}

/** Works out which garden tier, from 0 to 4, a garden with this many unlocked creatures is in. */
export function getGardenTierId(unlockedCount: number): number {
  for (let tierId = GARDEN_TIER_MIN_UNLOCKS.length - 1; tierId > 0; tierId--) {
    if (unlockedCount >= GARDEN_TIER_MIN_UNLOCKS[tierId]) return tierId;
  }
  return 0;
}
