// Saves for the newer rooms (puzzles, music and lab bench), which live in localStorage and the
// activity log instead of LocalState. Backup, undo copies, restore and removal all go through here.
import { replaceRecords, storedRecords } from "../activity/store";
import { validRecord, type ActivityRecord } from "../activity/records";
import type { Role } from "./contracts";

const PREFIX = "curiosity-lab:";

type Shape =
  "string" | "number" | "boolean" | [Shape] | { "*": Shape } | Fields;
interface Fields {
  [key: string]: Shape;
}
/** Every saved place in Play and the shape a room can safely open. */
const PLACES: Record<string, Shape> = {
  "last-place": { game: "string", label: "string" },
  "numbers-room": { tab: "string" },
  "words-room": { tab: "string" },
  "lab-room-tab": { tab: "string" },
  "music-room-tab": { tab: "string" },
  "practice-piece": { id: "string" },
  "sudoku-guides": { on: "boolean" },
  "ladder:v1": { index: "number", paths: { "*": ["string"] } },
  "countdown:v1": { index: "number", solved: ["string"], clock: "boolean" },
  "countdown:work": {
    id: "string",
    tiles: [{ id: "number", value: "number" }],
    steps: [
      {
        step: { a: "number", op: "string", b: "number", result: "number" },
        before: [{ id: "number", value: "number" }],
      },
    ],
  },
  "killer:v1": {
    tier: "string",
    index: { "*": "number" },
    boards: { "*": { entries: ["number"], notes: ["number"] } },
    solved: ["string"],
  },
  "cryptogram:v1": {
    index: "number",
    guesses: { "*": { "*": "string" } },
    solved: ["string"],
  },
  "hive:v1": { index: "number", found: { "*": ["string"] } },
  "hive:filed": { "*": "number" },
  "lab-room:v1": {
    version: "number",
    bench: [
      {
        caseId: "string",
        at: "string",
        ordered: ["string"],
        answer: "string",
        correct: "boolean",
        comment: "string",
      },
    ],
    diffs: [
      {
        caseId: "string",
        at: "string",
        counts: { "*": "number" },
        agreement: "number",
      },
    ],
    benchDraft: { caseId: "string", seen: ["string"], ordered: ["string"] },
    diffDrafts: { "*": ["string"] },
  },
  "music-room:v1": {
    version: "number",
    queue: ["string"],
    favorites: ["string"],
    named: { "*": "number" },
    heard: { "*": "number" },
    family: "string",
    mode: "string",
    answer: "string",
  },
};
/** Older activities already shared, so a restore never shares them twice. */
const SHARED_SESSIONS = "legacy-uploaded";

export interface RoomSave {
  version: 1;
  places: Record<string, unknown>;
  records: ActivityRecord[];
  /** Ids in `records`, and older sessions, that the family already has. */
  shared: string[];
  sharedSessions: string[];
}

const plain = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);

/** Missing fields are fine, since rooms fill in defaults; wrong or unknown ones are not. */
function fits(value: unknown, shape: Shape): boolean {
  if (shape === "number")
    return Number.isSafeInteger(value) && Number(value) >= 0;
  if (typeof shape === "string") return typeof value === shape;
  if (Array.isArray(shape))
    return Array.isArray(value) && value.every((v) => fits(v, shape[0]));
  if (!plain(value)) return false;
  if ("*" in shape)
    return Object.values(value).every((v) => fits(v, shape["*"] as Shape));
  return Object.entries(value).every(
    ([k, v]) => Object.hasOwn(shape, k) && fits(v, (shape as Fields)[k]),
  );
}
const strings = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((x) => typeof x === "string");

export function validateRooms(value: unknown): asserts value is RoomSave {
  if (!plain(value) || value.version !== 1 || !plain(value.places))
    throw Error("Unsupported room save");
  for (const [key, place] of Object.entries(value.places))
    if (!Object.hasOwn(PLACES, key) || !fits(place, PLACES[key]))
      throw Error("Invalid room save");
  const { records, shared, sharedSessions } = value;
  if (
    !Array.isArray(records) ||
    records.length > 100_000 ||
    !records.every(validRecord) ||
    new Set(records.map((r) => r.id)).size !== records.length ||
    !strings(shared) ||
    !strings(sharedSessions)
  )
    throw Error("Invalid activity records");
}

function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(PREFIX + key) ?? "null");
  } catch {
    return null;
  }
}

/** Everything the newer rooms have saved here. A damaged place is left out, so the backup always restores. */
export async function readRooms(): Promise<RoomSave> {
  const places: RoomSave["places"] = {};
  for (const [key, shape] of Object.entries(PLACES)) {
    const value = read(key);
    if (value !== null && fits(value, shape)) places[key] = value;
  }
  const rows = (await storedRecords()).filter((r) => validRecord(r.record));
  const sent = read(SHARED_SESSIONS);
  return {
    version: 1,
    places,
    records: rows.map((r) => r.record),
    shared: rows.filter((r) => r.uploaded).map((r) => r.record.id),
    sharedSessions: strings(sent) ? sent : [],
  };
}

function writePlaces(places: RoomSave["places"]) {
  for (const key of Object.keys(PLACES))
    if (Object.hasOwn(places, key))
      localStorage.setItem(PREFIX + key, JSON.stringify(places[key]));
    else localStorage.removeItem(PREFIX + key);
}

/** Replace the newer rooms' saves. On failure the previous ones are put back. */
export async function restoreRooms(next: RoomSave): Promise<void> {
  validateRooms(next);
  const before = await readRooms();
  // What the family already has stays marked, whichever save is showing.
  const shared = [...new Set([...before.shared, ...next.shared])];
  const sessions = [
    ...new Set([...before.sharedSessions, ...next.sharedSessions]),
  ];
  try {
    writePlaces(next.places);
    localStorage.setItem(PREFIX + SHARED_SESSIONS, JSON.stringify(sessions));
    await replaceRecords(next.records, shared);
  } catch (error) {
    writePlaces(before.places);
    throw error;
  }
}

/** Remove this app's own small saves. Another role on the same device is never touched. */
export async function clearRooms(role: Role): Promise<void> {
  if (role === "play") {
    await replaceRecords([], []);
    writePlaces({});
    for (const key of Object.keys(localStorage))
      if (key.startsWith(PREFIX + "legacy-")) localStorage.removeItem(key);
  } else
    for (const name of ["name", "gift-name"])
      localStorage.removeItem(`${PREFIX}${role}:${name}`);
}

/** Puzzles, pieces and cases with something saved, for the restore preview. */
export const roomCount = (rooms: RoomSave) =>
  Object.keys(rooms.places).filter((key) => key.endsWith(":v1")).length;
