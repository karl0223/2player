import { useEffect, useRef } from 'react';

/**
 * Latest game view for real-time boards. Updated on every server frame without
 * re-rendering React; canvases read it inside requestAnimationFrame.
 */
type Listener = (g: unknown) => void;
let current: unknown = null;
const listeners = new Set<Listener>();

export const liveGame = {
  set(g: unknown) {
    current = g;
    listeners.forEach((l) => l(g));
  },
  get: () => current,
  subscribe(l: Listener) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};

/** Ref that always holds the newest frame (falls back to the prop view). */
export function useLiveRef<V>(view: V) {
  const ref = useRef<V>(view);
  const prevTime = useRef(performance.now());
  const prev = useRef<V>(view);
  useEffect(() => {
    ref.current = view;
  }, [view]);
  useEffect(() => {
    const unsubscribe = liveGame.subscribe((g) => {
      prev.current = ref.current;
      prevTime.current = performance.now();
      ref.current = g as V;
    });
    return () => {
      unsubscribe();
    };
  }, []);
  return { ref, prev, prevTime };
}
