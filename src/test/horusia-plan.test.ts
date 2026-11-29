import { describe, expect, it } from "vitest";

import { horusiaPhases, horusiaTasks, horusiaWorkflows } from "@/data/horusia-plan";
import { canApprovePhase, getPhaseProgress } from "@/lib/horusia-logic";

describe("HORUSIA launch plan", () => {
  it("keeps the uploaded plan at 16 phases and 104 tasks", () => {
    expect(horusiaPhases).toHaveLength(16);
    expect(horusiaTasks).toHaveLength(104);
  });

  it("keeps the 10-day launch window from 28 November through 7 December 2026", () => {
    expect(horusiaPhases[0]?.start).toBe("2026-11-28");
    expect(horusiaPhases.at(-1)?.end).toBe("ongoing");
    const first = new Date("2026-11-28T00:00:00Z").getTime();
    const last = new Date("2026-12-07T00:00:00Z").getTime();
    expect((last - first) / 86_400_000 + 1).toBe(10);
  });

  it("maps the 31 automated tasks into the five requested workflows", () => {
    expect(horusiaWorkflows).toHaveLength(5);
    const taskIds = horusiaWorkflows.flatMap((workflow) => workflow.tasks);
    expect(taskIds).toHaveLength(31);
    expect(new Set(taskIds).size).toBe(31);
    expect(taskIds.every((id) => horusiaTasks.some((task) => task.id === id))).toBe(true);
  });

  it("does not allow a phase approval until every task in that phase is complete", () => {
    const initialStates = horusiaTasks.map((task) => ({ task_id: task.id, status: "todo" as const }));
    expect(canApprovePhase(1, initialStates)).toBe(false);
    expect(getPhaseProgress(1, initialStates)).toEqual({ total: 5, done: 0, percent: 0 });

    const completedStates = initialStates.map((state) =>
      state.task_id.startsWith("1.") ? { ...state, status: "done" as const } : state,
    );
    expect(canApprovePhase(1, completedStates)).toBe(true);
  });
});