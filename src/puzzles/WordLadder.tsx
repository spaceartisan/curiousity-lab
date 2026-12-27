import { activeSince, playTime } from "../activity/play-time";
import { useEffect, useMemo, useRef, useState } from "react";
import { keep, remember } from "./util";
import { useRecord } from "../activity/recorder";

export interface Ladder {
  id: string;
  from: string;
  to: string;
  title: string;
  par: number;
  length: number;
  carroll?: string[];
  example?: string[];
}

interface Saved {
  index: number;
  paths: Record<string, string[]>;
}

const differsByOne = (a: string, b: string) =>
  a.length === b.length && [...a].filter((c, i) => c !== b[i]).length === 1;

export function WordLadder({
  ladders,
  dictionary,
}: {
  ladders: Ladder[];
  dictionary: Record<string, string[]>;
}) {
  const [saved, setSaved] = useState<Saved>(() =>
    remember<Saved>("ladder:v1", { index: 0, paths: {} }),
  );
  const ladder = ladders[saved.index % ladders.length];
  const words = useMemo(
    () => new Set(dictionary[String(ladder.length)] ?? []),
    [dictionary, ladder.length],
  );
  const path = saved.paths[ladder.id] ?? [ladder.from];
  const last = path[path.length - 1];
  const done = last === ladder.to;
  const record = useRecord();
  const opened = useRef({ id: ladder.id, at: playTime(), peeked: false });
  if (opened.current.id !== ladder.id)
    opened.current = { id: ladder.id, at: playTime(), peeked: false };
  const [entry, setEntry] = useState("");
  /** The letter of the last word that is about to change. */
  const [slot, setSlot] = useState(0);
  const [message, setMessage] = useState("");
  const [showAnswer, setShowAnswer] = useState(false);

  function persist(next: Saved) {
    setSaved(next);
    keep("ladder:v1", next);
  }
  function setPath(p: string[]) {
    persist({ ...saved, paths: { ...saved.paths, [ladder.id]: p } });
  }
  function change(letter: string) {
    if (done || slot >= last.length) return;
    climb(last.slice(0, slot) + letter.toLowerCase() + last.slice(slot + 1));
  }
  function climb(w: string) {
    if (w.length !== ladder.length)
      return setMessage(`Each rung has ${ladder.length} letters.`);
    if (!differsByOne(last, w))
      return setMessage(`Change exactly one letter of ${last.toUpperCase()}.`);
    if (!words.has(w) && w !== ladder.to)
      return setMessage(`${w.toUpperCase()} isn’t in this word list.`);
    if (path.includes(w))
      return setMessage("That word is already on the ladder.");
    setMessage("");
    setPath([...path, w]);
    if (w === ladder.to)
      record({
        activity: "ladder",
        item: ladder.id,
        title: ladder.title,
        outcome: "solved",
        seconds: activeSince(opened.current.at),
        detail: {
          steps: path.length,
          par: ladder.par,
          carroll: !!ladder.carroll,
          answerSeen: opened.current.peeked,
          letters: ladder.length,
        },
      });
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        done ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        (e.target instanceof HTMLElement &&
          e.target.matches("input, select, [role=tab]"))
      )
        return;
      if (/^[a-z]$/i.test(e.key)) change(e.key);
      else if (e.key === "ArrowRight") setSlot((slot + 1) % last.length);
      else if (e.key === "ArrowLeft")
        setSlot((slot + last.length - 1) % last.length);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const reference = ladder.carroll ?? ladder.example ?? [];
  const steps = path.length - 1;
  return (
    <div className="ladder">
      <h3 className="ladder-title">{ladder.title}</h3>
      <ol className="ladder-rungs">
        {path.map((w, i) => (
          <li
            key={i}
            className={i === 0 ? "start" : w === ladder.to ? "end" : ""}
          >
            {i === path.length - 1 && !done ? (
              <span
                className="ladder-tiles"
                role="group"
                aria-label={`Change one letter of ${w.toUpperCase()}`}
              >
                {[...w].map((c, k) => (
                  <button
                    key={k}
                    aria-pressed={slot === k}
                    aria-label={`Letter ${k + 1}, ${c.toUpperCase()}`}
                    onClick={() => setSlot(k)}
                  >
                    {c.toUpperCase()}
                  </button>
                ))}
              </span>
            ) : (
              w.toUpperCase()
            )}
          </li>
        ))}
        {!done && <li className="end ghost">{ladder.to.toUpperCase()}</li>}
      </ol>
      {done ? (
        <p className="piy-status" aria-live="polite">
          {message ||
            (done
              ? `Done in ${steps} step${steps === 1 ? "" : "s"}${steps <= ladder.par ? " — as short as it can be." : `; it can be done in ${ladder.par}.`}`
              : `${steps} step${steps === 1 ? "" : "s"} so far · shortest is ${ladder.par}`)}
        </p>
      ) : (
        <div className="dock">
          <p className="piy-status" aria-live="polite">
            {message ||
              (done
                ? `Done in ${steps} step${steps === 1 ? "" : "s"}${steps <= ladder.par ? " — as short as it can be." : `; it can be done in ${ladder.par}.`}`
                : `${steps} step${steps === 1 ? "" : "s"} so far · shortest is ${ladder.par}`)}
          </p>
          <div className="crypto-keys" role="group" aria-label="New letter">
            {"ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map((l) => (
              <button key={l} onClick={() => change(l)}>
                {l}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="actions">
        <button
          disabled={path.length < 2}
          onClick={() => setPath(path.slice(0, -1))}
        >
          Undo last rung
        </button>
        <button
          onClick={() => {
            if (!showAnswer) opened.current.peeked = true;
            setShowAnswer(!showAnswer);
          }}
        >
          {showAnswer
            ? "Hide the answer"
            : ladder.carroll
              ? "Show Carroll’s answer"
              : "Show a shortest ladder"}
        </button>
        <button
          className={done ? "primary" : ""}
          onClick={() => {
            setShowAnswer(false);
            setMessage("");
            setSlot(0);
            persist({ ...saved, index: saved.index + 1 });
          }}
        >
          Another ladder
        </button>
      </div>
      {showAnswer && (
        <p className="ladder-answer">
          {reference.map((w) => w.toUpperCase()).join(" → ")}
        </p>
      )}
      {!done && (
        <details className="ladder-entry">
          <summary>Type the whole word instead</summary>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              climb(entry.trim().toLowerCase());
              setEntry("");
            }}
          >
            <input
              value={entry}
              onChange={(e) =>
                setEntry(
                  e.target.value
                    .replace(/[^a-zA-Z]/g, "")
                    .slice(0, ladder.length),
                )
              }
              maxLength={ladder.length}
              autoCapitalize="characters"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              aria-label="Next word"
              placeholder={"?".repeat(ladder.length)}
            />
            <button
              className="primary"
              type="submit"
              disabled={entry.length !== ladder.length}
            >
              Add
            </button>
          </form>
        </details>
      )}
      <p className="muted">
        Climb from the first word to the last, changing one letter at a time.
        Choose the letter to change, then its replacement. Every rung must be a
        real word.
        {ladder.carroll
          ? " This is one of Lewis Carroll’s own puzzles; he called them Doublets (1879)."
          : ""}
      </p>
    </div>
  );
}
