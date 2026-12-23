import type { IconSun } from "@tabler/icons-react";

type TablerIcon = typeof IconSun;

export interface WeatherInfo {
  WeatherIcon: TablerIcon;
  color: string;
  label: string;
}
