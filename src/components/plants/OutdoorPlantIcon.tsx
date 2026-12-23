import { Tooltip } from "@mantine/core";
import { IconSun } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";

interface OutdoorPlantIconProps {
  size: number;
  /** Sets the icon's colour and spacing where it is shown. */
  className: string;
}

/**
 * Shows a sun next to a plant's name, with a tooltip, to say the plant is kept outdoors.
 * A click on the sun only shows the tooltip, so it does not open the row the name sits in.
 */
export default function OutdoorPlantIcon({ size, className }: OutdoorPlantIconProps) {
  const { t } = useTranslation();
  const label = t("plantLeaderboard.outdoorPlant");

  return (
    <Tooltip label={label} withArrow>
      <span className={className} role="img" aria-label={label} onClick={(e) => e.stopPropagation()}>
        <IconSun size={size} />
      </span>
    </Tooltip>
  );
}
