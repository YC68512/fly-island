import { useEffect, useState } from "react";
import { MemoryStick } from "lucide-react";
import { useTranslation } from "../../i18n";
import { MEMORY_ALERT_MS, type MemoryAlert } from "./alert";
import { formatMemoryBytes } from "./format";
import "./MemoryAlertPopup.css";

/**
 * The collapsed island's high-memory line: stays for 10 seconds, waits while the pointer is on it,
 * and disappears on timeout or when the island can no longer show it.
 */
export function MemoryAlertPopup({ alert, onDismiss }: { alert: MemoryAlert; onDismiss: () => void }) {
  const t = useTranslation().memoryMonitor;
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (held) return;
    const timer = window.setTimeout(onDismiss, MEMORY_ALERT_MS);
    return () => window.clearTimeout(timer);
  }, [held, onDismiss, alert.usedPercent]);
  return (
    <span className="memory-alert" role="status"
      data-tip={t.alertLabel(formatMemoryBytes(alert.usedBytes), formatMemoryBytes(alert.totalBytes), alert.usedPercent)}
      onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)}>
      <MemoryStick className="memory-alert__icon" size={16} strokeWidth={2} aria-hidden="true" />
      <span className="memory-alert__text">{t.alertText(alert.usedPercent)}</span>
    </span>
  );
}
