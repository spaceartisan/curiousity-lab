// Before v0.33.0 Play could set aside copies of activity for a sharing feature that never shipped.
// The originals are in the activity history, so any copies left on a device are only clutter.
import { deleteDB, openDB } from "idb";

const INDEX = "curiosity-lab:v1:sharing-index";
export async function removeOldPreparations() {
  const index = await openDB(INDEX, 1, {
    upgrade(db) {
      db.createObjectStore("scopes");
    },
  });
  const keys: string[] = await index.getAll("scopes");
  index.close();
  for (const key of keys) await deleteDB("curiosity-lab:v1:sharing:" + key);
  await deleteDB(INDEX);
}
