import { describe, it, expect, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen } from '@/test/render';
import OutdoorPlantIcon from './OutdoorPlantIcon';

describe('OutdoorPlantIcon', () => {
  it('says the plant is kept outdoors', () => {
    renderWithProviders(<OutdoorPlantIcon size={14} className="leaderboard-outdoor" />);

    expect(screen.getByRole('img', { name: 'Outdoor plant' })).toHaveClass('leaderboard-outdoor');
  });

  it('keeps a click on the sun from reaching the row around it', async () => {
    const user = userEvent.setup();
    const onRowClick = vi.fn();
    renderWithProviders(
      <div onClick={onRowClick}>
        <OutdoorPlantIcon size={14} className="leaderboard-outdoor" />
      </div>,
    );

    await user.click(screen.getByRole('img', { name: 'Outdoor plant' }));

    expect(onRowClick).not.toHaveBeenCalled();
  });
});
