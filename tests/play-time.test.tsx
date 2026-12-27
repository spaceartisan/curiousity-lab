import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { activeSince, playTime, usePlayTime } from "../src/activity/play-time";
import { ActivityRecorder } from "../src/activity/recorder";
import { allRecords, clearRecords } from "../src/activity/store";
import { Countdown, type CountdownRound } from "../src/puzzles/Countdown";
import { WordLadder } from "../src/puzzles/WordLadder";

let now = performance.now() + 1_000_000;
let visibility: DocumentVisibilityState = "visible";
beforeEach(async () => {
  localStorage.clear();
  await clearRecords();
  now += 10_000_000;
  vi.spyOn(performance, "now").mockImplementation(() => now);
  visibility = "visible";
  vi.spyOn(document, "visibilityState", "get").mockImplementation(
    () => visibility,
  );
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});
const MINUTE = 60_000;
const touch = () => fireEvent.pointerDown(document.body);
function Clock({ paused = false }) {
  usePlayTime(paused);
  return null;
}

it("counts play, but only the first minute after the last touch", () => {
  render(<Clock />);
  touch();
  const start = playTime();
  now += 30_000;
  touch();
  expect(activeSince(start)).toBe(30);
  now += 8 * 60 * MINUTE;
  expect(activeSince(start)).toBe(90);
  touch();
  now += 5_000;
  expect(activeSince(start)).toBe(95);
});

it("does not count time behind Pause or in another app", () => {
  const view = render(<Clock />);
  touch();
  const start = playTime();
  now += 10_000;
  view.rerender(<Clock paused />);
  now += 40_000;
  view.rerender(<Clock />);
  now += 5_000;
  expect(activeSince(start)).toBe(15);
  visibility = "hidden";
  fireEvent(document, new Event("visibilitychange"));
  now += 30_000;
  visibility = "visible";
  fireEvent(document, new Event("visibilitychange"));
  now += 5_000;
  expect(activeSince(start)).toBe(20);
});

it("keeps typing away from the board while paused", () => {
  const heard = vi.fn();
  window.addEventListener("keydown", heard);
  const view = render(<Clock paused />);
  fireEvent.keyDown(document.body, { key: "a" });
  expect(heard).not.toHaveBeenCalled();
  view.rerender(<Clock />);
  fireEvent.keyDown(document.body, { key: "a" });
  expect(heard).toHaveBeenCalledTimes(1);
  window.removeEventListener("keydown", heard);
});

it("records a puzzle left open overnight as the time actually played", async () => {
  render(
    <ActivityRecorder enabled>
      <Clock />
      <WordLadder
        ladders={[
          {
            id: "short",
            from: "cat",
            to: "cot",
            title: "Cat to cot",
            par: 1,
            length: 3,
            example: ["cat", "cot"],
          },
        ]}
        dictionary={{ "3": ["cat", "cot"] }}
      />
    </ActivityRecorder>,
  );
  touch();
  now += 8 * 60 * MINUTE;
  touch();
  now += 4_000;
  fireEvent.keyDown(document.body, { key: "ArrowRight" });
  fireEvent.keyDown(document.body, { key: "o" });
  await waitFor(async () => expect(await allRecords()).toHaveLength(1));
  expect((await allRecords())[0].seconds).toBe(64);
});

it("holds the Countdown clock still behind Pause", () => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
  localStorage.setItem(
    "curiosity-lab:countdown:v1",
    JSON.stringify({ index: 0, solved: [], clock: true }),
  );
  const rounds = [
    { id: "r1", numbers: [1, 2, 3, 4, 5, 6], target: 100, solution: [] },
  ] as unknown as CountdownRound[];
  const both = (paused: boolean) => (
    <>
      <Clock paused={paused} />
      <Countdown rounds={rounds} />
    </>
  );
  const tick = () => act(() => void vi.advanceTimersByTime(3_000));
  const view = render(both(false));
  tick();
  expect(screen.getByText("27s")).toBeInTheDocument();
  view.rerender(both(true));
  tick();
  expect(screen.getByText("27s")).toBeInTheDocument();
  view.rerender(both(false));
  tick();
  expect(screen.getByText("24s")).toBeInTheDocument();
});
