// Active play time for the newer rooms: the same rules as the older games' clock.
// Time counts only while the app is visible, not paused, and touched in the last minute.
import { useEffect } from "react";
import { ActivityClock } from "../games/activity-clock";

const now = () => performance.now();
const visible = () =>
  typeof document === "undefined" || document.visibilityState !== "hidden";
const clock = new ActivityClock(now(), visible());
let total = 0;
let paused = false;

/** Active milliseconds so far. Subtract two readings to time an activity. */
export function playTime(): number {
  total += clock.sample(now());
  return total;
}

/** Active seconds since an earlier playTime() reading. */
export const activeSince = (start: number) => (playTime() - start) / 1000;

/** Something the person is doing without touching the screen, such as listening. */
export function notePlay() {
  total += clock.interact(now());
}

export const isPlaying = () => !paused && visible();

/** Mounted once by the app; keeps the clock told about input, hiding and Pause. */
export function usePlayTime(pausedNow: boolean) {
  useEffect(() => {
    total += clock.pause(now(), pausedNow);
    paused = pausedNow;
    if (!pausedNow) return;
    // The board stays mounted behind Pause; its shortcut keys must not reach it.
    const block = (e: KeyboardEvent) => e.stopImmediatePropagation();
    window.addEventListener("keydown", block, true);
    return () => {
      window.removeEventListener("keydown", block, true);
      total += clock.interact(now());
      total += clock.pause(now(), false);
      paused = false;
    };
  }, [pausedNow]);
  useEffect(() => {
    const visibility = () => {
      total += clock.visibility(now(), visible());
      if (visible()) notePlay();
    };
    // Capture, so a move is counted before the game that receives it reads the time.
    for (const event of ["pointerdown", "keydown"] as const)
      window.addEventListener(event, notePlay, true);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      for (const event of ["pointerdown", "keydown"] as const)
        window.removeEventListener(event, notePlay, true);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);
}
