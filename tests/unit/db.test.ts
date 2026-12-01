import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { attemptsFor, clearAll, exportAll, listAssessments, listSessions, purgeTranscriptsOlderThan, putAssessment, putAttempt, putSession } from "@/lib/db";

describe("local persistence", () => {
  it("stores, exports, purges and deletes training records", async () => {
    const old = new Date("2026-01-01T00:00:00Z").toISOString();
    await putSession({
      id: "s1",
      scenarioId: "brevity-01",
      pillar: "brevity",
      techniqueId: "bluf",
      difficulty: "foundation",
      mode: "ai",
      selectionReason: "",
      stage: "attempt1",
      startedAt: old,
      completedAt: null,
      workplaceChallenge: null,
      focusDimension: null,
    });
    await putAttempt({ id: "t1", sessionId: "s1", attemptNumber: 1, text: "secret words", inputMethod: "text", durationSeconds: 20, createdAt: old });
    await putAssessment({
      id: "a1",
      sessionId: "s1",
      attemptId: "t1",
      attemptNumber: 1,
      source: "ai",
      scenarioId: "brevity-01",
      rubricVersion: "rubric-v1",
      promptVersion: "coach-v1",
      difficulty: "foundation",
      model: "m",
      provider: "p",
      feedback: {
        strength: "s",
        priority_improvement: "p",
        response_evidence: 'You said "secret words"',
        retry_instruction: "r",
        example_alternative: "e",
        rubric_assessments: [{ dimension: "directness", rating: "2", evidence: "secret words" }],
        assessment_limitations: "l",
      },
      rubric: [{ dimension: "directness", rating: "2", evidence: "secret words" }],
      createdAt: old,
    });

    expect(await listSessions()).toHaveLength(1);
    expect((await attemptsFor("s1"))[0].text).toBe("secret words");
    const exported = await exportAll();
    expect(exported.sessions).toHaveLength(1);

    expect(await purgeTranscriptsOlderThan(30, new Date("2026-12-01T00:00:00Z"))).toBe(1);
    expect((await attemptsFor("s1"))[0].text).toBe("");
    const [a] = await listAssessments();
    expect(JSON.stringify(a)).not.toContain("secret words");
    expect(a.rubric[0].rating).toBe("2"); // ratings survive retention

    await clearAll();
    expect(await listSessions()).toHaveLength(0);
  });
});
