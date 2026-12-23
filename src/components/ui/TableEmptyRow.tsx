import { Table, Text } from "@mantine/core";

interface TableEmptyRowProps {
  /** Holds how many columns the table has, so the message spans all of them. */
  columnCount: number;
  message: string;
}

/** Shows one table row, across every column, that says why the table has nothing to show. */
export function TableEmptyRow({ columnCount, message }: TableEmptyRowProps) {
  return (
    <Table.Tr>
      <Table.Td colSpan={columnCount}>
        <Text ta="center" c="dimmed" py="xl" size="sm">
          {message}
        </Text>
      </Table.Td>
    </Table.Tr>
  );
}
