import { useState } from "react";
import { SettingsGroup } from "../../components/settings/SettingsGroup";
import { SettingsInput } from "../../components/settings/SettingsInput";
import { SettingsLinkButton } from "../../components/settings/SettingsLinkButton";
import { SettingsRow } from "../../components/settings/SettingsRow";
import { useTranslation } from "../../i18n";
import type { IslandSettings } from "../appearance/types";
import {
  addScenario,
  applyScenarioExtras,
  applyScenarioToSettings,
  MAX_SCENARIOS,
  removeScenario,
  SCENARIO_NAME_LIMIT,
  type Scenario,
} from "./storage";
import { useScenarioData } from "./useScenarioData";

/**
 * Settings → Scenarios: save the current preferences under a name and apply, replace or delete
 * saved ones. Personal data, messages and credentials are never part of a scenario.
 */
export function ScenarioSettingsPage({ settings, onSettingsChange }: {
  settings: IslandSettings;
  onSettingsChange: (settings: IslandSettings) => void;
}) {
  const t = useTranslation().scenarios;
  const { data, update } = useScenarioData();
  const [name, setName] = useState("");
  const full = data.scenarios.length >= MAX_SCENARIOS;
  const save = () => {
    const next = addScenario(data, name, settings, crypto.randomUUID());
    if (next === data) return;
    if (update(next)) setName("");
  };
  const apply = (scenario: Scenario) => {
    onSettingsChange(applyScenarioToSettings(settings, scenario));
    applyScenarioExtras(scenario);
    update({ ...data, activeId: scenario.id });
  };
  const remove = (id: string) => {
    update(removeScenario(data, id));
  };
  return (
    <SettingsGroup title={t.title} footer={full ? t.full(MAX_SCENARIOS) : t.hint}>
      {data.scenarios.length === 0 && <SettingsRow title={t.empty} />}
      {data.scenarios.map((scenario) => (
        <SettingsRow
          key={scenario.id}
          title={scenario.name}
          description={scenario.id === data.activeId ? t.active : undefined}
          control={
            <>
              <SettingsLinkButton onClick={() => apply(scenario)}>{t.apply}</SettingsLinkButton>
              <SettingsLinkButton onClick={() => remove(scenario.id)}>{t.delete}</SettingsLinkButton>
            </>
          }
        />
      ))}
      <SettingsRow
        title={t.nameLabel}
        control={
          <>
            <SettingsInput
              value={name}
              maxLength={SCENARIO_NAME_LIMIT}
              placeholder={t.namePlaceholder}
              aria-label={t.nameLabel}
              disabled={full}
              onChange={(event) => setName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") save();
              }}
            />
            <SettingsLinkButton disabled={full || !name.trim()} onClick={save}>{t.save}</SettingsLinkButton>
          </>
        }
      />
    </SettingsGroup>
  );
}
