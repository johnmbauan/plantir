import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { TestMantineProvider } from '@/test/render';
import type { AchievementDefinition, EarnedAchievement } from '@/services/achievementService';
import type { AchievementKey } from '@/constants/achievements';

vi.mock('./GardenElement', () => ({
  default: ({
    definition,
    earned,
    animateIn,
    traveling,
    sizeScale,
  }: {
    definition: AchievementDefinition;
    earned: boolean;
    animateIn: boolean;
    traveling?: boolean;
    sizeScale?: number;
  }) => (
    <div
      data-testid={`garden-element-${definition.key}`}
      data-size-scale={String(sizeScale)}
      data-earned={String(earned)}
      data-animate-in={String(animateIn)}
      data-traveling={String(Boolean(traveling))}
    />
  ),
}));

import GardenScene from './GardenScene';

const sproutDef: AchievementDefinition = {
  key: 'hello_my_name_is',
  name: 'Sprout Wars',
  description: 'Create your first plant.',
  gardenElement: 'sprout',
  sortOrder: 1,
  isHidden: false,
};

const sensorDef: AchievementDefinition = {
  key: 'stalking_fern_legally',
  name: 'Stalking Fern',
  description: 'Connect your first sensor.',
  gardenElement: 'sensor_mushroom',
  sortOrder: 2,
  isHidden: false,
};

const earnedSprout: EarnedAchievement = {
  ...sproutDef,
  unlockedAt: '2026-07-01T00:00:00Z',
};

const earnedSensor: EarnedAchievement = {
  ...sensorDef,
  unlockedAt: '2026-07-02T00:00:00Z',
};

function renderScene(
  props: Partial<{
    earned: EarnedAchievement[];
    newlyUnlockedKeys: string[];
    travelingKeys: AchievementKey[];
    isFullWidth: boolean;
  }> = {},
) {
  return render(
    <TestMantineProvider>
      <GardenScene
        visualStage="garden"
        earned={props.earned ?? [earnedSprout, earnedSensor]}
        newlyUnlockedKeys={props.newlyUnlockedKeys ?? []}
        travelingKeys={props.travelingKeys}
        isFullWidth={props.isFullWidth}
      />
    </TestMantineProvider>,
  );
}

describe('GardenScene', () => {
  it('shows every creature who lives in the Garden', () => {
    renderScene();

    expect(screen.getByTestId('garden-element-hello_my_name_is')).toHaveAttribute('data-earned', 'true');
    expect(screen.getByTestId('garden-element-stalking_fern_legally')).toHaveAttribute('data-earned', 'true');
  });

  it('leaves out creatures that have not moved in yet', () => {
    renderScene({ earned: [earnedSprout] });

    expect(screen.getByTestId('garden-element-hello_my_name_is')).toBeInTheDocument();
    expect(screen.queryByTestId('garden-element-stalking_fern_legally')).not.toBeInTheDocument();
  });

  it('shows no creatures when none has moved in', () => {
    renderScene({ earned: [] });

    expect(screen.queryByTestId(/garden-element-/)).not.toBeInTheDocument();
  });

  it('plays the arrival only for creatures that just moved in', () => {
    renderScene({ newlyUnlockedKeys: ['hello_my_name_is'] });

    expect(screen.getByTestId('garden-element-hello_my_name_is')).toHaveAttribute('data-animate-in', 'true');
    expect(screen.getByTestId('garden-element-stalking_fern_legally')).toHaveAttribute('data-animate-in', 'false');
  });

  it('applies the class for the visual stage', () => {
    render(
      <TestMantineProvider>
        <GardenScene visualStage="forest" earned={[]} newlyUnlockedKeys={[]} />
      </TestMantineProvider>,
    );

    expect(screen.getByRole('group', { name: 'Your growing garden' })).toHaveClass('garden-scene--forest');
  });

  it('fills the page width only when asked to', () => {
    const { unmount } = renderScene();
    expect(screen.getByRole('group', { name: 'Your growing garden' })).not.toHaveClass('garden-scene--full-width');
    unmount();

    renderScene({ isFullWidth: true });
    expect(screen.getByRole('group', { name: 'Your growing garden' })).toHaveClass('garden-scene--full-width');
  });

  it('draws creatures larger only when the scene fills a wide screen', () => {
    const narrowMatchMedia = window.matchMedia;
    window.matchMedia = ((query: string) => ({ ...narrowMatchMedia(query), matches: true })) as typeof window.matchMedia;
    try {
      const { unmount } = renderScene({ isFullWidth: true });
      expect(screen.getByTestId('garden-element-hello_my_name_is')).toHaveAttribute('data-size-scale', '1.35');
      unmount();

      renderScene({ isFullWidth: false });
      expect(screen.getByTestId('garden-element-hello_my_name_is')).toHaveAttribute('data-size-scale', '1');
    } finally {
      window.matchMedia = narrowMatchMedia;
    }
  });

  it('marks travelling creatures', () => {
    renderScene({ travelingKeys: ['hello_my_name_is'] });
    expect(screen.getByTestId('garden-element-hello_my_name_is')).toHaveAttribute('data-traveling', 'true');
    expect(screen.getByTestId('garden-element-stalking_fern_legally')).toHaveAttribute('data-traveling', 'false');
  });
});
