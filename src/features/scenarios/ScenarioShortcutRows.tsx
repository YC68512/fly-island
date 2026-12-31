import { useState } from "react";
import { useTranslation } from "../../i18n";
import { SettingsLinkButton } from "../../components/settings/SettingsLinkButton";
import { SettingsRow } from "../../components/settings/SettingsRow";
import { ShortcutRecordButton } from "../../components/controls/ShortcutRecordButton";
import { buildShortcutFromEvent } from "../clipboard/shortcut";
import { setScenarioShortcut } from "./api";
import { useScenarioData } from "./useScenarioData";
import "./ScenarioShortcutRows.css";

/** Optional global shortcut that cycles through the saved scenarios; empty by default. */
export function ScenarioShortcutRows({ takenBy }: { takenBy: (shortcut: string) => string | null }) {
  const t = useTranslation();
  const { data, update } = useScenarioData();
  const [error, setError] = useState("");
  const shortcut = data.scenarioShortcut;
  const apply = (next: string) => {
    const owner = takenBy(next);
    if (owner) {
      setError(t.settings.shortcuts.taken(next || t.settings.shortcuts.unassigned, owner));
      return;
    }
    void setScenarioShortcut(next)
      .then((label) => {
        setError("");
        update({ ...data, scenarioShortcut: label });
      })
      .catch((failure: unknown) => {
        console.warn("Scenario shortcut not registered:", failure);
        setError(t.settings.shortcuts.registerFailed(next || t.settings.shortcuts.unassigned));
      });
  };
  return (
    <SettingsRow
      title={t.scenarios.shortcutLabel}
      description={t.scenarios.shortcutHint}
      control={
        <div className="scenario-shortcut__actions">
          <SettingsLinkButton disabled={!shortcut} onClick={() => apply("")}>{t.settings.shortcuts.clear}</SettingsLinkButton>
          <ShortcutRecordButton
            shortcut={shortcut || t.settings.shortcuts.unassigned}
            pressKeysLabel={t.scenarios.pressKeys}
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
