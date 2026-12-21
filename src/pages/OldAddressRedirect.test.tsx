import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import OldAddressRedirect from './OldAddressRedirect';

function CurrentAddress() {
  const { pathname, search } = useLocation();
  return <div>{`Now at ${pathname}${search}`}</div>;
}

describe('OldAddressRedirect', () => {
  it('replaces the old address with the new one', async () => {
    render(
      <MemoryRouter initialEntries={['/plants-center?tab=devices&deviceId=2']}>
        <Routes>
          <Route path="/plants-center" element={<OldAddressRedirect />} />
          <Route path="*" element={<CurrentAddress />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText('Now at /sensors?deviceId=2')).toBeInTheDocument();
  });
});
