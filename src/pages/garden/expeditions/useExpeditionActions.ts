import { useState } from "react";
import type { AchievementKey } from "@/constants/achievements";
import type { DurationKey } from "@domain/gardenCatalog";
import { cancelExpedition, departExpedition, welcomeExpedition } from "@/services/expeditionService";
import { showErrorToast } from "@/utils/toasts";

/**
 * Runs the Garden's expedition actions: sending a team, welcoming it home and calling it back.
 * Each action refreshes the Garden when it succeeds and shows an error toast when it fails.
 * While one runs, isBusy is true, so the buttons can wait for it.
 */
export function useExpeditionActions(refreshSanctuary: () => Promise<unknown>) {
  const [isBusy, setIsBusy] = useState(false);

  /** Runs one action and refreshes the Garden after it, and says whether it succeeded. */
  async function runAndRefresh(action: () => Promise<unknown>): Promise<boolean> {
    setIsBusy(true);
    try {
      await action();
      await refreshSanctuary();
      return true;
    } catch (err) {
      showErrorToast(err);
      return false;
    } finally {
      setIsBusy(false);
    }
  }

  return {
    isBusy,
    startExpedition: (destinationId: string, duration: DurationKey, team: AchievementKey[]) =>
      runAndRefresh(() => departExpedition(destinationId, duration, team)),
    welcomeExpeditionHome: (expeditionId: string) => runAndRefresh(() => welcomeExpedition(expeditionId)),
    callExpeditionBack: (expeditionId: string) => runAndRefresh(() => cancelExpedition(expeditionId)),
  };
}
