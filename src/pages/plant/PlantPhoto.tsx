import { useState } from "react";
import { Box, Center, CloseButton, FocusTrap, Image, Overlay, Portal, UnstyledButton } from "@mantine/core";
import { useFocusReturn, useWindowEvent } from "@mantine/hooks";
import { useTranslation } from "react-i18next";
import type { EnrichedPlant } from "@/types";

/**
 * Shows the photo of a plant, or the photo of its species when it has none, and opens it in full size on request.
 * A plant without either photo gets a potted plant drawing.
 */
export default function PlantPhoto({ plant }: { plant: EnrichedPlant }) {
  const { t } = useTranslation();
  const [isFullSize, setIsFullSize] = useState(false);
  const photoUrl = plant.image_url ?? plant.species?.imageUrl ?? null;
  useFocusReturn({ opened: isFullSize });
  useWindowEvent("keydown", (event) => {
    if (event.key === "Escape") setIsFullSize(false);
  });

  if (!photoUrl) {
    return (
      <div className="plant-page__photo plant-page__photo--empty" aria-hidden="true">
        🪴
      </div>
    );
  }

  return (
    <>
      <UnstyledButton
        className="plant-page__photo"
        onClick={() => setIsFullSize(true)}
        aria-label={t("plantDetail.viewFullSizeAria", { name: plant.name })}
      >
        <Image src={photoUrl} alt={plant.name} fit="cover" h="100%" w="100%" />
      </UnstyledButton>

      {isFullSize && (
        <Portal>
          <Overlay
            color="var(--stone-900)"
            backgroundOpacity={0.85}
            zIndex={400}
            onClick={() => setIsFullSize(false)}
          />
          <FocusTrap active>
            <Box
              pos="fixed"
              inset={0}
              style={{ zIndex: 401, pointerEvents: "none" }}
              role="dialog"
              aria-modal="true"
              aria-label={t("plantDetail.fullSizeAria", { name: plant.name })}
            >
              <CloseButton
                pos="absolute"
                top={16}
                right={16}
                size="lg"
                variant="filled"
                color="gray"
                aria-label={t("plantDetail.closeFullSizeAria")}
                onClick={() => setIsFullSize(false)}
                style={{ pointerEvents: "auto" }}
              />
              <Center h="100%" p="md">
                <Image
                  src={photoUrl}
                  alt={plant.name}
                  fit="contain"
                  mah="calc(100vh - 4rem)"
                  maw="min(90vw, 100%)"
                  style={{ pointerEvents: "auto" }}
                />
              </Center>
            </Box>
          </FocusTrap>
        </Portal>
      )}
    </>
  );
}
