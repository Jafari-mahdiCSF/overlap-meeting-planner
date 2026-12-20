export type HourStatus = "working" | "shoulder" | "night";

export interface WorkingHours {
  start: number;
  end: number;
}

export interface Teammate {
  id: string;
  name: string;
  city: string;
  timeZone: string;
  hours: WorkingHours;
  color: number;
}

export interface Selection {
  date: string;
  start: number;
  duration: number;
}

export interface WindowScore {
  working: number;
  shoulder: number;
  night: number;
  statuses: Record<string, HourStatus>;
}

export interface MeetingWindow extends WindowScore {
  date: string;
  start: number;
  duration: number;
}

export interface ZonedParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

export const DEFAULT_HOURS: WorkingHours = { start: 9 * 60, end: 18 * 60 };
export const DAY_MINUTES = 24 * 60;

export const SEED_TEAM: Teammate[] = [
  { id: "mahdi", name: "Mahdi", city: "Almaty", timeZone: "Asia/Almaty", hours: { ...DEFAULT_HOURS }, color: 0 },
  { id: "sara", name: "Sara", city: "London", timeZone: "Europe/London", hours: { ...DEFAULT_HOURS }, color: 1 },
  { id: "daniel", name: "Daniel", city: "New York", timeZone: "America/New_York", hours: { ...DEFAULT_HOURS }, color: 2 },
  { id: "aiko", name: "Aiko", city: "Tokyo", timeZone: "Asia/Tokyo", hours: { ...DEFAULT_HOURS }, color: 3 },
  { id: "lucas", name: "Lucas", city: "Berlin", timeZone: "Europe/Berlin", hours: { ...DEFAULT_HOURS }, color: 4 },
];

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function formatter(timeZone: string, options: Intl.DateTimeFormatOptions = {}) {
  const key = `${timeZone}:${JSON.stringify(options)}`;
  const cached = formatterCache.get(key);
  if (cached) return cached;
  const created = new Intl.DateTimeFormat("en-GB", { timeZone, ...options });
  formatterCache.set(key, created);
  return created;
}

export function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone }).format();
    return true;
  } catch {
    return false;
  }
}

export function getTimeZones(): string[] {
  try {
    return Intl.supportedValuesOf("timeZone");
  } catch {
    return ["UTC", ...SEED_TEAM.map((person) => person.timeZone)];
  }
}

export function getZonedParts(date: Date, timeZone: string): ZonedParts {
  const parts = formatter(timeZone, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const values: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== "literal") values[part.type] = Number(part.value);
  }
  return {
    year: values["year"] ?? 1970,
    month: values["month"] ?? 1,
    day: values["day"] ?? 1,
    hour: values["hour"] ?? 0,
    minute: values["minute"] ?? 0,
    second: values["second"] ?? 0,
  };
}

export function getDateKey(date: Date, timeZone: string): string {
  const part = getZonedParts(date, timeZone);
  return `${part.year}-${String(part.month).padStart(2, "0")}-${String(part.day).padStart(2, "0")}`;
}

