import { useEffect, useRef, useState } from "react";
import type { FamilyContext } from "../family/useFamilyConnection";
import { APP_VERSION, type Session } from "../storage/contracts";
import { QUOTATIONS } from "../content/quotations";
import type { Gift } from "./family-data";
import { requestOpen } from "./open-request";
import { fromSession, type ActivityRecord } from "./records";
import { RECORDED } from "./recorder";
import { markRefused, markUploaded, pendingRecords } from "./store";

type Decision = {
  on: boolean;
  at: string;
  /** Set once the family's copy of the choice matches; retried until then. */
  mirrored?: boolean;
};
const decisionKey = (uid: string) => `curiosity-lab:sharing:${uid}`;
export function readDecision(uid: string): Decision | null {
  try {
    return JSON.parse(localStorage.getItem(decisionKey(uid)) ?? "null");
  } catch {
    return null;
  }
}
function writeDecision(uid: string, d: Decision) {
  try {
    localStorage.setItem(decisionKey(uid), JSON.stringify(d));
  } catch {
    /* in memory only */
  }
}
/** Older games' sessions the family has, and those this version was refused. */
const LEGACY_KEY = "curiosity-lab:legacy-uploaded";
const REFUSED_KEY = `curiosity-lab:legacy-refused:${APP_VERSION}`;
function readIds(key: string): string[] {
  try {
    const ids = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(ids) ? ids : [];
  } catch {
    return [];
  }
}
function addIds(key: string, ids: string[]) {
  if (!ids.length) return;
  try {
    localStorage.setItem(
      key,
      JSON.stringify([...new Set([...readIds(key), ...ids])]),
    );
  } catch {
    /* retried next time */
  }
}

/** Play: after Mom agrees, copy finished activity to the family whenever she is online. */
export function useActivitySync(family: FamilyContext, sessions: Session[]) {
  const approved =
    family.connection.status === "approved" ? family.connection : null;
  const uid = approved?.uid;
  const [decision, setDecision] = useState<Decision | null>(() =>
    uid ? readDecision(uid) : null,
  );
  const [lastSync, setLastSync] = useState<string | null>(null);
  const [failing, setFailing] = useState(false);
  // Refusals are only trusted once something has been accepted: before that,
  // the rules may simply not be published yet, and nothing should be given up on.
  const accepted = useRef(false);
  useEffect(() => {
    accepted.current = false;
    const saved = uid ? readDecision(uid) : null;
    // The same choice read twice must not start sharing twice.
    setDecision((d) =>
      d?.at === saved?.at && d?.mirrored === saved?.mirrored ? d : saved,
    );
  }, [uid]);

  const familyId =
    approved?.membership.role === "play" ? approved.membership.familyId : null;
  const sharing = !!familyId && !!decision?.on;

  useEffect(() => {
    if (!decision || !family.client || !familyId || !uid) return;
    const client = family.client;
    let busy = false;
    let live = true;
    const run = async () => {
      if (busy || !navigator.onLine) return;
      busy = true;
      try {
        // The rules accept activity only while the family's copy says "on",
        // and turning it off offline must still reach them later.
        if (!decision.mirrored) {
          await client.setSharing(familyId, decision.on);
          if (!live) return;
          const mirrored = { ...decision, mirrored: true };
          writeDecision(uid, mirrored);
          setDecision(mirrored);
          return;
        }
        if (!decision.on) return;
        // Newest first, so today's activity never waits behind an old problem.
        const newest = (a: ActivityRecord, b: ActivityRecord) =>
          b.at.localeCompare(a.at);
        const pending = (await pendingRecords()).sort(newest);
        const skip = new Set([...readIds(LEGACY_KEY), ...readIds(REFUSED_KEY)]);
        // Older games file Sessions; send any finished ones not yet shared.
        const legacy = new Map(
          sessions
            .filter((s) => !skip.has(s.id))
            .map((s) => [fromSession(s).id, s] as const),
        );
        const first = await client.uploadActivity(
          familyId,
          pending,
          () => live,
        );
        await markUploaded(first.sent);
        const second = legacy.size
          ? await client.uploadActivity(
              familyId,
              [...legacy.values()].map(fromSession).sort(newest),
              () => live,
            )
          : { sent: [], refused: [] };
        const sessionIds = (ids: string[]) =>
          ids.map((id) => legacy.get(id)!.id);
        addIds(LEGACY_KEY, sessionIds(second.sent));
        if (first.sent.length || second.sent.length) accepted.current = true;
        if (accepted.current) {
          await markRefused(first.refused);
          addIds(REFUSED_KEY, sessionIds(second.refused));
        }
        if (live) {
          const stuck =
            !accepted.current &&
            first.refused.length + second.refused.length > 0;
          setFailing(stuck);
          if (!stuck) setLastSync(new Date().toISOString());
        }
      } catch {
        if (live) setFailing(true);
      } finally {
        busy = false;
      }
    };
    void run();
    const timer = setInterval(run, 60_000);
    window.addEventListener(RECORDED, run);
    window.addEventListener("online", run);
    return () => {
      live = false;
      clearInterval(timer);
      window.removeEventListener(RECORDED, run);
      window.removeEventListener("online", run);
    };
  }, [decision, family.client, familyId, uid, sessions]);

  function decide(on: boolean) {
    if (!uid) return;
    const d = { on, at: new Date().toISOString() };
    writeDecision(uid, d);
    setDecision(d);
  }

  return {
    familyId,
    decision,
    sharing,
    lastSync,
    failing,
    decide,
    needsDecision: !!familyId && !decision,
  };
}

