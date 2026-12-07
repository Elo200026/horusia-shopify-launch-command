export type ScheduleTask = {
  id: string;
  duration_days: number;
  current_start_date: string;
  current_end_date: string;
};

export type ScheduleDependency = {
  id: string;
  predecessor_id: string;
  successor_id: string;
  dependency_type: string;
  lag_days: number;
};

const DAY_MS = 86_400_000;

export function dateToDay(value: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const timestamp = Date.UTC(year, month - 1, day);
  const parsed = new Date(timestamp);
  if (parsed.getUTCFullYear() !== year || parsed.getUTCMonth() !== month - 1 || parsed.getUTCDate() !== day) {
    return null;
  }
  return Math.floor(timestamp / DAY_MS);
}

export function dayToDate(value: number): string {
  return new Date(value * DAY_MS).toISOString().slice(0, 10);
}

function taskRange(task: ScheduleTask) {
  const start = dateToDay(task.current_start_date);
  const savedEnd = dateToDay(task.current_end_date);
  const duration = Math.max(1, Number.isFinite(task.duration_days) ? task.duration_days : 1);
  const safeStart = start ?? savedEnd ?? 0;
  const end = savedEnd !== null && savedEnd >= safeStart ? savedEnd : safeStart + duration - 1;
  return { start: safeStart, end, duration: Math.max(1, end - safeStart + 1) };
}

function dependencyKind(value: string): "FS" | "SS" | "FF" | "SF" {
  const normalized = value.toLowerCase().replace(/[\s_-]/g, "");
  if (normalized === "ss" || normalized === "starttostart") return "SS";
  if (normalized === "ff" || normalized === "finishtofinish") return "FF";
  if (normalized === "sf" || normalized === "starttofinish") return "SF";
  return "FS";
}

function minimumStart(
  taskId: string,
  dependencies: readonly ScheduleDependency[],
  ranges: ReadonlyMap<string, { start: number; end: number; duration: number }>,
): number | null {
  let minimum: number | null = null;
  for (const dependency of dependencies) {
    if (dependency.successor_id !== taskId) continue;
    const predecessor = ranges.get(dependency.predecessor_id);
    if (!predecessor) continue;
    const lag = Number.isFinite(dependency.lag_days) ? dependency.lag_days : 0;
    const kind = dependencyKind(dependency.dependency_type);
    const earliest =
      kind === "SS"
        ? predecessor.start + lag
        : kind === "FF"
          ? predecessor.end + lag - (ranges.get(taskId)?.duration ?? 1) + 1
          : kind === "SF"
            ? predecessor.start + lag - (ranges.get(taskId)?.duration ?? 1) + 1
            : predecessor.end + lag + 1;
    minimum = minimum === null ? earliest : Math.max(minimum, earliest);
  }
  return minimum;
}

function taskOrder<T extends ScheduleTask>(
  tasks: readonly T[],
  dependencies: readonly ScheduleDependency[],
): string[] | null {
  const taskIds = new Set(tasks.map((task) => task.id));
  const indegree = new Map(tasks.map((task) => [task.id, 0]));
  const successors = new Map<string, string[]>();

  for (const dependency of dependencies) {
    if (!taskIds.has(dependency.predecessor_id) || !taskIds.has(dependency.successor_id)) continue;
    const current = indegree.get(dependency.successor_id);
    if (current === undefined) continue;
    indegree.set(dependency.successor_id, current + 1);
    const children = successors.get(dependency.predecessor_id) ?? [];
    children.push(dependency.successor_id);
    successors.set(dependency.predecessor_id, children);
  }

  const ready = tasks.filter((task) => indegree.get(task.id) === 0).map((task) => task.id);
  const ordered: string[] = [];
  for (let cursor = 0; cursor < ready.length; cursor += 1) {
    const taskId = ready[cursor];
    if (taskId === undefined) continue;
    ordered.push(taskId);
    for (const childId of successors.get(taskId) ?? []) {
      const current = indegree.get(childId);
      if (current === undefined) continue;
      const next = current - 1;
      indegree.set(childId, next);
      if (next === 0) ready.push(childId);
    }
  }

  return ordered.length === tasks.length ? ordered : null;
}

export function getFirstTaskIds<T extends Pick<ScheduleTask, "id">>(
  tasks: readonly T[],
  dependencies: readonly ScheduleDependency[],
): Set<string> {
  const taskIds = new Set(tasks.map((task) => task.id));
  const hasPredecessor = new Set(
    dependencies
      .filter((dependency) => taskIds.has(dependency.predecessor_id) && taskIds.has(dependency.successor_id))
      .map((dependency) => dependency.successor_id),
  );
  return new Set(tasks.filter((task) => !hasPredecessor.has(task.id)).map((task) => task.id));
}