export function addDays(dateKey: string, days: number): string {
  const date = new Date(`${dateKey}T12:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function getOffsetMinutes(date: Date, timeZone: string): number {
  const part = getZonedParts(date, timeZone);
  const asUtc = Date.UTC(part.year, part.month - 1, part.day, part.hour, part.minute, part.second);
  const instantWithoutMilliseconds = Math.floor(date.getTime() / 1000) * 1000;
  return Math.round((asUtc - instantWithoutMilliseconds) / 60_000);
}

export function formatOffset(offset: number): string {
  if (offset === 0) return "UTC±0";
  const sign = offset > 0 ? "+" : "−";
  const absolute = Math.abs(offset);
  const hours = Math.floor(absolute / 60);
  const minutes = absolute % 60;
  return `UTC${sign}${hours}${minutes ? `:${String(minutes).padStart(2, "0")}` : ""}`;
}

export function getZoneOffsetLabel(timeZone: string, date = new Date()): string {
  return formatOffset(getOffsetMinutes(date, timeZone));
}

/** Convert a wall-clock date and minute in any IANA zone to an absolute instant. */
export function zonedDateTimeToDate(dateKey: string, minutes: number, timeZone: string): Date {
  const [year = 1970, month = 1, day = 1] = dateKey.split("-").map(Number);
  const target = Date.UTC(year, month - 1, day, 0, minutes, 0);
  let guess = target;
  for (let iteration = 0; iteration < 4; iteration += 1) {
    const part = getZonedParts(new Date(guess), timeZone);
    const represented = Date.UTC(part.year, part.month - 1, part.day, part.hour, part.minute, 0);
    const correction = target - represented;
    if (correction === 0) break;
    guess += correction;
  }
  return new Date(guess);
}

function inCircularRange(value: number, start: number, end: number): boolean {
  const normalize = (minutes: number) => ((minutes % DAY_MINUTES) + DAY_MINUTES) % DAY_MINUTES;
  const normalizedValue = normalize(value);
  const normalizedStart = normalize(start);
  const normalizedEnd = normalize(end);
  if (normalizedStart <= normalizedEnd) {
    return normalizedValue >= normalizedStart && normalizedValue < normalizedEnd;
  }
  return normalizedValue >= normalizedStart || normalizedValue < normalizedEnd;
}

export function getHourStatus(date: Date, teammate: Teammate): HourStatus {
  const part = getZonedParts(date, teammate.timeZone);
  const minute = part.hour * 60 + part.minute;
  const { start, end } = teammate.hours;
  if (inCircularRange(minute, start, end)) return "working";
  if (inCircularRange(minute, start - 60, start) || inCircularRange(minute, end, end + 60)) {
    return "shoulder";
  }
  return "night";
}

export function getSelectionInstants(selection: Selection, referenceZone: string) {
  const start = zonedDateTimeToDate(selection.date, selection.start, referenceZone);
  const end = new Date(start.getTime() + selection.duration * 60_000);
  return { start, end };
}

/** A person counts as working only when the whole meeting stays in that status. */
export function scoreWindow(
  teammates: Teammate[],
  date: string,
  start: number,
  duration: number,
  referenceZone: string,
): WindowScore {
  const { start: instant } = getSelectionInstants({ date, start, duration }, referenceZone);
  const statuses: Record<string, HourStatus> = {};
  for (const person of teammates) {
    const slices: HourStatus[] = [];
    for (let elapsed = 0; elapsed < duration; elapsed += 30) {
      const sliceDuration = Math.min(30, duration - elapsed);
      const sample = new Date(instant.getTime() + (elapsed + sliceDuration / 2) * 60_000);
      slices.push(getHourStatus(sample, person));
    }
    statuses[person.id] = slices.every((status) => status === "working")
      ? "working"
      : slices.every((status) => status !== "night")
        ? "shoulder"
        : "night";
  }
  return {
    working: Object.values(statuses).filter((status) => status === "working").length,
    shoulder: Object.values(statuses).filter((status) => status === "shoulder").length,
    night: Object.values(statuses).filter((status) => status === "night").length,
    statuses,
  };
}

export function findBestWindow(
  teammates: Teammate[],
  date: string,
  duration: number,
  referenceZone: string,
): MeetingWindow | null {
  if (!teammates.length || duration <= 0 || duration > DAY_MINUTES) return null;
  let best: MeetingWindow | null = null;
  for (let start = 0; start <= DAY_MINUTES - duration; start += 30) {
    const candidate = { date, start, duration, ...scoreWindow(teammates, date, start, duration, referenceZone) };
    if (
      !best ||
      candidate.working > best.working ||
      (candidate.working === best.working && candidate.shoulder < best.shoulder)
    ) {
      best = candidate;
    }
  }
  return best;
}

export function getHourlyOverlap(teammates: Teammate[], date: string, referenceZone: string): number[] {
  return Array.from({ length: 24 }, (_, hour) => {
    const instant = zonedDateTimeToDate(date, hour * 60 + 30, referenceZone);
    return teammates.filter((person) => getHourStatus(instant, person) === "working").length;
  });
}

export function getSuggestions(
  teammates: Teammate[],
  duration: number,
  referenceZone: string,
  now = new Date(),
): MeetingWindow[] {
  if (!teammates.length) return [];
  const weekdays: string[] = [];
  let cursor = getDateKey(now, referenceZone);
  while (weekdays.length < 5) {
    const weekday = new Date(`${cursor}T12:00:00Z`).getUTCDay();
    if (weekday !== 0 && weekday !== 6) weekdays.push(cursor);
    cursor = addDays(cursor, 1);
  }
  const candidates: MeetingWindow[] = [];
  for (const date of weekdays) {
    for (let start = 0; start <= DAY_MINUTES - duration; start += 30) {
      const instant = zonedDateTimeToDate(date, start, referenceZone);
      if (instant.getTime() + duration * 60_000 <= now.getTime()) continue;
      candidates.push({ date, start, duration, ...scoreWindow(teammates, date, start, duration, referenceZone) });
    }
  }
  return candidates
    .sort((a, b) => {
      const aTime = zonedDateTimeToDate(a.date, a.start, referenceZone).getTime();
      const bTime = zonedDateTimeToDate(b.date, b.start, referenceZone).getTime();
      return b.working - a.working || a.shoulder - b.shoulder || aTime - bTime;
    })
    .slice(0, 3);
}

export function formatMinutes(minutes: number): string {
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

export function parseTime(value: string): number {
  const [hour = 0, minute = 0] = value.split(":").map(Number);
  return hour * 60 + minute;
}

export function formatTime(date: Date, timeZone: string): string {
  return formatter(timeZone, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(date);
}

export function formatClock(date: Date, timeZone: string): string {
  return formatter(timeZone, {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).format(date);
}

export function formatLocalDate(date: Date, timeZone: string, long = false): string {
  return formatter(timeZone, long
    ? { weekday: "long", month: "long", day: "numeric", year: "numeric" }
    : { weekday: "short", month: "short", day: "numeric" },
  ).format(date);
}

export function getTimeZoneShortName(date: Date, timeZone: string): string {
  if (timeZone === "UTC") return "UTC";
  const part = formatter(timeZone, { timeZoneName: "short" })
    .formatToParts(date)
    .find((item) => item.type === "timeZoneName");
  return part?.value ?? timeZone;
}

export function formatWindowRange(window: Selection, referenceZone: string): string {
  const { start, end } = getSelectionInstants(window, referenceZone);
  return `${formatTime(start, referenceZone)}–${formatTime(end, referenceZone)}`;
}

export function getFairnessVerdict(score: WindowScore, total: number): string {
  if (!total) return "No teammates yet";
  if (score.working === total) return "Everyone in working hours";
  const outside = total - score.working;
  return `${outside} ${outside === 1 ? "person" : "people"} outside hours`;
}

export function buildInviteText(
  teammates: Teammate[],
  selection: Selection,
  referenceZone: string,
): string {
  const { start, end } = getSelectionInstants(selection, referenceZone);
  const lines = [
    "Team meeting — planned with Overlap",
    `${formatLocalDate(start, referenceZone, true)} · ${formatWindowRange(selection, referenceZone)} ${getTimeZoneShortName(start, referenceZone)}`,
    `Duration: ${selection.duration} minutes`,
    "",
    "Your local time:",
  ];
  for (const person of teammates) {
    const dateLabel = getDateKey(start, person.timeZone) !== getDateKey(end, person.timeZone)
      ? `${formatLocalDate(start, person.timeZone)} → ${formatLocalDate(end, person.timeZone)}`
      : formatLocalDate(start, person.timeZone);
    lines.push(
      `${person.name} — ${person.city}`,
      `${dateLabel} · ${formatTime(start, person.timeZone)}–${formatTime(end, person.timeZone)} (${getZoneOffsetLabel(person.timeZone, start)})`,
      "",
    );
  }
  return lines.join("\n").trim();
}

function escapeIcs(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
}

function formatIcsUtc(date: Date): string {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

export function buildIcs(
  teammates: Teammate[],
  selection: Selection,
  referenceZone: string,
  now = new Date(),
): string {
  const { start, end } = getSelectionInstants(selection, referenceZone);
  const description = buildInviteText(teammates, selection, referenceZone);
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Overlap//Time Zone Meeting Planner//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:overlap-${start.getTime()}-${end.getTime()}@overlap.local`,
    `DTSTAMP:${formatIcsUtc(now)}`,
    `DTSTART:${formatIcsUtc(start)}`,
    `DTEND:${formatIcsUtc(end)}`,
    "SUMMARY:Team meeting — Overlap",
    `DESCRIPTION:${escapeIcs(description)}`,
    "STATUS:CONFIRMED",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

function normalizeTeam(value: unknown): Teammate[] {
  const rows = Array.isArray(value)
    ? value
    : typeof value === "object" && value !== null && "team" in value
      ? (value as { team: unknown }).team
      : null;
  if (!Array.isArray(rows)) throw new Error("Invalid team data");
  return rows.map((row, index) => {
    if (typeof row !== "object" || row === null) throw new Error("Invalid teammate");
    const item = row as Record<string, unknown>;
    const hours = item["hours"] as Record<string, unknown> | undefined;
    const name = typeof item["name"] === "string" ? item["name"].trim() : "";
    const timeZone = typeof item["timeZone"] === "string" ? item["timeZone"] : "";
    const start = hours?.["start"];
    const end = hours?.["end"];
    if (
      !name || !isValidTimeZone(timeZone) || typeof start !== "number" || typeof end !== "number" ||
      !Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end > DAY_MINUTES || start >= end
    ) {
      throw new Error("Invalid teammate details");
    }
    return {
      id: typeof item["id"] === "string" ? item["id"] : `shared-${index}`,
      name: name.slice(0, 60),
      city: typeof item["city"] === "string" && item["city"].trim()
        ? item["city"].trim().slice(0, 60)
        : timeZone.split("/").pop()?.replaceAll("_", " ") ?? timeZone,
      timeZone,
      hours: { start, end },
      color: typeof item["color"] === "number" ? Math.abs(item["color"]) % 6 : index % 6,
    };
  });
}

export function encodeTeam(teammates: Teammate[]): string {
  const payload = { version: 1, team: teammates.map(({ name, city, timeZone, hours, color }) => ({ name, city, timeZone, hours, color })) };
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join("");
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

export function decodeTeam(encoded: string): Teammate[] {
  const base64 = encoded.replaceAll("-", "+").replaceAll("_", "/");
  const binary = atob(base64);
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  return normalizeTeam(JSON.parse(new TextDecoder().decode(bytes)));
}

export function parseStoredTeam(value: string): Teammate[] {
  return normalizeTeam(JSON.parse(value));
}
