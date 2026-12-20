import { useMemo } from "react";
import { CalendarPlus, Check, Clock3, Copy, Download, MapPin, MousePointer2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { copyText, downloadTextFile } from "@/lib/browser";
import { useOverlap, type MeetingDuration } from "@/lib/store";
import { cn } from "@/lib/utils";
import {
  buildIcs,
  buildInviteText,
  formatLocalDate,
  formatTime,
  formatWindowRange,
  getFairnessVerdict,
  getSelectionInstants,
  getTimeZoneShortName,
  scoreWindow,
} from "@/lib/timezone";

const DURATIONS: MeetingDuration[] = [30, 45, 60, 90];

export function MeetingDetails() {
  const { state, dispatch } = useOverlap();
  const selection = state.selection;
  const details = useMemo(() => {
    if (!selection) return null;
    return {
      instants: getSelectionInstants(selection, state.referenceZone),
      score: scoreWindow(state.teammates, selection.date, selection.start, selection.duration, state.referenceZone),
    };
  }, [selection, state.referenceZone, state.teammates]);

  async function copyInvite() {
    if (!selection) return;
    if (await copyText(buildInviteText(state.teammates, selection, state.referenceZone))) {
      toast.success("Invite text copied", { description: "Everyone’s local time is ready to paste." });
    } else {
      toast.error("Could not copy the invite. Please try again.");
    }
  }

  function downloadCalendar() {
    if (!selection) return;
    const ics = buildIcs(state.teammates, selection, state.referenceZone);
    downloadTextFile(ics, `overlap-${selection.date}.ics`, "text/calendar;charset=utf-8");
    toast.success("Calendar file downloaded", { description: "The event uses UTC times and adapts to each calendar." });
  }

  return (
    <aside aria-labelledby="meeting-heading" className="surface-card flex h-full flex-col rounded-2xl p-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-primary">Ready to schedule</p>
          <h2 id="meeting-heading" className="text-lg font-semibold tracking-tight">Meeting details</h2>
        </div>
        <span className="grid size-9 place-items-center rounded-xl bg-primary/10 text-primary"><CalendarPlus className="size-4" /></span>
      </div>

      {!selection || !details ? (
        <div className="flex flex-1 flex-col items-center justify-center py-14 text-center">
          <span className="mb-4 grid size-12 place-items-center rounded-2xl bg-secondary text-muted-foreground"><MousePointer2 className="size-5" /></span>
          <p className="text-sm font-medium">Select a time on the timeline</p>
          <p className="mt-2 max-w-56 text-xs leading-5 text-muted-foreground">Click an hour or drag across the grid. We’ll translate the window for everyone.</p>
        </div>
      ) : (
        <>
          <div className="mt-5 rounded-xl border border-primary/20 bg-primary/7 p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-primary">
              <Check className="size-3.5" /> {getFairnessVerdict(details.score, state.teammates.length)}
            </div>
            <p className="mt-3 font-mono text-2xl font-medium tracking-[-0.05em] tabular-nums">
              {formatWindowRange(selection, state.referenceZone)}
            </p>
            <p className="mt-1.5 text-xs text-muted-foreground">
              {formatLocalDate(details.instants.start, state.referenceZone)} · {getTimeZoneShortName(details.instants.start, state.referenceZone)}
            </p>
            <div className="mt-3 flex items-center gap-2 text-[11px] text-muted-foreground">
              <Clock3 className="size-3.5" /> {selection.duration} minutes
              {!DURATIONS.includes(selection.duration as MeetingDuration) && <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px]">custom</span>}
            </div>
          </div>

          <fieldset className="mt-5">
            <legend className="mb-2 text-xs font-medium text-muted-foreground">Meeting duration</legend>
            <div className="grid grid-cols-4 gap-1 rounded-xl bg-secondary/70 p-1">
              {DURATIONS.map((duration) => (
                <button
                  key={duration}
                  type="button"
                  aria-pressed={selection.duration === duration}
                  onClick={() => dispatch({ type: "duration", duration })}
                  className={cn(
                    "h-8 rounded-lg font-mono text-[11px] tabular-nums text-muted-foreground transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring",
                    selection.duration === duration ? "bg-card text-foreground shadow-sm" : "hover:text-foreground",
                  )}
                >
                  {duration}m
                </button>
              ))}
            </div>
          </fieldset>

          <div className="mt-5 min-h-0 flex-1">
            <h3 className="mb-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Local start – end</h3>
            <ul className="space-y-3">
              {state.teammates.map((person) => {
                const status = details.score.statuses[person.id] ?? "night";
                return (
                  <li key={person.id} className="flex items-center gap-3">
                    <span className={cn("size-1.5 shrink-0 rounded-full", status === "working" ? "bg-working" : status === "shoulder" ? "bg-shoulder" : "bg-night-foreground")} aria-label={status} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium">{person.name}</p>
                      <p className="flex items-center gap-1 truncate text-[10px] text-muted-foreground"><MapPin className="size-2.5" />{person.city}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-mono text-[11px] font-medium tabular-nums">{formatTime(details.instants.start, person.timeZone)}–{formatTime(details.instants.end, person.timeZone)}</p>
                      <p className="mt-0.5 text-[9px] text-muted-foreground">{formatLocalDate(details.instants.start, person.timeZone)}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="mt-6 grid gap-2 border-t pt-4">
            <Button onClick={copyInvite}><Copy /> Copy invite text</Button>
            <Button onClick={downloadCalendar} variant="outline"><Download /> Download .ics</Button>
          </div>
        </>
      )}
    </aside>
  );
}
