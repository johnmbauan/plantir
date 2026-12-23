import { useCallback, useMemo } from "react";
import { notifications } from "@mantine/notifications";
import { useTranslation } from "react-i18next";
import type { PaginatedResult } from "@/admin/adminService";
import { paginationMeta, type PaginationMeta } from "@/admin/pagination";
import { useAsyncData } from "@/hooks/useAsyncData";
import { getErrorMessage } from "@/utils/error";

/** Holds the page number and the page size that a table asks for. */
export interface PageQuery {
  page: number;
  pageSize: number;
}

/** Holds the rows of the page on screen, how many rows there are in all, and how the pages are split. */
export interface PaginatedQueryResult<Item> {
  items: Item[];
  totalCount: number;
  loading: boolean;
  pagination: PaginationMeta;
  refresh: () => Promise<void>;
}

/**
 * Loads one page of an admin table, and loads it again whenever the query changes.
 * - A page past the end, such as after a filter left fewer rows, becomes the last page.
 * - The rows on screen stay while the next page loads.
 * - A failed load shows a toast titled with `loadErrorTitleKey` and empties the table.
 *
 * Pass a query made with useMemo, so the page loads only when the query really changes.
 */
export function usePaginatedQuery<Query extends PageQuery, Item>(
  query: Query,
  fetchPage: (query: Query) => Promise<PaginatedResult<Item>>,
  loadErrorTitleKey: string,
): PaginatedQueryResult<Item> {
  const { t } = useTranslation();

  const loadPage = useCallback(async (): Promise<PaginatedResult<Item>> => {
    try {
      const result = await fetchPage(query);
      const { currentPage } = paginationMeta(result.totalCount, query.page, query.pageSize);
      return currentPage === query.page ? result : await fetchPage({ ...query, page: currentPage });
    } catch (err) {
      notifications.show({ color: "red", title: t(loadErrorTitleKey), message: getErrorMessage(err) });
      return { items: [], totalCount: 0 };
    }
  }, [query, fetchPage, loadErrorTitleKey, t]);

  const { data, isLoading, reload } = useAsyncData(loadPage, { keepsDataWhileLoading: true });
  const totalCount = data?.totalCount ?? 0;
  const pagination = useMemo(
    () => paginationMeta(totalCount, query.page, query.pageSize),
    [totalCount, query.page, query.pageSize],
  );

  return { items: data?.items ?? [], totalCount, loading: isLoading, pagination, refresh: reload };
}
