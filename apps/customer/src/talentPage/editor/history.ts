import { useCallback, useReducer } from "react";

// One undo history for the whole draft: text, sections and design alike. The text fields keep none of their own.
// Changes that share a group and follow each other quickly (typing, dragging in a colour picker) undo together.
const PAUSE = 800, LONGEST = 5000, KEEP = 200;
// A drag, or one opening of the browser's colour picker, takes its own group and undoes as one step however long it lasts.
let holds = 0;
export const hold = () => `hold:${holds += 1}`;
// Other groups only join changes to the same place: typing in one text doesn't undo with typing in the next.
export const groupAt = (group: string | undefined, place: string) => (group && !group.startsWith("hold:") ? `${group}:${place}` : group);
type History<T> = { past: T[]; present: T | null; future: T[]; saved: T | null; group?: string; started: number; last: number };
type Action<T> = { type: "edit"; change: (draft: T) => T; group?: string; at: number } | { type: "undo" | "redo" } | { type: "reset"; draft: T } | { type: "saved"; sent: T; stored: T };

export function historyReducer<T>(state: History<T>, action: Action<T>): History<T> {
  const { past, present, future } = state;
  switch (action.type) {
    case "edit": {
      if (present === null) return state;
      const next = action.change(present);
      if (next === present) return state;
      if (action.group && action.group === state.group && (action.group.startsWith("hold:") || (action.at - state.last < PAUSE && action.at - state.started < LONGEST))) return { ...state, present: next, future: [], last: action.at };
      return { ...state, past: [...past.slice(1 - KEEP), present], present: next, future: [], group: action.group, started: action.at, last: action.at };
    }
    case "undo": return past.length ? { ...state, past: past.slice(0, -1), present: past[past.length - 1], future: [present!, ...future], group: undefined } : state;
    case "redo": return future.length ? { ...state, past: [...past, present!], present: future[0], future: future.slice(1), group: undefined } : state;
    case "reset": return { ...empty, present: action.draft, saved: action.draft };
    // The history survives a save, and so does anything typed while it was on its way.
    case "saved": return { ...state, saved: action.stored, present: present === action.sent ? action.stored : present, group: undefined };
  }
}
const empty = { past: [], present: null, future: [], saved: null, started: 0, last: 0 };

export function useDraftHistory<T>() {
  const [state, dispatch] = useReducer(historyReducer<T>, empty);
  return {
    draft: state.present, dirty: state.present !== state.saved, canUndo: state.past.length > 0, canRedo: state.future.length > 0,
    edit: useCallback((change: T | ((draft: T) => T), group?: string) => dispatch({ type: "edit", change: typeof change === "function" ? change as (draft: T) => T : () => change, group, at: Date.now() }), []),
    undo: useCallback(() => dispatch({ type: "undo" }), []), redo: useCallback(() => dispatch({ type: "redo" }), []),
    reset: useCallback((draft: T) => dispatch({ type: "reset", draft }), []),
    saved: useCallback((sent: T, stored: T) => dispatch({ type: "saved", sent, stored }), []),
  };
}
