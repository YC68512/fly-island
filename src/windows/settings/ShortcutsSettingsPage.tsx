import { SettingsGroup } from "../../components/settings/SettingsGroup";
import { SettingsRow } from "../../components/settings/SettingsRow";
import { ClipboardShortcutRows } from "../../features/clipboard/ClipboardShortcutRows";
import { useClipboardSettings } from "../../features/clipboard/useClipboardSettings";
import { MusicShortcutRows } from "../../features/media/MusicShortcutRows";
import { useMusicShortcuts } from "../../features/media/useMusicShortcuts";
import { TranslationShortcutRows } from "../../features/translation/TranslationShortcutRows";
import { useTranslationSettings } from "../../features/translation/useTranslationSettings";
import { SearchShortcutRows } from "../../features/search/SearchShortcutRows";
import { ScenarioShortcutRows } from "../../features/scenarios/ScenarioShortcutRows";
import { QuickActionsSection } from "../../features/quick-actions/QuickActionsSection";
import { APPROVAL_HOTKEYS } from "../../features/agent-status/approvals/api";
import { useNativePlugins } from "../../features/plugins/native";
import { useScreenshotSettings } from "../../features/screenshot/useScreenshotSettings";
import { useWindowTopmostPreferences } from "../../features/window-topmost/preferences";
import type { IslandSettings } from "../../features/appearance/types";
import { useLocale, useTranslation } from "../../i18n";
import { recordingText } from "../../i18n/sections/settings/recording";
import { useSettingsShortcutOwners } from "./useSettingsShortcutOwners";
import { findShortcutOwner } from "./shortcutConflicts";
import { TOOL_SHORTCUTS } from "../../features/screenshot/toolShortcuts";

/** Settings → Shortcuts: one table for the island's global shortcuts plus user-defined quick actions. */
export function ShortcutsSettingsPage({ settings, onSettingsChange }: {
  settings: IslandSettings;
  onSettingsChange: (settings: IslandSettings) => void;
}) {
  const t = useTranslation();
  const { locale } = useLocale();
  const [clipboardSettings, updateClipboardSettings] = useClipboardSettings();
  const [translationSettings, setTranslationSettings] = useTranslationSettings();
  const [musicShortcuts, updateMusicShortcuts] = useMusicShortcuts();
  const owners = useSettingsShortcutOwners(settings, clipboardSettings, translationSettings, musicShortcuts);
  const nativePlugins = useNativePlugins();
  const screenshot = useScreenshotSettings();
  const topmost = useWindowTopmostPreferences();
  const unassigned = t.settings.shortcuts.unassigned;
  const hasPluginShortcuts = Boolean(nativePlugins.screenshot || nativePlugins["window-topmost"]);

  return (
    <>
      {clipboardSettings.enabled && (
        <SettingsGroup title={t.settings.categories.clipboard}>
          <ClipboardShortcutRows
            clipboardSettings={clipboardSettings}
            onClipboardSettingsChange={updateClipboardSettings}
            takenBy={(shortcut) => findShortcutOwner(shortcut, owners, "clipboard")}
          />
        </SettingsGroup>
      )}
      <SettingsGroup title={t.settings.categories.translation}>
        <TranslationShortcutRows
          settings={translationSettings}
          onSettingsChange={setTranslationSettings}
          takenBy={(shortcut) => findShortcutOwner(shortcut, owners, "translation")}
        />
      </SettingsGroup>
      {settings.musicEnabled && (
        <SettingsGroup title={t.settings.categories.music}>
          <MusicShortcutRows
            shortcuts={musicShortcuts}
            onChange={updateMusicShortcuts}
            takenBy={(shortcut, action) => findShortcutOwner(shortcut, owners, `music-${action}`)}
          />
        </SettingsGroup>
      )}
      <SettingsGroup title={t.search.title}>
        <SearchShortcutRows
          shortcut={settings.searchShortcut}
          onChange={(searchShortcut) => onSettingsChange({ ...settings, searchShortcut })}
          takenBy={(shortcut) => findShortcutOwner(shortcut, owners, "search")}
        />
      </SettingsGroup>
      <SettingsGroup title={t.scenarios.title}>
        <ScenarioShortcutRows takenBy={(shortcut) => findShortcutOwner(shortcut, owners, "scenario")} />
      </SettingsGroup>
      {hasPluginShortcuts && (
        <SettingsGroup title={t.settings.categories.plugins}>
          {nativePlugins.screenshot && (
            <SettingsRow
              title={t.screenshot.plugin.shortcut}
              control={<span>{screenshot.shortcutEnabled ? screenshot.shortcut : unassigned}</span>}
            />
          )}
          {nativePlugins.screenshot && (
            <SettingsRow
              title={t.screenshot.plugin.toolShortcuts}
              description={Object.entries(TOOL_SHORTCUTS).filter(([, tool]) => tool !== "move").map(([key, tool]) => `${key.toUpperCase()} ${
                { shape: t.screenshot.shapeRect, line: t.screenshot.toolLine, arrow: t.screenshot.toolArrow,
                  polyline: t.screenshot.toolPolyline, pen: t.screenshot.toolPen, number: t.screenshot.toolNumber, text: t.screenshot.toolText, blur: t.screenshot.toolBlur }[tool as "shape" | "line" | "arrow" | "polyline" | "pen" | "number" | "text" | "blur"]
              }`).join(" · ")}
            />
          )}
          {nativePlugins.screenshot && screenshot.recordingEnabled && (
            <SettingsRow
              title={recordingText(locale).shortcut}
              control={<span>{screenshot.recordingShortcut || unassigned}</span>}
            />
          )}
          {nativePlugins["window-topmost"] && (
            <SettingsRow
              title={t.settings.plugins.market.items["window-topmost"].name}
              control={<span>{topmost.shortcut || unassigned}</span>}
            />
          )}
        </SettingsGroup>
      )}
      <SettingsGroup title={t.settings.categories.agents}>
        <SettingsRow
          title={t.settings.shortcuts.approval}
          control={<span>{APPROVAL_HOTKEYS.map((hotkey) => hotkey.shortcut).join(" / ")}</span>}
        />
      </SettingsGroup>
      <QuickActionsSection
        takenBy={(shortcut, actionId) => findShortcutOwner(shortcut, owners, `quick-action:${actionId}`)}
      />
    </>
  );
}
