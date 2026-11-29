import { horusiaTasks } from "@/data/horusia-plan";
import { z } from "zod";

export type HorusiaTaskStatus = "todo" | "in_progress" | "done" | "blocked";

export type TaskState = {
  task_id: string;
  status: HorusiaTaskStatus;
  note?: string;
};

export type PhaseGateState = {
  phase_id: number;
  status: "pending" | "approved" | "changes_requested";
  decision_note?: string;
  approved_at?: string | null;
};

export const agentReportSchema = z.object({
  summary: z.string(),
  readiness: z.enum(["blocked", "needs_review", "ready"]),
  findings: z.array(
    z.object({
      severity: z.enum(["critical", "warning", "info"]),
      title: z.string(),
      detail: z.string(),
      evidence: z.string(),
    }),
  ),
  actions: z.array(
    z.object({
      title: z.string(),
      detail: z.string(),
      taskId: z.string(),
    }),
  ),
  missingInputs: z.array(z.string()),
  boundary: z.string(),
});

export type AgentReport = z.infer<typeof agentReportSchema>;

export type AgentRunRecord = {
  id: string;
  workflow_id: string;
  status: "running" | "completed" | "failed" | "unknown";
  review_status: "pending" | "approved" | "changes_requested";
  input_context: string;
  result: AgentReport | null;
  error_message: string | null;
  created_at: string;
};

export function getPhaseProgress(phaseId: number, states: readonly TaskState[]) {
  const phaseTasks = horusiaTasks.filter((task) => task.phaseId === phaseId);
  const stateById = new Map(states.map((state) => [state.task_id, state.status]));
  const done = phaseTasks.filter((task) => stateById.get(task.id) === "done").length;

  return {
    total: phaseTasks.length,
    done,
    percent: phaseTasks.length === 0 ? 0 : Math.round((done / phaseTasks.length) * 100),
  };
}

export function canApprovePhase(phaseId: number, states: readonly TaskState[]) {
  const phaseTasks = horusiaTasks.filter((task) => task.phaseId === phaseId);
  if (phaseTasks.length === 0) return false;

  const stateById = new Map(states.map((state) => [state.task_id, state.status]));
  return phaseTasks.every((task) => stateById.get(task.id) === "done");
}