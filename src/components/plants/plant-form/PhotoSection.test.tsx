import { describe, it, expect, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen } from '@/test/render';
import { PhotoSection } from './PhotoSection';

type PhotoSectionProps = Parameters<typeof PhotoSection>[0];

/** Renders the photo section with a custom photo chosen and no preview, unless told otherwise. */
function renderPhotoSection(overrides: Partial<PhotoSectionProps> = {}) {
  const props: PhotoSectionProps = {
    previewSrc: null,
    useSpeciesImage: false,
    speciesImageAvailable: true,
    imageFile: null,
    resetFileRef: { current: null },
    saving: false,
    onPhotoSourceChange: vi.fn(),
    onFileChange: vi.fn(),
    ...overrides,
  };
  renderWithProviders(<PhotoSection {...props} />);
  return props;
}

describe('PhotoSection', () => {
  it('offers to upload a photo when there is none yet', () => {
    renderPhotoSection();

    expect(screen.getByRole('button', { name: 'Upload custom photo' })).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: 'Plant preview' })).not.toBeInTheDocument();
  });

  it('shows the preview and offers to replace the photo the person picked', () => {
    renderPhotoSection({ previewSrc: 'blob:photo', imageFile: new File(['a'], 'fern.png') });

    expect(screen.getByRole('img', { name: 'Plant preview' })).toHaveAttribute('src', 'blob:photo');
    expect(screen.getByRole('button', { name: 'Replace custom photo' })).toBeInTheDocument();
    expect(screen.getByText('fern.png')).toBeInTheDocument();
  });

  it('says the species photo is used when it is chosen', () => {
    renderPhotoSection({ useSpeciesImage: true, previewSrc: 'https://cdn/species.jpg' });

    expect(screen.getByText('Using species photo')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Upload custom photo' })).toBeInTheDocument();
  });

  it('switches to the species photo on request', async () => {
    const user = userEvent.setup();
    const { onPhotoSourceChange } = renderPhotoSection();

    await user.click(screen.getByText('Use species photo'));

    expect(onPhotoSourceChange).toHaveBeenCalledWith('species');
  });

  it('passes on the file the person picks', async () => {
    const user = userEvent.setup();
    const { onFileChange } = renderPhotoSection();
    const file = new File(['a'], 'fern.png', { type: 'image/png' });

    await user.upload(screen.getByLabelText('Plant photo file'), file);

    expect(onFileChange).toHaveBeenCalledWith(file);
  });
});
