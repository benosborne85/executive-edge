import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type {
  AiUsageRecord,
  CoachingAssessment,
  DevelopmentObservation,
  ResponseAttempt,
  TrainingSession,
  WorkplaceReflection,
} from "@/domain/types";

/**
 * Local-first structured storage (IndexedDB). Nothing here leaves the device
 * except the text explicitly sent for AI coaching.
 */

interface EdgeDB extends DBSchema {
  sessions: { key: string; value: TrainingSession; indexes: { startedAt: string } };
  attempts: { key: string; value: ResponseAttempt; indexes: { sessionId: string } };
  assessments: { key: string; value: CoachingAssessment; indexes: { sessionId: string } };
  observations: { key: string; value: DevelopmentObservation; indexes: { sessionId: string } };
  reflections: { key: string; value: WorkplaceReflection };
  aiUsage: { key: string; value: AiUsageRecord; indexes: { createdAt: string } };
}

export const DB_NAME = "executive-edge";
const DB_VERSION = 1;
export const STORES = ["sessions", "attempts", "assessments", "observations", "reflections", "aiUsage"] as const;
type StoreName = (typeof STORES)[number];

let dbPromise: Promise<IDBPDatabase<EdgeDB>> | null = null;

export function getDb(): Promise<IDBPDatabase<EdgeDB>> {
  if (!dbPromise) {
    dbPromise = openDB<EdgeDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        const sessions = db.createObjectStore("sessions", { keyPath: "id" });
        sessions.createIndex("startedAt", "startedAt");
        db.createObjectStore("attempts", { keyPath: "id" }).createIndex("sessionId", "sessionId");
        db.createObjectStore("assessments", { keyPath: "id" }).createIndex("sessionId", "sessionId");
        db.createObjectStore("observations", { keyPath: "id" }).createIndex("sessionId", "sessionId");
        db.createObjectStore("reflections", { keyPath: "id" });
        db.createObjectStore("aiUsage", { keyPath: "id" }).createIndex("createdAt", "createdAt");
      },
    });
  }
  return dbPromise;
}

/** For tests: forget the cached connection. */
export function resetDbConnection() {
  dbPromise = null;
}

export function newId(prefix: string): string {
  const rand = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `${prefix}_${rand}`;
}

export async function putSession(s: TrainingSession) {
  await (await getDb()).put("sessions", s);
}
export async function getSession(id: string) {
  return (await getDb()).get("sessions", id);
}
export async function listSessions(): Promise<TrainingSession[]> {
  return (await getDb()).getAll("sessions");
}
export async function putAttempt(a: ResponseAttempt) {
  await (await getDb()).put("attempts", a);
}
export async function attemptsFor(sessionId: string) {
  return (await getDb()).getAllFromIndex("attempts", "sessionId", sessionId);
}
export async function listAttempts() {
  return (await getDb()).getAll("attempts");
}
export async function putAssessment(a: CoachingAssessment) {
  await (await getDb()).put("assessments", a);
}
export async function assessmentsFor(sessionId: string) {
  return (await getDb()).getAllFromIndex("assessments", "sessionId", sessionId);
}
export async function listAssessments() {
  return (await getDb()).getAll("assessments");
}
export async function putObservation(o: DevelopmentObservation) {
  await (await getDb()).put("observations", o);
}
export async function putReflection(r: WorkplaceReflection) {
  await (await getDb()).put("reflections", r);
}
export async function listReflections() {
  return (await getDb()).getAll("reflections");
}
export async function putAiUsage(r: AiUsageRecord) {
  await (await getDb()).put("aiUsage", r);
}
export async function listAiUsage() {
  return (await getDb()).getAll("aiUsage");
}

export async function exportAll(): Promise<Record<StoreName, unknown[]>> {
  const db = await getDb();
  const out = {} as Record<StoreName, unknown[]>;
  for (const store of STORES) out[store] = await db.getAll(store);
  return out;
}

export async function clearAll() {
  const db = await getDb();
  const tx = db.transaction([...STORES], "readwrite");
  await Promise.all(STORES.map((s) => tx.objectStore(s).clear()));
  await tx.done;
}

/**
 * Retention: remove transcript text older than `days` while keeping the
 * session record and ratings, so progress history survives.
 */
const REMOVED = "(removed by retention setting)";

export async function purgeTranscriptsOlderThan(days: number, now = new Date()): Promise<number> {
  if (days <= 0) return 0;
  const cutoff = new Date(now.getTime() - days * 86_400_000).toISOString();
  const db = await getDb();
  const tx = db.transaction(["attempts", "assessments"], "readwrite");
  let purged = 0;
  for (const a of await tx.objectStore("attempts").getAll()) {
    if (a.createdAt < cutoff && !a.transcriptPurged) {
      await tx.objectStore("attempts").put({ ...a, text: "", transcriptPurged: true });
      purged++;
    }
  }
  for (const a of await tx.objectStore("assessments").getAll()) {
    if (a.createdAt < cutoff && a.feedback && a.feedback.response_evidence !== REMOVED) {
      // Evidence fields may quote the learner, so they are cleared with the transcript.
      const fb = a.feedback;
      await tx.objectStore("assessments").put({
        ...a,
        feedback: {
          ...fb,
          response_evidence: REMOVED,
          rubric_assessments: fb.rubric_assessments.map((r) => ({ ...r, evidence: "" })),
          ...("observed_changes" in fb ? { observed_changes: [] } : {}),
        },
        rubric: a.rubric.map((r) => ({ ...r, evidence: "" })),
      });
    }
  }
  await tx.done;
  return purged;
}
