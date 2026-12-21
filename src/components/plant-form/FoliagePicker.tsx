import { Radio } from "@mantine/core";
import { useTranslation } from "react-i18next";
import PotDrawing from "@/components/PlantShelf/PotDrawing";
import { FOLIAGE_SHAPES, isFoliageShape, type FoliageShape } from "@/constants/foliage";
import type { PotDepthClass } from "@/constants/potDepth";
import "./FoliagePicker.css";

/** Stands for "let the app choose", because a radio button needs a value that is not empty. */
const AUTOMATIC = "automatic";

const EXAMPLE_MOISTURE = 45;

interface FoliagePickerProps {
  /** The picked drawing, or null when the app chooses. */
  value: FoliageShape | null;
  /** The drawing the app would choose for the current species. */
  automaticShape: FoliageShape;
  potDepthClass: PotDepthClass | null;
  disabled: boolean;
  onChange: (value: FoliageShape | null) => void;
}

/** Lets the person pick the drawing that stands for a plant on the shelves. */
export default function FoliagePicker({
  value,
  automaticShape,
  potDepthClass,
  disabled,
  onChange,
}: FoliagePickerProps) {
  const { t } = useTranslation();
  const options = [
    { value: AUTOMATIC, shape: automaticShape },
    ...FOLIAGE_SHAPES.map((shape) => ({ value: shape, shape })),
  ];

  return (
    <Radio.Group
      label={t("plantForm.drawing")}
      description={t("plantForm.drawingDescription")}
      value={value ?? AUTOMATIC}
      onChange={(picked) => onChange(isFoliageShape(picked) ? picked : null)}
    >
      <div className="foliage-picker">
        {options.map((option) => {
          const label = t(`plantForm.drawings.${option.value}`);
          return (
            <Radio.Card
              key={option.value}
              value={option.value}
              className="foliage-picker__option"
              aria-label={label}
              disabled={disabled}
            >
              <PotDrawing
                shape={option.shape}
                potDepthClass={potDepthClass}
                moisture={EXAMPLE_MOISTURE}
                hasSensor={false}
              />
              <span>{label}</span>
            </Radio.Card>
          );
        })}
      </div>
    </Radio.Group>
  );
}
