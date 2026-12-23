import { describe, it, expect, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen } from '@/test/render';
import { AdminFilterHeader, type AdminFilter } from '@/admin/components/AdminFilterHeader';

function buildFilters(onSerialChange = vi.fn(), onOwnerChange = vi.fn()): AdminFilter[] {
  return [
    {
      key: 'serial',
      options: [{ value: '', label: 'All sensors' }, { value: 'SN-001', label: 'SN-001' }],
      value: null,
      placeholder: 'All sensors',
      widthPx: 200,
      onChange: onSerialChange,
    },
    {
      key: 'owner',
      options: [{ value: '', label: 'All owners' }, { value: 'alice@example.com', label: 'alice@example.com' }],
      value: null,
      placeholder: 'All owners',
      widthPx: 220,
      onChange: onOwnerChange,
    },
  ];
}

async function selectComboboxOption(
  user: ReturnType<typeof userEvent.setup>,
  index: number,
  value: string,
) {
  const inputs = screen.getAllByRole('textbox');
  await user.click(inputs[index]);
  const option = await screen.findByRole('option', { name: value, hidden: true });
  await user.click(option);
}

describe('AdminFilterHeader', () => {
  it('shows the title, one box per filter and the refresh button', () => {
    renderWithProviders(
      <AdminFilterHeader title="All Sensors" filters={buildFilters()} refreshLabel="Refresh sensors" onRefresh={vi.fn()} />,
    );

    expect(screen.getByText('All Sensors')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('All sensors')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('All owners')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Refresh sensors' })).toBeInTheDocument();
  });

  it('passes the chosen value to each filter', async () => {
    const user = userEvent.setup();
    const onSerialChange = vi.fn();
    const onOwnerChange = vi.fn();
    renderWithProviders(
      <AdminFilterHeader
        title="All Sensors"
        filters={buildFilters(onSerialChange, onOwnerChange)}
        refreshLabel="Refresh sensors"
        onRefresh={vi.fn()}
      />,
    );

    await selectComboboxOption(user, 0, 'SN-001');
    await selectComboboxOption(user, 1, 'alice@example.com');

    expect(onSerialChange).toHaveBeenCalledWith('SN-001');
    expect(onOwnerChange).toHaveBeenCalledWith('alice@example.com');
  });

  it('gives null when the person picks the "all" choice', async () => {
    const user = userEvent.setup();
    const onSerialChange = vi.fn();
    renderWithProviders(
      <AdminFilterHeader title="All Sensors" filters={buildFilters(onSerialChange)} refreshLabel="Refresh sensors" onRefresh={vi.fn()} />,
    );

    await selectComboboxOption(user, 0, 'All sensors');

    expect(onSerialChange).toHaveBeenCalledWith(null);
  });

  it('refreshes when the refresh button is clicked', async () => {
    const user = userEvent.setup();
    const onRefresh = vi.fn();
    renderWithProviders(
      <AdminFilterHeader title="All Sensors" filters={buildFilters()} refreshLabel="Refresh sensors" onRefresh={onRefresh} />,
    );

    await user.click(screen.getByRole('button', { name: 'Refresh sensors' }));

    expect(onRefresh).toHaveBeenCalledOnce();
  });
});
