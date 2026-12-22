import { describe, it, expect, vi } from 'vitest';
import type { ComponentProps } from 'react';
import { render, screen } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import type { EarnedAchievement } from '@/services/achievementService';
import { GARDEN_TIERS } from '@/constants/achievements';

vi.mock('./GardenScene', () => ({
  default: ({
    earned,
    travelingKeys,
    gatheringKeys,
    visualStage,
    isFullWidth,
  }: {
    earned: EarnedAchievement[];
    newlyUnlockedKeys: string[];
    visualStage: string;
    travelingKeys?: string[];
    gatheringKeys?: string[];
    isFullWidth?: boolean;
  }) => (
    <div
      data-testid="garden-scene"
      data-earned={earned.length}
      data-stage={visualStage}
      data-full-width={String(Boolean(isFullWidth))}
      data-traveling={(travelingKeys ?? []).join(',')}
      data-gathering={(gatheringKeys ?? []).join(',')}
    />
  ),
}));

import GardenSection from './GardenSection';

const earnedSprout: EarnedAchievement = {
  key: 'hello_my_name_is',
  name: 'Sprout Wars',
  description: 'Create your first plant.',
  garden_element: 'sprout',
  sort_order: 1,
  is_hidden: false,
  unlocked_at: '2026-01-01T00:00:00Z',
};

function renderSection(overrides: Partial<ComponentProps<typeof GardenSection>> = {}) {
  return render(
    <MantineProvider>
      <GardenSection loading={false} earned={[]} tier={GARDEN_TIERS[2]} {...overrides} />
    </MantineProvider>,
  );
}

describe('GardenSection', () => {
  it('shows a placeholder while loading', () => {
    renderSection({ loading: true });
    expect(screen.getByTestId('garden-loading-skeleton')).toBeInTheDocument();
    expect(screen.queryByTestId('garden-scene')).not.toBeInTheDocument();
  });

  it('shows the scene across the full width, at the stage of the tier', () => {
    renderSection();
    const scene = screen.getByTestId('garden-scene');
    expect(scene).toHaveAttribute('data-full-width', 'true');
    expect(scene).toHaveAttribute('data-stage', 'garden');
  });

  it('passes the creatures who live in the Garden to the scene', () => {
    renderSection({ earned: [earnedSprout] });
    expect(screen.getByTestId('garden-scene')).toHaveAttribute('data-earned', '1');
  });

  it('passes the creatures waiting on the path to the scene', () => {
    renderSection({ gatheringKeys: ['hello_my_name_is'] });
    expect(screen.getByTestId('garden-scene')).toHaveAttribute('data-gathering', 'hello_my_name_is');
  });

  it('passes travelling creatures to the scene', () => {
    renderSection({ travelingKeys: ['hello_my_name_is'] });
    expect(screen.getByTestId('garden-scene')).toHaveAttribute('data-traveling', 'hello_my_name_is');
  });
});
