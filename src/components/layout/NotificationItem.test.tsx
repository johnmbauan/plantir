import { describe, it, expect, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { Menu } from '@mantine/core';
import { renderWithProviders, screen } from '@/test/render';
import type { AppNotification } from '@/services/notificationService';
import NotificationItem from './NotificationItem';

const wateringNotification: AppNotification = {
  id: 'n-1',
  type: 'watering',
  title: 'Monstera needs water',
  body: 'Humidity dropped below threshold.',
  payload: { plantId: 1, plantName: 'Monstera', humidity: 10, imageUrl: null },
  created_at: new Date().toISOString(),
};

/** Shows one notification inside an open menu, as the bell does, with spies for its actions. */
function renderItem(notification: AppNotification, { isSnoozing = false } = {}) {
  const onSelect = vi.fn();
  const onSnooze = vi.fn();
  renderWithProviders(
    <Menu opened>
      <Menu.Dropdown>
        <NotificationItem
          notification={notification}
          onSelect={onSelect}
          onSnooze={onSnooze}
          isSnoozing={isSnoozing}
        />
      </Menu.Dropdown>
    </Menu>,
  );
  return { onSelect, onSnooze };
}

describe('NotificationItem', () => {
  it('shows the title and how long ago the notification came', () => {
    renderItem(wateringNotification);

    expect(screen.getByText('Monstera needs water')).toBeInTheDocument();
    expect(screen.getByText('just now')).toBeInTheDocument();
  });

  it('uses the Storage thumbnail for watering notification photos', () => {
    renderItem({
      ...wateringNotification,
      payload: {
        plantId: 1,
        plantName: 'Monstera',
        humidity: 10,
        imageUrl: 'https://x.supabase.co/storage/v1/object/public/plant-images/user/abc.jpg',
      },
    });

    expect(screen.getByAltText('')).toHaveAttribute(
      'src',
      'https://x.supabase.co/storage/v1/object/public/plant-images/user/abc_thumb.jpg',
    );
  });

  it('shows a water drop for a watering reminder without a photo', () => {
    renderItem(wateringNotification);

    expect(screen.getByText('💧')).toBeInTheDocument();
  });

  it('shows an offline notification with an antenna', () => {
    renderItem({
      id: 'n-offline',
      type: 'offline',
      title: 'Device offline',
      body: 'Monstera sensor is offline',
      payload: { plants: [{ plantId: 1, plantName: 'Monstera', lastSeenAt: null }] },
      created_at: new Date().toISOString(),
    });

    expect(screen.getByText('Monstera is offline')).toBeInTheDocument();
    expect(screen.getByText('📡')).toBeInTheDocument();
  });

  it('names the plants when several sensors are offline', () => {
    renderItem({
      id: 'n-offline',
      type: 'offline',
      title: 'Devices offline',
      body: 'stored body',
      payload: {
        plants: [
          { plantId: 1, plantName: 'Monstera', lastSeenAt: null },
          { plantId: 2, plantName: 'Fern', lastSeenAt: null },
        ],
      },
      created_at: new Date().toISOString(),
    });

    expect(screen.getByText('Monstera, Fern')).toBeInTheDocument();
  });

  it('shows an achievement with a garden leaf', () => {
    renderItem({
      id: 'n-achievement',
      type: 'achievement',
      title: 'Sprout Wars',
      body: 'Create your first plant.',
      payload: { achievementKey: 'hello_my_name_is', garden_element: 'sprout' },
      created_at: new Date().toISOString(),
    });

    expect(screen.getByText('First Plant')).toBeInTheDocument();
    expect(screen.getByText('🌿')).toBeInTheDocument();
  });

  it('shows the rain hint when rain is expected', () => {
    renderItem({
      ...wateringNotification,
      payload: { ...wateringNotification.payload, rain_forecasted: true },
    });

    expect(screen.getByText('Rain expected — watering may not be needed.')).toBeInTheDocument();
  });

  it('offers the snooze actions as menu items of their own', () => {
    renderItem(wateringNotification);

    // jsdom has no layout, so Mantine hides the open menu. "hidden" lets the queries see it.
    expect(screen.getByRole('menuitem', { name: 'Snooze 24h', hidden: true })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Snooze 48h', hidden: true })).toBeInTheDocument();
    expect(
      screen.getByRole('menuitem', { name: /Monstera needs water/, hidden: true }),
    ).not.toHaveTextContent('Snooze');
  });

  it('offers no snooze for a notification that is not a watering reminder', () => {
    renderItem({
      id: 'n-offline',
      type: 'offline',
      title: 'Device offline',
      body: 'Monstera sensor is offline',
      payload: { plants: [{ plantId: 1, plantName: 'Monstera', lastSeenAt: null }] },
      created_at: new Date().toISOString(),
    });

    expect(screen.queryByText('Snooze 24h')).not.toBeInTheDocument();
  });

  it('passes on the picked notification and snooze length', async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const { onSelect, onSnooze } = renderItem(wateringNotification);

    await user.click(screen.getByText('Monstera needs water'));
    await user.click(screen.getByText('Snooze 48h'));

    expect(onSelect).toHaveBeenCalledWith(wateringNotification);
    expect(onSnooze).toHaveBeenCalledWith(wateringNotification, 48);
  });

  it('turns the snooze actions off while the notification is being snoozed', () => {
    renderItem(wateringNotification, { isSnoozing: true });

    expect(screen.getByRole('menuitem', { name: 'Snooze 24h', hidden: true })).toBeDisabled();
    expect(screen.getByRole('menuitem', { name: 'Snooze 48h', hidden: true })).toBeDisabled();
  });
});
