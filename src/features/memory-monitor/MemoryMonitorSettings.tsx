import { useState } from "react";
import { SettingsGroup } from "../../components/settings/SettingsGroup";
import { SettingsLinkButton } from "../../components/settings/SettingsLinkButton";
import { SettingsRow } from "../../components/settings/SettingsRow";
import { SettingsSelect } from "../../components/settings/SettingsSelect";
import { useTranslation } from "../../i18n";
import { openTaskManager, type MemorySnapshot } from "./api";
import { formatMemoryBytes, memoryShare } from "./format";
import {
  loadMemoryMonitorSettings,
  MEMORY_INTERVALS,
  normalizeMemoryMonitorSettings,
  saveMemoryMonitorSettings,
  type MemoryInterval,
  type MemoryMonitorSettings as MemorySettings,
} from "./storage";
import { useMemorySnapshot } from "./useMemorySnapshot";
import "./MemoryMonitorSettings.css";

function percentOf(snapshot: MemorySnapshot, bytes: number) {
  return memoryShare(bytes, snapshot.totalBytes);
}

/**
 * Read-only physical memory monitor: usage totals, the processes using the most working set and
 * a way into Task Manager. It never clears or frees memory, and reads only while the page is open.
 */
export function MemoryMonitorSettings() {
  const t = useTranslation().memoryMonitor;
  const [settings, setSettings] = useState<MemorySettings>(loadMemoryMonitorSettings);
  const [taskManagerError, setTaskManagerError] = useState("");
  const { snapshot, error, loading, refresh } = useMemorySnapshot(settings.intervalMs);

  const changeInterval = (intervalMs: MemoryInterval) => {
    const next = normalizeMemoryMonitorSettings({ intervalMs });
    saveMemoryMonitorSettings(next);
    setSettings(next);
  };
  const openTaskManagerWindow = () => {
    setTaskManagerError("");
    void openTaskManager().catch(() => setTaskManagerError(t.openTaskManagerFailed));
  };
  const usedPercent = snapshot ? Math.min(100, Math.max(0, Math.round(snapshot.usedPercent))) : 0;

  return (
    <>
      <SettingsGroup title={t.usageTitle} footer={t.readOnlyNote}>
        <SettingsRow
          title={t.used}
          description={snapshot ? t.totalHint(formatMemoryBytes(snapshot.totalBytes)) : undefined}
          control={snapshot ? <span className="memory-monitor__value">{t.usedValue(formatMemoryBytes(snapshot.usedBytes), usedPercent)}</span> : undefined}
        >
          <div className="memory-monitor__meter" role="progressbar" aria-label={t.usageLabel} aria-valuemin={0} aria-valuemax={100} aria-valuenow={usedPercent}>
            <span className="memory-monitor__fill" style={{ width: `${usedPercent}%` }} />
          </div>
        </SettingsRow>
        <SettingsRow
          title={t.available}
          control={snapshot ? <span className="memory-monitor__value">{formatMemoryBytes(snapshot.availableBytes)}</span> : undefined}
        />
        {!snapshot && !error && <SettingsRow title={t.loading} />}
        {error && <SettingsRow title={t.unavailable} description={t.unavailableHint} />}
        <SettingsRow
          title={t.interval}
          description={t.intervalDescription(settings.intervalMs / 1000)}
          control={
            <SettingsSelect
              ariaLabel={t.interval}
              value={String(settings.intervalMs) as `${MemoryInterval}`}
              options={MEMORY_INTERVALS.map((interval) => ({ value: String(interval) as `${MemoryInterval}`, label: t.seconds(interval / 1000) }))}
              onChange={(value) => changeInterval(Number(value) as MemoryInterval)}
            />
          }
        />
        <SettingsRow
          title={t.refresh}
          control={<SettingsLinkButton disabled={loading} onClick={() => void refresh()}>{loading ? t.refreshing : t.refresh}</SettingsLinkButton>}
        />
      </SettingsGroup>

      <SettingsGroup title={t.processesTitle} footer={t.processesHint}>
        {snapshot && snapshot.processes.length > 0 ? snapshot.processes.map((process) => (
          <SettingsRow
            key={process.name}
            title={process.name}
            control={<span className="memory-monitor__value">{`${formatMemoryBytes(process.workingSetBytes)} · ${percentOf(snapshot, process.workingSetBytes)}`}</span>}
          />
        )) : (
          <SettingsRow title={t.noProcesses} />
        )}
        <SettingsRow
          title={t.openTaskManager}
          description={t.openTaskManagerHint}
          control={<SettingsLinkButton onClick={openTaskManagerWindow}>{t.openTaskManager}</SettingsLinkButton>}
        />
        {taskManagerError && <p className="memory-monitor__error" role="alert">{taskManagerError}</p>}
      </SettingsGroup>
    </>
  );
}
