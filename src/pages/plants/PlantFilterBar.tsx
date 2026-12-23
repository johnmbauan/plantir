import { Button } from "@mantine/core";
import { IconPlus } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import type { PlantStatus } from "@/types";
import FilterChip from "@/components/ui/FilterChip";
import { PLANT_STATUS_DISPLAY } from "@/components/plants/plantStatusDisplay";
import IconRefresh from "@/components/ui/icons/IconRefresh";
import SearchFilterInput from "@/components/ui/SearchFilterInput";
import PlantSortMenu from "./PlantSortMenu";
import type { PlantsSort } from "./plantsSort";
import "./PlantFilterBar.css";

/** Lists the statuses the filter always offers, in order. Plants without a sensor are offered only when there are some. */
const ALWAYS_OFFERED_STATUSES: PlantStatus[] = ["HEALTHY", "WATERING_NEEDED", "OFFLINE", "RECHARGE_NEEDED"];

interface PlantFilterBarProps {
  /** Holds how many plants have each status. */
  counts: Record<PlantStatus, number>;
  activeFilter: PlantStatus | "all";
  search: string;
  sortBy: PlantsSort;
  refreshing?: boolean;
  onToggleFilter: (status: PlantStatus) => void;
  onSearchChange: (value: string) => void;
  onSortChange: (value: PlantsSort) => void;
  onRefresh: () => void;
  onAddPlant: () => void;
}

export default function PlantFilterBar({
  counts,
  activeFilter,
  search,
  sortBy,
  refreshing,
  onToggleFilter,
  onSearchChange,
  onSortChange,
  onRefresh,
  onAddPlant,
}: PlantFilterBarProps) {
  const { t } = useTranslation();
  const isNoSensorOffered = counts.NO_SENSOR > 0 || activeFilter === "NO_SENSOR";
  const offeredStatuses: PlantStatus[] = isNoSensorOffered ? [...ALWAYS_OFFERED_STATUSES, "NO_SENSOR"] : ALWAYS_OFFERED_STATUSES;

  return (
    <>
      <div className="dashboard-summary">
        {offeredStatuses.map((status) => {
          const { chipVariant, Icon, filterLabelKey } = PLANT_STATUS_DISPLAY[status];
          return (
            <FilterChip
              key={status}
              icon={<Icon size={14} />}
              count={counts[status]}
              label={t(filterLabelKey)}
              variant={chipVariant}
              active={activeFilter === status}
              onClick={() => onToggleFilter(status)}
            />
          );
        })}
      </div>

      <div className="filter-toolbar">
        <SearchFilterInput
          value={search}
          onChange={onSearchChange}
          placeholder={t("plantFilter.searchPlantsPlaceholder")}
          searchLabel={t("plantFilter.searchPlantsAria")}
        />
        <PlantSortMenu value={sortBy} onChange={onSortChange} />
        <button
          type="button"
          className={`filter-icon-btn${refreshing ? " filter-icon-btn--spinning" : ""}`}
          onClick={onRefresh}
          disabled={refreshing}
          aria-label={t("dashboard.refreshAria")}
        >
          <IconRefresh />
        </button>
        <Button className="filter-toolbar__add" leftSection={<IconPlus size={16} />} onClick={onAddPlant}>
          {t("dashboard.addPlant")}
        </Button>
      </div>
    </>
  );
}
