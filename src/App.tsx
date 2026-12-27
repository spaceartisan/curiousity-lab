import React, {
  useCallback,
  useLayoutEffect,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  APP_VERSION,
  emptyState,
  type LocalState,
  type Role,
  type GameKind,
  type Draft,
  type Creation,
} from "./storage/contracts";
import { loadState, saveState, clearState } from "./storage/local";
import { SessionReview } from "./insights/SessionReview";
import { Creations } from "./creations/Creations";
import {
  latestNotebookVisit,
  type CollectionFilter,
} from "./creations/collection";
import { Icon } from "./ui/Icon";
import { Sudoku } from "./games/Sudoku";
import {
  generateSudoku,
  sudokuPuzzle,
  sudokuContentVersion,
  type SudokuData,
} from "./games/sudoku-engine";
import { searchBoard, searchPacks } from "./content/words";
import {
  connectionsPuzzle,
  nextConnectionsPack,
  connectionsMode,
  connectionsContentVersion,
} from "./games/connections-engine";
import { Connections, WordSearch } from "./games/Words";
import { Music, type MusicData } from "./games/Music";
import { MusicRoom } from "./music/MusicRoom";
import { LabRoom } from "./lab/LabRoom";
import { ActivityRecorder } from "./activity/recorder";
import {
  GiftShelf,
  SharingQuestion,
  useActivitySync,
} from "./activity/PlayFamily";
import type { Session } from "./storage/contracts";
const NO_SESSIONS: Session[] = [];
import { NumbersRoom, WordsRoom } from "./puzzles/Rooms";
import {
  nextMusicExercise,
  musicPuzzle,
  musicTaskMode,
  musicContentVersion,
} from "./content/music";
import { Laboratory } from "./games/Laboratory";
import {
  observePresentation,
  observeInput,
  withoutRecordedHistory,
} from "./storage/presentation";
import type { Preferences } from "./storage/contracts";
import { withTiming, applyClock } from "./storage/timing";
import { ActivityClock, type ClockSlice } from "./games/activity-clock";
import {
  ClockObserver,
  resumeClockObservations,
} from "./storage/clock-context";
import { stopAudio, playNotes } from "./games/audio";
import { specimens } from "./content/specimens";
import {
  labMode,
  labPuzzle,
  blankLabPage,
  savedLabViews,
  labContentVersion,
  selectLabSlide,
  type LabData,
} from "./content/laboratory";
import { incomingInvitation } from "./family/invitations";
import { FamilySetup } from "./family/FamilySetup";
import { useFamilyConnection } from "./family/useFamilyConnection";
import { removeOldPreparations } from "./storage/old-preparations";
import { clearRooms } from "./storage/rooms";
import { RecoveryPanel } from "./storage/RecoveryPanel";
import {
  parseBackup,
  clearRecovery,
  clearRecoveryHistory,
} from "./storage/recovery";
import { usePlayTime } from "./activity/play-time";
import { useFamilyData } from "./activity/useFamilyData";
import { useEffectiveTheme } from "./ui/theme";
import { clearRecords } from "./activity/store";
import { CompanionHome } from "./companion/CompanionHome";
import { InsightsHome } from "./insights/InsightsHome";
import { keep, remember } from "./puzzles/util";
import "./styles.css";
import "./play.css";
import type { RoomActivity } from "./puzzles/Rooms";
const base = import.meta.env.BASE_URL;
const titles: Record<GameKind, string> = {
  sudoku: "Numbers",
  connections: "Words",
  search: "Word Search",
  music: "Music Studio",
  lab: "My Laboratory",
};
export function relativeTime(utc: string, now = Date.now()) {
  const delta = now - Date.parse(utc);
  if (!Number.isFinite(delta) || delta < 0)
    return "on " + new Date(utc).toLocaleDateString();
  if (delta < 60000) return "just now";
  if (delta < 3600000) return `${Math.floor(delta / 60000)} minutes ago`;
  if (delta < 86400000) return `${Math.floor(delta / 3600000)} hours ago`;
  return "on " + new Date(utc).toLocaleDateString();
}
function newDraft(
  game: GameKind,
  previous?: Draft,
  samePuzzle = false,
  preferences?: Preferences,
): Draft {
  const seed = crypto.getRandomValues(new Uint32Array(1))[0];
  const oldSudoku =
    previous?.game === "sudoku" ? (previous.data as SudokuData) : undefined;
  const oldMusic =
    previous?.game === "music" ? (previous.data as MusicData) : undefined;
  const oldLab =
    previous?.game === "lab" ? (previous.data as LabData) : undefined;
  const data =
    game === "sudoku"
      ? {
          ...generateSudoku(
            oldSudoku?.size || 9,
            samePuzzle && oldSudoku ? oldSudoku.seed : seed,
            oldSudoku?.tier || "Classic",
          ),
          ...(oldSudoku?.largeCells !== undefined
            ? { largeCells: oldSudoku.largeCells }
            : {}),
        }
      : game === "connections"
        ? {
            pack: previous
              ? nextConnectionsPack(
                  (previous.data as { pack: number }).pack,
                  samePuzzle,
                )
              : 0,
            solved: [],
            selected: [],
          }
        : game === "search"
          ? {
              pack: previous
                ? (Number((previous.data as { pack?: number }).pack ?? 0) +
                    (samePuzzle ? 0 : 1)) %
                  searchPacks.length
                : 0,
              found: [],
            }
          : game === "music"
            ? {
                mode: oldMusic?.mode ?? "piano",
                exercise: oldMusic
                  ? nextMusicExercise(oldMusic, samePuzzle)
                  : 0,
                notes:
                  oldMusic?.mode !== "piano" ? (oldMusic?.notes ?? []) : [],
                title: oldMusic?.title ?? "My melody",
                solved: false,
                taps: 0,
                presentation: oldMusic?.presentation ?? "staff",
                tempo: oldMusic?.tempo ?? "comfortable",
                flexibility: oldMusic?.flexibility ?? "gentle",
              }
            : {
                ...blankLabPage(samePuzzle && oldLab ? oldLab.specimen : 0),
                ...savedLabViews(
                  oldLab,
                  samePuzzle && oldLab ? oldLab.specimen : 0,
                ),
                stage: samePuzzle && oldLab ? "microscope" : "desk",
                experience: oldLab?.experience ?? "workbench",
                workflowRevision: 1,
                pages: oldLab?.pages ?? [],
              };
  const draft: Draft = {
    id: crypto.randomUUID(),
    game,
    puzzleId:
      game === "sudoku"
        ? sudokuPuzzle(data as SudokuData)
        : game === "connections"
          ? connectionsPuzzle((data as { pack: number }).pack)
          : game === "search"
            ? searchBoard((data as { pack: number }).pack).id
            : game === "music"
              ? musicPuzzle(data as MusicData)
              : labPuzzle(data as LabData),
    startedAt: new Date().toISOString(),
    activeMs: 0,
    hints: 0,
    undos: 0,
    mode:
      game === "sudoku"
        ? `${oldSudoku?.size || 9}x${oldSudoku?.size || 9}:${oldSudoku?.tier || "Classic"}`
        : game === "connections"
          ? connectionsMode((data as { pack: number }).pack)
          : game === "music"
            ? musicTaskMode(data as MusicData)
            : game === "lab"
              ? labMode(data as LabData)
              : "explore",
    data,
  };
  return preferences
    ? withTiming(
        observePresentation(draft, preferences, true),
        preferences,
        true,
      )
    : draft;
}
function archive(
  state: LocalState,
  draft: Draft,
  outcome: "completed" | "explored" | "unfinished",
): LocalState {
  if (draft.finalized) return state;
  const sessions = state.preferences.history
    ? [
        ...state.sessions,
        {
          id: draft.id,
          schemaVersion: 1 as const,
          appVersion: APP_VERSION,
          contentVersion:
            draft.game === "sudoku"
              ? sudokuContentVersion(draft.data as SudokuData)
              : draft.game === "connections"
                ? connectionsContentVersion(
                    (draft.data as { pack: number }).pack,
                  )
                : draft.game === "search" &&
                    draft.puzzleId !== "quiet-garden-v1"
                  ? "word-search-2"
                  : draft.game === "music"
                    ? musicContentVersion(
                        draft.data as MusicData,
                        draft.puzzleId,
                      )
                    : draft.game === "lab"
                      ? labContentVersion(draft.data as LabData)
                      : "starter-1",
          game: draft.game,
          puzzleId: draft.puzzleId,
          startedAt: draft.startedAt,
          endedAt: new Date().toISOString(),
          activeMs: Math.round(draft.activeMs),
          hints: draft.hints,
          undos: draft.undos,
          outcome,
          mode: draft.mode,
          attempt:
            state.sessions.filter(
              (s) => s.puzzleId === draft.puzzleId && s.mode === draft.mode,
            ).length + 1,
          source: "local-guest" as const,
          ...(draft.clock ? { clock: { ...draft.clock } } : {}),
          ...(draft.presentation ? { presentation: draft.presentation } : {}),
          ...(draft.timing
            ? {
                timing: {
                  ...draft.timing,
                  pausedMs: Math.round(draft.timing.pausedMs),
                },
              }
            : {}),
        },
      ]
    : state.sessions;
  return {
    ...state,
    sessions,
    drafts: { ...state.drafts, [draft.game]: { ...draft, finalized: true } },
  };
}
export class Boundary extends React.Component<
  { children: React.ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <main>
        <h1>Let's take a fresh look.</h1>
        <p>This screen could not open. Your saved data has not been deleted.</p>
        <button onClick={() => location.reload()}>Reload the app</button>
      </main>
    ) : (
      this.props.children
    );
  }
}
export function InstallPage() {
  return (
    <main className="install-page">
      <div className="brand">
        <Icon name="lab" />
        <span>Curiosity Lab</span>
      </div>
      <h1>
        A little room
        <br />
        for discovery.
      </h1>
      <p>
        Games, music, and a familiar laboratory desk.
        <br />
        Choose an installation link during setup.
      </p>
      <div className="install-links">
        {(["play", "companion", "insights"] as Role[]).map((r) => (
          <a className="install-link" href={base + r + "/"} key={r}>
            <Icon name={r === "play" ? "creations" : r} />
            <strong>
              {r === "play"
                ? "Play"
                : r === "companion"
                  ? "Companion"
                  : "Insights"}
            </strong>
            <span>
              {r === "play"
                ? "Open games"
                : r === "companion"
                  ? "Open companion view"
                  : "Open insights view"}{" "}
              →
            </span>
          </a>
        ))}
      </div>
      <p className="muted">
        Play works without an account. Nothing is shared with family until Play
        is connected and its player agrees.
      </p>
    </main>
  );
}
const ROOM_ICON: Partial<Record<string, string>> = {
  sudoku: "numbers",
  connections: "words",
  search: "search",
  music: "music",
  lab: "lab",
};
const ROOM_LINE: Partial<Record<string, string>> = {
  sudoku: "Puzzles with numbers",
  connections: "Puzzles with words",
  search: "Puzzles with words",
  music: "Listen, read and play",
  lab: "Bench, smear and slide",
};
function greeting(now = new Date()) {
  const h = now.getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}
