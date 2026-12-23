import type { AdminFilterOptions, AdminLog } from "@/admin/adminService";
import { UNASSIGNED_OWNER_FILTER, UNASSIGNED_PLANT_FILTER } from "@/admin/constants";
import type { Translate } from "@/i18n/translate";

/** Holds one choice in an admin filter: the value it filters by and the words shown for it. */
export interface AdminSelectOption {
  value: string;
  label: string;
}

/** Builds the sensor filter's choices: every sensor, after a choice for all of them. */
export function buildSerialOptions(options: AdminFilterOptions, t: Translate): AdminSelectOption[] {
  return [
    { value: "", label: t("admin.filters.allDevices") },
    ...options.serials.map((serial) => ({ value: serial, label: serial })),
  ];
}

/** Builds the owner filter's choices: every owner, and a choice for sensors without one when there are any. */
export function buildOwnerOptions(options: AdminFilterOptions, t: Translate): AdminSelectOption[] {
  const selectOptions = [
    { value: "", label: t("admin.filters.allOwners") },
    ...options.owners.map((email) => ({ value: email, label: email })),
  ];

  if (options.hasUnassignedOwner) {
    selectOptions.push({ value: UNASSIGNED_OWNER_FILTER, label: t("admin.device.unassigned") });
  }

  return selectOptions;
}

/** Builds the plant filter's choices: every plant, and a choice for sensors without one when there are any. */
export function buildPlantOptions(options: AdminFilterOptions, t: Translate): AdminSelectOption[] {
  const selectOptions = [
    { value: "", label: t("admin.filters.allPlants") },
    ...options.plants.map((name) => ({ value: name, label: name })),
  ];

  if (options.hasUnassignedPlant) {
    selectOptions.push({ value: UNASSIGNED_PLANT_FILTER, label: t("admin.device.unassigned") });
  }

  return selectOptions;
}

/** Lists the levels a sensor log can have, in the order the log filter shows them. */
export const ADMIN_LOG_LEVELS: AdminLog["level"][] = ["error", "warning", "info"];

const LOG_LEVEL_LABEL_KEYS: Record<AdminLog["level"], string> = {
  error: "admin.logs.levelError",
  warning: "admin.logs.levelWarning",
  info: "admin.logs.levelInfo",
};

/** Builds the log level filter's choices: every level, after a choice for all of them. */
export function buildLevelOptions(t: Translate): AdminSelectOption[] {
  return [
    { value: "", label: t("admin.filters.allLevels") },
    ...ADMIN_LOG_LEVELS.map((level) => ({ value: level, label: t(LOG_LEVEL_LABEL_KEYS[level]) })),
  ];
}

/** Says whether a filter value is one of the levels a sensor log can have. */
export function isAdminLogLevel(value: string | null): value is AdminLog["level"] {
  return value != null && (ADMIN_LOG_LEVELS as string[]).includes(value);
}
