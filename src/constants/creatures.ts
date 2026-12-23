import type { AchievementKey } from "@/constants/achievements";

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

export const CREATURE_TALENTS: CreatureTalent[] = [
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

export interface CreatureDefinition {
  id: AchievementKey;
  primaryTalent: CreatureTalent;
  secondaryTalent?: CreatureTalent;
}

export const CREATURES: Record<AchievementKey, CreatureDefinition> = {
  hello_my_name_is: {
    id: "hello_my_name_is",
    primaryTalent: "curiosity",
  },
  stalking_fern_legally: {
    id: "stalking_fern_legally",
    primaryTalent: "observation",
    secondaryTalent: "resourcefulness",
  },
  matchmaker_of_moisture: {
    id: "matchmaker_of_moisture",
    primaryTalent: "communication",
    secondaryTalent: "navigation",
  },
  dirt_whisperer_initiate: {
    id: "dirt_whisperer_initiate",
    primaryTalent: "observation",
    secondaryTalent: "curiosity",
  },
  plant_texted_back: {
    id: "plant_texted_back",
    primaryTalent: "communication",
  },
  fully_rooted_not_emotionally: {
    id: "fully_rooted_not_emotionally",
    primaryTalent: "resourcefulness",
  },
  hydration_hero: {
    id: "hydration_hero",
    primaryTalent: "recovery",
    secondaryTalent: "plantKnowledge",
  },
  back_from_the_mulch: {
    id: "back_from_the_mulch",
    primaryTalent: "recovery",
    secondaryTalent: "nightSight",
  },
  juice_box_refiller: {
    id: "juice_box_refiller",
    primaryTalent: "resourcefulness",
  },
  all_green_no_envy: {
    id: "all_green_no_envy",
    primaryTalent: "plantKnowledge",
  },
  accidental_collector: {
    id: "accidental_collector",
    primaryTalent: "curiosity",
  },
  latin_name_dropper: {
    id: "latin_name_dropper",
    primaryTalent: "plantKnowledge",
  },
  influencer_garden: {
    id: "influencer_garden",
    primaryTalent: "photography",
  },
  cloud_oracle: {
    id: "cloud_oracle",
    primaryTalent: "weatherSense",
  },
  face_of_the_garden: {
    id: "face_of_the_garden",
    primaryTalent: "observation",
  },
  seven_days_without_drama: {
    id: "seven_days_without_drama",
    primaryTalent: "plantKnowledge",
    secondaryTalent: "recovery",
  },
  photosynthesis_stan: {
    id: "photosynthesis_stan",
    primaryTalent: "weatherSense",
  },
  the_comeback_kid: {
    id: "the_comeback_kid",
    primaryTalent: "recovery",
  },
  inbox_compost: {
    id: "inbox_compost",
    primaryTalent: "resourcefulness",
    secondaryTalent: "curiosity",
  },
  time_traveler: {
    id: "time_traveler",
    primaryTalent: "navigation",
  },
  midnight_mulcher: {
    id: "midnight_mulcher",
    primaryTalent: "nightSight",
    secondaryTalent: "navigation",
  },
};

export function creatureTalents(id: AchievementKey): CreatureTalent[] {
  const creature = CREATURES[id];
  return creature.secondaryTalent
    ? [creature.primaryTalent, creature.secondaryTalent]
    : [creature.primaryTalent];
}
