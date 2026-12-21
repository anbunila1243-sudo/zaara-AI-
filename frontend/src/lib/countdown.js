const MS_PER_DAY = 86_400_000;

function parseLocalDateOnly(dateValue) {
  if (typeof dateValue === "string") {
    const match = dateValue.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (match) {
      const year = Number(match[1]);
      const month = Number(match[2]) - 1;
      const day = Number(match[3]);
      const parsed = new Date(year, month, day);
      if (
        parsed.getFullYear() === year &&
        parsed.getMonth() === month &&
        parsed.getDate() === day
      ) {
        return parsed;
      }
      return null;
    }
  }
  if (dateValue instanceof Date && !Number.isNaN(dateValue.getTime())) {
    return new Date(
      dateValue.getFullYear(),
      dateValue.getMonth(),
      dateValue.getDate(),
    );
  }
  return null;
}

/**
 * Compute countdown status ("N days left", "1 day left", "Today", "Passed", or "—").
 */
export function getCountdownStatus(targetDateStr, now = new Date()) {
  const target = parseLocalDateOnly(targetDateStr);
  const today = parseLocalDateOnly(now);

  if (!target || !today) {
    return { status: "invalid", days: null, label: "—" };
  }

  const diffDays = Math.round((target.getTime() - today.getTime()) / MS_PER_DAY);
  if (diffDays === 0) {
    return { status: "today", days: 0, label: "Today" };
  }
  if (diffDays < 0) {
    return { status: "passed", days: diffDays, label: "Passed" };
  }
  const unit = diffDays === 1 ? "day" : "days";
  return { status: "future", days: diffDays, label: `${diffDays} ${unit} left` };
}
