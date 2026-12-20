import { useMemo } from "react";
import { ArrowUpRight, Check, Sparkles, Users } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useOverlap } from "@/lib/store";
import { cn } from "@/lib/utils";
import { formatLocalDate, formatWindowRange, getSuggestions, getTimeZoneShortName, zonedDateTimeToDate } from "@/lib/timezone";

export function Suggestions() {
  const { state, dispatch } = useOverlap();
  const suggestions = useMemo(
    () => getSuggestions(state.teammates, state.duration, state.referenceZone),
    [state.duration, state.referenceZone, state.teammates],
  );

  function useSlot(slot: (typeof suggestions)[number], index: number) {
    dispatch({ type: "selection", selection: { date: slot.date, start: slot.start, duration: slot.duration } });
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById("overlap-timeline")?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    toast.success(`Suggestion ${index + 1} applied`, { description: "Your timeline and meeting details are updated." });
  }

  return (
    <section aria-labelledby="suggestions-heading" className="surface-card mt-5 rounded-2xl p-5 sm:p-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="grid size-9 place-items-center rounded-xl bg-primary/10 text-primary"><Sparkles className="size-4" /></span>
          <div>
            <h2 id="suggestions-heading" className="text-base font-semibold tracking-tight">Smart suggestions</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">Top {state.duration}-minute slots across the next 5 weekdays</p>
          </div>
        </div>
        <p className="text-[10px] text-muted-foreground sm:text-right">Most teammates working → fewest shoulder hours → earliest</p>
      </div>
      <div className="mt-5 grid gap-3 lg:grid-cols-3">
        {suggestions.map((slot, index) => {
          const instant = zonedDateTimeToDate(slot.date, slot.start, state.referenceZone);
          const perfect = slot.working === state.teammates.length;
          return (
            <article key={`${slot.date}-${slot.start}`} className="group relative overflow-hidden rounded-xl border bg-elevated/60 p-4 transition-colors hover:border-primary/30">
              <div className="absolute inset-y-0 left-0 w-0.5 bg-primary/70" style={{ opacity: 0.35 + (slot.working / state.teammates.length) * 0.65 }} />
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10px] font-semibold text-primary">0{index + 1}</span>
                    <h3 className="text-sm font-semibold">{formatLocalDate(instant, state.referenceZone)}</h3>
                  </div>
                  <p className="mt-2 font-mono text-xl font-medium tracking-[-0.04em] tabular-nums">{formatWindowRange(slot, state.referenceZone)}</p>
                  <p className="mt-1 text-[10px] text-muted-foreground">{getTimeZoneShortName(instant, state.referenceZone)} · your reference zone</p>
                </div>
                <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-1 font-mono text-[10px] tabular-nums", perfect ? "border-primary/25 bg-primary/10 text-primary" : "border-shoulder/25 bg-shoulder/10 text-shoulder-foreground")}>
                  {perfect ? <Check className="size-3" /> : <Users className="size-3" />}
                  {slot.working}/{state.teammates.length}
                </span>
              </div>
              <div className="mt-4 flex items-center justify-between gap-3 border-t pt-3">
                <span className="text-[10px] text-muted-foreground">
                  {perfect ? "Everyone in working hours" : `${slot.shoulder} shoulder · ${slot.night} night`}
                </span>
                <Button variant="ghost" size="sm" className="h-7 px-2 text-xs text-primary" onClick={() => useSlot(slot, index)}>
                  Use this slot <ArrowUpRight />
                </Button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
