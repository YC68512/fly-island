import type { PointerEventHandler } from "react";
import { ArrowUpDown, Cpu, MemoryStick } from "lucide-react";
import { useTranslation } from "../../i18n";
import { isMemoryHigh } from "./alert";
import { formatRate } from "./format";
import type { MonitorSlotId, SlotMetric } from "./storage";
import { useMonitorSummary } from "./useMonitorSummary";
import "./CollapsedMemoryButton.css";

export type CollapsedMonitorDragHandlers = {
  onPointerDown: PointerEventHandler<HTMLButtonElement>;
  onPointerMove: PointerEventHandler<HTMLButtonElement>;
  onPointerUp: PointerEventHandler<HTMLButtonElement>;
  onPointerCancel: PointerEventHandler<HTMLButtonElement>;
};

export type CollapsedMonitorButtonProps = {
  active: boolean;
  metric?: SlotMetric;
  drag?: CollapsedMonitorDragHandlers;
  wasDragged?: () => boolean;
  onOpen: () => void;
};

/**
 * One collapsed island monitor readout. The slot id keeps the layout and CSS class stable;
 * `metric` decides which collected metric the slot shows (CPU, memory or download rate).
 * Pressing it opens the System Monitor page; dragging moves the window like other status slots.
 */
export function CollapsedMonitorButton({ slot, metric, active, drag, wasDragged, onOpen }: CollapsedMonitorButtonProps & {
  slot: MonitorSlotId;
  metric: SlotMetric;
}) {
  const t = useTranslation();
  const summary = useMonitorSummary(active, {
    cpu: metric === "cpu", memory: metric === "memory", network: metric === "network",
  });
  let icon = <MemoryStick size={13} strokeWidth={1.6} absoluteStrokeWidth aria-hidden="true" />;
  let value = "…";
  let label: string = t.memoryMonitor.loading;
  let high = false;
  if (metric === "cpu") {
    icon = <Cpu size={13} strokeWidth={1.6} absoluteStrokeWidth aria-hidden="true" />;
    const percent = summary?.cpuPercent == null ? null : Math.round(summary.cpuPercent);
    if (percent !== null) {
      value = `${percent}%`;
      label = t.memoryMonitor.cpuSlotLabel(percent);
    }
  } else if (metric === "memory") {
    const percent = summary?.memory ? Math.round(summary.memory.usedPercent) : null;
    if (percent !== null) {
      value = `${percent}%`;
      label = t.memoryMonitor.slotLabel(percent);
      high = isMemoryHigh(percent);
    }
  } else {
    icon = <ArrowUpDown size={13} strokeWidth={1.6} absoluteStrokeWidth aria-hidden="true" />;
    if (summary?.network) {
      const rate = summary.network.downloadBytesPerSec;
      value = `↓${formatRate(rate)}`;
      label = t.memoryMonitor.networkSlotLabel(formatRate(rate));
    }
  }
  const slotClass = slot === "memory" ? "island__memory-button" : "island__cpu-button";
  const valueClass = slot === "memory" ? "island__memory-value" : "island__cpu-value";
  return (
    <button className={`${slotClass}${high ? " island__memory-button--high" : ""}`} type="button"
      aria-label={label}
      data-tip={t.settings.plugins.market.items.memory.name}
      {...drag}
      onClick={(event) => {
        event.stopPropagation();
        if (event.detail !== 0 && wasDragged?.()) return;
        onOpen();
      }}>
      {icon}
      <span className={valueClass}>{value}</span>
    </button>
  );
}
