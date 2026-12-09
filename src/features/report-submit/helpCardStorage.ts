import { useCallback, useState } from "react";

/** Disclosed in the privacy policy (browser storage section). */
export const HELP_CARD_STORAGE_KEY = "balagh.help.report";

function read(): boolean {
  try {
    return window.localStorage.getItem(HELP_CARD_STORAGE_KEY) === "dismissed";
  } catch {
    return false;
  }
}

function write(dismissed: boolean) {
  try {
    if (dismissed) window.localStorage.setItem(HELP_CARD_STORAGE_KEY, "dismissed");
    else window.localStorage.removeItem(HELP_CARD_STORAGE_KEY);
  } catch {
    // Storage unavailable (private mode): the choice lasts until the page is reloaded.
  }
}

/** Whether the citizen hid the reporting tips, remembered on this device. */
export function useHelpCardDismissed(): [boolean, (dismissed: boolean) => void] {
  const [dismissed, setDismissed] = useState(read);
  const update = useCallback((value: boolean) => {
    write(value);
    setDismissed(value);
  }, []);
  return [dismissed, update];
}
