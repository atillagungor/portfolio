"use client";

import { useSyncExternalStore } from "react";
import type { StopId } from "./route";
import type { TourWorld } from "./TourWorld";

export type TourState = {
  status: "loading" | "ready" | "unsupported";
  mode: "tour" | "drive";
  /** Stop the bus is currently parked at or passing. */
  near: StopId | null;
  visited: readonly StopId[];
};

const initial: TourState = { status: "loading", mode: "tour", near: null, visited: [] };

let state = initial;
let world: TourWorld | null = null;
const listeners = new Set<() => void>();

export const tour = {
  get: () => state,
  set(patch: Partial<TourState>) {
    state = { ...state, ...patch };
    listeners.forEach((listener) => listener());
  },
  /** Imperative handle to the running scene; null until it has loaded. */
  world: () => world,
  attach(next: TourWorld | null) {
    world = next;
  },
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useTour = () => useSyncExternalStore(subscribe, tour.get, () => initial);
