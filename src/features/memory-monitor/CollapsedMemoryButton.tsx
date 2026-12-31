import type { PointerEventHandler } from "react";
import { MemoryStick } from "lucide-react";
import { useTranslation } from "../../i18n";
import { useIslandMemory } from "./useIslandMemory";
import "./CollapsedMemoryButton.css";

type DragHandlers = {
  onPointerDown: PointerEventHandler<HTMLButtonElement>;
  onPointerMove: PointerEventHandler<HTMLButtonElement>;
  onPointerUp: PointerEventHandler<HTMLButtonElement>;
  onPointerCancel: PointerEventHandler<HTMLButtonElement>;
};

/**
 * The collapsed island's memory readout: the used percentage with a memory icon. Pressing it
 * opens the memory monitor page; dragging it moves the window like the other status slots.
 */
export function CollapsedMemoryButton({ active, drag, wasDragged, onOpen }: {
  active: boolean;
  drag?: DragHandlers;
  wasDragged?: () => boolean;
  onOpen: () => void;
}) {
  const t = useTranslation();
  const snapshot = useIslandMemory(active);
  const percent = snapshot ? Math.min(100, Math.max(0, Math.round(snapshot.usedPercent))) : null;
  const label = percent === null ? t.memoryMonitor.loading : t.memoryMonitor.slotLabel(percent);
  return (
    <button className="island__memory-button" type="button"
      aria-label={label}
      data-tip={t.settings.plugins.market.items.memory.name}
      {...drag}
      onClick={(event) => {
        event.stopPropagation();
        if (event.detail !== 0 && wasDragged?.()) return;
        onOpen();
      }}>
      <MemoryStick size={13} strokeWidth={1.6} absoluteStrokeWidth aria-hidden="true" />
      <span className="island__memory-value">{percent === null ? "…" : `${percent}%`}</span>
    </button>
  );
}
