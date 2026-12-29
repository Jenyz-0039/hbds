export function createStore(initial) {
  let state = structuredClone(initial);
  const listeners = new Set();
  return {
    get: () => state,
    update(patch) {
      state = { ...state, ...patch };
      listeners.forEach((listener) => listener(state));
    },
    subscribe(listener) { listeners.add(listener); listener(state); return () => listeners.delete(listener); },
  };
}

export const appStore = createStore({
  activeModule: 'fireworks',
  completed: { fireworks: false, balloons: false, letter: false },
  music: 'unavailable',
  assetProgress: 1,
});
