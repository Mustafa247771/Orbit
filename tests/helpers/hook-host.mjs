import { mockModule } from "./mock-modules.mjs";

mockModule(
  "react",
  `
export const useState = (...args) => globalThis.communityApodHooks.useState(...args);
export const useRef = (...args) => globalThis.communityApodHooks.useRef(...args);
export const useEffect = (...args) => globalThis.communityApodHooks.useEffect(...args);
export const useLayoutEffect = (...args) => globalThis.communityApodHooks.useEffect(...args);
export const useMemo = (...args) => globalThis.communityApodHooks.useMemo(...args);
export const useCallback = (fn, deps) => globalThis.communityApodHooks.useMemo(() => fn, deps);
`,
);
mockModule(
  "expo-router",
  `
import { useEffect } from "react";
export const useFocusEffect = (fn) => useEffect(fn, [fn]);
export const useLocalSearchParams = () => ({});
`,
);

export const flush = () => new Promise((resolve) => setImmediate(resolve));

// The hooks under test use state and effects only; explicit renders let tests
// control when requests settle without a native renderer or real timers.
export function mountHook(hook, initialArgs = []) {
  const slots = [];
  let args = initialArgs;
  let index;
  let effects;
  globalThis.communityApodHooks = {
    useState(initial) {
      const at = index++;
      if (!(at in slots))
        slots[at] = typeof initial === "function" ? initial() : initial;
      return [
        slots[at],
        (next) => {
          slots[at] = typeof next === "function" ? next(slots[at]) : next;
        },
      ];
    },
    useRef(initial) {
      const at = index++;
      slots[at] ??= { current: initial };
      return slots[at];
    },
    useMemo(fn, deps) {
      const at = index++;
      const before = slots[at];
      if (!before || deps.some((item, i) => !Object.is(item, before.deps[i])))
        slots[at] = { value: fn(), deps };
      return slots[at].value;
    },
    useEffect(fn, deps) {
      const at = index++;
      const before = slots[at];
      if (
        deps &&
        before?.deps &&
        deps.length === before.deps.length &&
        deps.every((item, i) => Object.is(item, before.deps[i]))
      )
        return;
      effects.push(() => {
        before?.cleanup?.();
        slots[at] = { deps, cleanup: fn() };
      });
    },
  };
  return {
    render(...nextArgs) {
      if (nextArgs.length) args = nextArgs;
      index = 0;
      effects = [];
      const value = hook(...args);
      effects.forEach((effect) => effect());
      return value;
    },
    unmount() {
      slots.forEach((slot) => slot?.cleanup?.());
    },
  };
}
