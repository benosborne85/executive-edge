"use client";

import { useCallback, useEffect, useState } from "react";
import type { AiUsageRecord, CoachingAssessment, TrainingSession, UserProfile, AppSettings, WorkplaceReflection } from "@/domain/types";
import { listAiUsage, listAssessments, listReflections, listSessions } from "./db";
import { defaultProfile, defaultSettings, loadProfile, loadSettings } from "./prefs";

export interface TrainingData {
  loading: boolean;
  error: string | null;
  profile: UserProfile;
  settings: AppSettings;
  sessions: TrainingSession[];
  assessments: CoachingAssessment[];
  reflections: WorkplaceReflection[];
  aiUsage: AiUsageRecord[];
  reload: () => void;
}

export function useTrainingData(): TrainingData {
  const [state, setState] = useState<Omit<TrainingData, "reload">>(() => ({
    loading: true,
    error: null,
    profile: defaultProfile(),
    settings: defaultSettings(),
    sessions: [],
    assessments: [],
    reflections: [],
    aiUsage: [],
  }));
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [sessions, assessments, reflections, aiUsage] = await Promise.all([listSessions(), listAssessments(), listReflections(), listAiUsage()]);
        if (!cancelled) {
          setState({ loading: false, error: null, profile: loadProfile(), settings: loadSettings(), sessions, assessments, reflections, aiUsage });
        }
      } catch {
        if (!cancelled) {
          setState((s) => ({ ...s, loading: false, profile: loadProfile(), settings: loadSettings(), error: "Local storage is unavailable in this browser, so progress cannot be saved." }));
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tick]);

  return { ...state, reload };
}
