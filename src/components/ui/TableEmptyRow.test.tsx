import { describe, it, expect } from 'vitest';
import { Table } from '@mantine/core';
import { renderWithProviders, screen } from '@/test/render';
import { TableEmptyRow } from './TableEmptyRow';

describe('TableEmptyRow', () => {
  it('shows the message in one cell across every column', () => {
    renderWithProviders(
      <Table>
        <Table.Tbody>
          <TableEmptyRow columnCount={5} message="No sensors match these filters." />
        </Table.Tbody>
      </Table>,
    );

    const cell = screen.getByRole('cell');
    expect(cell).toHaveAttribute('colspan', '5');
    expect(cell).toHaveTextContent('No sensors match these filters.');
  });
});
