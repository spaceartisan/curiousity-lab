import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { App } from "../src/App";
import { Differential } from "../src/lab/Differential";
import { freshLab, type LabProgress } from "../src/lab/lab-progress";
import { Countdown, type CountdownRound } from "../src/puzzles/Countdown";
import { WordLadder } from "../src/puzzles/WordLadder";
import { clearState } from "../src/storage/local";

beforeEach(async () => {
  localStorage.clear();
  await clearState("play");
});

describe("Play colours", () => {
  const css = readFileSync("src/play.css", "utf8");
  const tokens = (selector: string) => {
    const start = css.indexOf(`${selector} {`);
    const block = css.slice(start, css.indexOf("}", start));
    return Object.fromEntries(
      [...block.matchAll(/--([\w-]+): (#[0-9a-f]{6});/g)].map((m) => [
        m[1],
        m[2],
      ]),
    );
  };
  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5]
      .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a: string, b: string) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };
  const light = tokens(".play-app");
  const dark = { ...light, ...tokens(".play-app.theme-dark") };
  it.each([
    ["light", light],
    ["dark", dark],
  ])("%s text is at least 7:1 and control edges at least 3:1", (_, t) => {
    for (const surface of ["bg", "sunk", "paper", "raised"]) {
      for (const text of ["ink", "muted"])
        expect(
          contrast(t[text], t[surface]),
          `${text} on ${surface}`,
        ).toBeGreaterThanOrEqual(7);
      expect(contrast(t["control-line"], t[surface])).toBeGreaterThanOrEqual(3);
    }
    for (const room of ["music", "lab", "numbers", "words", "creations"]) {
      expect(contrast(t[room], t.paper), room).toBeGreaterThanOrEqual(7);
      expect(
        contrast(t.ink, t[`${room}-soft`]),
        `${room}-soft`,
      ).toBeGreaterThanOrEqual(7);
    }
    expect(contrast(t["on-select"], t.select)).toBeGreaterThanOrEqual(7);
  });
});

it("keeps an unfinished blood count after leaving the counter", () => {
  let progress: LabProgress = freshLab();
  const counter = () => (
    <Differential
      progress={progress}
      onProgress={(p) => (progress = p)}
      sound={false}
    />
  );
  const first = render(counter());
  fireEvent.click(screen.getByRole("button", { name: /A baby with coughing/ }));
  for (let i = 0; i < 3; i++) {
    fireEvent.click(screen.getByRole("button", { name: /^Lymph/ }));
    first.rerender(counter());
  }
  fireEvent.click(screen.getByRole("button", { name: "Undo last cell" }));
  first.unmount();
  render(counter());
  fireEvent.click(
    screen.getByRole("button", { name: /A baby.*2 cells counted/ }),
  );
  expect(screen.getByText("2 of 100 white cells")).toBeInTheDocument();
});

it("keeps Countdown steps after leaving, and clears them for new numbers", () => {
  const rounds: CountdownRound[] = [
    { id: "a", numbers: [50, 7, 6, 2, 2, 1], target: 697, solution: [] },
    { id: "b", numbers: [25, 3, 4, 5, 8, 9], target: 300, solution: [] },
  ];
  const first = render(<Countdown rounds={rounds} />);
  fireEvent.click(screen.getByRole("button", { name: "50" }));
  fireEvent.click(screen.getByRole("button", { name: "×" }));
  fireEvent.click(screen.getByRole("button", { name: "7" }));
  first.unmount();
  render(<Countdown rounds={rounds} />);
  expect(screen.getByRole("button", { name: "350" })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Undo step" }));
  expect(screen.getByRole("button", { name: "50" })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "New numbers" }));
  expect(screen.getByRole("button", { name: "25" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Undo step" })).toBeDisabled();
});

it("climbs a word ladder by choosing a letter and its replacement", () => {
  render(
    <WordLadder
      ladders={[
        { id: "t", from: "head", to: "tail", title: "T", par: 5, length: 4 },
      ]}
      dictionary={{ 4: ["head", "heal", "tail"] }}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Letter 4, D" }));
  fireEvent.click(screen.getByRole("button", { name: "L" }));
  expect(
    screen.getByRole("group", { name: "Change one letter of HEAL" }),
  ).toBeInTheDocument();
  fireEvent.keyDown(document.body, { key: "x" });
  expect(screen.getByText("HEAX isn’t in this word list.")).toBeInTheDocument();
});

it("offers Pause and New activity only where they act on the game showing, and continues the last activity", async () => {
  render(<App appRole="play" />);
  fireEvent.click(await screen.findByRole("button", { name: /^Numbers/ }));
  expect(screen.getByRole("button", { name: "Pause" })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("tab", { name: "Countdown" }));
  expect(screen.queryByRole("button", { name: "Pause" })).toBeNull();
  expect(screen.queryByRole("button", { name: "New activity" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Back to games" }));
  fireEvent.click(screen.getByRole("button", { name: /^Continue Countdown/ }));
  expect(screen.getByRole("tab", { name: "Countdown" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
});
