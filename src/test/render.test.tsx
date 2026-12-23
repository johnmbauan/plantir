import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import { Button } from '@mantine/core';
import { TestMantineProvider } from './render';

describe('TestMantineProvider', () => {
  it('runs Mantine without animations, so no animation timer can fire after a test file ends', () => {
    const requestAnimationFrame = vi.spyOn(window, 'requestAnimationFrame');
    const view = render(
      <TestMantineProvider>
        <Button loading>Delete</Button>
      </TestMantineProvider>,
    );

    view.rerender(
      <TestMantineProvider>
        <Button loading={false}>Delete</Button>
      </TestMantineProvider>,
    );

    expect(requestAnimationFrame).not.toHaveBeenCalled();
  });
});
