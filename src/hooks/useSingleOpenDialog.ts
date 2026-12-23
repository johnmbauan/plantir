import { useCallback, useState } from "react";

/** Names a kind of dialog, with what it is about. */
interface DialogOfSomeKind {
  kind: string;
}

/** Holds the last dialog of each kind that was opened. */
export type LastDialogOfEachKind<Dialog extends DialogOfSomeKind> = {
  [Kind in Dialog["kind"]]?: Extract<Dialog, { kind: Kind }>;
};

/** Holds the dialog that is open now, and the last dialog of each kind. */
interface SingleOpenDialogState<Dialog extends DialogOfSomeKind> {
  currentDialog: Dialog | null;
  lastDialogByKind: LastDialogOfEachKind<Dialog>;
}

/** Builds the state with one dialog open, remembered as the last of its kind. */
function buildStateWithDialogOpen<Dialog extends DialogOfSomeKind>(
  dialog: Dialog,
  lastDialogByKind: LastDialogOfEachKind<Dialog>,
): SingleOpenDialogState<Dialog> {
  return { currentDialog: dialog, lastDialogByKind: { ...lastDialogByKind, [dialog.kind]: dialog } };
}

/**
 * Keeps track of which of a page's dialogs is open. Only one is open at a time.
 * A dialog keeps showing what it was about while it closes, even when another one opens in its place.
 */
export function useSingleOpenDialog<Dialog extends DialogOfSomeKind>(initialDialog: Dialog | null = null) {
  const [state, setState] = useState<SingleOpenDialogState<Dialog>>(() =>
    initialDialog ? buildStateWithDialogOpen(initialDialog, {}) : { currentDialog: null, lastDialogByKind: {} },
  );

  const openDialog = useCallback((dialog: Dialog) => {
    setState((previous) => buildStateWithDialogOpen(dialog, previous.lastDialogByKind));
  }, []);

  const closeDialog = useCallback(() => {
    setState((previous) => ({ ...previous, currentDialog: null }));
  }, []);

  return { ...state, openDialog, closeDialog };
}