/** The one-time question on Mom's home screen. */
export function SharingQuestion({
  onAnswer,
}: {
  onAnswer: (on: boolean) => void;
}) {
  return (
    <section className="welcome-note sharing-question">
      <h2>Share your puzzles and music with the family?</h2>
      <p>
        If you say yes, the family will see what you play and how it goes: the
        pieces you name, lab cases you sign out, puzzles you finish, and how
        long each took. That includes anything already in this device’s activity
        history. Nothing you type in a note is shared. You can stop any time in
        Settings; what was already shared stays with the family.
      </p>
      <div className="actions">
        <button className="primary" onClick={() => onAnswer(true)}>
          Yes, share with the family
        </button>
        <button onClick={() => onAnswer(false)}>Not now</button>
      </div>
    </section>
  );
}

/** Gifts from Dad or the family, waiting on Mom's home screen. */
export function GiftShelf({
  family,
  familyId,
  onOpenRoom,
}: {
  family: FamilyContext;
  familyId: string | null;
  onOpenRoom: (room: "music" | "lab") => void;
}) {
  const [gifts, setGifts] = useState<Gift[]>([]);
  const [quote, setQuote] = useState<Gift | null>(null);
  useEffect(() => {
    if (!familyId || !family.client) return;
    return family.client.watchGifts(familyId, setGifts, () => {});
  }, [familyId, family.client]);
  const waiting = gifts
    .filter((g) => g.status === "sent")
    .slice(-3)
    .reverse();
  if (!waiting.length && !quote) return null;
  const open = (g: Gift) => {
    if (familyId && family.client)
      void family.client.openGift(familyId, g.id).catch(() => {});
    if (g.kind === "piece") {
      requestOpen({ kind: "piece", item: g.item });
      onOpenRoom("music");
    } else if (g.kind === "bench") {
      requestOpen({ kind: "bench", item: g.item });
      onOpenRoom("lab");
    } else setQuote(g);
  };
  const q = quote && QUOTATIONS.find((x) => x.id === quote.item);
  return (
    <section className="gift-shelf" aria-label="Sent to you">
      {quote && (
        <article className="gift open">
          <p className="eyebrow">From {quote.fromName}</p>
          {quote.message && <p className="gift-message">“{quote.message}”</p>}
          {q && (
            <blockquote>
              {q.text}
              <footer>
                {q.author}, {q.source}
              </footer>
            </blockquote>
          )}
          <button onClick={() => setQuote(null)}>Close</button>
        </article>
      )}
      {waiting.map((g) => (
        <article key={g.id} className="gift">
          <p className="eyebrow">From {g.fromName}</p>
          {g.message && <p className="gift-message">“{g.message}”</p>}
          {g.title && <p className="gift-title">{g.title}</p>}
          <button className="primary" onClick={() => open(g)}>
            {g.kind === "piece"
              ? "Listen"
              : g.kind === "bench"
                ? "Open the case"
                : "Open"}
          </button>
        </article>
      ))}
    </section>
  );
}
