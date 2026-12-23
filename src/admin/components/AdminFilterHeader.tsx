import { Group, Select, Text } from "@mantine/core";
import { RefreshButton } from "@/admin/components/RefreshButton";
import type { AdminSelectOption } from "@/admin/filterOptions";

/** Holds one filter in an admin tab's header: its choices, the chosen value and how wide its box is. */
export interface AdminFilter {
  /** Names the filter, so React can tell the filters apart. */
  key: string;
  options: AdminSelectOption[];
  value: string | null;
  placeholder: string;
  widthPx: number;
  /** Receives the chosen value, or null when the person clears the filter. */
  onChange: (value: string | null) => void;
}

interface AdminFilterHeaderProps {
  title: string;
  filters: AdminFilter[];
  refreshLabel: string;
  onRefresh: () => void;
}

/** Shows an admin tab's title, with its filters and a refresh button on the right. */
export function AdminFilterHeader({ title, filters, refreshLabel, onRefresh }: AdminFilterHeaderProps) {
  return (
    <Group justify="space-between">
      <Text size="lg" fw={600}>{title}</Text>
      <Group gap="xs">
        {filters.map((filter) => (
          <Select
            key={filter.key}
            data={filter.options}
            value={filter.value ?? ""}
            onChange={(value) => filter.onChange(value || null)}
            placeholder={filter.placeholder}
            style={{ width: filter.widthPx }}
            clearable
          />
        ))}
        <RefreshButton onClick={onRefresh} label={refreshLabel} />
      </Group>
    </Group>
  );
}
