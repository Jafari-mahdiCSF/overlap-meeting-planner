import { RotateCcw, Users } from "lucide-react";

import { Header, HeroStats } from "@/components/header";
import { MeetingDetails } from "@/components/meeting-details";
import { Suggestions } from "@/components/suggestions";
import { TeamPanel } from "@/components/team-panel";
import { Timeline } from "@/components/timeline";
import { Button } from "@/components/ui/button";
import { OverlapProvider, useOverlap } from "@/lib/store";

function EmptyTeam() {
  const { dispatch } = useOverlap();
  return (
    <section className="surface-card mt-5 flex min-h-80 flex-col items-center justify-center rounded-2xl px-6 py-16 text-center" aria-labelledby="empty-heading">
      <span className="mb-5 grid size-14 place-items-center rounded-2xl border border-primary/20 bg-primary/10 text-primary"><Users className="size-6" /></span>
      <h2 id="empty-heading" className="text-xl font-semibold tracking-tight">Your timeline is waiting</h2>
      <p className="mt-2 max-w-sm text-sm leading-6 text-muted-foreground">Add a teammate above, or bring back the demo team to explore how Overlap finds a fair meeting time.</p>
      <Button className="mt-6" onClick={() => dispatch({ type: "restore" })}><RotateCcw /> Restore demo team</Button>
    </section>
  );
}

function Planner() {
  const { state } = useOverlap();
  return (
    <div className="min-h-screen">
      <Header />
      <main id="main-content" className="mx-auto max-w-[1560px] px-4 pb-12 sm:px-6 lg:px-8">
        <HeroStats />
        <TeamPanel />
        {state.teammates.length ? (
          <>
            <div className="mt-5 grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
              <Timeline />
              <MeetingDetails />
            </div>
            <Suggestions />
          </>
        ) : <EmptyTeam />}
      </main>
      <footer className="border-t">
        <div className="mx-auto flex max-w-[1560px] flex-col gap-2 px-4 py-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>Built by <a href="https://mahdijafari.online" target="_blank" rel="noreferrer" className="font-medium text-foreground underline decoration-primary/40 underline-offset-4 transition-colors hover:text-primary">Mahdi Jafari</a></p>
          <p className="font-mono text-[10px] tracking-wide">Tech: React · TypeScript · Tailwind · Intl API</p>
        </div>
      </footer>
    </div>
  );
}

export function OverlapApp() {
  return <OverlapProvider><Planner /></OverlapProvider>;
}
