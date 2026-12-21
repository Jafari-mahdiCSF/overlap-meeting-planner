# Overlap

**Find the hour that works for everyone.**

Overlap is a time zone meeting planner for remote teams. Add your teammates, compare everyone's working hours on a single 24-hour timeline and pick the fairest meeting slot. It runs entirely in the browser: no account, no backend, no tracking.

**Live:** [mahdijafari.online/projects/overlap](https://mahdijafari.online/projects/overlap/)

![Screenshot](docs/screenshot.webp)

## Features

- Teammate cards with live local clocks, UTC offsets and editable working hours
- 24-hour overlap timeline aligned to any reference zone, with a moving "now" line
- Per-hour overlap score and automatic best-window suggestions
- Drag across the timeline to select a meeting, with a fairness verdict
- Calendar invite export (`.ics`) and shareable team links stored in the URL
- Keyboard accessible, light and dark themes, state saved to `localStorage`

## Why I built it

Scheduling calls across Almaty, Europe and the US kept turning into a spreadsheet of offsets. I wanted one screen that shows everyone's day side by side and just tells me which hour is fair.

## Key decisions

- **No date library.** All time zone maths uses the built-in `Intl.DateTimeFormat` API with IANA zone names, so daylight saving changes are handled correctly by the browser. The core logic lives in [`src/lib/timezone.ts`](src/lib/timezone.ts) and is covered by unit tests.
- **No backend.** The team is saved to `localStorage` and encoded in the URL, so sharing a link shares the whole setup, with no accounts and nothing to host.
- **Standard invites.** Meetings export as `.ics` files, which every calendar app can import.

## Tech

React 19 · TypeScript · Vite · Tailwind CSS · Radix UI · Vitest

## Getting started

```sh
npm install
npm run dev      # start the dev server
npm test         # run the unit tests
npm run build    # type-check and build for production
```

To serve the app from a sub-folder, set `BASE_PATH` when building, e.g. `BASE_PATH=/projects/overlap/ npm run build`.

---

Built by [Mahdi Jafari](https://mahdijafari.online).
