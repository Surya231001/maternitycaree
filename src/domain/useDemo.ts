import { useSyncExternalStore } from "react";
import { useSearch } from "@tanstack/react-router";
import { toast } from "sonner";

import { resolvePersona } from "./personas";
import { createDemoStore, type DemoStore } from "./store";

// Browser-memory demo store. Resets on reload; never the authoritative record
// store and never sent to any backend.
let store: DemoStore | undefined;
export function getDemoStore() {
  if (!store) store = createDemoStore();
  return store;
}

/** Demo state plus the active persona, which lives in the `as` URL search value. */
export function useDemo() {
  const s = getDemoStore();
  const state = useSyncExternalStore(s.subscribe, s.getState, s.getState);
  const search = useSearch({ strict: false });
  const me = resolvePersona(state, search.as);
  return { state, me, store: s };
}

export function run(fn: () => unknown, success?: string) {
  try {
    fn();
    if (success) toast.success(success);
    return true;
  } catch (e) {
    toast.error(e instanceof Error ? e.message : "Something went wrong.");
    return false;
  }
}
