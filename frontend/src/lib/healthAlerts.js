/**
 * Compute read-only system health alerts from psutil snapshot and recent CPU samples.
 */
export function computeHealthAlerts(systemData, cpuHistory = []) {
  if (!systemData || typeof systemData !== "object") {
    return [];
  }

  const alerts = [];
  const { ram_percent: ram, disk_percent: disk, battery } = systemData;

  if (
    battery &&
    typeof battery.percent === "number" &&
    battery.percent < 20 &&
    !battery.charging
  ) {
    alerts.push({
      id: "battery-low",
      severity: "warn",
      message: `Battery is low (${battery.percent}%) and not charging.`,
    });
  }

  if (typeof ram === "number" && ram > 90) {
    alerts.push({
      id: "ram-high",
      severity: "critical",
      message: `Memory usage is high (${ram}%).`,
    });
  }

  if (typeof disk === "number" && disk > 90) {
    alerts.push({
      id: "disk-high",
      severity: "critical",
      message: `Disk usage is high (${disk}%).`,
    });
  }

  const recentThree = Array.isArray(cpuHistory) ? cpuHistory.slice(-3) : [];
  if (
    recentThree.length === 3 &&
    recentThree.every((val) => typeof val === "number" && val > 90)
  ) {
    alerts.push({
      id: "cpu-sustained",
      severity: "warn",
      message: "CPU usage exceeded 90% for the last 3 samples.",
    });
  }

  return alerts;
}
