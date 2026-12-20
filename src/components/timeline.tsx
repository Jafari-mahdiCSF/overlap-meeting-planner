import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Clock3, Info, Moon, Sun, Sunset } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useNow } from "@/lib/use-now";
import { useOverlap } from "@/lib/store";
import { cn } from "@/lib/utils";
import {
  addDays,
  findBestWindow,
  formatLocalDate,
  formatMinutes,
  formatTime,
  getDateKey,
  getHourlyOverlap,
  getHourStatus,
  getTimeZoneShortName,
  getZonedParts,
  zonedDateTimeToDate,
  type HourStatus,
} from "@/lib/timezone";

const SLOT_GRID = { gridTemplateColumns: "repeat(48, minmax(24px, 1fr))" };
const HOUR_GRID = { gridTemplateColumns: "repeat(24, minmax(48px, 1fr))" };

const STATUS_STYLES: Record<HourStatus, string> = {
  working: "bg-working/25 text-working-foreground hover:bg-working/40",
  shoulder: "bg-shoulder/15 text-shoulder-foreground hover:bg-shoulder/25",
  night: "bg-night/55 text-night-foreground hover:bg-night/80",
};

function selectionStyle(start: number, duration: number) {
  return { left: `${(start / 1440) * 100}%`, width: `${(duration / 1440) * 100}%` };
}

function statusLabel(status: HourStatus) {
  return status === "working" ? "Working hours" : status === "shoulder" ? "Early / late" : "Night / sleep";
}

