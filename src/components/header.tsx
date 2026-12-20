import { useMemo, useState } from "react";
import { Check, Link2, Moon, Sparkles, Sun, Users, Globe2, Clock3 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { copyText } from "@/lib/browser";
import { useOverlap } from "@/lib/store";
import {
  encodeTeam,
  findBestWindow,
  formatWindowRange,
  getSelectionInstants,
  getTimeZoneShortName,
} from "@/lib/timezone";

function LogoMark() {
  return (
    <span className="relative grid size-9 shrink-0 place-items-center rounded-xl border border-primary/25 bg-primary/10 shadow-[0_0_24px_color-mix(in_oklab,var(--primary)_12%,transparent)]" aria-hidden="true">
      <svg viewBox="0 0 32 32" className="size-6 fill-none">
        <circle cx="12" cy="16" r="8" stroke="var(--primary)" strokeWidth="2.4" />
        <circle cx="20" cy="16" r="8" stroke="var(--primary)" strokeWidth="2.4" opacity="0.55" />
        <path d="M16 10.2a8 8 0 0 1 0 11.6 8 8 0 0 1 0-11.6Z" fill="var(--primary)" />
      </svg>
    </span>
  );
}

export function Header() {
  const { state, dispatch } = useOverlap();
  const [copied, setCopied] = useState(false);
  const isDark = state.theme === "dark";

  async function share() {
    const url = new URL(window.location.href);
    url.search = "";
    url.hash = "";
    url.searchParams.set("team", encodeTeam(state.teammates));
    if (await copyText(url.toString())) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
      toast.success("Share link copied", { description: "Your team and working hours are encoded in the link." });
    } else {
      toast.error("Could not copy the link. Please copy it from your address bar.");
    }
  }

  return (
    <header className="border-b border-border/70 bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1560px] flex-wrap items-center gap-x-5 gap-y-4 px-4 py-4 sm:px-6 lg:px-8">
        <a href="#main-content" className="flex items-center gap-3 rounded-lg focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background" aria-label="Overlap home">
          <LogoMark />
          <span>
            <span className="block text-xl font-bold tracking-[-0.04em]">Overlap</span>
            <span className="hidden text-[11px] font-medium text-muted-foreground sm:block">Find the hour that works for everyone.</span>
          </span>
        </a>
        <div className="ms-auto flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => dispatch({ type: "theme", theme: isDark ? "light" : "dark" })}
            aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
            title={isDark ? "Switch to light theme" : "Switch to dark theme"}
          >
            {isDark ? <Sun /> : <Moon />}
          </Button>
          <Button onClick={share} variant="outline" className="border-primary/25 bg-primary/5 hover:bg-primary/10" disabled={!state.hydrated}>
            {copied ? <Check className="text-primary" /> : <Link2 className="text-primary" />}
            <span className="hidden xs:inline sm:inline">Copy share link</span>
            <span className="sm:hidden">Share</span>
          </Button>
        </div>
      </div>
    </header>
  );
}

export function HeroStats() {
  const { state } = useOverlap();
  const best = useMemo(
    () => findBestWindow(state.teammates, state.selectedDate, state.duration, state.referenceZone),
    [state.duration, state.referenceZone, state.selectedDate, state.teammates],
  );
  const bestZone = best ? getTimeZoneShortName(getSelectionInstants(best, state.referenceZone).start, state.referenceZone) : "";
  const zoneCount = new Set(state.teammates.map((person) => person.timeZone)).size;

  return (
    <section aria-labelledby="page-title" className="enter pt-8 sm:pt-10">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-primary">
            <Sparkles className="size-3.5" /> Time zones, finally in sync
          </div>
          <h1 id="page-title" className="text-3xl font-semibold tracking-[-0.045em] text-balance sm:text-4xl">
            One shared day. Everyone’s local time.
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground sm:text-base">
            Compare working hours, spot the fairest time, and send a calendar invite without leaving your browser.
          </p>
        </div>
        <div className="flex flex-wrap gap-2" aria-label="Team overview">
          <div className="flex h-9 items-center gap-2 rounded-full border bg-card px-3 text-xs font-medium shadow-xs">
            <Users className="size-3.5 text-primary" />
            <span className="font-mono tabular-nums">{state.teammates.length}</span>
            <span className="text-muted-foreground">teammates</span>
          </div>
          <div className="flex h-9 items-center gap-2 rounded-full border bg-card px-3 text-xs font-medium shadow-xs">
            <Globe2 className="size-3.5 text-primary" />
            <span className="font-mono tabular-nums">{zoneCount}</span>
            <span className="text-muted-foreground">time zones</span>
          </div>
          <div className="flex min-h-9 items-center gap-2 rounded-full border border-primary/25 bg-primary/8 px-3 py-1.5 text-xs font-medium text-primary shadow-xs">
            <Clock3 className="size-3.5 shrink-0" />
            <span className="font-mono tabular-nums">
              {best ? `Best: ${formatWindowRange(best, state.referenceZone)} ${bestZone} · ${best.working}/${state.teammates.length} in working hours` : "Best: add teammates"}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
