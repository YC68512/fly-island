import { CollapsedMonitorButton, type CollapsedMonitorButtonProps } from "./CollapsedMonitorButton";
import "./CollapsedMemoryButton.css";

/**
 * The collapsed island's second monitor slot. Its default content is CPU usage; the System
 * Monitor page can point the slot at CPU, memory or network instead.
 */
export function CollapsedCpuButton({ metric = "cpu", ...props }: CollapsedMonitorButtonProps) {
  return <CollapsedMonitorButton slot="cpu" metric={metric} {...props} />;
}
