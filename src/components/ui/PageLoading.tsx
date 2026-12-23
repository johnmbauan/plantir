import { Center, Loader } from "@mantine/core";
import { useTranslation } from "react-i18next";

interface PageLoadingProps {
  /** Whether the loader fills the screen, or only the page area under the header and above the bottom bar. */
  isFullScreen?: boolean;
}

/** Shows a loader while a page, or the signed-in session, is loading. */
export default function PageLoading({ isFullScreen = true }: PageLoadingProps) {
  const { t } = useTranslation();
  return (
    <Center h={isFullScreen ? "100svh" : 240} role="status" aria-label={t("common.loading")} aria-busy="true">
      <Loader color="var(--green-500)" />
    </Center>
  );
}
