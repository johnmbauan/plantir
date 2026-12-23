import { useCallback, useEffect, useMemo } from "react";
import type { AchievementKey } from "@/constants/achievements";
import { useAsyncData } from "@/hooks/useAsyncData";
import { usePolling } from "@/hooks/usePolling";
import {
  bootstrapSanctuary,
  fetchSanctuaryState,
  type SanctuaryState,
  type UserExpedition,
} from "@/services/expeditionService";
import { NOTIFICATIONS_CHANGED_EVENT } from "@/services/notificationService";

/** How often the garden reads the sanctuary again while explorers are away. */
const ACTIVE_EXPEDITION_POLL_MS = 30_000;

/** Sets up the sanctuary rows the person still lacks, then reads the sanctuary. */
async function loadSanctuary(): Promise<SanctuaryState> {
  try {
    await bootstrapSanctuary();
    return await fetchSanctuaryState();
  } catch (err) {
    console.error("Failed to load sanctuary:", err);
    throw err;
  }
}

/**
 * Loads the sanctuary when the garden opens, and reads it again when a notification arrives and,
 * every 30 seconds, while an expedition is away. The sanctuary on screen stays while it reloads.
 */
export function useSanctuaryState() {
  const sanctuary = useAsyncData(loadSanctuary, { keepsDataWhileLoading: true });
  const { data, status, reload: refresh, setData } = sanctuary;
  const state = data ?? null;

  const readSanctuaryAgain = useCallback(async () => {
    try {
      const next = await fetchSanctuaryState();
      setData(() => next);
    } catch (err) {
      console.error(err);
    }
  }, [setData]);

  useEffect(() => {
    const readOnChange = () => void readSanctuaryAgain();
    window.addEventListener(NOTIFICATIONS_CHANGED_EVENT, readOnChange);
    return () => window.removeEventListener(NOTIFICATIONS_CHANGED_EVENT, readOnChange);
  }, [readSanctuaryAgain]);

  usePolling({
    isEnabled: state?.expeditions.some((row) => row.status === "active") ?? false,
    intervalMs: ACTIVE_EXPEDITION_POLL_MS,
    poll: async () => {
      await readSanctuaryAgain();
      return "continue";
    },
  });

  const openExpedition = useMemo(
    () => state?.expeditions.find((row) => row.status === "active" || row.status === "ready") ?? null,
    [state],
  );

  const travelingKeys = useMemo<AchievementKey[]>(() => {
    if (!openExpedition || openExpedition.status !== "active") return [];
    return openExpedition.team;
  }, [openExpedition]);

  return { loading: status === "loading", state, refresh, openExpedition, travelingKeys };
}

export function expeditionsForCreature(
  expeditions: UserExpedition[],
  key: AchievementKey,
): UserExpedition[] {
  return expeditions.filter((row) => row.team.includes(key) && row.status === "welcomed");
}
