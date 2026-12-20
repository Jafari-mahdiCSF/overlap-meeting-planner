import { describe, expect, it } from "vitest";

import {
  buildIcs,
  decodeTeam,
  encodeTeam,
  findBestWindow,
  getHourStatus,
  getOffsetMinutes,
  getSuggestions,
  scoreWindow,
  zonedDateTimeToDate,
  type Teammate,
} from "@/lib/timezone";

function person(id: string, timeZone: string, start = 540, end = 1080): Teammate {
  return { id, name: id, city: id, timeZone, hours: { start, end }, color: 0 };
}

describe("Intl time-zone rules", () => {
  it("classifies working, shoulder, and night hours", () => {
    const london = person("Sara", "Europe/London");
    expect(getHourStatus(zonedDateTimeToDate("2026-06-15", 510, "Europe/London"), london)).toBe("shoulder");
    expect(getHourStatus(zonedDateTimeToDate("2026-06-15", 540, "Europe/London"), london)).toBe("working");
    expect(getHourStatus(zonedDateTimeToDate("2026-06-15", 1080, "Europe/London"), london)).toBe("shoulder");
    expect(getHourStatus(zonedDateTimeToDate("2026-06-15", 1200, "Europe/London"), london)).toBe("night");
  });

  it("uses the correct offset on both sides of daylight-saving changes", () => {
    expect(getOffsetMinutes(new Date("2026-01-15T12:00:00Z"), "America/New_York")).toBe(-300);
    expect(getOffsetMinutes(new Date("2026-07-15T12:00:00Z"), "America/New_York")).toBe(-240);
    expect(zonedDateTimeToDate("2026-03-29", 540, "Europe/London").toISOString()).toBe("2026-03-29T08:00:00.000Z");
  });

  it("scores every teammate against the same absolute instant", () => {
    const team = [person("UTC", "UTC"), person("Tokyo", "Asia/Tokyo")];
    const score = scoreWindow(team, "2026-06-15", 840, 60, "UTC");
    expect(score.working).toBe(1);
    expect(score.statuses["Tokyo"]).toBe("night");
  });

  it("finds the earliest window with the most people working", () => {
    const team = [person("A", "UTC"), person("B", "UTC")];
    const best = findBestWindow(team, "2026-06-15", 60, "UTC");
    expect(best?.start).toBe(540);
    expect(best?.working).toBe(2);
  });

  it("ranks suggestions by working count, shoulders, then earliest", () => {
    const team = [person("A", "UTC"), person("B", "UTC")];
    const suggestions = getSuggestions(team, 60, "UTC", new Date("2026-06-15T00:00:00Z"));
    expect(suggestions[0]).toMatchObject({ date: "2026-06-15", start: 540, working: 2 });
    expect(suggestions).toHaveLength(3);
  });

  it("builds a valid UTC calendar event", () => {
    const ics = buildIcs([person("A", "UTC")], { date: "2026-06-15", start: 840, duration: 60 }, "UTC", new Date("2026-06-01T00:00:00Z"));
    expect(ics).toContain("BEGIN:VCALENDAR\r\nVERSION:2.0");
    expect(ics).toContain("DTSTART:20260615T140000Z");
    expect(ics).toContain("DTEND:20260615T150000Z");
    expect(ics).toContain("END:VCALENDAR");
  });

  it("round-trips Unicode team data through a base64url share payload", () => {
    const team = [{ ...person("Zoë", "Europe/Paris"), name: "Zoë", city: "São Paulo" }];
    expect(decodeTeam(encodeTeam(team))).toMatchObject([{ name: "Zoë", city: "São Paulo", timeZone: "Europe/Paris" }]);
    expect(encodeTeam(team)).not.toMatch(/[+/=]/);
  });
});