export function Timeline() {
  const { state, dispatch } = useOverlap();
  const now = useNow();
  const [detectedZone, setDetectedZone] = useState("UTC");
  const [focusedSlot, setFocusedSlot] = useState(0);
  const [focusedRow, setFocusedRow] = useState(0);
  const [preview, setPreview] = useState<{ slot: number; left: number; top: number } | null>(null);
  const drag = useRef<{ anchor: number; current: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);

  useEffect(() => {
    setDetectedZone(Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC");
  }, []);

  useEffect(() => {
    const release = () => {
      if (drag.current?.moved) {
        suppressClick.current = true;
        window.setTimeout(() => { suppressClick.current = false; }, 0);
      }
      drag.current = null;
    };
    window.addEventListener("pointerup", release);
    return () => window.removeEventListener("pointerup", release);
  }, []);

  const rows = useMemo(() => state.teammates.map((person) => ({
    person,
    cells: Array.from({ length: 48 }, (_, slot) => {
      const instant = zonedDateTimeToDate(state.selectedDate, slot * 30, state.referenceZone);
      return {
        status: getHourStatus(instant, person),
        localHour: getZonedParts(instant, person.timeZone).hour,
      };
    }),
  })), [state.referenceZone, state.selectedDate, state.teammates]);

  const hourlyOverlap = useMemo(
    () => getHourlyOverlap(state.teammates, state.selectedDate, state.referenceZone),
    [state.referenceZone, state.selectedDate, state.teammates],
  );
  const best = useMemo(
    () => findBestWindow(state.teammates, state.selectedDate, state.duration, state.referenceZone),
    [state.duration, state.referenceZone, state.selectedDate, state.teammates],
  );
  const zones = Array.from(new Set([state.referenceZone, detectedZone, "UTC", ...state.teammates.map((person) => person.timeZone)]));
  const todayInReference = getDateKey(now, state.referenceZone);
  const referenceParts = getZonedParts(now, state.referenceZone);
  const nowMinutes = referenceParts.hour * 60 + referenceParts.minute + referenceParts.second / 60;

  function chooseSlot(slot: number) {
    const start = Math.min(slot * 30, 1440 - state.duration);
    dispatch({ type: "selection", selection: { date: state.selectedDate, start, duration: state.duration } });
  }

  function focusCell(row: number, slot: number) {
    const safeRow = Math.max(0, Math.min(row, state.teammates.length - 1));
    const safeSlot = Math.max(0, Math.min(slot, 47));
    setFocusedRow(safeRow);
    setFocusedSlot(safeSlot);
    window.requestAnimationFrame(() => document.querySelector<HTMLButtonElement>(`[data-cell="${safeRow}-${safeSlot}"]`)?.focus());
  }

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, row: number, slot: number) {
    if (event.key === "ArrowLeft") { event.preventDefault(); focusCell(row, slot - 1); }
    if (event.key === "ArrowRight") { event.preventDefault(); focusCell(row, slot + 1); }
    if (event.key === "ArrowUp") { event.preventDefault(); focusCell(row - 1, slot); }
    if (event.key === "ArrowDown") { event.preventDefault(); focusCell(row + 1, slot); }
    if (event.key === "Home") { event.preventDefault(); focusCell(row, 0); }
    if (event.key === "End") { event.preventDefault(); focusCell(row, 47); }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      chooseSlot(slot);
    }
  }

  function showPreview(slot: number, element: HTMLButtonElement) {
    const rect = element.getBoundingClientRect();
    const width = 292;
    const left = Math.max(12, Math.min(rect.left + rect.width / 2 - width / 2, window.innerWidth - width - 12));
    const top = rect.top > 350 ? rect.top - 315 : rect.bottom + 10;
    setPreview({ slot, left, top });
  }

  function pointerDown(event: PointerEvent<HTMLButtonElement>, row: number, slot: number) {
    if (event.button !== 0) return;
    setFocusedRow(row);
    setFocusedSlot(slot);
    dispatch({ type: "selection", selection: { date: state.selectedDate, start: slot * 30, duration: 30 } });
    if (event.pointerType === "mouse") {
      event.preventDefault();
      drag.current = { anchor: slot, current: slot, moved: false };
    }
  }

  function pointerEnter(slot: number) {
    const current = drag.current;
    if (!current) return;
    current.current = slot;
    if (current.current !== current.anchor) current.moved = true;
    const start = Math.min(current.anchor, current.current) * 30;
    const duration = (Math.abs(current.current - current.anchor) + 1) * 30;
    dispatch({ type: "selection", selection: { date: state.selectedDate, start, duration } });
  }

  const previewInstant = preview ? zonedDateTimeToDate(state.selectedDate, preview.slot * 30, state.referenceZone) : null;

  return (
    <section id="overlap-timeline" aria-labelledby="timeline-heading" className="surface-card min-w-0 scroll-mt-4 rounded-2xl p-4 sm:p-5">
      <div className="flex flex-col gap-4 border-b pb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 id="timeline-heading" className="text-lg font-semibold tracking-tight">Overlap timeline</h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-primary">
                <span className="size-1 rounded-full bg-primary" /> Live
              </span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">A full day, aligned to your chosen reference zone</p>
          </div>
          <div className="flex items-center gap-1.5">
            <Button variant="outline" size="icon" className="size-8" onClick={() => dispatch({ type: "date", date: addDays(state.selectedDate, -1) })} aria-label="Previous day"><ChevronLeft /></Button>
            <div className="relative">
              <CalendarDays className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input type="date" aria-label="Timeline date" value={state.selectedDate} onChange={(event) => event.target.value && dispatch({ type: "date", date: event.target.value })} className="h-8 w-[148px] ps-8 font-mono text-[11px] tabular-nums" />
            </div>
            <Button variant="outline" size="icon" className="size-8" onClick={() => dispatch({ type: "date", date: addDays(state.selectedDate, 1) })} aria-label="Next day"><ChevronRight /></Button>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="w-full sm:w-64">
            <Select value={state.referenceZone} onValueChange={(zone) => dispatch({ type: "reference", zone })}>
              <SelectTrigger aria-label="Reference time zone" className="h-8 text-xs">
                <Clock3 className="text-primary" /><SelectValue />
              </SelectTrigger>
              <SelectContent>
                {zones.map((zone) => {
                  const teammate = state.teammates.find((person) => person.timeZone === zone);
                  const label = zone === detectedZone ? `My time zone · ${zone}` : zone === "UTC" ? "UTC" : teammate ? `${teammate.city} · ${zone}` : zone;
                  return <SelectItem key={zone} value={zone} className="text-xs">{label}</SelectItem>;
                })}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[10px] text-muted-foreground" aria-label="Timeline legend">
            <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-working" /> Working</span>
            <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-shoulder" /> Early / late</span>
            <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-night" /> Night</span>
          </div>
        </div>
      </div>

      <div className="timeline-scroll mt-4 overflow-x-auto pb-2" onMouseLeave={() => setPreview(null)}>
        <div className="min-w-[1320px]">
          <div className="flex h-9">
            <div className="sticky left-0 z-30 flex w-40 shrink-0 items-center border-r bg-card px-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              Teammate
            </div>
            <div className="relative grid flex-1" style={HOUR_GRID}>
              {Array.from({ length: 24 }, (_, hour) => (
                <div key={hour} className="border-l border-border/60 pl-1.5 font-mono text-[10px] leading-9 tabular-nums text-muted-foreground">
                  {String(hour).padStart(2, "0")}:00
                </div>
              ))}
              {todayInReference === state.selectedDate && (
                <span className="now-glow absolute -top-1 z-20 size-1.5 -translate-x-1/2 rounded-full" style={{ left: `${(nowMinutes / 1440) * 100}%` }} />
              )}
            </div>
          </div>

          <div className="space-y-1.5" role="group" aria-label="Teammate availability. Use arrow keys to move and Enter to select.">
            {rows.map(({ person, cells }, rowIndex) => (
              <div className="flex h-11" key={person.id}>
                <div className="sticky left-0 z-20 flex w-40 shrink-0 items-center gap-2 border-r bg-card px-3">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-medium">{person.name}</span>
                    <span className="block truncate text-[9px] text-muted-foreground">{person.city}</span>
                  </span>
                  <span className="shrink-0 text-muted-foreground">
                    {getZonedParts(now, person.timeZone).hour >= 7 && getZonedParts(now, person.timeZone).hour < 19 ? <Sun className="size-3 text-shoulder" /> : <Moon className="size-3" />}
                  </span>
                </div>
                <div className="relative grid flex-1 gap-px" style={SLOT_GRID}>
                  {cells.map((cell, slot) => {
                    const instant = zonedDateTimeToDate(state.selectedDate, slot * 30, state.referenceZone);
                    const selected = state.selection && slot * 30 >= state.selection.start && slot * 30 < state.selection.start + state.selection.duration;
                    return (
                      <button
                        key={slot}
                        type="button"
                        data-cell={`${rowIndex}-${slot}`}
                        tabIndex={focusedRow === rowIndex && focusedSlot === slot ? 0 : -1}
                        aria-label={`${person.name}, ${formatTime(instant, person.timeZone)} local, ${statusLabel(cell.status)}. Reference ${formatMinutes(slot * 30)}.`}
                        aria-describedby={preview?.slot === slot ? "column-preview" : undefined}
                        onFocus={(event) => { setFocusedRow(rowIndex); setFocusedSlot(slot); showPreview(slot, event.currentTarget); }}
                        onMouseEnter={(event) => showPreview(slot, event.currentTarget)}
                        onKeyDown={(event) => handleKeyDown(event, rowIndex, slot)}
                        onPointerDown={(event) => pointerDown(event, rowIndex, slot)}
                        onPointerEnter={() => pointerEnter(slot)}
                        onClick={() => { if (!suppressClick.current) chooseSlot(slot); }}
                        className={cn(
                          "relative min-w-0 border-y border-transparent font-mono text-[9px] tabular-nums transition-colors focus-visible:z-30 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring",
                          STATUS_STYLES[cell.status],
                          slot % 2 === 0 ? "rounded-l-[3px] border-l border-l-background/30" : "rounded-r-[3px] border-r border-r-background/30",
                          preview?.slot === slot && "border-y-primary/50",
                          selected && "brightness-110",
                        )}
                      >
                        {String(cell.localHour).padStart(2, "0")}
                      </button>
                    );
                  })}
                  {state.selection && (
                    <span className="pointer-events-none absolute inset-y-0 z-10 border-y-2 border-primary/70 bg-primary/8" style={selectionStyle(state.selection.start, state.selection.duration)} />
                  )}
                  {todayInReference === state.selectedDate && (
                    <span className="now-glow pointer-events-none absolute inset-y-[-3px] z-20 w-px -translate-x-1/2 transition-[left] duration-1000 ease-linear" style={{ left: `${(nowMinutes / 1440) * 100}%` }} />
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-3 flex">
            <div className="sticky left-0 z-20 flex w-40 shrink-0 flex-col justify-center border-r bg-card px-3">
              <span className="text-[10px] font-semibold">Overlap score</span>
              <span className="mt-0.5 text-[9px] text-muted-foreground">People working</span>
            </div>
            <div className="relative flex-1">
              <div className="grid h-14 gap-1" style={HOUR_GRID}>
                {hourlyOverlap.map((score, hour) => {
                  const ratio = state.teammates.length ? score / state.teammates.length : 0;
                  return (
                    <div key={hour} className="flex flex-col items-center justify-end gap-1" title={`${formatMinutes(hour * 60)}: ${score} of ${state.teammates.length} working`}>
                      <span className="font-mono text-[9px] tabular-nums text-muted-foreground">{score || "·"}</span>
                      <span className="w-3/5 min-w-1 rounded-t-sm bg-working transition-[height,opacity]" style={{ height: `${5 + ratio * 25}px`, opacity: score ? 0.25 + ratio * 0.75 : 0.12 }} />
                    </div>
                  );
                })}
              </div>
              {best && <span className="best-glow pointer-events-none absolute inset-y-0 rounded-md" style={selectionStyle(best.start, best.duration)} aria-label={`Best window ${formatMinutes(best.start)} to ${formatMinutes(best.start + best.duration)}`} />}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-col gap-2 border-t pt-3 text-[10px] text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-center gap-1.5"><Info className="size-3 text-primary" /> Click to select {state.duration} min · drag for a custom window</p>
        <p className="font-mono text-[9px]">← → move · ↑ ↓ teammate · Enter select</p>
      </div>

      {preview && previewInstant && (
        <div id="column-preview" role="tooltip" className="fixed z-50 max-h-80 w-[292px] overflow-y-auto rounded-xl border bg-popover p-3 text-popover-foreground shadow-2xl" style={{ left: preview.left, top: preview.top }}>
          <div className="mb-2 flex items-center justify-between border-b pb-2">
            <span className="font-mono text-xs font-semibold tabular-nums">{formatMinutes(preview.slot * 30)} · {getTimeZoneShortName(previewInstant, state.referenceZone)}</span>
            <span className="text-[9px] text-muted-foreground">{formatLocalDate(previewInstant, state.referenceZone)}</span>
          </div>
          <ul className="space-y-2">
            {state.teammates.map((person) => {
              const status = getHourStatus(previewInstant, person);
              return (
                <li key={person.id} className="flex items-center gap-2 text-[11px]">
                  <span className={cn("size-1.5 shrink-0 rounded-full", status === "working" ? "bg-working" : status === "shoulder" ? "bg-shoulder" : "bg-night-foreground")} />
                  <span className="min-w-0 flex-1 truncate font-medium">{person.name}</span>
                  <span className="font-mono tabular-nums">{formatTime(previewInstant, person.timeZone)}</span>
                  <span className="w-16 text-right text-[9px] text-muted-foreground">{status === "working" ? "Working" : status === "shoulder" ? "Shoulder" : "Night"}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
