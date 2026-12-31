import { useId, useState } from "react";
import { SettingsGroup } from "../../components/settings/SettingsGroup";
import { SettingsLinkButton } from "../../components/settings/SettingsLinkButton";
import { SettingsRow } from "../../components/settings/SettingsRow";
import { SettingsSelect } from "../../components/settings/SettingsSelect";
import { SettingsSwitch } from "../../components/settings/SettingsSwitch";
import { SettingsToggleRow } from "../../components/settings/SettingsToggleRow";
import { useTranslation } from "../../i18n";
import { openTaskManager } from "./api";
import { SystemMetrics } from "./SystemMetrics";
import {
  loadMemoryMonitorSettings,
  MEMORY_INTERVALS,
  MONITOR_FEATURES,
  normalizeMemoryMonitorSettings,
  saveMemoryMonitorSettings,
  type MemoryInterval,
  type MemoryMonitorSettings as MonitorSettings,
  type MonitorFeature,
  SLOT_METRICS,
  type SlotMetric,
} from "./storage";
import { useSystemSnapshot } from "./useSystemSnapshot";
import "./MemoryMonitorSettings.css";

function FeatureRow({ title, collect, show, onCollect, onShow }: {
  title: string;
  collect: boolean;
  show: boolean;
  onCollect: (checked: boolean) => void;
  onShow: (checked: boolean) => void;
}) {
  const t = useTranslation().memoryMonitor;
  const collectId = useId();
  const showId = useId();
  return (
    <SettingsRow
      title={title}
      control={
        <div className="memory-monitor__switches">
          <span className="memory-monitor__toggle">
            <label htmlFor={collectId}>{t.collect}</label>
            <SettingsSwitch id={collectId} size="small" checked={collect} onChange={onCollect} />
          </span>
          <span className={`memory-monitor__toggle${collect ? "" : " memory-monitor__toggle--off"}`}>
            <label htmlFor={showId}>{t.show}</label>
            <SettingsSwitch id={showId} size="small" checked={show} disabled={!collect} onChange={onShow} />
          </span>
        </div>
      }
    />
  );
}

/**
 * Read-only System Monitor page: per-item collect / show switches, the high-memory alert and the
 * metrics collected from Windows. Nothing frees memory, and reads only happen while the page is open.
 */
export function MemoryMonitorSettings() {
  const t = useTranslation().memoryMonitor;
  const [settings, setSettings] = useState<MonitorSettings>(loadMemoryMonitorSettings);
  const [taskManagerError, setTaskManagerError] = useState("");
  const { snapshot, error, loading, refresh } = useSystemSnapshot(settings);

  const apply = (next: MonitorSettings) => {
    const normalized = normalizeMemoryMonitorSettings(next);
    saveMemoryMonitorSettings(normalized);
    setSettings(normalized);
  };
  const changeInterval = (intervalMs: MemoryInterval) => apply({ ...settings, intervalMs });
  const changeCollect = (feature: MonitorFeature, value: boolean) =>
    apply({ ...settings, collect: { ...settings.collect, [feature]: value } });
  const changeShow = (feature: MonitorFeature, value: boolean) =>
    apply({ ...settings, show: { ...settings.show, [feature]: value } });
  const openTaskManagerWindow = () => {
    setTaskManagerError("");
    void openTaskManager().catch(() => setTaskManagerError(t.openTaskManagerFailed));
  };
  const labels: Record<MonitorFeature, string> = {
    cpu: t.featureCpu,
    memory: t.featureMemory,
    network: t.featureNetwork,
    disk: t.featureDisk,
    processes: t.featureProcesses,
  };

  return (
    <>
      <SettingsGroup title={t.featuresTitle} footer={t.featuresHint}>
        {MONITOR_FEATURES.map((feature) => (
          <FeatureRow
            key={feature}
            title={labels[feature]}
            collect={settings.collect[feature]}
            show={settings.show[feature]}
            onCollect={(value) => changeCollect(feature, value)}
            onShow={(value) => changeShow(feature, value)}
          />
        ))}
      </SettingsGroup>

      <SettingsGroup title={t.slotsTitle} footer={t.slotsHint}>
        {(["memory", "cpu"] as const).map((slot) => {
          const title = slot === "memory" ? t.slotMemory : t.slotCpu;
          return (
            <SettingsRow
              key={slot}
              title={title}
              control={
                <SettingsSelect
                  ariaLabel={title}
                  value={settings.slotMetrics[slot]}
                  options={SLOT_METRICS.map((metric) => ({ value: metric, label: labels[metric] }))}
                  onChange={(value) => apply({
                    ...settings,
                    slotMetrics: { ...settings.slotMetrics, [slot]: value as SlotMetric },
                  })}
                />
              }
            />
          );
        })}
      </SettingsGroup>

      <SettingsGroup title={t.alertTitle}>
        <SettingsToggleRow
          title={t.alertToggle}
          description={settings.collect.memory ? t.alertHint : t.alertDisabledHint}
          checked={settings.alertEnabled}
          disabled={!settings.collect.memory}
          onChange={(alertEnabled) => apply({ ...settings, alertEnabled })}
        />
      </SettingsGroup>

      <SettingsGroup title={t.dataTitle} footer={t.readOnlyNote}>
        {error && <SettingsRow title={t.unavailable} description={t.unavailableHint} />}
        {!snapshot && !error && <SettingsRow title={t.loading} />}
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
        <SettingsRow
          title={t.openTaskManager}
          description={t.openTaskManagerHint}
          control={<SettingsLinkButton onClick={openTaskManagerWindow}>{t.openTaskManager}</SettingsLinkButton>}
        />
        {taskManagerError && <p className="memory-monitor__error" role="alert">{taskManagerError}</p>}
      </SettingsGroup>

      <SystemMetrics settings={settings} snapshot={snapshot} />
    </>
  );
}
