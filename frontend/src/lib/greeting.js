/**
 * Return the base time-of-day phrase for a local hour (0-23) or Date.
 */
export function getGreetingPhrase(hourOrDate = new Date()) {
  const hour =
    hourOrDate instanceof Date ? hourOrDate.getHours() : Number(hourOrDate);

  if (!Number.isFinite(hour)) {
    return "Good day";
  }

  const normalized = ((Math.floor(hour) % 24) + 24) % 24;

  if (normalized >= 5 && normalized < 12) {
    return "Good morning";
  }
  if (normalized >= 12 && normalized < 17) {
    return "Good afternoon";
  }
  if (normalized >= 17 && normalized < 21) {
    return "Good evening";
  }
  return "Good night";
}

/**
 * Build a personalized greeting containing the time-of-day band and user name.
 */
export function getGreeting(hourOrDate = new Date(), userName = "Anbu") {
  const phrase = getGreetingPhrase(hourOrDate);
  const cleanName =
    typeof userName === "string" && userName.trim() ? userName.trim() : "Anbu";
  return `${phrase}, ${cleanName}!`;
}
