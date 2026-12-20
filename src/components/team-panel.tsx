import { useState } from "react";
import { ArrowDown, ArrowUp, GripVertical, Moon, Sun, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { AddTeammateDialog } from "@/components/add-teammate-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useNow } from "@/lib/use-now";
import { useOverlap } from "@/lib/store";
import { cn } from "@/lib/utils";
import { formatClock, formatLocalDate, formatMinutes, getZoneOffsetLabel, getZonedParts, parseTime, type Teammate } from "@/lib/timezone";

const AVATARS = [
  "border-avatar-1/35 bg-avatar-1/15 text-avatar-1",
  "border-avatar-2/35 bg-avatar-2/15 text-avatar-2",
  "border-avatar-3/35 bg-avatar-3/15 text-avatar-3",
  "border-avatar-4/35 bg-avatar-4/15 text-avatar-4",
  "border-avatar-5/35 bg-avatar-5/15 text-avatar-5",
  "border-avatar-6/35 bg-avatar-6/15 text-avatar-6",
];

function initials(name: string) {
  return name.split(/\s+/).slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase();
}

function TeammateCard({ person, index, total }: { person: Teammate; index: number; total: number }) {
  const { dispatch } = useOverlap();
  const now = useNow();
  const [dragging, setDragging] = useState(false);
  const parts = getZonedParts(now, person.timeZone);
  const isDay = parts.hour >= 7 && parts.hour < 19;

  function changeHours(edge: "start" | "end", value: string) {
    const next = parseTime(value);
    const hours = { ...person.hours, [edge]: next };
    if (hours.start >= hours.end) {
      toast.error("Working hours must end after they start.");
      return;
    }
    dispatch({ type: "hours", id: person.id, hours });
  }

  return (
    <article
      className={cn("enter surface-card group relative rounded-2xl p-4 transition-[border-color,transform,opacity] hover:-translate-y-0.5 hover:border-primary/25", dragging && "opacity-40")}
      style={{ animationDelay: `${Math.min(index * 45, 240)}ms` }}
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        const sourceId = event.dataTransfer.getData("text/overlap-teammate");
        if (sourceId) dispatch({ type: "reorder", sourceId, targetId: person.id });
        setDragging(false);
      }}
    >
      <div className="flex items-start gap-3">
        <div className={cn("grid size-10 shrink-0 place-items-center rounded-xl border text-xs font-bold", AVATARS[person.color % AVATARS.length])}>
          {initials(person.name)}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-semibold">{person.name}</h3>
          <p className="truncate text-xs text-muted-foreground">{person.city} · {person.timeZone.replaceAll("_", " ")}</p>
        </div>
        <span
          draggable
          onDragStart={(event) => {
            event.dataTransfer.setData("text/overlap-teammate", person.id);
            event.dataTransfer.effectAllowed = "move";
            setDragging(true);
          }}
          onDragEnd={() => setDragging(false)}
          className="-ml-1 cursor-grab rounded p-1 text-muted-foreground opacity-40 transition-opacity hover:opacity-100 active:cursor-grabbing"
          aria-hidden="true"
          title="Drag to reorder"
        >
          <GripVertical className="size-4" />
        </span>
      </div>

      <div className="mt-5 flex items-end justify-between gap-2">
        <div>
          <time className="block font-mono text-[1.65rem] font-medium leading-none tracking-[-0.055em] tabular-nums" aria-label={`${person.name} local time ${formatClock(now, person.timeZone)}`}>
            {formatClock(now, person.timeZone)}
          </time>
          <p className="mt-2 text-[11px] font-medium text-muted-foreground">{formatLocalDate(now, person.timeZone)}</p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-2 py-1 text-[10px] font-medium text-secondary-foreground">
            {isDay ? <Sun className="size-3 text-shoulder" /> : <Moon className="size-3 text-avatar-4" />}
            {isDay ? "Daytime" : "Night"}
          </span>
          <span className="font-mono text-[11px] tabular-nums text-muted-foreground">{getZoneOffsetLabel(person.timeZone, now)}</span>
        </div>
      </div>

      <div className="mt-4 border-t pt-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">Working hours</span>
          <div className="flex opacity-60 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
            <Button variant="ghost" size="icon" className="size-6" disabled={index === 0} onClick={() => dispatch({ type: "move", id: person.id, direction: -1 })} aria-label={`Move ${person.name} up`}>
              <ArrowUp className="size-3" />
            </Button>
            <Button variant="ghost" size="icon" className="size-6" disabled={index === total - 1} onClick={() => dispatch({ type: "move", id: person.id, direction: 1 })} aria-label={`Move ${person.name} down`}>
              <ArrowDown className="size-3" />
            </Button>
            <Button variant="ghost" size="icon" className="size-6 text-muted-foreground hover:text-destructive" onClick={() => dispatch({ type: "remove", id: person.id })} aria-label={`Remove ${person.name}`}>
              <Trash2 className="size-3" />
            </Button>
          </div>
        </div>
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <Input type="time" aria-label={`${person.name} working hours start`} value={formatMinutes(person.hours.start)} onChange={(event) => changeHours("start", event.target.value)} className="h-8 min-w-0 px-2 font-mono text-xs tabular-nums" />
          <span className="text-xs text-muted-foreground">to</span>
          <Input type="time" aria-label={`${person.name} working hours end`} value={formatMinutes(person.hours.end)} onChange={(event) => changeHours("end", event.target.value)} className="h-8 min-w-0 px-2 font-mono text-xs tabular-nums" />
        </div>
      </div>
    </article>
  );
}

export function TeamPanel() {
  const { state } = useOverlap();
  return (
    <section aria-labelledby="team-heading" className="mt-9">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 id="team-heading" className="text-lg font-semibold tracking-tight">Your team</h2>
            <span className="rounded-full bg-secondary px-2 py-0.5 font-mono text-[10px] text-muted-foreground">{state.teammates.length}</span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">Live local clocks · drag cards or use the arrows to reorder</p>
        </div>
        <AddTeammateDialog />
      </div>
      {state.teammates.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
          {state.teammates.map((person, index) => <TeammateCard key={person.id} person={person} index={index} total={state.teammates.length} />)}
        </div>
      )}
    </section>
  );
}
