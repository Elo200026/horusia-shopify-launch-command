import { describe, expect, it } from "vitest";

import {
  applyManualTaskDates,
  getFirstTaskIds,
  scheduleFromAnchor,
  wouldCreateCycle,
  type ScheduleDependency,
  type ScheduleTask,
} from "@/lib/project-schedule";

const tasks: ScheduleTask[] = [
  { id: "a", duration_days: 2, current_start_date: "2026-11-28", current_end_date: "2026-11-29" },
  { id: "b", duration_days: 1, current_start_date: "2026-11-30", current_end_date: "2026-11-30" },
  { id: "c", duration_days: 1, current_start_date: "2026-12-01", current_end_date: "2026-12-01" },
];

const dependencies: ScheduleDependency[] = [
  { id: "ab", predecessor_id: "a", successor_id: "b", dependency_type: "finish_to_start", lag_days: 0 },
  { id: "bc", predecessor_id: "b", successor_id: "c", dependency_type: "finish_to_start", lag_days: 0 },
];

describe("project schedule", () => {
  it("identifies tasks without predecessors as the automatic starting tasks", () => {
    expect([...getFirstTaskIds(tasks, dependencies)]).toEqual(["a"]);
  });

  it("moves dependent task dates when automatic scheduling changes a predecessor", () => {
    const next = scheduleFromAnchor(tasks, dependencies, {
      taskId: "a",
      startDate: "2026-11-30",
      endDate: "2026-12-01",
    });

    expect(next?.find((task) => task.id === "b")?.current_start_date).toBe("2026-12-02");
    expect(next?.find((task) => task.id === "c")?.current_start_date).toBe("2026-12-03");
  });

  it("keeps other task dates unchanged in manual mode", () => {
    const next = applyManualTaskDates(tasks, "a", "2026-11-30", "2026-12-01");

    expect(next?.find((task) => task.id === "a")?.current_start_date).toBe("2026-11-30");
    expect(next?.find((task) => task.id === "b")?.current_start_date).toBe("2026-11-30");
  });

  it("rejects a dependency that would close a cycle", () => {
    expect(wouldCreateCycle("c", "a", dependencies)).toBe(true);
    expect(wouldCreateCycle("a", "c", dependencies)).toBe(false);
  });
});