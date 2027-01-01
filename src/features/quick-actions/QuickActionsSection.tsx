import { useState } from "react";
import { SettingsGroup } from "../../components/settings/SettingsGroup";
import { SettingsInput } from "../../components/settings/SettingsInput";
import { SettingsLinkButton } from "../../components/settings/SettingsLinkButton";
import { SettingsRow } from "../../components/settings/SettingsRow";
import { SettingsSelect } from "../../components/settings/SettingsSelect";
import { ShortcutRecordButton } from "../../components/controls/ShortcutRecordButton";
import { ShortcutResetButton } from "../../components/controls/ShortcutResetButton";
import { useTranslation } from "../../i18n";
import { buildShortcutFromEvent } from "../clipboard/shortcut";
import {
  addQuickAction,
  MAX_QUICK_ACTIONS,
  removeQuickAction,
  type QuickAction,
  type QuickActionKind,
} from "./storage";
import { useQuickActions } from "./useQuickActions";
import { useScenarioData } from "../scenarios/index.ts";

const PAGE_IDS = ["todo", "music", "clipboard", "messages", "agents", "translation", "shelf"] as const;
const SETTINGS_IDS = ["general", "scenarios", "shortcuts", "appearance", "todos", "messages", "translation", "clipboard", "music", "agents", "plugins", "about"] as const;

/**
 * Settings → Shortcuts → Quick actions: user-defined local actions (open a path/URL, an island
 * page, a settings page, or switch scenarios), each with an optional global shortcut.
 */
