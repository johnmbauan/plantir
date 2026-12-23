import { useState } from "react";
import { Popover } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { GARDEN_LAYOUT, type AchievementKey, type GardenPoint } from "@/constants/achievements";
import type { AchievementDefinition } from "@/services/achievementService";
import { getAchievementCopy } from "@/utils/achievementDisplay";
import { GardenSprite, MysterySprite } from "@/components/garden/GardenSprites";
import GardenInspectPopover from "./GardenInspectPopover";

/** Holds one creature's place in the scene, its state, how much larger to draw it, and what picking it does. */
interface Props {
  definition: AchievementDefinition;
  earned: boolean;
  animateIn?: boolean;
  traveling?: boolean;
  sizeScale?: number;
  gatePosition?: GardenPoint;
  onSelect?: (key: AchievementKey) => void;
}

/** Draws one creature at its place in the Garden, with its name and story when pointed at. */
export default function GardenElement({
  definition,
  earned,
  animateIn,
  traveling,
  sizeScale = 1,
  gatePosition,
  onSelect,
}: Props) {
  const { t } = useTranslation();
  const copy = getAchievementCopy(definition.key, definition);
  const [hovered, setHovered] = useState(false);
  const layout = GARDEN_LAYOUT[definition.garden_element];
  const size = Math.round(layout.size * sizeScale);
  const position = gatePosition ?? layout;
  const isHiddenLocked = !earned && definition.is_hidden;

  const classNames = [
    "garden-element",
    !earned && "garden-element--locked",
    animateIn && "garden-element--grow",
    traveling && "garden-element--traveling",
    gatePosition && "garden-element--gathering",
  ]
    .filter(Boolean)
    .join(" ");

  const creatureName = t(`garden.creatures.${definition.key}.name`, { defaultValue: copy.name });
  const ariaLabel = traveling
    ? t("garden.travelMarkerAria", { name: creatureName })
    : isHiddenLocked
      ? t("garden.mysteryBadgeAria", { description: copy.description })
      : `${creatureName}: ${copy.description}`;

  function handleClick() {
    if (traveling) {
      onSelect?.(definition.key);
      return;
    }
    if (earned) onSelect?.(definition.key);
  }

  return (
    <Popover
      opened={hovered}
      position="top"
      withArrow
      shadow="md"
      width={220}
      withinPortal
    >
      <Popover.Target>
        <button
          type="button"
          className={classNames}
          style={{ left: `${position.x}%`, top: `${position.y}%` }}
          aria-label={ariaLabel}
          onClick={handleClick}
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          onFocus={() => setHovered(true)}
          onBlur={() => setHovered(false)}
        >
          {traveling
            ? <span className="garden-travel-marker" aria-hidden />
            : isHiddenLocked
              ? <MysterySprite size={size} />
              : <GardenSprite element={definition.garden_element} size={size} animated={earned} />}
        </button>
      </Popover.Target>
      <Popover.Dropdown>
        <GardenInspectPopover
          name={traveling ? t("garden.travelingName", { name: creatureName }) : earned ? creatureName : copy.name}
          description={traveling ? t("garden.travelingDescription") : copy.description}
          locked={!earned}
          hidden={definition.is_hidden}
        />
      </Popover.Dropdown>
    </Popover>
  );
}
