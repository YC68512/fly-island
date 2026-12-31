import { CollapsedMonitorButton, type CollapsedMonitorButtonProps } from "./CollapsedMonitorButton";
import "./CollapsedMemoryButton.css";

/**
 * The collapsed island's first monitor slot. Its default content is memory usage; the System
 * Monitor page can point the slot at CPU, memory or network instead.
 */
export function CollapsedMemoryButton({ metric = "memory", ...props }: CollapsedMonitorButtonProps) {
  return <CollapsedMonitorButton slot="memory" metric={metric} {...props} />;
}
