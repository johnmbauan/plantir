import { Button } from "@mantine/core";
import { IconCpuOff, IconPlus } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import type { PlantStatus } from "@/types";
import FilterChip from "@/components/shared/FilterChip";
import IconLeaf from "@/components/icons/IconLeaf";
import IconDrop from "@/components/icons/IconDrop";
import IconOffline from "@/components/icons/IconOffline";
import IconBattery from "@/components/icons/IconBattery";
import IconRefresh from "@/components/icons/IconRefresh";
import PlantFilterSearch from "@/components/PlantFilterSearch";
import PlantSortMenu from "@/components/PlantSortMenu";
import type { DashboardSort } from "@/utils/dashboardSort";

interface PlantCounts {
  healthy: number;
  wateringNeeded: number;
  offline: number;
  rechargeNeeded: number;
  noSensor: number;
}

interface PlantFilterBarProps {
  counts: PlantCounts;
  activeFilter: PlantStatus | "all";
  search: string;
  sortBy: DashboardSort;
  refreshing?: boolean;
  onToggleFilter: (status: PlantStatus) => void;
  onSearchChange: (value: string) => void;
  onSortChange: (value: DashboardSort) => void;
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

  return (
    <>
      <div className="dashboard-summary">
        <FilterChip
          icon={<IconLeaf />}
          count={counts.healthy}
          label={t("plantFilter.healthy")}
          variant="healthy"
          active={activeFilter === "HEALTHY"}
          onClick={() => onToggleFilter("HEALTHY")}
        />
        <FilterChip
          icon={<IconDrop />}
          count={counts.wateringNeeded}
          label={t("plantFilter.needWatering")}
          variant="watering"
          active={activeFilter === "WATERING_NEEDED"}
          onClick={() => onToggleFilter("WATERING_NEEDED")}
        />
        <FilterChip
          icon={<IconOffline />}
          count={counts.offline}
          label={t("plantFilter.offline")}
          variant="offline"
          active={activeFilter === "OFFLINE"}
          onClick={() => onToggleFilter("OFFLINE")}
        />
        <FilterChip
          icon={<IconBattery />}
          count={counts.rechargeNeeded}
          label={t("plantFilter.needRecharge")}
          variant="recharge"
          active={activeFilter === "RECHARGE_NEEDED"}
          onClick={() => onToggleFilter("RECHARGE_NEEDED")}
        />
        {(counts.noSensor > 0 || activeFilter === "NO_SENSOR") && (
          <FilterChip
            icon={<IconCpuOff size={14} />}
            count={counts.noSensor}
            label={t("plantFilter.noSensor")}
            variant="offline"
            active={activeFilter === "NO_SENSOR"}
            onClick={() => onToggleFilter("NO_SENSOR")}
          />
        )}
      </div>

      <div className="filter-toolbar">
        <PlantFilterSearch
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
