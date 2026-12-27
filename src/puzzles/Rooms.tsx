import { useEffect, useLayoutEffect, useState, type ReactNode } from "react";
import type { GameKind } from "../storage/contracts";
import { Countdown, type CountdownRound } from "./Countdown";
import { Cryptogram } from "./Cryptogram";
import { KillerSudoku, type KillerPuzzle } from "./KillerSudoku";
import { LetterHive, type Hive } from "./LetterHive";
import { WordLadder, type Ladder } from "./WordLadder";
import { keep, remember } from "./util";

/** What a room is showing, so the app can offer the right controls. */
export interface RoomActivity {
  game: GameKind;
  label: string;
  /** True when the activity plays on the room's saved draft. */
  usesDraft: boolean;
}
export interface RoomProps {
  sessionBar?: ReactNode;
  onActivity?: (activity: RoomActivity) => void;
}

export function useActivityNotice(
  { onActivity }: RoomProps,
  game: GameKind,
  label: string,
  usesDraft: boolean,
) {
  // Before paint, so the activity clock never starts on the wrong game.
  useLayoutEffect(
    () => onActivity?.({ game, label, usesDraft }),
    [onActivity, game, label, usesDraft],
  );
}

export function Tabs<T extends string>({
  label,
  tabs,
  value,
  onChange,
}: {
  label: string;
  tabs: [T, string][];
  value: T;
  onChange: (t: T) => void;
}) {
  return (
    <div className="segmented" role="tablist" aria-label={label}>
      {tabs.map(([id, text]) => (
        <button
          key={id}
          role="tab"
          aria-selected={value === id}
          aria-pressed={value === id}
          onClick={() => onChange(id)}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

function useData<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  useEffect(() => {
    let live = true;
    load().then((d) => live && setData(d));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return data;
}

type NumbersTab = "sudoku" | "killer" | "countdown";
const NUMBERS: [NumbersTab, string][] = [
  ["sudoku", "Sudoku"],
  ["killer", "Killer Sudoku"],
  ["countdown", "Countdown"],
];
export function NumbersRoom({
  sudoku,
  ...room
}: RoomProps & { sudoku: ReactNode }) {
  const [tab, setTab] = useState<NumbersTab>(
    () => remember("numbers-room", { tab: "sudoku" as NumbersTab }).tab,
  );
  useActivityNotice(
    room,
    "sudoku",
    NUMBERS.find(([id]) => id === tab)![1],
    tab === "sudoku",
  );
  const killer = useData(() =>
    import("../content/killer.json").then(
      (m) => m.default as unknown as KillerPuzzle[],
    ),
  );
  const rounds = useData(() =>
    import("../content/countdown.json").then(
      (m) => m.default as unknown as CountdownRound[],
    ),
  );
  const change = (t: NumbersTab) => {
    setTab(t);
    keep("numbers-room", { tab: t });
  };
  return (
    <div className="music-room">
      <Tabs label="Numbers" value={tab} onChange={change} tabs={NUMBERS} />
      {tab === "sudoku" && (
        <>
          {sudoku}
          {room.sessionBar}
        </>
      )}
      {tab === "killer" &&
        (killer ? (
          <KillerSudoku puzzles={killer} />
        ) : (
          <p className="muted">Opening…</p>
        ))}
      {tab === "countdown" &&
        (rounds ? (
          <Countdown rounds={rounds} />
        ) : (
          <p className="muted">Opening…</p>
        ))}
    </div>
  );
}

type WordsTab = "cryptogram" | "hive" | "ladder" | "connections";
const WORDS: [WordsTab, string][] = [
  ["cryptogram", "Cryptogram"],
  ["hive", "Letter Hive"],
  ["ladder", "Word Ladder"],
  ["connections", "Connections"],
];
export function WordsRoom({
  connections,
  ...room
}: RoomProps & { connections: ReactNode }) {
  const [tab, setTab] = useState<WordsTab>(
    () => remember("words-room", { tab: "cryptogram" as WordsTab }).tab,
  );
  useActivityNotice(
    room,
    "connections",
    WORDS.find(([id]) => id === tab)![1],
    tab === "connections",
  );
  const hives = useData(() =>
    import("../content/hives.json").then(
      (m) => (m.default as unknown as { hives: Hive[] }).hives,
    ),
  );
  const ladders = useData(() =>
    import("../content/ladders.json").then(
      (m) =>
        m.default as unknown as {
          ladders: Ladder[];
          dictionary: Record<string, string[]>;
        },
    ),
  );
  const change = (t: WordsTab) => {
    setTab(t);
    keep("words-room", { tab: t });
  };
  return (
    <div className="music-room">
      <Tabs label="Words" value={tab} onChange={change} tabs={WORDS} />
      {tab === "cryptogram" && <Cryptogram />}
      {tab === "hive" &&
        (hives ? (
          <LetterHive hives={hives} />
        ) : (
          <p className="muted">Opening…</p>
        ))}
      {tab === "ladder" &&
        (ladders ? (
          <WordLadder
            ladders={ladders.ladders}
            dictionary={ladders.dictionary}
          />
        ) : (
          <p className="muted">Opening…</p>
        ))}
      {tab === "connections" && (
        <>
          {connections}
          {room.sessionBar}
        </>
      )}
    </div>
  );
}
