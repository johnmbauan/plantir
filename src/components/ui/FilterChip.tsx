import { forwardRef } from "react";
import "./FilterChip.css";

export interface FilterChipProps {
  icon: React.ReactNode;
  label: string;
  variant: "healthy" | "watering" | "offline" | "recharge" | "snooze" | "calibration" | "edit" | "danger";
  count?: number;
  active?: boolean;
  iconOnly?: boolean;
  /** When iconOnly, reveal the label on hover. Defaults to true. */
  expandLabel?: boolean;
  rightSection?: React.ReactNode;
  onClick?: () => void;
}

/**
 * Shows an icon and a label in a pill. With onClick it is a button. Without onClick it is only a
 * label, so it stays out of the tab order and may hold a real button in rightSection.
 */
const FilterChip = forwardRef<HTMLElement, FilterChipProps>(function FilterChip(
  {
    icon,
    count,
    label,
    variant,
    active = false,
    iconOnly = false,
    expandLabel = true,
    rightSection,
    onClick,
  },
  ref,
) {
  const className = [
    "filter-chip",
    `filter-chip--${variant}`,
    active && onClick ? "filter-chip--active" : "",
    !onClick ? "filter-chip--static" : "",
    iconOnly ? "filter-chip--icon-only" : "",
    iconOnly && expandLabel ? "filter-chip--expand-label" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const content = (
    <>
      <span className="filter-chip__icon">{icon}</span>
      <span className="filter-chip__text">
        {count !== undefined ? `${count} ` : ""}
        {label}
      </span>
      {rightSection && <span className="filter-chip__right">{rightSection}</span>}
    </>
  );

  if (!onClick) {
    return (
      <span
        ref={ref as React.Ref<HTMLSpanElement>}
        className={className}
        {...(iconOnly ? { role: "img", "aria-label": label } : {})}
      >
        {content}
      </span>
    );
  }

  return (
    <button
      ref={ref as React.Ref<HTMLButtonElement>}
      type="button"
      onClick={onClick}
      aria-label={label}
      className={className}
    >
      {content}
    </button>
  );
});

export default FilterChip;
