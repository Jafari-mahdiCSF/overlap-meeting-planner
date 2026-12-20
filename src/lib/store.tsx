import { createContext, useContext, useEffect, useMemo, useReducer, type ReactNode } from "react";
import { toast } from "sonner";

import {
  SEED_TEAM,
  decodeTeam,
  findBestWindow,
  getDateKey,
  parseStoredTeam,
  type Selection,
  type Teammate,
} from "@/lib/timezone";

export type Theme = "dark" | "light";
export type MeetingDuration = 30 | 45 | 60 | 90;

interface OverlapState {
  teammates: Teammate[];
  selectedDate: string;
  referenceZone: string;
  selection: Selection | null;
  duration: MeetingDuration;
  theme: Theme;
  hydrated: boolean;
}

type Action =
  | { type: "hydrate"; teammates: Teammate[]; referenceZone: string; selectedDate: string; theme: Theme }
  | { type: "add"; teammate: Teammate }
  | { type: "remove"; id: string }
  | { type: "hours"; id: string; hours: Teammate["hours"] }
  | { type: "move"; id: string; direction: -1 | 1 }
  | { type: "reorder"; sourceId: string; targetId: string }
  | { type: "restore" }
  | { type: "date"; date: string }
  | { type: "reference"; zone: string }
  | { type: "selection"; selection: Selection }
  | { type: "duration"; duration: MeetingDuration }
  | { type: "theme"; theme: Theme };

const initialState: OverlapState = {
  teammates: SEED_TEAM,
  selectedDate: getDateKey(new Date(), "UTC"),
  referenceZone: "UTC",
  selection: null,
  duration: 60,
  theme: "dark",
  hydrated: false,
};

function reducer(state: OverlapState, action: Action): OverlapState {
  switch (action.type) {
    case "hydrate":
      return { ...state, ...action, hydrated: true, selection: null };
    case "add":
      return { ...state, teammates: [...state.teammates, action.teammate] };
    case "remove":
      return {
        ...state,
        teammates: state.teammates.filter((person) => person.id !== action.id),
        selection: state.teammates.length <= 1 ? null : state.selection,
      };
    case "hours":
      return {
        ...state,
        teammates: state.teammates.map((person) => person.id === action.id ? { ...person, hours: action.hours } : person),
      };
    case "move": {
      const from = state.teammates.findIndex((person) => person.id === action.id);
      const to = from + action.direction;
      if (from < 0 || to < 0 || to >= state.teammates.length) return state;
      const teammates = [...state.teammates];
      const [person] = teammates.splice(from, 1);
      if (!person) return state;
      teammates.splice(to, 0, person);
      return { ...state, teammates };
    }
    case "reorder": {
      const from = state.teammates.findIndex((person) => person.id === action.sourceId);
      const to = state.teammates.findIndex((person) => person.id === action.targetId);
      if (from < 0 || to < 0 || from === to) return state;
      const teammates = [...state.teammates];
      const [person] = teammates.splice(from, 1);
      if (!person) return state;
      teammates.splice(to, 0, person);
      return { ...state, teammates };
    }
    case "restore":
      return { ...state, teammates: SEED_TEAM.map((person) => ({ ...person, hours: { ...person.hours } })) };
    case "date":
      return { ...state, selectedDate: action.date, selection: null };
    case "reference":
      return { ...state, referenceZone: action.zone, selection: null };
    case "selection":
      return { ...state, selectedDate: action.selection.date, selection: action.selection };
    case "duration":
      return {
        ...state,
        duration: action.duration,
        selection: state.selection
          ? { ...state.selection, start: Math.min(state.selection.start, 1440 - action.duration), duration: action.duration }
          : null,
      };
    case "theme":
      return { ...state, theme: action.theme };
  }
}

interface OverlapContextValue {
  state: OverlapState;
  dispatch: React.Dispatch<Action>;
}

const OverlapContext = createContext<OverlapContextValue | null>(null);

export function OverlapProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);

  useEffect(() => {
    const detectedZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    let teammates = SEED_TEAM;
    const stored = localStorage.getItem("overlap-team");
    const params = new URLSearchParams(window.location.search);
    const shared = params.get("team");
    if (shared) {
      try {
        teammates = decodeTeam(shared);
      } catch {
        toast.error("That share link could not be read. Your saved team is still here.");
        if (stored) {
          try { teammates = parseStoredTeam(stored); } catch { localStorage.removeItem("overlap-team"); }
        }
      }
    } else if (stored) {
      try { teammates = parseStoredTeam(stored); } catch { localStorage.removeItem("overlap-team"); }
    }
    const savedTheme = localStorage.getItem("overlap-theme");
    dispatch({
      type: "hydrate",
      teammates,
      referenceZone: detectedZone,
      selectedDate: getDateKey(new Date(), detectedZone),
      theme: savedTheme === "light" ? "light" : "dark",
    });
  }, []);

  useEffect(() => {
    if (state.hydrated) localStorage.setItem("overlap-team", JSON.stringify(state.teammates));
  }, [state.hydrated, state.teammates]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", state.theme === "dark");
    document.documentElement.style.colorScheme = state.theme;
    if (state.hydrated) localStorage.setItem("overlap-theme", state.theme);
  }, [state.hydrated, state.theme]);

  useEffect(() => {
    if (!state.hydrated || state.selection || !state.teammates.length) return;
    const best = findBestWindow(state.teammates, state.selectedDate, state.duration, state.referenceZone);
    if (best) dispatch({ type: "selection", selection: { date: best.date, start: best.start, duration: best.duration } });
  }, [state.duration, state.hydrated, state.referenceZone, state.selectedDate, state.selection, state.teammates]);

  const value = useMemo(() => ({ state, dispatch }), [state]);
  return <OverlapContext.Provider value={value}>{children}</OverlapContext.Provider>;
}

export function useOverlap() {
  const context = useContext(OverlapContext);
  if (!context) throw new Error("useOverlap must be used inside OverlapProvider");
  return context;
}