/** Each Play room has its own colour; see [data-room] in styles.css. */
const ROOM_OF: Partial<Record<string, string>> = {
  sudoku: "numbers",
  connections: "words",
  search: "words",
  music: "music",
  lab: "lab",
  creations: "creations",
};
export function App({ appRole }: { appRole: Role }) {
  const family = useFamilyConnection(appRole);
  const connected = family.connection.status === "approved";
  const [state, setState] = useState<LocalState | null>(null),
    [error, setError] = useState(""),
    [saved, setSaved] = useState(false),
    [screen, setScreen] = useState<
      GameKind | "home" | "settings" | "connect" | "creations"
    >(incomingInvitation ? "connect" : "home"),
    [paused, setPaused] = useState(false),
    [demo, setDemo] = useState(false),
    [review, setReview] = useState<LocalState | null>(null),
    [updateReady, setUpdateReady] = useState<ServiceWorker | null>(null);
  // Which activity inside the room is showing. Only some of them use the
  // room's saved draft; the clock and session buttons belong to those alone.
  const [activity, setActivity] = useState<RoomActivity | null>(null);
  const [creationFilter, setCreationFilter] = useState<CollectionFilter>("all");
  const [reviewRevision, setReviewRevision] = useState(0);
  const [restoreEpoch, setRestoreEpoch] = useState(0);
  const [restoreBusy, setRestoreBusy] = useState(false);
  const sync = useActivitySync(
    family,
    appRole === "play" ? (state?.sessions ?? NO_SESSIONS) : NO_SESSIONS,
  );
  const shared = useFamilyData(family, appRole !== "play" && demo);
  usePlayTime(paused);
  const theme = useEffectiveTheme(state?.preferences.theme ?? "system");
  const stateRef = useRef(state),
    screenRef = useRef(screen),
    clock = useRef(
      new ActivityClock(
        performance.now(),
        !document.hidden,
        new ClockObserver(),
      ),
    ),
    heading = useRef<HTMLHeadingElement>(null);
  stateRef.current = state;
  screenRef.current = screen;
  useEffect(() => {
    if (appRole === "play") void removeOldPreparations().catch(() => {});
    let active = true;
    loadState(appRole)
      .then((s) => {
        if (active) setState(resumeClockObservations(s));
      })
      .catch(() => {
        if (active)
          setError(
            "Saved data could not be opened. It has not been deleted. Try reloading, or export an existing backup before starting fresh.",
          );
      });
    return () => {
      active = false;
    };
  }, [appRole]);
  useEffect(() => {
    if (!state || restoreBusy) return;
    setSaved(false);
    const timer = setTimeout(() => {
      saveState(state)
        .then(() => {
          if (stateRef.current === state) {
            setSaved(true);
            setError("");
          }
        })
        .catch(() =>
          setError(
            "This device could not save your latest changes. Keep this page open and download a backup in Settings.",
          ),
        );
    }, 200);
    return () => clearTimeout(timer);
  }, [state, restoreBusy]);
  useEffect(() => {
    heading.current?.focus();
    stopAudio();
    setPaused(false);
  }, [screen]);
  function addTime(slice: ClockSlice | null) {
    if (slice) setState((s) => (s ? applyClock(s, slice) : s));
  }
  function flushClock(detach = false) {
    addTime(
      detach
        ? clock.current.bind(performance.now(), null)
        : clock.current.drain(performance.now()),
    );
  }
  const showActivity = useCallback((next: RoomActivity) => {
    setActivity(next);
    keep("last-place", { game: screenRef.current, label: next.label });
  }, []);
  const draftShowing =
    screen === "search" || (activity?.game === screen && activity.usesDraft);
  const clockGame =
    screen in titles && draftShowing ? (screen as GameKind) : null;
  const clockDraft = clockGame ? state?.drafts[clockGame] : undefined;
  useLayoutEffect(() => {
    const target =
      clockGame &&
      clockDraft &&
      !clockDraft.finalized &&
      state?.preferences.history
        ? { game: clockGame, id: clockDraft.id }
        : null;
    addTime(clock.current.bind(performance.now(), target, paused));
  }, [
    clockGame,
    clockDraft?.id,
    clockDraft?.finalized,
    state?.preferences.history,
    paused,
    restoreEpoch,
  ]);
  useEffect(() => {
    const interacted = () => addTime(clock.current.onInput(performance.now()));
    const visibility = () => {
      addTime(clock.current.onVisibility(performance.now(), !document.hidden));
      if (document.hidden) stopAudio();
    };
    const flush = () => {
      const slice = clock.current.drain(performance.now());
      setState((current) => {
        if (!current) return current;
        const next = applyClock(current, slice);
        stateRef.current = next;
        void saveState(next).catch(() => undefined);
        return next;
      });
    };
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", flush);
    for (const event of ["pointerdown", "keydown"] as const)
      document.addEventListener(event, interacted);
    const timer = setInterval(
      () => addTime(clock.current.drain(performance.now())),
      1000,
    );
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", flush);
      for (const event of ["pointerdown", "keydown"] as const)
        document.removeEventListener(event, interacted);
    };
  }, []);
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register(base + appRole + "/sw.js", { scope: base + appRole + "/" })
      .then((reg) => {
        if (reg.waiting) setUpdateReady(reg.waiting);
        reg.addEventListener("updatefound", () => {
          const worker = reg.installing;
          worker?.addEventListener("statechange", () => {
            if (
              worker.state === "installed" &&
              navigator.serviceWorker.controller
            )
              setUpdateReady(worker);
          });
        });
      })
      .catch(() =>
        setError(
          "Offline setup could not finish. Games still work while this page is open.",
        ),
      );
  }, [appRole]);
  // Play sets its own type size and contrast; the other apps are unaffected.
  const textSize = state?.preferences.textSize ?? "normal";
  useLayoutEffect(() => {
    document.documentElement.dataset.app = appRole;
    document.documentElement.dataset.text = textSize;
  }, [appRole, textSize]);
  function open(game: GameKind) {
    flushClock();
    if (game === "search")
      keep("last-place", { game: "search", label: "Word Search" });
    setState((s) =>
      s
        ? {
            ...s,
            drafts: {
              ...s.drafts,
              [game]: withTiming(
                observePresentation(
                  s.drafts[game] ??
                    newDraft(game, undefined, false, s.preferences),
                  s.preferences,
                ),
                s.preferences,
              ),
            },
          }
        : s,
    );
    setScreen(game);
  }
  function replay(samePuzzle = false) {
    flushClock(true);
    if (!state || !(screen in titles)) return;
    const game = screen as GameKind;
    setState((s) => {
      if (!s) return s;
      const old = s.drafts[game];
      const archived = old ? archive(s, old, "unfinished") : s;
      return {
        ...archived,
        drafts: {
          ...archived.drafts,
          [game]: newDraft(game, old, samePuzzle, s.preferences),
        },
      };
    });
  }
  function update(
    data: unknown,
    metrics?: { hint?: boolean; undo?: boolean; mode?: string; view?: boolean },
  ) {
    flushClock();
    const game = screen as GameKind;
    setState((s) => {
      if (!s) return s;
      const old = s.drafts[game];
      if (!old) return s;
      let d = old;
      let next = s;
      const newContent =
        (game === "sudoku" &&
          (data as { seed: number }).seed !==
            (old.data as { seed: number }).seed) ||
        (game === "connections" &&
          (data as { pack: number }).pack !==
            (old.data as { pack: number }).pack) ||
        (game === "music" &&
          (data as MusicData).exercise !== (old.data as MusicData).exercise);
      const newSpecimen =
        game === "lab" &&
        (data as { specimen: number }).specimen !==
          (old.data as { specimen: number }).specimen;
      if (
        (old.finalized && !metrics?.view) ||
        newContent ||
        newSpecimen ||
        (metrics?.mode && metrics.mode !== old.mode)
      ) {
        next = archive(s, old, "unfinished");
        d = {
          ...newDraft(game),
          data,
          puzzleId:
            game === "sudoku"
              ? sudokuPuzzle(data as SudokuData)
              : game === "connections"
                ? connectionsPuzzle((data as { pack: number }).pack)
                : game === "lab"
                  ? labPuzzle(data as LabData)
                  : game === "music"
                    ? musicPuzzle(data as MusicData)
                    : old.puzzleId,
          mode: metrics?.mode || old.mode,
        };
        d = withTiming(
          observePresentation(d, s.preferences, true),
          s.preferences,
          true,
        );
      }
      return {
        ...next,
        drafts: {
          ...next.drafts,
          [game]: observePresentation(
            {
              ...d,
              data,
              hints: s.preferences.history
                ? d.hints + (metrics?.hint ? 1 : 0)
                : 0,
              undos: s.preferences.history
                ? d.undos + (metrics?.undo ? 1 : 0)
                : 0,
            },
            s.preferences,
          ),
        },
      };
    });
  }
  function finish(outcome: "completed" | "explored" | "unfinished") {
    flushClock(true);
    const game = screen as GameKind;
    setState((s) =>
      s && s.drafts[game]
        ? archive(
            s,
            withTiming(
              observePresentation(s.drafts[game]!, s.preferences),
              s.preferences,
            ),
            outcome,
          )
        : s,
    );
  }
  function create(item: Omit<Creation, "id" | "savedAt">) {
    setState((s) =>
      s
        ? {
            ...s,
            creations: [
              ...s.creations,
              {
                ...item,
                id: crypto.randomUUID(),
                savedAt: new Date().toISOString(),
              },
            ],
          }
        : s,
    );
  }
  function openCreations(filter: CollectionFilter = "all") {
    setCreationFilter(filter);
    setScreen("creations");
  }
  function revisitCreation(c: Creation) {
    const index = specimens.findIndex((asset) => asset.id === c.specimenId);
    if (index < 0) {
      setError(
        "This specimen is not available in the current content pack. Your note is preserved.",
      );
      return;
    }
    setState((s) => {
      if (!s) return s;
      const data: LabData = {
        specimen: index,
        stage: "microscope",
        zoom: c.zoom || 1,
        pan: c.pan || [0, 0],
        observations: c.observations || [],
        text: c.text || "",
        ...(c.views !== undefined
          ? { views: c.views.map((v) => ({ ...v, pan: [...v.pan] })) }
          : {}),
        pages: s.drafts.lab
          ? selectLabSlide(
              s.drafts.lab.data as LabData,
              index,
              c.labExperience ?? "workbench",
              "microscope",
            ).pages
          : [],
        ...(c.labWorkflowVersion === 1
          ? { workflowRevision: 1, experience: c.labExperience ?? "workbench" }
          : {}),
      };
      const next = s.drafts.lab ? archive(s, s.drafts.lab, "unfinished") : s;
      return {
        ...next,
        creations: next.creations.map((entry) =>
          entry.id === c.id
            ? { ...entry, lastViewedAt: new Date().toISOString() }
            : entry,
        ),
        drafts: {
          ...next.drafts,
          lab: {
            ...newDraft("lab", undefined, false, s.preferences),
            data,
            puzzleId: labPuzzle(data),
            mode: labMode(data),
          },
        },
      };
    });
    keep("lab-room-tab", { tab: "microscope" });
    setScreen("lab");
  }
  async function importFile(file: File, inspect = false) {
    try {
      const parsed = await parseBackup(file, inspect ? "play" : appRole);
      if (inspect) {
        setReview(parsed);
        setReviewRevision((n) => n + 1);
        return;
      }
    } catch {
      setError(
        "This file is not a supported backup for this app. Your existing data is unchanged.",
      );
    }
  }
  if (!state)
    return (
      <main>
        <h1>Curiosity Lab</h1>
        <p>{error || "Opening your desk…"}</p>
        {error && (
          <>
            <button onClick={() => location.reload()}>Try again</button>
            <button
              onClick={() => {
                if (
                  window.confirm(
                    "Remove the unreadable local save and start fresh?",
                  )
                ) {
                  void clearState(appRole).then(() => {
                    setState(emptyState(appRole));
                    setError("");
                  });
                }
              }}
            >
              Start fresh
            </button>
          </>
        )}
      </main>
    );
  const prefs = state.preferences;
  const changePrefs = (p: Partial<typeof prefs>) => {
    flushClock(p.history !== undefined);
    setState((s) => {
      if (!s) return s;
      const drafts =
        p.history !== undefined && p.history !== s.preferences.history
          ? Object.fromEntries(
              Object.entries(s.drafts).map(([key, d]) => [
                key,
                {
                  ...d,
                  presentation: undefined,
                  timing: undefined,
                  clock: undefined,
                  id: crypto.randomUUID(),
                  startedAt: new Date().toISOString(),
                  activeMs: 0,
                  hints: 0,
                  undos: 0,
                },
              ]),
            )
          : s.drafts;
      const preferences = { ...s.preferences, ...p };
      const active = screenRef.current;
      const nextDrafts = { ...drafts };
      if (active in titles && nextDrafts[active as GameKind])
        nextDrafts[active as GameKind] = withTiming(
          observePresentation(nextDrafts[active as GameKind]!, preferences),
          preferences,
        );
      return { ...s, drafts: nextDrafts, preferences };
    });
  };
  const lastPlace = remember("last-place", {
    game: "" as GameKind,
    label: "",
  });
  const game = screen in titles ? (screen as GameKind) : null;
  const draft = game ? state.drafts[game] : null;
  const recordInput = (method: string, target: EventTarget) => {
    if (
      // Pause, Finish and New are about the session, not the game.
      (target instanceof Element && target.closest(".session-actions")) ||
      !game ||
      !draft ||
      paused ||
      !prefs.history ||
      draft.finalized ||
      document.visibilityState === "hidden"
    )
      return;
    const id = draft.id;
    setState((s) => {
      const current = s?.drafts[game];
      if (!s || !current || current.id !== id) return s;
      const next = observeInput(current, s.preferences, method);
      return next === current
        ? s
        : { ...s, drafts: { ...s.drafts, [game]: next } };
    });
  };
  const props = draft
    ? {
        draft,
        update,
        finish,
        create,
        replay: () => replay(),
        repeat: () => replay(true),
      }
    : null;
  const backButton = (
    <button
      className="back-button"
      disabled={restoreBusy}
      onClick={() => setScreen("home")}
    >
      <Icon name="back" small />
      {appRole === "play" ? "Back to games" : "Back to overview"}
    </button>
  );
  const sessionBar = game && (
    <div className="actions session-actions">
      <button
        onClick={() => {
          stopAudio();
          setPaused(true);
        }}
      >
        Pause
      </button>
      <button
        onClick={() => {
          finish(
            game === "lab" || game === "music" ? "explored" : "unfinished",
          );
          setScreen("home");
        }}
      >
        Finish for now
      </button>
      <button
        onClick={() => {
          if (
            window.confirm(
              "Start a new activity? Your current attempt will finish.",
            )
          )
            replay();
        }}
      >
        New activity
      </button>
    </div>
  );
  return (
    <ActivityRecorder enabled={appRole === "play" && prefs.history}>
      <div
        className={`app theme-${theme} text-${prefs.textSize}${appRole === "play" ? " play-app" : ""}`}
        data-room={ROOM_OF[screen] ?? (screen === "home" ? "home" : undefined)}
      >
        <a className="skip-link" href="#content">
          Skip to content
        </a>
        <header className="topbar">
          <button
            className="brand"
            disabled={restoreBusy}
            onClick={() => setScreen("home")}
            aria-label="Curiosity Lab home"
          >
            <Icon name="lab" />
            <span>
              Curiosity Lab{" "}
              <small>
                {appRole === "play"
                  ? "Play"
                  : appRole === "companion"
                    ? "Companion"
                    : "Insights"}
              </small>
            </span>
          </button>
          <div className="topbar-actions">
            <button
              className="icon-button"
              onClick={() =>
                changePrefs({ theme: theme === "dark" ? "light" : "dark" })
              }
              aria-label={
                theme === "dark"
                  ? "Switch to light theme"
                  : "Switch to dark theme"
              }
              title={theme === "dark" ? "Light theme" : "Dark theme"}
            >
              <Icon name={theme === "dark" ? "sun" : "moon"} small />
              {appRole === "play" && (
                <span>{theme === "dark" ? "Light" : "Dark"}</span>
              )}
            </button>
            <button
              className="settings-button"
              disabled={restoreBusy}
              onClick={() => setScreen("settings")}
            >
              <Icon name="settings" small />
              Settings
            </button>
          </div>
        </header>
        <main id="content">
          {error && (
            <p className="notice" role="alert">
              {error}
            </p>
          )}
          {updateReady && (
            <div className="notice">
              An update is ready. Your progress is saved before updating.{" "}
              <button
                onClick={async () => {
                  try {
                    await saveState(state);
                    navigator.serviceWorker.addEventListener(
                      "controllerchange",
                      () => location.reload(),
                      { once: true },
                    );
                    updateReady.postMessage({ type: "ACTIVATE_UPDATE" });
                  } catch {
                    setError(
                      "Please download a backup before updating; your latest save could not be written.",
                    );
                  }
                }}
              >
                Update now
              </button>
            </div>
          )}
          {screen !== "home" && !game && backButton}
          {screen === "home" && appRole === "play" ? (
            <>
              <section className="welcome play-welcome">
                <div>
                  <p className="today">
                    <span>{greeting()}</span>
                    {new Date().toLocaleDateString(undefined, {
                      weekday: "long",
                      month: "long",
                      day: "numeric",
                    })}
                  </p>
                  <h1 ref={heading} tabIndex={-1}>
                    What would you like to explore?
                  </h1>
                </div>
              </section>
              {connected && (
                <div className="connection-note" role="status">
                  Connected to your family.{" "}
                  {sync.sharing
                    ? "What you finish is shared with them."
                    : "Nothing is shared unless you choose to."}
                </div>
              )}
              {sync.needsDecision && (
                <SharingQuestion
                  onAnswer={(on) => {
                    sync.decide(on);
                    if (on) changePrefs({ history: true, welcomeDone: true });
                  }}
                />
              )}
              <GiftShelf
                family={family}
                familyId={sync.familyId}
                onOpenRoom={(room) => open(room)}
              />
              {!prefs.welcomeDone && (
                <div className="welcome-note">
                  <strong>Make yourself at home.</strong>
                  <p>
                    Your puzzles and creations save on this device. Activity
                    history is optional and can be switched off in Settings. It
                    is shared with your family only if you say yes when asked.
                  </p>
                  <div className="actions">
                    <button
                      className="primary"
                      onClick={() =>
                        changePrefs({ welcomeDone: true, history: false })
                      }
                    >
                      Play without activity history
                    </button>
                    <button
                      onClick={() =>
                        changePrefs({ welcomeDone: true, history: true })
                      }
                    >
                      Keep activity history on this device
                    </button>
                  </div>
                </div>
              )}
              {lastPlace.game in titles && state.drafts[lastPlace.game] && (
                <button
                  className="continue-card"
                  data-room={ROOM_OF[lastPlace.game]}
                  onClick={() => open(lastPlace.game as GameKind)}
                >
                  <span>
                    <strong>Continue {lastPlace.label}</strong>
                    <small>Pick up where you left off</small>
                  </span>
                  <Icon name="arrow" />
                </button>
              )}
              <div className="library-grid">
                {[
                  {
                    title: "Numbers",
                    icon: "numbers",
                    room: "numbers",
                    text: "Sudoku, Killer Sudoku and Countdown.",
                    game: "sudoku",
                  },
                  {
                    title: "Words",
                    icon: "words",
                    room: "words",
                    text: "Cryptograms, Letter Hive and word ladders.",
                    game: "connections",
                  },
                  {
                    title: "Music",
                    icon: "music",
                    room: "music",
                    text: "Name the piece, then play it yourself.",
                    game: "music",
                  },
                  {
                    title: "My Laboratory",
                    icon: "lab",
                    room: "lab",
                    text: "Bench unknowns and blood differentials.",
                    game: "lab",
                  },
                  {
                    title: "My Creations",
                    icon: "creations",
                    room: "creations",
                    text: "Your melodies and lab notebook.",
                    game: "creations",
                  },
                ].map((card, i) => {
                  const previous = state.sessions
                    .filter((s) => s.game === card.game)
                    .at(-1);
                  return (
                    <button
                      key={card.title}
                      className={`library-card card-${i}`}
                      data-room={card.room}
                      onClick={() =>
                        card.game === "creations"
                          ? openCreations()
                          : open(card.game as GameKind)
                      }
                    >
                      <span className="card-top">
                        <span className="room-badge">
                          <Icon name={card.icon} />
                        </span>
                        <span className="card-go">
                          <Icon name="arrow" small />
                        </span>
                      </span>
                      <h2>{card.title}</h2>
                      <p>{card.text}</p>
                      {(card.game === "creations" || previous) && (
                        <span className="card-history">
                          {card.game === "creations"
                            ? `${state.creations.length} saved creations`
                            : `Last played: ${relativeTime(previous!.endedAt)}`}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              <button
                className="word-choice"
                data-room="words"
                onClick={() => open("search")}
              >
                <span className="room-badge">
                  <Icon name="search" small />
                </span>
                <span>
                  <strong>Word Search</strong>
                  <small>Another way to enjoy words</small>
                </span>
                <Icon name="arrow" small />
              </button>
            </>
          ) : screen === "home" ? (
            <>
              <section className="welcome">
                <p className="eyebrow">
                  {appRole === "companion"
                    ? "A companion to curiosity"
                    : "A thoughtful view of activity"}
                </p>
                <h1 ref={heading} tabIndex={-1}>
                  {appRole === "companion" ? (
                    <>
                      The little things
                      <br />
                      worth sharing.
                    </>
                  ) : (
                    <>
                      Keep the context.
                      <br />
                      Follow the curiosity.
                    </>
                  )}
                </h1>
                <p>
                  {appRole === "companion"
                    ? "What she has been up to, things to talk about, and a way to send her something."
                    : "Patterns over weeks on comparable tasks. Descriptive, never a score."}
                </p>
              </section>
              <div
                className={`empty-family${shared.load === "live" || shared.load === "fictional" ? " compact" : ""}`}
              >
                <Icon name={appRole} />
                <h2>
                  {shared.load === "fictional"
                    ? "Fictional example · No family data"
                    : connected
                      ? "Connected to your family"
                      : family.connection.status === "checking"
                        ? "Checking your family connection…"
                        : family.connection.status === "revoked"
                          ? "This device’s connection was removed"
                          : family.connection.status === "unavailable"
                            ? "Family connection could not be checked"
                            : "Family sharing is not connected"}
                </h2>
                <p>
                  {shared.load === "fictional"
                    ? "A made-up family, so you can see how this works. Nothing here is real and nothing is saved."
                    : shared.load === "live"
                      ? shared.data?.records.length
                        ? "Activity from Play appears here a minute or so after she finishes something."
                        : "Connected. Nothing has been shared from Play yet. Her iPad asks her once whether to share."
                      : shared.load === "waiting"
                        ? "Loading shared activity…"
                        : shared.load === "unavailable"
                          ? "Shared activity couldn’t be loaded. If the Firestore rules were just changed, check that they were published."
                          : "Connect once to join your family. Activity stays on Play’s device until she agrees to share it."}
                </p>
                <div className="actions">
                  {shared.load !== "fictional" && (
                    <button
                      className={connected ? undefined : "primary"}
                      onClick={() => setScreen("connect")}
                    >
                      {connected
                        ? "Manage family connection"
                        : appRole === "insights"
                          ? "Connect your family"
                          : "Enter a connection code"}
                    </button>
                  )}
                  <button onClick={() => setDemo(!demo)}>
                    {demo
                      ? "Close fictional example"
                      : "View a fictional example"}
                  </button>
                </div>
              </div>
              {shared.data &&
                (appRole === "companion" ? (
                  <CompanionHome family={shared} />
                ) : (
                  <InsightsHome family={shared} />
                ))}
              {appRole === "insights" && (
                <>
                  <section className="subtle-panel local-export-review">
                    <h2>Review a local Play export</h2>
                    <p>
                      Choose a backup from Play to inspect it in this tab. It is
                      not uploaded, merged, or stored in Insights.
                    </p>
                    <label className="file-control">
                      Open Play JSON backup
                      <input
                        type="file"
                        accept=".json,application/json"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) void importFile(file, true);
                          e.target.value = "";
                        }}
                      />
                    </label>
                    {review && (
                      <SessionReview
                        key={reviewRevision}
                        review={review}
                        onClose={() => setReview(null)}
                      />
                    )}
                  </section>
                  <section className="subtle-panel">
                    <h2>Installation links</h2>
                    <div className="actions">
                      {(["play", "companion", "insights"] as Role[]).map(
                        (r) => (
                          <a href={base + r + "/"} key={r}>
                            Curiosity Lab — {r[0].toUpperCase() + r.slice(1)}
                          </a>
                        ),
                      )}
                    </div>
                  </section>
                </>
              )}
            </>
          ) : null}
          {screen === "connect" && (
            <div className="connection-page">
              <h1 ref={heading} tabIndex={-1}>
                {appRole === "insights"
                  ? "Connect your family"
                  : "Connect your app"}
              </h1>
              <FamilySetup role={appRole} context={family} />
            </div>
          )}
          {screen === "settings" && (
            <>
              <p className="eyebrow">A comfortable place to play</p>
              <h1 ref={heading} tabIndex={-1}>
                Settings
              </h1>
              <div className="settings-grid">
                <section>
                  <h2>Look & sound</h2>
                  <label>
                    Theme{" "}
                    <select
                      value={prefs.theme}
                      onChange={(e) =>
                        changePrefs({
                          theme: e.target.value as typeof prefs.theme,
                        })
                      }
                    >
                      <option value="system">Match this device</option>
                      <option value="light">Light</option>
                      <option value="dark">Dark</option>
                    </select>
                  </label>
                  <label>
                    Text size{" "}
                    <select
                      value={prefs.textSize}
                      onChange={(e) =>
                        changePrefs({
                          textSize: e.target.value as "normal" | "large",
                        })
                      }
                    >
                      <option value="normal">Comfortable</option>
                      <option value="large">Larger</option>
                    </select>
                  </label>
                  <label className="check-label">
                    <input
                      type="checkbox"
                      checked={prefs.sound}
                      onChange={(e) => {
                        stopAudio();
                        changePrefs({ sound: e.target.checked });
                      }}
                    />
                    Sound on
                  </label>
                  <label>
                    Volume{" "}
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.05"
                      value={prefs.volume}
                      onChange={(e) =>
                        changePrefs({ volume: Number(e.target.value) })
                      }
                    />
                  </label>
                  <button
                    disabled={!prefs.sound}
                    onClick={() =>
                      playNotes([0, 2, 4], prefs.volume).catch(() =>
                        setError(
                          "Sound could not start. Check your device volume and try again.",
                        ),
                      )
                    }
                  >
                    Try a few notes
                  </button>
                </section>
                <section>
                  <h2>Your data, your choice</h2>
                  <p>
                    Puzzle progress and things you save stay on this device.
                    Optional history records active time, visible pause time,
                    puzzle version, hints, undo counts and observed theme/text
                    settings and Sudoku square-size choices, plus broad touch,
                    mouse, pen or keyboard categories used within game controls.
                    Music also records sound, volume, notation, pace and
                    rhythm-flexibility settings, including changes. No
                    keystrokes or audio recordings are collected.
                  </p>
                  {appRole === "play" && (
                    <p>
                      {sync.sharing
                        ? "Sharing is on: when you finish an activity, a short record of it (what it was, when, how long and how it went) is sent to your family’s private online space. Puzzles in progress, creations and notes are not sent."
                        : "Nothing is sent from this device unless you share with your family. If you do, a short record of each finished activity (what it was, when, how long and how it went) goes to your family’s private online space. Puzzles in progress, creations and notes are never sent."}
                    </p>
                  )}
                  <label className="check-label">
                    <input
                      type="checkbox"
                      checked={prefs.history}
                      onChange={(e) =>
                        changePrefs({ history: e.target.checked })
                      }
                    />
                    Keep activity history on this device
                  </label>
                  <p className="muted">
                    Switching off stops new history records. Existing history
                    stays until you clear it. Saved progress and creations keep
                    working.
                  </p>
                  <button
                    disabled={restoreBusy}
                    onClick={async () => {
                      if (
                        window.confirm(
                          sync.familyId
                            ? "Clear recorded activity history from this device? Saved puzzles and creations will remain. Anything already shared stays with your family; they can delete it in Insights."
                            : "Clear recorded activity history? Saved puzzles and creations will remain.",
                        )
                      ) {
                        try {
                          if (appRole === "play") await clearRecords();
                          await clearRecoveryHistory(appRole);
                          setState((s) => (s ? withoutRecordedHistory(s) : s));
                        } catch {
                          setError(
                            "Your history could not be fully cleared. Please try again.",
                          );
                        }
                      }
                    }}
                  >
                    Clear activity history
                  </button>
                </section>
                <FamilySetup role={appRole} context={family} />
                {appRole === "play" && sync.familyId && (
                  <section className="sharing-settings">
                    <h2>Sharing with the family</h2>
                    <p>
                      {sync.sharing
                        ? "On. Finished puzzles, pieces and lab work are shared with the family."
                        : "Off. Nothing new is being shared. If you turn it on, the activity history already on this device is shared too."}
                      {sync.sharing && sync.lastSync
                        ? ` Last shared ${relativeTime(sync.lastSync)}.`
                        : ""}
                      {sync.sharing && sync.failing
                        ? " Waiting for a connection; it will try again."
                        : ""}
                    </p>
                    <p className="muted">
                      Stopping doesn’t take back what was already shared. The
                      family can delete that in Insights.
                    </p>
                    <button
                      onClick={() => {
                        sync.decide(!sync.sharing);
                        if (!sync.sharing) changePrefs({ history: true });
                      }}
                    >
                      {sync.sharing ? "Stop sharing" : "Share with the family"}
                    </button>
                  </section>
                )}
                <RecoveryPanel
                  onRestoreBusy={setRestoreBusy}
                  role={appRole}
                  state={state}
                  onRestore={(next) => {
                    setRestoreEpoch((epoch) => epoch + 1);
                    setState(resumeClockObservations(next));
                    setError("");
                  }}
                />
                <section>
                  <h2>Remove local data</h2>
                  <button
                    disabled={restoreBusy}
                    onClick={async () => {
                      if (
                        window.confirm(
                          "Remove all local data for this app, including progress in every puzzle and room, creations, and history? Download a backup first if you want to keep it. Your family connection stays, and anything already shared is not deleted.",
                        )
                      ) {
                        try {
                          await clearRecovery(appRole);
                          await clearRooms(appRole);
                          await clearState(appRole);
                          setState(emptyState(appRole));
                          setScreen("home");
                        } catch {
                          setError(
                            "Local data could not be fully removed. Please try again.",
                          );
                        }
                      }
                    }}
                  >
                    Remove this app’s local data
                  </button>
                </section>
                <section>
                  <h2>Install this app</h2>
                  <p>
                    On iPhone or iPad: open this app link in Safari, tap Share,
                    then Add to Home Screen. On Android or desktop: use the
                    browser’s Install app option when offered.
                  </p>
                  <p>
                    Each role has its own icon and launch link. Installation on
                    the family’s actual devices still needs verification.
                  </p>
                  <p className="muted">
                    Version {APP_VERSION} · Local recovery
                  </p>
                </section>
              </div>
            </>
          )}
          {screen === "creations" && (
            <>
              <p className="eyebrow">Made and discovered by you</p>
              <h1 className="collection-heading" ref={heading} tabIndex={-1}>
                {creationFilter === "notebook"
                  ? "My Lab Notebook"
                  : creationFilter === "melody"
                    ? "My Melodies"
                    : "My Creations"}
              </h1>
              <Creations
                creations={state.creations}
                filter={creationFilter}
                onFilter={setCreationFilter}
                relativeTime={relativeTime}
                sound={prefs.sound}
                volume={prefs.volume}
                onSound={(sound) => changePrefs({ sound })}
                onVolume={(volume) => changePrefs({ volume })}
                onMusic={() => open("music")}
                onLab={() => open("lab")}
                onRevisit={revisitCreation}
                onHear={(c) => {
                  if (prefs.sound)
                    void playNotes(c.notes || [], prefs.volume).catch(() =>
                      setError(
                        "Sound could not start. Check your volume and try again.",
                      ),
                    );
                  else setError("Turn sound on here to hear your melody.");
                }}
                onRemove={(c) => {
                  if (window.confirm("Remove this saved creation?"))
                    setState((s) =>
                      s
                        ? {
                            ...s,
                            creations: s.creations.filter((x) => x.id !== c.id),
                          }
                        : s,
                    );
                }}
              />
            </>
          )}
          {game && props && (
            <>
              <div className="game-heading">
                {backButton}
                <div className="room-title">
                  <span className="room-badge large">
                    <Icon name={ROOM_ICON[game] ?? "lab"} />
                  </span>
                  <div>
                    <p className="eyebrow">{ROOM_LINE[game]}</p>
                    <h1 ref={heading} tabIndex={-1}>
                      {titles[game]}
                    </h1>
                  </div>
                </div>
              </div>
              {paused && (
                <section className="pause-panel">
                  <h2>Your place is kept.</h2>
                  <p>Come back whenever you like.</p>
                  <button className="primary" onClick={() => setPaused(false)}>
                    Resume
                  </button>
                </section>
              )}
              {/* Stays mounted while paused, so nothing on the board is lost. */}
              <section
                className="game-surface"
                hidden={paused}
                onPointerDownCapture={(e) =>
                  recordInput(e.pointerType, e.target)
                }
                onKeyDownCapture={(e) => {
                  if (
                    !e.altKey &&
                    !e.metaKey &&
                    !e.ctrlKey &&
                    !["Shift", "Control", "Alt", "Meta", "Escape"].includes(
                      e.key,
                    )
                  )
                    recordInput("keyboard", e.target);
                }}
              >
                {game === "sudoku" ? (
                  <NumbersRoom
                    sessionBar={sessionBar}
                    onActivity={showActivity}
                    sudoku={<Sudoku key={props.draft.id} {...props} />}
                  />
                ) : game === "connections" ? (
                  <WordsRoom
                    sessionBar={sessionBar}
                    onActivity={showActivity}
                    connections={
                      <Connections key={props.draft.id} {...props} />
                    }
                  />
                ) : game === "search" ? (
                  <>
                    <WordSearch key={props.draft.id} {...props} />
                    {sessionBar}
                  </>
                ) : game === "music" ? (
                  <MusicRoom
                    sessionBar={sessionBar}
                    onActivity={showActivity}
                    sound={prefs.sound}
                    volume={prefs.volume}
                    onSoundChange={(sound) => changePrefs({ sound })}
                    onVolumeChange={(volume) => changePrefs({ volume })}
                    exercises={
                      <Music
                        key={props.draft.id}
                        {...props}
                        sound={prefs.sound}
                        volume={prefs.volume}
                        onSoundChange={(sound) => changePrefs({ sound })}
                        onVolumeChange={(volume) => changePrefs({ volume })}
                      />
                    }
                  />
                ) : (
                  <LabRoom
                    sessionBar={sessionBar}
                    onActivity={showActivity}
                    sound={prefs.sound}
                    atMicroscope={
                      (props.draft.data as LabData).stage !== "desk"
                    }
                    microscope={
                      <Laboratory
                        key={props.draft.id}
                        {...props}
                        onNotebook={() => openCreations("notebook")}
                        lastNotebookVisit={(() => {
                          const value = latestNotebookVisit(
                            state.creations,
                            specimens[(props.draft.data as LabData).specimen]
                              .id,
                          );
                          return value ? relativeTime(value) : undefined;
                        })()}
                      />
                    }
                  />
                )}
              </section>
            </>
          )}
        </main>
        <footer>
          <span>Curiosity Lab · A place to explore</span>
          <span aria-live="polite">
            {saved ? "Saved on this device" : "Saving on this device…"}
          </span>
        </footer>
      </div>
    </ActivityRecorder>
  );
}
