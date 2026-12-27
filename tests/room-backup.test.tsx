import { beforeEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { App } from "../src/App";
import type { ActivityRecord } from "../src/activity/records";
import {
  allRecords,
  clearRecords,
  markUploaded,
  pendingRecords,
  saveRecord,
} from "../src/activity/store";
import { emptyState } from "../src/storage/contracts";
import { clearState, loadState, saveState } from "../src/storage/local";
import {
  clearRecovery,
  clearRecoveryHistory,
  createBackup,
  parseBackup,
  readBackup,
  recoveryCopies,
  replaceWithRecovery,
} from "../src/storage/recovery";
import { readRooms, restoreRooms } from "../src/storage/rooms";

const record = (id: string): ActivityRecord => ({
  v: 1,
  id,
  at: "2026-10-01T15:00:00.000Z",
  seconds: 90,
  tz: null,
  app: "0.35.0",
  activity: "killer",
  item: "killer-01",
  title: "Killer Sudoku · Gentle",
  outcome: "solved",
  detail: {},
});
const put = (key: string, value: unknown) =>
  localStorage.setItem("curiosity-lab:" + key, JSON.stringify(value));
const get = (key: string) =>
  JSON.parse(localStorage.getItem("curiosity-lab:" + key) ?? "null");
const file = (value: unknown) => {
  const f = new File(["{}"], "backup.json", { type: "application/json" });
  Object.defineProperty(f, "text", {
    value: async () => JSON.stringify(value),
  });
  return f;
};
const ladder = { index: 3, paths: { "ladder-4-01": ["cold", "cord"] } };
const lab = {
  version: 1,
  bench: [],
  diffs: [],
  diffDrafts: { "calf-scours": ["seg", "lymph"] },
};

beforeEach(async () => {
  localStorage.clear();
  await clearRecords();
  await clearState("play");
  await clearRecovery("play");
});

it("backs up and restores the newer rooms and their activity", async () => {
  put("ladder:v1", ladder);
  put("lab-room:v1", lab);
  await saveRecord(record("record-0001"));
  await saveRecord(record("record-0002"));
  await markUploaded(["record-0001"]);
  const saved = await createBackup(emptyState("play"));

  put("ladder:v1", { index: 9, paths: {} });
  put("hive:v1", { index: 1, found: {} });
  await clearRecords();
  await saveRecord(record("record-0003"));
  const { state, rooms } = await readBackup(file(saved), "play");
  expect(state).not.toHaveProperty("rooms");
  await replaceWithRecovery(state, emptyState("play"), rooms);

  expect(get("ladder:v1")).toEqual(ladder);
  expect(get("lab-room:v1")).toEqual(lab);
  expect(get("hive:v1")).toBeNull();
  expect((await allRecords()).map((r) => r.id)).toEqual([
    "record-0001",
    "record-0002",
  ]);
  // What the family already has is not offered to them again.
  expect((await pendingRecords()).map((r) => r.id)).toEqual(["record-0002"]);

  const [undo] = await recoveryCopies("play");
  await replaceWithRecovery(undo.state, state, undo.rooms);
  expect(get("ladder:v1").index).toBe(9);
  expect(get("hive:v1")).toEqual({ index: 1, found: {} });
  expect((await allRecords()).map((r) => r.id)).toEqual(["record-0003"]);
});

it("still accepts older backups, leaving the newer rooms alone", async () => {
  put("ladder:v1", ladder);
  await saveRecord(record("record-0001"));
  const old = await readBackup(file(emptyState("play")), "play");
  expect(old.rooms).toBeUndefined();
  await replaceWithRecovery(old.state, emptyState("play"), old.rooms);
  expect(get("ladder:v1")).toEqual(ladder);
  expect(await allRecords()).toHaveLength(1);
});

it("opens a new backup for review without its room saves", async () => {
  const saved = await createBackup(emptyState("play"));
  expect(await parseBackup(file(saved), "play")).toEqual(emptyState("play"));
});

it("leaves a damaged room save out of a backup, and refuses one in a file", async () => {
  put("ladder:v1", { index: "three", paths: 7 });
  put("hive:v1", { index: 1, found: {} });
  const saved = await createBackup(emptyState("play"));
  const { rooms } = await readBackup(file(saved), "play");
  expect(Object.keys(rooms!.places)).toEqual(["hive:v1"]);
  for (const places of [
    { "ladder:v1": { index: 1.5 } },
    { "sharing:mom": { on: true } },
  ])
    await expect(
      readBackup(file({ ...saved, rooms: { ...rooms, places } }), "play"),
    ).rejects.toThrow();
});

it("puts the previous room saves back if a restore fails part way", async () => {
  put("ladder:v1", ladder);
  await saveRecord(record("record-0001"));
  const next = { ...(await readRooms()), places: {}, records: [] };
  const clear = vi
    .spyOn(IDBObjectStore.prototype, "clear")
    .mockImplementation(() => {
      throw new DOMException("Quota exceeded", "QuotaExceededError");
    });
  await expect(restoreRooms(next)).rejects.toThrow();
  clear.mockRestore();
  expect(get("ladder:v1")).toEqual(ladder);
  expect(await allRecords()).toHaveLength(1);
});

it("clearing history also clears activity from undo copies, keeping puzzles", async () => {
  put("ladder:v1", ladder);
  await saveRecord(record("record-0001"));
  await replaceWithRecovery(emptyState("play"), emptyState("play"));
  await clearRecoveryHistory("play");
  const [copy] = await recoveryCopies("play");
  expect(copy.rooms!.records).toEqual([]);
  expect(copy.rooms!.places["ladder:v1"]).toEqual(ladder);
});

it("removing local data clears every room, but no other app or the sharing choice", async () => {
  put("ladder:v1", ladder);
  put("countdown:work", { id: "a", tiles: [], steps: [] });
  put("companion:name", { name: "Dad" });
  put("sharing:mom00001", { on: false, at: "2026-10-01T15:00:00.000Z" });
  await saveRecord(record("record-0001"));
  await saveState({
    ...emptyState("play"),
    preferences: { ...emptyState("play").preferences, welcomeDone: true },
  });
  render(<App appRole="play" />);
  fireEvent.click(await screen.findByRole("button", { name: "Settings" }));
  fireEvent.click(
    screen.getByRole("button", { name: "Remove this app’s local data" }),
  );
  await screen.findByRole("heading", { name: /What would you like/ });
  expect(get("ladder:v1")).toBeNull();
  expect(get("countdown:work")).toBeNull();
  expect(await allRecords()).toEqual([]);
  expect(get("companion:name")).toEqual({ name: "Dad" });
  expect(get("sharing:mom00001").on).toBe(false);
  await waitFor(async () =>
    expect((await loadState("play")).preferences.welcomeDone).toBe(false),
  );
});

it("tells the truth about what leaves the device", async () => {
  render(<App appRole="play" />);
  fireEvent.click(await screen.findByRole("button", { name: "Settings" }));
  expect(
    screen.getByText(/Nothing is sent from this device unless you share/),
  ).toBeInTheDocument();
  expect(screen.queryByText(/Nothing is sent to a server/)).toBeNull();
});
