import { Group, Text, ActionIcon, Skeleton } from "@mantine/core";
import { IconMapPin, IconPencil, IconX } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { UNNAMED_LOCATION } from "@/services/weatherService";
import type { StoredCity, LocationSource } from "@/context/WeatherCityContext";

interface WeatherCityHeaderProps {
  city: StoredCity | null;
  locationSource: LocationSource;
  editMode: boolean;
  onToggleEdit: () => void;
}

export function WeatherCityHeader({ city, locationSource, editMode, onToggleEdit }: WeatherCityHeaderProps) {
  const { t } = useTranslation();
  return (
    <Group gap={4} wrap="nowrap" style={{ flexShrink: 0 }}>
      <IconMapPin
        size={16}
        color="var(--ink-quiet)"
      />
      {locationSource === "none" ? (
        <Text className="weather-city-name">{t("weather.forecastTitle")}</Text>
      ) : city ? (
        <Text className="weather-city-name">{city.name === UNNAMED_LOCATION ? t("weather.unnamedLocation") : city.name}</Text>
      ) : (
        <Skeleton height={14} width={110} radius="sm" />
      )}
      {locationSource !== "none" && (
        <ActionIcon
          variant="subtle"
          size={28}
          onClick={onToggleEdit}
          aria-label={editMode ? t("weather.cancelCityChangeAria") : t("weather.changeCityAria")}
          styles={{ root: { color: "var(--green-600)" } }}
        >
          {editMode ? <IconX size={16} /> : <IconPencil size={16} />}
        </ActionIcon>
      )}
    </Group>
  );
}
