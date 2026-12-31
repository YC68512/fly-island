import { SettingsGroup } from "../../components/settings/SettingsGroup";
import { SettingsRow } from "../../components/settings/SettingsRow";
import { useTranslation } from "../../i18n";
import type { SystemSnapshot } from "./api";
import { formatMemoryBytes, formatRate, memoryShare, usedPercentOf } from "./format";
import type { MemoryMonitorSettings, MonitorFeature } from "./storage";

/** The settings page's metric groups, drawn only for items whose collection and display are on. */
export function SystemMetrics({ settings, snapshot }: {
  settings: MemoryMonitorSettings;
  snapshot: SystemSnapshot | null;
}) {
  const t = useTranslation().memoryMonitor;
  const show = (feature: MonitorFeature) => settings.collect[feature] && settings.show[feature];
  const memory = snapshot?.memory ?? null;
  const cpuPercent = snapshot?.cpuPercent ?? null;
  const cpuRounded = cpuPercent === null ? null : Math.min(100, Math.max(0, Math.round(cpuPercent)));
  const memoryPercent = memory ? Math.min(100, Math.max(0, Math.round(memory.usedPercent))) : null;
  const anyShown = (["cpu", "memory", "network", "disk", "processes"] as const).some(show);

  return (
    <>
      {show("cpu") && (
        <SettingsGroup title={t.cpuTitle}>
          <SettingsRow
            title={t.cpuUsageLabel}
            control={<span className="memory-monitor__value">{cpuRounded === null ? t.notAvailable : `${cpuRounded}%`}</span>}
          >
            <div className="memory-monitor__meter" role="progressbar" aria-label={t.cpuUsageLabel} aria-valuemin={0} aria-valuemax={100} aria-valuenow={cpuRounded ?? 0}>
              <span className="memory-monitor__fill" style={{ width: `${cpuRounded ?? 0}%` }} />
            </div>
          </SettingsRow>
        </SettingsGroup>
      )}

      {show("memory") && (
        <SettingsGroup title={t.usageTitle}>
          <SettingsRow
            title={t.used}
            description={memory ? t.totalHint(formatMemoryBytes(memory.totalBytes)) : undefined}
            control={<span className="memory-monitor__value">{memory ? t.usedValue(formatMemoryBytes(memory.usedBytes), memoryPercent ?? 0) : t.notAvailable}</span>}
          >
            <div className="memory-monitor__meter" role="progressbar" aria-label={t.usageLabel} aria-valuemin={0} aria-valuemax={100} aria-valuenow={memoryPercent ?? 0}>
              <span className="memory-monitor__fill" style={{ width: `${memoryPercent ?? 0}%` }} />
            </div>
          </SettingsRow>
          <SettingsRow
            title={t.available}
            control={<span className="memory-monitor__value">{memory ? formatMemoryBytes(memory.availableBytes) : t.notAvailable}</span>}
          />
        </SettingsGroup>
      )}

      {show("network") && (
        <SettingsGroup title={t.networkTitle}>
          <SettingsRow title={t.download} control={<span className="memory-monitor__value">{formatRate(snapshot?.network?.downloadBytesPerSec ?? null)}</span>} />
          <SettingsRow title={t.upload} control={<span className="memory-monitor__value">{formatRate(snapshot?.network?.uploadBytesPerSec ?? null)}</span>} />
        </SettingsGroup>
      )}

      {show("disk") && (
        <SettingsGroup title={t.disksTitle}>
          {snapshot?.disks && snapshot.disks.length > 0 ? snapshot.disks.map((disk) => (
            <SettingsRow
              key={disk.name}
              title={disk.name}
              control={<span className="memory-monitor__value">{t.diskUsage(formatMemoryBytes(disk.freeBytes), formatMemoryBytes(disk.totalBytes), usedPercentOf(disk.totalBytes, disk.freeBytes))}</span>}
            />
          )) : <SettingsRow title={snapshot ? t.noDisks : t.notAvailable} />}
        </SettingsGroup>
      )}

      {show("processes") && (
        <SettingsGroup title={t.processesTitle} footer={t.processesHint}>
          {snapshot?.processes && snapshot.processes.length > 0 ? snapshot.processes.map((process) => (
            <SettingsRow
              key={process.name}
              title={process.name}
              control={<span className="memory-monitor__value">{memory
                ? `${formatMemoryBytes(process.workingSetBytes)} · ${memoryShare(process.workingSetBytes, memory.totalBytes)}`
                : formatMemoryBytes(process.workingSetBytes)}</span>}
            />
          )) : <SettingsRow title={t.noProcesses} />}
        </SettingsGroup>
      )}

      {!anyShown && (
        <SettingsGroup title={t.dataTitle}>
          <SettingsRow title={t.noVisibleMetrics} />
        </SettingsGroup>
      )}
    </>
  );
}
