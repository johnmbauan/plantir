import { describe, it, expect } from 'vitest';
import { Modal } from '@mantine/core';
import { renderWithProviders, screen, within } from '@/test/render';
import { DialogTitleWithSubtitle } from './DialogTitleWithSubtitle';

describe('DialogTitleWithSubtitle', () => {
  it('shows the title and, under it, what the dialog is about, both inside the dialog heading', () => {
    renderWithProviders(
      <Modal opened onClose={() => {}} title={<DialogTitleWithSubtitle title="Edit plant" subtitle="Basilico" />}>
        Body
      </Modal>,
    );

    const heading = within(screen.getByRole('dialog')).getByRole('heading');
    expect(within(heading).getByText('Edit plant')).toBeInTheDocument();
    expect(within(heading).getByText('Basilico')).toBeInTheDocument();
  });
});
