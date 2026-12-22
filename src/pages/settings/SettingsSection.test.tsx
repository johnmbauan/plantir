import { describe, it, expect } from 'vitest';
import { renderWithProviders, screen } from '@/test/render';
import SettingsSection from './SettingsSection';

describe('SettingsSection', () => {
  it('names the section after its title and shows its description and controls', () => {
    renderWithProviders(
      <SettingsSection title="Language" description="The words the app uses." status={<span>Saved</span>}>
        <button type="button">English</button>
      </SettingsSection>,
    );

    const section = screen.getByRole('region', { name: 'Language' });
    expect(section).toHaveTextContent('The words the app uses.');
    expect(section).toHaveTextContent('Saved');
    expect(screen.getByRole('button', { name: 'English' })).toBeInTheDocument();
  });

  it('leaves the description out when there is none', () => {
    renderWithProviders(
      <SettingsSection title="You">
        <span>Nickname</span>
      </SettingsSection>,
    );

    expect(screen.getByRole('heading', { name: 'You' })).toBeInTheDocument();
  });
});
