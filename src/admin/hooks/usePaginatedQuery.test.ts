import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import type { PaginatedResult } from '@/admin/adminService';
import { ADMIN_PAGE_SIZE } from '@/admin/constants';
import { usePaginatedQuery, type PageQuery } from './usePaginatedQuery';

const mockNotificationsShow = vi.fn();

vi.mock('@mantine/notifications', () => ({
  notifications: { show: (...args: unknown[]) => mockNotificationsShow(...args) },
}));

/** Holds a filter as the admin tables have, next to the page they ask for. */
interface RowQuery extends PageQuery {
  serialNumber: string | null;
}

/** Holds one row of the table the tests load. */
interface Row {
  id: number;
}

const fetchPage = vi.fn<(query: RowQuery) => Promise<PaginatedResult<Row>>>();
const rows: Row[] = [{ id: 1 }];
const baseQuery: RowQuery = { serialNumber: null, page: 1, pageSize: ADMIN_PAGE_SIZE };

/** Renders the hook with a query the test can change. */
function renderPaginatedQuery(query: RowQuery = baseQuery) {
  return renderHook(
    ({ currentQuery }: { currentQuery: RowQuery }) =>
      usePaginatedQuery(currentQuery, fetchPage, 'admin.devices.loadError'),
    { initialProps: { currentQuery: query } },
  );
}

describe('usePaginatedQuery', () => {
  beforeEach(() => {
    fetchPage.mockReset();
    mockNotificationsShow.mockReset();
  });

  it('loads the page on mount', async () => {
    fetchPage.mockResolvedValue({ items: rows, totalCount: 1 });

    const { result } = renderPaginatedQuery();

    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.items).toEqual(rows);
    expect(result.current.totalCount).toBe(1);
    expect(fetchPage).toHaveBeenCalledWith(baseQuery);
  });

  it('says how the pages are split', async () => {
    fetchPage.mockResolvedValue({ items: rows, totalCount: ADMIN_PAGE_SIZE * 2 + 1 });

    const { result } = renderPaginatedQuery({ ...baseQuery, page: 2 });
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.pagination).toEqual({
      totalPages: 3,
      currentPage: 2,
      rangeStart: ADMIN_PAGE_SIZE + 1,
      rangeEnd: ADMIN_PAGE_SIZE * 2,
    });
  });

  it('loads again when the query changes, keeping the rows on screen meanwhile', async () => {
    fetchPage.mockResolvedValue({ items: rows, totalCount: 60 });
    const { result, rerender } = renderPaginatedQuery();
    await waitFor(() => expect(result.current.loading).toBe(false));

    const nextQuery = { ...baseQuery, page: 2 };
    fetchPage.mockResolvedValue({ items: [], totalCount: 60 });
    rerender({ currentQuery: nextQuery });

    expect(result.current.items).toEqual(rows);
    expect(result.current.pagination.currentPage).toBe(2);
    await waitFor(() => expect(result.current.items).toEqual([]));
    expect(fetchPage).toHaveBeenLastCalledWith(nextQuery);
  });

  it('reloads the current page on refresh', async () => {
    fetchPage.mockResolvedValue({ items: rows, totalCount: 1 });
    const { result } = renderPaginatedQuery();
    await waitFor(() => expect(result.current.loading).toBe(false));

    const updated = [{ id: 2 }];
    fetchPage.mockResolvedValue({ items: updated, totalCount: 1 });
    let refreshDone!: Promise<void>;
    act(() => {
      refreshDone = result.current.refresh();
    });
    await act(async () => {
      await refreshDone;
    });

    expect(result.current.items).toEqual(updated);
    expect(fetchPage).toHaveBeenCalledTimes(2);
  });

  it('shows an error toast and empties the table when a load fails', async () => {
    fetchPage.mockResolvedValueOnce({ items: rows, totalCount: 1 });
    const { result, rerender } = renderPaginatedQuery();
    await waitFor(() => expect(result.current.loading).toBe(false));

    fetchPage.mockRejectedValueOnce(new Error('forbidden'));
    rerender({ currentQuery: { ...baseQuery, serialNumber: 'SN-1' } });
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.items).toEqual([]);
    expect(result.current.totalCount).toBe(0);
    expect(mockNotificationsShow).toHaveBeenCalledWith(
      expect.objectContaining({ color: 'red', title: 'Error loading sensors', message: 'forbidden' }),
    );
  });

  it('ignores an older answer that arrives after a newer query', async () => {
    let resolveFirst!: (value: PaginatedResult<Row>) => void;
    fetchPage
      .mockReturnValueOnce(new Promise((resolve) => (resolveFirst = resolve)))
      .mockResolvedValueOnce({ items: [], totalCount: ADMIN_PAGE_SIZE * 3 });
    const { result, rerender } = renderPaginatedQuery();

    rerender({ currentQuery: { ...baseQuery, page: 2 } });
    await waitFor(() => expect(result.current.totalCount).toBe(ADMIN_PAGE_SIZE * 3));
    await act(async () => resolveFirst({ items: rows, totalCount: 1 }));

    expect(result.current.totalCount).toBe(ADMIN_PAGE_SIZE * 3);
    expect(result.current.items).toEqual([]);
  });

  it('asks for the last page when the requested page is past the end', async () => {
    const lastPageRows = [{ id: 9 }];
    fetchPage
      .mockResolvedValueOnce({ items: [], totalCount: 10 })
      .mockResolvedValueOnce({ items: lastPageRows, totalCount: 10 });

    const { result } = renderPaginatedQuery({ ...baseQuery, page: 3 });
    await waitFor(() => expect(result.current.items).toEqual(lastPageRows));

    expect(fetchPage).toHaveBeenNthCalledWith(1, { ...baseQuery, page: 3 });
    expect(fetchPage).toHaveBeenNthCalledWith(2, { ...baseQuery, page: 1 });
    expect(result.current.pagination.currentPage).toBe(1);
  });
});
