import type { PointerEventHandler } from "react";
import { Cpu } from "lucide-react";
import { useTranslation } from "../../i18n";
import { useMonitorSummary } from "./useMonitorSummary";
import "./CollapsedMemoryButton.css";

type DragHandlers = {
  onPointerDown: PointerEventHandler<HTMLButtonElement>;
  onPointerMove: PointerEventHandler<HTMLButtonElement>;
  onPointerUp: PointerEventHandler<HTMLButtonElement>;
  onPointerCancel: PointerEventHandler<HTMLButtonElement>;
};

/**
 * The collapsed island's CPU readout: total usage with a processor icon. Pressing it opens the
 * System Monitor page; dragging it moves the window like the other status slots.
 */
export function CollapsedCpuButton({ active, drag, wasDragged, onOpen }: {
  active: boolean;
  drag?: DragHandlers;
  wasDragged?: () => boolean;
  onOpen: () => void;
}) {
  const t = useTranslation();
  const summary = useMonitorSummary(active, { cpu: true, memory: false });
  const cpu = summary?.cpuPercent ?? null;
  const percent = cpu === null ? null : Math.round(cpu);
  const label = percent === null ? t.memoryMonitor.loading : t.memoryMonitor.cpuSlotLabel(percent);
  return (
    <button className="island__cpu-button" type="button"
      aria-label={label}
      data-tip={t.settings.plugins.market.items.memory.name}
      {...drag}
      onClick={(event) => {
        event.stopPropagation();
        if (event.detail !== 0 && wasDragged?.()) return;
        onOpen();
      }}>
      <Cpu size={13} strokeWidth={1.6} absoluteStrokeWidth aria-hidden="true" />
      <span className="island__cpu-value">{percent === null ? "…" : `${percent}%`}</span>
    </button>
  );
}
