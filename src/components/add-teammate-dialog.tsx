import { useMemo, useState, type FormEvent } from "react";
import { Check, ChevronsUpDown, Globe2, Plus } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useOverlap } from "@/lib/store";
import { cn } from "@/lib/utils";
import { DEFAULT_HOURS, formatMinutes, getTimeZones, getZoneOffsetLabel, parseTime } from "@/lib/timezone";

export function AddTeammateDialog() {
  const { state, dispatch } = useOverlap();
  const [open, setOpen] = useState(false);
  const [zoneOpen, setZoneOpen] = useState(false);
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [timeZone, setTimeZone] = useState("UTC");
  const [start, setStart] = useState(formatMinutes(DEFAULT_HOURS.start));
  const [end, setEnd] = useState(formatMinutes(DEFAULT_HOURS.end));
  const [error, setError] = useState("");
  const zones = useMemo(() => {
    const now = new Date();
    return getTimeZones().map((zone) => ({ zone, offset: getZoneOffsetLabel(zone, now) }));
  }, []);

  function handleOpen(next: boolean) {
    setOpen(next);
    if (next) {
      setError("");
      setTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC");
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const startMinutes = parseTime(start);
    const endMinutes = parseTime(end);
    if (!name.trim()) {
      setError("Please enter your teammate’s name.");
      return;
    }
    if (endMinutes <= startMinutes) {
      setError("End time must be after the start time.");
      return;
    }
    const fallbackCity = timeZone.split("/").pop()?.replaceAll("_", " ") ?? timeZone;
    dispatch({
      type: "add",
      teammate: {
        id: typeof crypto.randomUUID === "function" ? crypto.randomUUID() : `teammate-${Date.now()}`,
        name: name.trim(),
        city: city.trim() || fallbackCity,
        timeZone,
        hours: { start: startMinutes, end: endMinutes },
        color: state.teammates.length % 6,
      },
    });
    toast.success(`${name.trim()} joined your team`);
    setName("");
    setCity("");
    setStart(formatMinutes(DEFAULT_HOURS.start));
    setEnd(formatMinutes(DEFAULT_HOURS.end));
    setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpen}>
      <DialogTrigger asChild>
        <Button className="shadow-[0_8px_24px_color-mix(in_oklab,var(--primary)_14%,transparent)]">
          <Plus /> Add teammate
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[92vh] overflow-y-auto border-border/80 bg-popover p-5 sm:max-w-xl sm:p-6">
        <DialogHeader>
          <DialogTitle className="text-xl tracking-tight">Add a teammate</DialogTitle>
          <DialogDescription>Their local time and daylight-saving changes are handled automatically.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-5 pt-2">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="teammate-name">Name <span className="text-primary">*</span></Label>
              <Input id="teammate-name" value={name} onChange={(event) => { setName(event.target.value); setError(""); }} placeholder="e.g. Maya" autoComplete="off" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="teammate-city">City</Label>
              <Input id="teammate-city" value={city} onChange={(event) => setCity(event.target.value)} placeholder="e.g. Toronto" autoComplete="off" />
            </div>
          </div>
          <div className="grid gap-2">
            <Label>Time zone</Label>
            <Popover open={zoneOpen} onOpenChange={setZoneOpen}>
              <PopoverTrigger asChild>
                <Button type="button" variant="outline" role="combobox" aria-expanded={zoneOpen} className="h-11 justify-between font-normal">
                  <span className="flex min-w-0 items-center gap-2">
                    <Globe2 className="shrink-0 text-primary" />
                    <span className="truncate">{timeZone}</span>
                    <span className="shrink-0 font-mono text-xs text-muted-foreground">{getZoneOffsetLabel(timeZone)}</span>
                  </span>
                  <ChevronsUpDown className="text-muted-foreground" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
                <Command>
                  <CommandInput placeholder="Search city or time zone…" aria-label="Search time zones" />
                  <CommandList>
                    <CommandEmpty>No matching time zone.</CommandEmpty>
                    {zones.map(({ zone, offset }) => (
                      <CommandItem key={zone} value={`${zone} ${offset}`} onSelect={() => { setTimeZone(zone); setZoneOpen(false); }}>
                        <Check className={cn("text-primary", timeZone === zone ? "opacity-100" : "opacity-0")} />
                        <span className="min-w-0 flex-1 truncate">{zone.replaceAll("_", " ")}</span>
                        <span className="shrink-0 font-mono text-xs tabular-nums text-muted-foreground">{offset}</span>
                      </CommandItem>
                    ))}
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>
          <fieldset className="grid gap-3">
            <legend className="mb-2 text-sm font-medium">Working hours</legend>
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="new-start" className="text-xs text-muted-foreground">Starts at</Label>
                <Input id="new-start" type="time" value={start} onChange={(event) => { setStart(event.target.value); setError(""); }} className="font-mono tabular-nums" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="new-end" className="text-xs text-muted-foreground">Ends at</Label>
                <Input id="new-end" type="time" value={end} onChange={(event) => { setEnd(event.target.value); setError(""); }} className="font-mono tabular-nums" />
              </div>
            </div>
          </fieldset>
          {error && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
          <div className="flex justify-end gap-2 border-t pt-4">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit"><Plus /> Add teammate</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
