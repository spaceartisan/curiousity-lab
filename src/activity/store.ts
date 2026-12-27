// Play's local activity log (IndexedDB). Records stay here and, with consent, are copied to the family.
import { openDB, type IDBPDatabase } from "idb";
import { APP_VERSION } from "../storage/contracts";
import type { ActivityRecord } from "./records";

interface Stored extends ActivityRecord {
  /** Set once the family copy is confirmed. */
  uploaded?: boolean;
  /** App version whose upload the family's rules turned down; offered again after an update. */
  refused?: string;
}
const bare = ({
  uploaded: _uploaded,
  refused: _refused,
  ...record
}: Stored): ActivityRecord => record;

let dbPromise: Promise<IDBPDatabase> | undefined;
function db() {
  dbPromise ??= openDB("curiosity-lab-activity", 1, {
    upgrade(d) {
      d.createObjectStore("records", { keyPath: "id" });
    },
  });
  return dbPromise;
}

export async function saveRecord(r: ActivityRecord) {
  await (await db()).put("records", { ...r, uploaded: false } satisfies Stored);
}

export async function allRecords(): Promise<ActivityRecord[]> {
  const rows = (await (await db()).getAll("records")) as Stored[];
  return rows.map(bare).sort((a, b) => a.at.localeCompare(b.at));
}

export async function pendingRecords(): Promise<ActivityRecord[]> {
  const rows = (await (await db()).getAll("records")) as Stored[];
  return rows.filter((r) => !r.uploaded && r.refused !== APP_VERSION).map(bare);
}

export async function storedRecords() {
  const rows = (await (await db()).getAll("records")) as Stored[];
  return rows.map((r) => ({ record: bare(r), uploaded: !!r.uploaded }));
}

/** Swap the whole log in one step, for restore and removal. */
export async function replaceRecords(
  records: ActivityRecord[],
  uploaded: string[],
) {
  const sent = new Set(uploaded);
  const tx = (await db()).transaction("records", "readwrite");
  await tx.store.clear();
  for (const r of records)
    await tx.store.put({ ...r, uploaded: sent.has(r.id) } satisfies Stored);
  await tx.done;
}

export const markUploaded = (ids: string[]) => mark(ids, { uploaded: true });
export const markRefused = (ids: string[]) =>
  mark(ids, { refused: APP_VERSION });
async function mark(ids: string[], as: Partial<Stored>) {
  const d = await db();
  const tx = d.transaction("records", "readwrite");
  for (const id of ids) {
    const row = (await tx.store.get(id)) as Stored | undefined;
    if (row) await tx.store.put({ ...row, ...as });
  }
  await tx.done;
}

export async function clearRecords() {
  await (await db()).clear("records");
}
