import { withoutRecordedHistory } from "./presentation";
import { openDB } from "idb";
import { validateState, type LocalState, type Role } from "./contracts";
import {
  roomCount,
  readRooms,
  restoreRooms,
  validateRooms,
  type RoomSave,
} from "./rooms";
import { loadState, saveState } from "./local";

export interface RecoveryCopy {
  schemaVersion: 1;
  savedAt: string;
  state: LocalState;
  /** Newer rooms; missing from copies made before v0.36.0. */
  rooms?: RoomSave;
}
/** A backup file is the state itself, plus `rooms`, so earlier files and versions still work. */
export interface Backup {
  state: LocalState;
  rooms?: RoomSave;
}
const database = (role: Role) =>
  openDB(`curiosity-lab:v1:${role}:recovery`, 1, {
    upgrade(db) {
      db.createObjectStore("copies", { keyPath: "id", autoIncrement: true });
    },
  });
let queue: Promise<unknown> = Promise.resolve();
function serialize<T>(task: () => Promise<T>) {
  const job = queue.catch(() => undefined).then(task);
  queue = job;
  return job;
}
export function preserveRecovery(
  state: LocalState,
  rooms?: RoomSave,
): Promise<void> {
  const snapshot = structuredClone(state);
  validateState(snapshot, snapshot.installationRole);
  return serialize(async () => {
    const db = await database(snapshot.installationRole);
    try {
      const tx = db.transaction("copies", "readwrite");
      await tx.store.add({
        schemaVersion: 1,
        savedAt: new Date().toISOString(),
        state: snapshot,
        ...(rooms ? { rooms } : {}),
      } satisfies RecoveryCopy);
      const keys = await tx.store.getAllKeys();
      for (const key of keys.slice(0, -3)) await tx.store.delete(key);
      await tx.done;
    } finally {
      db.close();
    }
  });
}
export async function recoveryCopies(role: Role): Promise<RecoveryCopy[]> {
  await queue.catch(() => undefined);
  const db = await database(role);
  try {
    const copies: RecoveryCopy[] = await db.getAll("copies");
    for (const copy of copies) {
      if (
        copy.schemaVersion !== 1 ||
        !Number.isFinite(Date.parse(copy.savedAt))
      )
        throw Error("Invalid recovery copy");
      validateState(copy.state, role);
      if (copy.rooms) validateRooms(copy.rooms);
    }
    return copies.reverse();
  } finally {
    db.close();
  }
}
export function clearRecovery(role: Role): Promise<void> {
  return serialize(async () => {
    const db = await database(role);
    try {
      await db.clear("copies");
    } finally {
      db.close();
    }
  });
}
export function clearRecoveryHistory(role: Role): Promise<void> {
  return serialize(async () => {
    const db = await database(role);
    try {
      const tx = db.transaction("copies", "readwrite");
      const copies = await tx.store.getAll();
      for (const copy of copies)
        await tx.store.put({
          ...copy,
          state: withoutRecordedHistory(copy.state),
          ...(copy.rooms
            ? { rooms: { ...copy.rooms, records: [], shared: [] } }
            : {}),
        });
      await tx.done;
    } finally {
      db.close();
    }
  });
}
export async function replaceWithRecovery(
  next: LocalState,
  current?: LocalState,
  nextRooms?: RoomSave,
): Promise<void> {
  validateState(next, next.installationRole);
  const previous = current || (await loadState(next.installationRole));
  if (previous.installationRole !== next.installationRole)
    throw Error("Wrong app");
  // A failed checkpoint blocks replacement; the current save is never sacrificed.
  const play = next.installationRole === "play";
  if (nextRooms) validateRooms(nextRooms);
  await preserveRecovery(previous, play ? await readRooms() : undefined);
  // An older backup has no rooms: those already on this device stay as they are.
  if (play && nextRooms) await restoreRooms(nextRooms);
  await saveState(next);
}
export async function createBackup(state: LocalState) {
  return state.installationRole === "play"
    ? { ...state, rooms: await readRooms() }
    : state;
}
export async function readBackup(file: File, role: Role): Promise<Backup> {
  if (file.size > 50_000_000) throw Error("Backup is too large");
  const parsed: unknown = JSON.parse(await file.text());
  validateState(parsed, role);
  const { rooms, ...state } = parsed as LocalState & { rooms?: unknown };
  if (rooms === undefined || role !== "play") return { state };
  validateRooms(rooms);
  return { state, rooms };
}
export async function parseBackup(file: File, role: Role): Promise<LocalState> {
  return (await readBackup(file, role)).state;
}
export const saveCounts = ({ state, rooms }: Backup) => ({
  progress: Object.keys(state.drafts).length,
  creations: state.creations.length,
  rooms: rooms ? roomCount(rooms) : null,
  activities: state.sessions.length + (rooms?.records.length ?? 0),
});
