import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import userEvent from '@testing-library/user-event';
import { act } from '@testing-library/react';
import { notifications } from '@mantine/notifications';
import { renderWithProviders, screen, waitFor, within } from '@/test/render';
import { useProfile } from '@/context/ProfileContext';
import ProfileSettings from './ProfileSettings';

const fetchProfile = vi.fn();
const upsertProfile = vi.fn();
const uploadAvatar = vi.fn();
const deleteAvatar = vi.fn();

vi.mock('@/context/AuthContext', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/context/AuthContext')>();
  const { buildSession } = await import('@/test/builders/session');
  return { ...actual, useAuth: () => ({ session: buildSession(), loading: false }) };
});

vi.mock('@/services/profileService', () => ({
  fetchProfile: (...args: unknown[]) => fetchProfile(...args),
  upsertProfile: (...args: unknown[]) => upsertProfile(...args),
  uploadAvatar: (...args: unknown[]) => uploadAvatar(...args),
  deleteAvatar: (...args: unknown[]) => deleteAvatar(...args),
}));

vi.mock('@mantine/notifications', () => ({ notifications: { show: vi.fn() } }));

/** Shows what the shared profile holds, as the header's avatar would read it. */
function SharedProfileProbe() {
  const { nickname, avatarUrl } = useProfile();
  return <span data-testid="shared-profile">{`${nickname ?? ''}|${avatarUrl ?? ''}`}</span>;
}

function renderProfileSettings() {
  return renderWithProviders(
    <>
      <ProfileSettings />
      <SharedProfileProbe />
    </>,
  );
}

async function waitForSavedNickname() {
  await waitFor(() => expect(screen.getByLabelText('Nickname')).toHaveValue('PlantFan'));
}

describe('ProfileSettings', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetchProfile.mockResolvedValue({ nickname: 'PlantFan', avatar_url: 'https://cdn/avatar.jpg' });
    upsertProfile.mockResolvedValue(undefined);
    uploadAvatar.mockResolvedValue('https://cdn/new-avatar.jpg');
    deleteAvatar.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows the saved nickname and the account email, which only the administrator changes', async () => {
    renderProfileSettings();

    expect(screen.getByRole('region', { name: 'You' })).toBeInTheDocument();
    await waitForSavedNickname();
    expect(screen.getByText('test@example.com')).toBeInTheDocument();
    expect(screen.getByText('Your account administrator manages it.')).toBeInTheDocument();
    expect(fetchProfile).toHaveBeenCalledTimes(1);
  });

  it('saves the nickname once typing pauses and updates the shared profile', async () => {
    const user = userEvent.setup();
    renderProfileSettings();
    await waitForSavedNickname();

    await user.clear(screen.getByLabelText('Nickname'));
    await user.type(screen.getByLabelText('Nickname'), 'GreenThumb');

    await waitFor(() => expect(upsertProfile).toHaveBeenCalledWith('GreenThumb', 'https://cdn/avatar.jpg'));
    expect(upsertProfile).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.getByTestId('shared-profile')).toHaveTextContent('GreenThumb|https://cdn/avatar.jpg'));
    expect(screen.getByRole('status')).toHaveTextContent('Saved');
  });

  it('waits for typing to pause before saving', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderProfileSettings();
    await waitForSavedNickname();

    await user.type(screen.getByLabelText('Nickname'), '2');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });
    expect(upsertProfile).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    expect(upsertProfile).toHaveBeenCalledWith('PlantFan2', 'https://cdn/avatar.jpg');
  });

  it('says when the nickname could not be saved', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    upsertProfile.mockRejectedValue(new Error('Save failed'));
    const user = userEvent.setup();
    renderProfileSettings();
    await waitForSavedNickname();

    await user.type(screen.getByLabelText('Nickname'), '!');

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent("Couldn't save. Try again."));
    vi.restoreAllMocks();
  });

  it('shows an error when the profile cannot be loaded', async () => {
    fetchProfile.mockRejectedValue(new Error('Load failed'));
    renderProfileSettings();

    await waitFor(() => {
      expect(notifications.show).toHaveBeenCalledWith(expect.objectContaining({ title: 'Error', message: 'Load failed' }));
    });
  });

  it('opens the photo larger when the avatar is pressed', async () => {
    const user = userEvent.setup();
    renderProfileSettings();

    await user.click(await screen.findByRole('button', { name: 'View profile photo' }));

    const dialog = await screen.findByRole('dialog', { name: 'Profile photo' });
    expect(within(dialog).getByRole('img', { name: 'Profile photo enlarged' })).toHaveAttribute('src', 'https://cdn/avatar.jpg');
  });

  it('offers to add a photo, without enlarging, when there is none', async () => {
    fetchProfile.mockResolvedValue({ nickname: 'PlantFan', avatar_url: null });
    renderProfileSettings();
    await waitForSavedNickname();

    expect(screen.getByRole('button', { name: 'Add a photo' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Remove photo' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'View profile photo' })).not.toBeInTheDocument();
  });

  it('saves a new photo as soon as it is picked, then deletes the old one', async () => {
    const user = userEvent.setup();
    const file = new File(['image'], 'new.jpg', { type: 'image/jpeg' });
    renderProfileSettings();
    await waitForSavedNickname();

    await user.upload(screen.getByLabelText('Profile photo file'), file);

    await waitFor(() => {
      expect(uploadAvatar).toHaveBeenCalledWith(file);
      expect(upsertProfile).toHaveBeenCalledWith('PlantFan', 'https://cdn/new-avatar.jpg');
      expect(deleteAvatar).toHaveBeenCalledWith('https://cdn/avatar.jpg');
    });
    expect(upsertProfile.mock.invocationCallOrder[0]).toBeLessThan(deleteAvatar.mock.invocationCallOrder[0]);
    await waitFor(() => expect(screen.getByTestId('shared-profile')).toHaveTextContent('PlantFan|https://cdn/new-avatar.jpg'));
  });

  it('keeps the old photo when the new one cannot be saved', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    uploadAvatar.mockRejectedValue(new Error('Upload failed'));
    const user = userEvent.setup();
    renderProfileSettings();
    await waitForSavedNickname();

    await user.upload(screen.getByLabelText('Profile photo file'), new File(['image'], 'new.jpg', { type: 'image/jpeg' }));

    await waitFor(() => {
      expect(notifications.show).toHaveBeenCalledWith(expect.objectContaining({ message: "The photo wasn't saved. Try another one." }));
    });
    expect(upsertProfile).not.toHaveBeenCalled();
    expect(deleteAvatar).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it('removes the photo and then deletes it from storage', async () => {
    const user = userEvent.setup();
    renderProfileSettings();
    await waitForSavedNickname();

    await user.click(screen.getByRole('button', { name: 'Remove photo' }));

    await waitFor(() => {
      expect(upsertProfile).toHaveBeenCalledWith('PlantFan', null);
      expect(deleteAvatar).toHaveBeenCalledWith('https://cdn/avatar.jpg');
    });
    expect(uploadAvatar).not.toHaveBeenCalled();
    expect(await screen.findByRole('button', { name: 'Add a photo' })).toBeInTheDocument();
  });

  it('keeps the photo when removing it fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    upsertProfile.mockRejectedValue(new Error('Save failed'));
    const user = userEvent.setup();
    renderProfileSettings();
    await waitForSavedNickname();

    await user.click(screen.getByRole('button', { name: 'Remove photo' }));

    await waitFor(() => expect(notifications.show).toHaveBeenCalled());
    expect(deleteAvatar).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Remove photo' })).toBeInTheDocument();
    vi.restoreAllMocks();
  });
});
