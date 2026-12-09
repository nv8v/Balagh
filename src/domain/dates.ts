/** Reports are filtered by calendar day in the city's own time zone (UTC+1, UTC+0 during Ramadan). */
export const REPORTS_TIME_ZONE = "Africa/Casablanca";

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

function parseDay(day: string): [number, number, number] | null {
  const match = DAY.exec(day);
  if (!match) return null;
  const [year, month, date] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const check = new Date(Date.UTC(year, month - 1, date));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== date) return null;
  return [year, month, date];
}

/** Offset of `timeZone` from UTC, in milliseconds, at the given instant. */
function offsetAt(instant: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(instant));
  const field = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((part) => part.type === type)?.value);
  const wallClock = Date.UTC(field("year"), field("month") - 1, field("day"), field("hour"), field("minute"), field("second"));
  return wallClock - Math.floor(instant / 1000) * 1000;
}

/** The UTC instant (ISO string) at which `day` (YYYY-MM-DD) starts in `timeZone`, or null for an invalid day. */
export function startOfDayUtc(day: string, timeZone = REPORTS_TIME_ZONE): string | null {
  const parsed = parseDay(day);
  if (!parsed) return null;
  const [year, month, date] = parsed;
  const wallMidnight = Date.UTC(year, month - 1, date);
  let instant = wallMidnight - offsetAt(wallMidnight, timeZone);
  // A second pass settles days on which the offset changes.
  const corrected = wallMidnight - offsetAt(instant, timeZone);
  if (corrected !== instant) instant = corrected;
  return new Date(instant).toISOString();
}

export function addDays(day: string, days: number): string | null {
  const parsed = parseDay(day);
  if (!parsed) return null;
  const [year, month, date] = parsed;
  return new Date(Date.UTC(year, month - 1, date + days)).toISOString().slice(0, 10);
}

/**
 * Half-open range [from, to + 1 day) for inclusive calendar-day filters:
 * `gte` is the start of `from`, `lt` the start of the day after `to`.
 */
export function dayRangeUtc(range: { from?: string; to?: string }, timeZone = REPORTS_TIME_ZONE): { gte?: string; lt?: string } {
  const gte = range.from ? startOfDayUtc(range.from, timeZone) : null;
  const nextDay = range.to ? addDays(range.to, 1) : null;
  const lt = nextDay ? startOfDayUtc(nextDay, timeZone) : null;
  return { ...(gte ? { gte } : {}), ...(lt ? { lt } : {}) };
}
