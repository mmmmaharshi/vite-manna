import { create } from "zustand";

import { loadKeepScreenOn, setStoredKeepScreenOn } from "./persistence";

interface WakeLockState {
  keepScreenOn: boolean;
  setKeepScreenOn: (keepScreenOn: boolean) => void;
}

/**
 * The reader wake-lock preference, persisted across sessions.
 */
export const useWakeLockStore = create<WakeLockState>((set) => ({
  keepScreenOn: loadKeepScreenOn(),
  setKeepScreenOn: (keepScreenOn) => {
    setStoredKeepScreenOn(keepScreenOn);
    set({ keepScreenOn });
  },
}));
