import { useState } from "react";
import { useTranslation } from "../../i18n";
import { SettingsLinkButton } from "../../components/settings/SettingsLinkButton";
import { SettingsRow } from "../../components/settings/SettingsRow";
import { ShortcutRecordButton } from "../../components/controls/ShortcutRecordButton";
import { buildShortcutFromEvent } from "../clipboard/shortcut";
import { setSearchShortcut } from "./api";
import "./SearchShortcutRows.css";

/**
 * The optional global shortcut that opens the search panel. It starts unassigned; saving asks the
 * native side to register it first, so a shortcut another program owns is reported here.
 */
export function SearchShortcutRows({ shortcut, onChange, takenBy }: {
  shortcut: string;
  onChange: (next: string) => void;
  takenBy: (shortcut: string) => string | null;
}) {
  const t = useTranslation();
  const [error, setError] = useState("");
  const apply = (next: string) => {
    const owner = takenBy(next);
    if (owner) {
      setError(t.settings.shortcuts.taken(next || t.settings.shortcuts.unassigned, owner));
      return;
    }
    void setSearchShortcut(next)
      .then((label) => {
        setError("");
        onChange(label);
      })
      .catch((failure: unknown) => {
        console.warn("Search shortcut not registered:", failure);
        setError(t.settings.shortcuts.registerFailed(next || t.settings.shortcuts.unassigned));
      });
  };
  return (
    <SettingsRow
      title={t.search.shortcutLabel}
      description={t.search.shortcutHint}
      control={
        <div className="search-shortcut__actions">
          <SettingsLinkButton disabled={!shortcut} onClick={() => apply("")}>{t.settings.shortcuts.clear}</SettingsLinkButton>
          <ShortcutRecordButton
            shortcut={shortcut || t.settings.shortcuts.unassigned}
            pressKeysLabel={t.search.pressKeys}
            toShortcut={buildShortcutFromEvent}
            onRecord={apply}
            onInterrupted={() => setError(t.settings.shortcuts.takenElsewhere)}
          />
        </div>
      }
    >
      {error && <p className="shortcut-control__error" role="alert">{error}</p>}
    </SettingsRow>
  );
}
