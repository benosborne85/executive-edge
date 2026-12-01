import { PATH_BY_ID, type LearningModule, type LearningPath } from "@/content/paths";
import { SCENARIO_BY_ID } from "@/content/scenarios";
import type { Scenario, TrainingSession } from "./types";

export interface ModuleProgress {
  module: LearningModule;
  index: number;
  completed: number;
  total: number;
  done: boolean;
  /** Modules unlock in order; the first is always open. */
  unlocked: boolean;
}

export interface PathProgress {
  path: LearningPath;
  modules: ModuleProgress[];
  completed: number;
  total: number;
  done: boolean;
  current: ModuleProgress | null;
  next: { scenario: Scenario; module: ModuleProgress } | null;
}

export function completedScenarioIds(sessions: TrainingSession[]): Set<string> {
  return new Set(sessions.filter((s) => s.completedAt).map((s) => s.scenarioId));
}

export function pathProgress(path: LearningPath, sessions: TrainingSession[]): PathProgress {
  const done = completedScenarioIds(sessions);
  let previousDone = true;
  const modules = path.modules.map((module, index) => {
    const completed = module.scenarioIds.filter((id) => done.has(id)).length;
    const mp: ModuleProgress = {
      module,
      index,
      completed,
      total: module.scenarioIds.length,
      done: completed === module.scenarioIds.length,
      unlocked: previousDone,
    };
    previousDone = previousDone && mp.done;
    return mp;
  });
  const current = modules.find((m) => m.unlocked && !m.done) ?? null;
  const nextId = current?.module.scenarioIds.find((id) => !done.has(id));
  const completed = modules.reduce((s, m) => s + m.completed, 0);
  const total = modules.reduce((s, m) => s + m.total, 0);
  return {
    path,
    modules,
    completed,
    total,
    done: completed === total,
    current,
    next: current && nextId && SCENARIO_BY_ID[nextId] ? { scenario: SCENARIO_BY_ID[nextId], module: current } : null,
  };
}

export function activePathProgress(activePathId: string | null | undefined, sessions: TrainingSession[]): PathProgress | null {
  const path = activePathId ? PATH_BY_ID[activePathId] : undefined;
  return path ? pathProgress(path, sessions) : null;
}
