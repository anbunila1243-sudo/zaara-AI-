export function formatShortTime(value) {
  if (value === undefined || value === null || value === "") {
    return "";
  }

  if (typeof value === "number" || value instanceof Date) {
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) {
      return "";
    }
    const hours24 = date.getHours();
    const minutes = String(date.getMinutes()).padStart(2, "0");
    const meridiem = hours24 >= 12 ? "PM" : "AM";
    const hours12 = hours24 % 12 || 12;
    return `${hours12}:${minutes} ${meridiem}`;
  }

  const trimmed = String(value).trim();
  const match = trimmed.match(
    /^(\d{1,2}):(\d{2})(?::\d{2})?\s*(am|pm|a\.m\.|p\.m\.)?$/i
  );
  if (match) {
    const hourNum = Number(match[1]);
    const minutes = match[2];
    const rawMeridiem = match[3]?.replace(/\./g, "").toUpperCase();
    const meridiem =
      rawMeridiem === "AM" || rawMeridiem === "PM"
        ? rawMeridiem
        : hourNum >= 12
          ? "PM"
          : "AM";
    const hours12 = hourNum % 12 || 12;
    return `${hours12}:${minutes} ${meridiem}`;
  }

  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return formatShortTime(parsed);
  }
  return trimmed;
}

export function formatFullDateTime(value) {
  if (value === undefined || value === null || value === "") {
    return "";
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return String(value);
  }
  return date.toLocaleString();
}