export function wouldCreateCycle(
  predecessorId: string,
  successorId: string,
  dependencies: readonly ScheduleDependency[],
): boolean {
  if (predecessorId === successorId) return true;
  const successors = new Map<string, string[]>();
  for (const dependency of dependencies) {
    const children = successors.get(dependency.predecessor_id) ?? [];
    children.push(dependency.successor_id);
    successors.set(dependency.predecessor_id, children);
  }

  const pending = [successorId];
  const visited = new Set<string>();
  for (let cursor = 0; cursor < pending.length; cursor += 1) {
    const taskId = pending[cursor];
    if (taskId === undefined || visited.has(taskId)) continue;
    if (taskId === predecessorId) return true;
    visited.add(taskId);
    pending.push(...(successors.get(taskId) ?? []));
  }
  return false;
}

export function scheduleFromAnchor<T extends ScheduleTask>(
  tasks: readonly T[],
  dependencies: readonly ScheduleDependency[],
  anchor: { taskId: string; startDate: string; endDate: string },
): T[] | null {
  const anchorStart = dateToDay(anchor.startDate);
  const anchorEnd = dateToDay(anchor.endDate);
  const anchorTask = tasks.find((task) => task.id === anchor.taskId);
  if (anchorStart === null || anchorEnd === null || anchorEnd < anchorStart || !anchorTask) return null;

  const order = taskOrder(tasks, dependencies);
  if (!order) return null;

  const original = new Map(tasks.map((task) => [task.id, taskRange(task)]));
  const scheduled = new Map(original);
  const anchorDuration = anchorEnd - anchorStart + 1;
  scheduled.set(anchor.taskId, { start: anchorStart, end: anchorEnd, duration: anchorDuration });

  for (const taskId of order) {
    const originalRange = original.get(taskId);
    if (!originalRange) continue;
    const requiredStart = minimumStart(taskId, dependencies, scheduled);
    if (taskId === anchor.taskId) {
      const start = Math.max(anchorStart, requiredStart ?? anchorStart);
      scheduled.set(taskId, {
        start,
        duration: anchorDuration,
        end: start + anchorDuration - 1,
      });
      continue;
    }

    const previousRequirement = minimumStart(taskId, dependencies, original);
    const nextRequirement = minimumStart(taskId, dependencies, scheduled);
    const movement =
      previousRequirement !== null && nextRequirement !== null ? nextRequirement - previousRequirement : 0;
    const start = Math.max(originalRange.start + movement, nextRequirement ?? originalRange.start);
    scheduled.set(taskId, {
      start,
      duration: originalRange.duration,
      end: start + originalRange.duration - 1,
    });
  }

  return tasks.map((task) => {
    const range = scheduled.get(task.id);
    if (!range) return task;
    return {
      ...task,
      current_start_date: dayToDate(range.start),
      current_end_date: dayToDate(range.end),
      duration_days: range.duration,
    };
  });
}

export function scheduleProject<T extends ScheduleTask>(
  tasks: readonly T[],
  dependencies: readonly ScheduleDependency[],
): T[] | null {
  const order = taskOrder(tasks, dependencies);
  if (!order) return null;
  const ranges = new Map(tasks.map((task) => [task.id, taskRange(task)]));

  for (const taskId of order) {
    const range = ranges.get(taskId);
    if (!range) continue;
    const requiredStart = minimumStart(taskId, dependencies, ranges);
    if (requiredStart === null || requiredStart <= range.start) continue;
    const start = requiredStart;
    ranges.set(taskId, { start, duration: range.duration, end: start + range.duration - 1 });
  }

  return tasks.map((task) => {
    const range = ranges.get(task.id);
    if (!range) return task;
    return {
      ...task,
      current_start_date: dayToDate(range.start),
      current_end_date: dayToDate(range.end),
      duration_days: range.duration,
    };
  });
}

export function applyManualTaskDates<T extends ScheduleTask>(
  tasks: readonly T[],
  taskId: string,
  startDate: string,
  endDate: string,
): T[] | null {
  const start = dateToDay(startDate);
  const end = dateToDay(endDate);
  if (start === null || end === null || end < start || !tasks.some((task) => task.id === taskId)) return null;
  return tasks.map((task) =>
    task.id === taskId
      ? { ...task, current_start_date: startDate, current_end_date: endDate, duration_days: end - start + 1 }
      : task,
  );
}

export function getDependencyViolations(
  tasks: readonly ScheduleTask[],
  dependencies: readonly ScheduleDependency[],
): Set<string> {
  const ranges = new Map(tasks.map((task) => [task.id, taskRange(task)]));
  const violations = new Set<string>();
  for (const dependency of dependencies) {
    const successor = ranges.get(dependency.successor_id);
    const requiredStart = minimumStart(dependency.successor_id, [dependency], ranges);
    if (successor && requiredStart !== null && successor.start < requiredStart) violations.add(dependency.id);
  }
  return violations;
}