export function QuickActionsSection({ takenBy }: {
  takenBy: (shortcut: string, actionId: string) => string | null;
}) {
  const all = useTranslation();
  const t = all.quickActions;
  const { actions, update } = useQuickActions();
  const scenarios = useScenarioData().data.scenarios;
  const [name, setName] = useState("");
  const [kind, setKind] = useState<QuickActionKind>("open-path");
  const [target, setTarget] = useState("");
  const [error, setError] = useState("");
  const full = actions.length >= MAX_QUICK_ACTIONS;

  const pageOptions = PAGE_IDS.map((id) => ({
    value: id,
    label: {
      todo: all.settings.categories.todos, music: all.settings.categories.music, clipboard: all.settings.categories.clipboard,
      messages: all.settings.categories.messages, agents: all.settings.categories.agents,
      translation: all.settings.categories.translation, shelf: all.settings.categories.shelf,
    }[id],
  }));
  const settingsOptions = SETTINGS_IDS.map((id) => ({
    value: id,
    label: {
      general: all.settings.categories.general, scenarios: all.settings.categories.scenarios,
      shortcuts: all.settings.categories.shortcuts, appearance: all.settings.categories.appearance,
      todos: all.settings.categories.todos, messages: all.settings.categories.messages,
      translation: all.settings.categories.translation, clipboard: all.settings.categories.clipboard,
      music: all.settings.categories.music, agents: all.settings.categories.agents,
      plugins: all.settings.categories.plugins, about: all.settings.categories.about,
    }[id],
  }));
  const scenarioOptions = scenarios.map((scenario) => ({ value: scenario.id, label: scenario.name }));
  const screenshotOptions = [
    { value: "capture", label: t.screenshotCapture },
    { value: "clipboard-pin", label: t.screenshotClipboardPin },
    { value: "recording", label: t.screenshotRecording },
  ];
  const targetLabel = (action: Pick<QuickAction, "kind" | "target">) => {
    if (action.kind === "open-path") return action.target;
    const options = action.kind === "open-page" ? pageOptions : action.kind === "open-settings" ? settingsOptions
      : action.kind === "screenshot" ? screenshotOptions : scenarioOptions;
    const label = options.find((option) => option.value === action.target)?.label ?? action.target;
    const prefix = action.kind === "open-page" ? t.kindOpenPage
      : action.kind === "open-settings" ? t.kindOpenSettings
      : action.kind === "screenshot" ? t.kindScreenshot : t.kindScenario;
    return `${prefix}：${label}`;
  };
  const changeKind = (next: QuickActionKind) => {
    setKind(next);
    setTarget(next === "open-page" ? "todo" : next === "open-settings" ? "general"
      : next === "scenario" ? (scenarios[0]?.id ?? "") : next === "screenshot" ? "capture" : "");
  };
  const add = () => {
    const next = addQuickAction(actions, name, kind, target, crypto.randomUUID());
    if (next === actions) return;
    if (update(next)) {
      setName("");
      setError("");
    }
  };
  const remove = (id: string) => {
    if (update(removeQuickAction(actions, id))) setError("");
  };
  const record = (action: QuickAction, shortcut: string) => {
    const owner = takenBy(shortcut, action.id);
    if (owner) {
      setError(all.settings.shortcuts.taken(shortcut || all.settings.shortcuts.unassigned, owner));
      return;
    }
    setError("");
    update(actions.map((item) => item.id === action.id ? { ...item, shortcut } : item));
  };
  const targetControl = kind === "open-path" ? (
    <SettingsInput
      value={target}
      placeholder={t.pathPlaceholder}
      aria-label={t.targetLabel}
      onChange={(event) => setTarget(event.target.value)}
    />
  ) : (
    <SettingsSelect
      ariaLabel={t.targetLabel}
      value={target}
      disabled={kind === "scenario" && scenarioOptions.length === 0}
      options={kind === "open-page" ? pageOptions : kind === "open-settings" ? settingsOptions
        : kind === "screenshot" ? screenshotOptions : scenarioOptions}
      onChange={setTarget}
    />
  );

  return (
    <SettingsGroup title={t.title} footer={full ? t.full(MAX_QUICK_ACTIONS) : t.hint}>
      {actions.length === 0 && <SettingsRow title={t.empty} />}
      {actions.map((action) => (
        <SettingsRow
          key={action.id}
          title={action.name}
          description={targetLabel(action)}
          control={
            <>
              <ShortcutResetButton
                label={all.settings.shortcuts.clear}
                isDefault={!action.shortcut}
                onReset={() => record(action, "")}
              />
              <ShortcutRecordButton
                shortcut={action.shortcut || all.settings.shortcuts.unassigned}
                pressKeysLabel={t.pressKeys}
                toShortcut={buildShortcutFromEvent}
                onRecord={(shortcut) => record(action, shortcut)}
                onInterrupted={() => setError(all.settings.shortcuts.takenElsewhere)}
              />
              <SettingsLinkButton onClick={() => remove(action.id)}>{t.delete}</SettingsLinkButton>
            </>
          }
        />
      ))}
      {error && <p className="shortcut-control__error" role="alert">{error}</p>}
      <SettingsRow
        title={t.nameLabel}
        control={
          <SettingsInput
            value={name}
            maxLength={20}
            placeholder={t.namePlaceholder}
            aria-label={t.nameLabel}
            disabled={full}
            onChange={(event) => setName(event.target.value)}
          />
        }
      />
      <SettingsRow
        title={t.kindLabel}
        control={
          <SettingsSelect
            ariaLabel={t.kindLabel}
            value={kind}
            options={[
              { value: "open-path", label: t.kindOpenPath },
              { value: "open-page", label: t.kindOpenPage },
              { value: "open-settings", label: t.kindOpenSettings },
              { value: "scenario", label: t.kindScenario },
              { value: "screenshot", label: t.kindScreenshot },
            ]}
            onChange={(value) => changeKind(value as QuickActionKind)}
          />
        }
      />
      <SettingsRow
        title={t.targetLabel}
        description={kind === "scenario" && scenarioOptions.length === 0 ? all.scenarios.empty : undefined}
        control={targetControl}
      />
      <SettingsRow
        title={t.add}
        control={
          <SettingsLinkButton disabled={full || !name.trim() || !target.trim()} onClick={add}>
            {t.add}
          </SettingsLinkButton>
        }
      />
    </SettingsGroup>
  );
}
