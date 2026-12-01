import { describe, expect, it } from "vitest";
import { SCENARIOS } from "@/content/scenarios";
import { TECHNIQUES, TECHNIQUE_BY_ID } from "@/content/techniques";
import { PILLARS } from "@/content/pillars";
import { DIMENSIONS } from "@/content/rubric";
import { DIMENSION_GUIDANCE } from "@/content/guidance";
import { PILLAR_IDS, DIMENSION_IDS, Scenario, Technique } from "@/domain/types";

describe("content library", () => {
  it("has at least 40 valid scenarios with unique ids", () => {
    expect(SCENARIOS.length).toBeGreaterThanOrEqual(40);
    for (const s of SCENARIOS) expect(() => Scenario.parse(s), s.id).not.toThrow();
    expect(new Set(SCENARIOS.map((s) => s.id)).size).toBe(SCENARIOS.length);
  });

  it("covers every pillar with representative scenarios at more than one difficulty", () => {
    for (const p of PILLAR_IDS) {
      const ps = SCENARIOS.filter((s) => s.pillar === p);
      expect(ps.length, p).toBeGreaterThanOrEqual(4);
      expect(new Set(ps.map((s) => s.difficulty)).size, p).toBeGreaterThanOrEqual(2);
    }
  });

  it("references only existing techniques", () => {
    for (const s of SCENARIOS) expect(TECHNIQUE_BY_ID[s.techniqueId], s.id).toBeDefined();
  });

  it("has the 12 required techniques with all fields", () => {
    expect(TECHNIQUES).toHaveLength(12);
    for (const t of TECHNIQUES) expect(() => Technique.parse(t), t.id).not.toThrow();
  });

  it("defines pillars, rubric anchors and guidance for every id", () => {
    expect(PILLARS.map((p) => p.id).sort()).toEqual([...PILLAR_IDS].sort());
    expect(DIMENSIONS.map((d) => d.id).sort()).toEqual([...DIMENSION_IDS].sort());
    for (const d of DIMENSION_IDS) expect(DIMENSION_GUIDANCE[d]).toBeDefined();
  });

  it("keeps scenario example responses reasonably short", () => {
    for (const s of SCENARIOS) expect(s.exampleResponse.split(/\s+/).length, s.id).toBeLessThan(110);
  });
});
