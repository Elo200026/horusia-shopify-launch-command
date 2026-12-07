import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  CircleAlert,
  GitBranch,
  Layers3,
  LoaderCircle,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import {
  applyManualTaskDates,
  dateToDay,
  dayToDate,
  getDependencyViolations,
  getFirstTaskIds,
  scheduleFromAnchor,
  scheduleProject,
  wouldCreateCycle,
} from "@/lib/project-schedule";

type ProjectRow = Pick<
  Database["public"]["Tables"]["projects"]["Row"],
  "id" | "title" | "workspace_id" | "current_start_date" | "current_end_date"
>;
type TaskRow = Database["public"]["Tables"]["project_tasks"]["Row"];
type StageRow = Database["public"]["Tables"]["project_stages"]["Row"];
type DependencyRow = Database["public"]["Tables"]["task_dependencies"]["Row"];
type ScheduleMode = "automatic" | "manual";

const dependencyTypes = [
  { value: "finish_to_start", label: "انتهاء ← بدء" },
  { value: "start_to_start", label: "بدء ← بدء" },
  { value: "finish_to_finish", label: "انتهاء ← انتهاء" },
  { value: "start_to_finish", label: "بدء ← انتهاء" },
];

const barByStatus: Record<string, string> = {
  completed: "bg-chart-2 text-primary-foreground",
  done: "bg-chart-2 text-primary-foreground",
  in_progress: "bg-chart-3 text-primary-foreground",
  blocked: "bg-destructive text-destructive-foreground",
  failed: "bg-destructive text-destructive-foreground",
};

const dateFormatter = new Intl.DateTimeFormat("ar-EG", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

function formatDay(value: number) {
  return dateFormatter.format(new Date(value * 86_400_000));
}

function getTaskEndDay(task: Pick<TaskRow, "current_start_date" | "current_end_date">) {
  const end = dateToDay(task.current_end_date);
  const start = dateToDay(task.current_start_date);
  return end ?? start ?? 0;
}

function dependencyLabel(value: string) {
  return dependencyTypes.find((dependency) => dependency.value === value)?.label ?? "انتهاء ← بدء";
}

function getProjectDays(tasks: readonly TaskRow[]) {
  const validRanges = tasks
    .map((task) => ({ start: dateToDay(task.current_start_date), end: dateToDay(task.current_end_date) }))
    .filter((range): range is { start: number; end: number } => range.start !== null && range.end !== null);
  if (validRanges.length === 0) return { days: [] as number[], firstDay: 0 };

  const firstDay = Math.min(...validRanges.map((range) => range.start)) - 2;
  const lastDay = Math.max(...validRanges.map((range) => range.end)) + 3;
  const days = Array.from({ length: Math.max(1, lastDay - firstDay + 1) }, (_, index) => firstDay + index);
  return { days, firstDay };
}

export function ProjectGantt() {
  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [tasks, setTasks] = useState<TaskRow[]>([]);
  const [stages, setStages] = useState<StageRow[]>([]);
  const [dependencies, setDependencies] = useState<DependencyRow[]>([]);
  const [projectsLoading, setProjectsLoading] = useState(true);
  const [projectLoading, setProjectLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [search, setSearch] = useState("");
  const [scheduleMode, setScheduleMode] = useState<ScheduleMode>("automatic");
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [dependencyDialogOpen, setDependencyDialogOpen] = useState(false);
  const [autoScheduleDialogOpen, setAutoScheduleDialogOpen] = useState(false);
  const [predecessorId, setPredecessorId] = useState("");
  const [successorId, setSuccessorId] = useState("");
  const [dependencyType, setDependencyType] = useState("finish_to_start");
  const [dependencyLag, setDependencyLag] = useState("0");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [saving, setSaving] = useState(false);

  const loadProjects = useCallback(async () => {
    setProjectsLoading(true);
    setLoadError("");
    const { data, error } = await supabase
      .from("projects")
      .select("id,title,workspace_id,current_start_date,current_end_date")
      .order("created_at", { ascending: false });
    if (error) {
      setLoadError("تعذر تحميل المشاريع المتاحة في مساحة العمل.");
      setProjects([]);
      setSelectedProjectId("");
      setProjectsLoading(false);
      return;
    }

    const nextProjects = data ?? [];
    setProjects(nextProjects);
    setSelectedProjectId((current) =>
      nextProjects.some((project) => project.id === current) ? current : (nextProjects[0]?.id ?? ""),
    );
    setProjectsLoading(false);
  }, []);

  const loadProjectData = useCallback(async (projectId: string) => {
    setProjectLoading(true);
    setLoadError("");
    const [taskResult, stageResult, dependencyResult] = await Promise.all([
      supabase.from("project_tasks").select("*").eq("project_id", projectId).order("code"),
      supabase.from("project_stages").select("*").eq("project_id", projectId).order("stage_order"),
      supabase.from("task_dependencies").select("*").eq("project_id", projectId),
    ]);

    if (taskResult.error || stageResult.error || dependencyResult.error) {
      setLoadError("تعذر تحميل مهام المشروع واعتمادياتها. تحقق من صلاحيات مساحة العمل ثم أعد المحاولة.");
      setTasks([]);
      setStages([]);
      setDependencies([]);
      setProjectLoading(false);
      return;
    }

    setTasks(taskResult.data ?? []);
    setStages(stageResult.data ?? []);
    setDependencies(dependencyResult.data ?? []);
    setProjectLoading(false);
  }, []);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects, refreshVersion]);

  useEffect(() => {
    if (!selectedProjectId) {
      setTasks([]);
      setStages([]);
      setDependencies([]);
      return;
    }
    void loadProjectData(selectedProjectId);
  }, [loadProjectData, refreshVersion, selectedProjectId]);

  const selectedProject = projects.find((project) => project.id === selectedProjectId) ?? null;
  const stageById = useMemo(() => new Map(stages.map((stage) => [stage.id, stage])), [stages]);
  const sortedTasks = useMemo(
    () =>
      [...tasks].sort((first, second) => {
        const firstStage = stageById.get(first.stage_id)?.stage_order ?? Number.MAX_SAFE_INTEGER;
        const secondStage = stageById.get(second.stage_id)?.stage_order ?? Number.MAX_SAFE_INTEGER;
        return firstStage - secondStage || first.code.localeCompare(second.code, "ar", { numeric: true });
      }),
    [stageById, tasks],
  );
  const visibleTasks = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("ar");
    return sortedTasks.filter(
      (task) => !query || task.code.toLocaleLowerCase("ar").includes(query) || task.title.toLocaleLowerCase("ar").includes(query),
    );
  }, [search, sortedTasks]);
  const firstTaskIds = useMemo(() => getFirstTaskIds(tasks, dependencies), [dependencies, tasks]);
  const violations = useMemo(() => getDependencyViolations(tasks, dependencies), [dependencies, tasks]);
  const autoSchedulePreview = useMemo(() => scheduleProject(tasks, dependencies), [dependencies, tasks]);
  const autoScheduleChanges = useMemo(() => {
    if (!autoSchedulePreview) return [];
    const originals = new Map(tasks.map((task) => [task.id, task]));
    return autoSchedulePreview.filter((task) => {
      const original = originals.get(task.id);
      return Boolean(
        original &&
          (task.current_start_date !== original.current_start_date ||
            task.current_end_date !== original.current_end_date ||
            task.duration_days !== original.duration_days),
      );
    });
  }, [autoSchedulePreview, tasks]);
  const timeline = useMemo(() => getProjectDays(tasks), [tasks]);
  const dayWidth = timeline.days.length <= 31 ? 32 : timeline.days.length <= 90 ? 22 : timeline.days.length <= 180 ? 12 : 8;
  const chartWidth = timeline.days.length * dayWidth;
  const selectedTask = tasks.find((task) => task.id === selectedTaskId) ?? null;
  const relatedDependencies = selectedTask
    ? dependencies.filter((dependency) => dependency.successor_id === selectedTask.id)
    : [];

  useEffect(() => {
    if (!selectedTask) return;
    setStartDate(selectedTask.current_start_date);
    setEndDate(selectedTask.current_end_date);
  }, [selectedTask]);

  const reload = () => setRefreshVersion((version) => version + 1);

  const persistSchedule = async (nextTasks: TaskRow[], successMessage: string) => {
    if (!selectedProjectId) return;
    const previousById = new Map(tasks.map((task) => [task.id, task]));
    const changes = nextTasks.filter((task) => {
      const previous = previousById.get(task.id);
      return Boolean(
        previous &&
          (task.current_start_date !== previous.current_start_date ||
            task.current_end_date !== previous.current_end_date ||
            task.duration_days !== previous.duration_days),
      );
    });

    setSaving(true);
    for (const task of changes) {
      const { error } = await supabase
        .from("project_tasks")
        .update({
          current_start_date: task.current_start_date,
          current_end_date: task.current_end_date,
          duration_days: task.duration_days,
        })
        .eq("id", task.id)
        .eq("project_id", selectedProjectId);
      if (error) {
        toast.error("تعذر حفظ بعض التواريخ؛ أعدنا تحميل الجدول للتحقق مما تم حفظه.");
        setSaving(false);
        setRefreshVersion((version) => version + 1);
        return false;
      }
    }

    setTasks(nextTasks);
    setSaving(false);
    toast.success(successMessage);
    return true;
  };

  const handleSaveTaskDates = async () => {
    if (!selectedTask) return;
    const nextTasks =
      scheduleMode === "automatic"
        ? scheduleFromAnchor(tasks, dependencies, { taskId: selectedTask.id, startDate, endDate })
        : applyManualTaskDates(tasks, selectedTask.id, startDate, endDate);
    if (!nextTasks) {
      toast.error("تحقق من ترتيب تاريخي البدء والانتهاء، ومن خلو الاعتماديات من الدورات.");
      return;
    }
    const updated = await persistSchedule(
      nextTasks,
      scheduleMode === "automatic" ? "تم حفظ التواريخ وإعادة احتساب المهام التابعة." : "تم حفظ تواريخ المهمة المحددة.",
    );
    if (updated) setSelectedTaskId(null);
  };

  const handleAutoSchedule = async () => {
    if (!autoSchedulePreview) {
      toast.error("تعذر إعادة الجدولة؛ توجد دورة في الاعتماديات.");
      return;
    }
    const updated = await persistSchedule(autoSchedulePreview, "تم تحديث الجدول وفق الاعتماديات.");
    if (updated) setAutoScheduleDialogOpen(false);
  };

  const handleAddDependency = async () => {
    if (!selectedProject || !predecessorId || !successorId || predecessorId === successorId) {
      toast.error("اختر مهمتين مختلفتين للاعتمادية.");
      return;
    }
    if (wouldCreateCycle(predecessorId, successorId, dependencies)) {
      toast.error("لا يمكن إضافة هذه الاعتمادية لأنها ستنشئ دورة في المخطط.");
      return;
    }
    const lagDays = Number(dependencyLag);
    if (!Number.isInteger(lagDays)) {
      toast.error("أدخل عدد أيام صحيحاً للفاصل الزمني.");
      return;
    }

    setSaving(true);
    const { error } = await supabase.from("task_dependencies").insert({
      project_id: selectedProject.id,
      workspace_id: selectedProject.workspace_id,
      predecessor_id: predecessorId,
      successor_id: successorId,
      dependency_type: dependencyType,
      lag_days: lagDays,
    });
    setSaving(false);
    if (error) {
      toast.error("تعذر حفظ الاعتمادية. قد تحتاج إلى صلاحية مدير مساحة العمل أو قائد المشروع.");
      return;
    }

    setDependencyDialogOpen(false);
    setPredecessorId("");
    setSuccessorId("");
    toast.success("تمت إضافة الاعتمادية.");
    setRefreshVersion((version) => version + 1);
  };

  const handleRemoveDependency = async (dependencyId: string) => {
    const { error } = await supabase.from("task_dependencies").delete().eq("id", dependencyId);
    if (error) {
      toast.error("تعذر إزالة الاعتمادية. تحقق من صلاحيات مساحة العمل.");
      return;
    }
    toast.success("تمت إزالة الاعتمادية.");
    setRefreshVersion((version) => version + 1);
  };

  const rows = useMemo(() => {
    const stageOrder = [...stages].sort((first, second) => first.stage_order - second.stage_order);
    const grouped: Array<{ kind: "stage"; id: string; label: string } | { kind: "task"; task: TaskRow }> = [];
    const included = new Set<string>();
    for (const stage of stageOrder) {
      const stageTasks = visibleTasks.filter((task) => task.stage_id === stage.id);
      if (stageTasks.length === 0) continue;
      grouped.push({ kind: "stage", id: stage.id, label: stage.title });
      for (const task of stageTasks) {
        grouped.push({ kind: "task", task });
        included.add(task.id);
      }
    }
    const ungrouped = visibleTasks.filter((task) => !included.has(task.id));
    if (ungrouped.length > 0) grouped.push({ kind: "stage", id: "ungrouped", label: "مهام غير مصنفة" });
    for (const task of ungrouped) grouped.push({ kind: "task", task });
    return grouped;
  }, [stages, visibleTasks]);
  const taskRowIndex = useMemo(() => {
    const indices = new Map<string, number>();
    rows.forEach((row, index) => {
      if (row.kind === "task") indices.set(row.task.id, index);
    });
    return indices;
  }, [rows]);
  const taskById = useMemo(() => new Map(tasks.map((task) => [task.id, task])), [tasks]);
  const chartColumns = `repeat(${timeline.days.length}, ${dayWidth}px)`;
  const gridStyle = { gridTemplateColumns: `280px ${chartWidth}px`, width: `max(100%, ${280 + chartWidth}px)` };

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-primary">الجدولة والاعتماديات</p>
          <h1 className="mt-1 text-2xl font-semibold">مخطط جانت للمشروع</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
            عرض المهام الفعلية وروابطها داخل المشروع، مع بدايات مستقلة وحساب مواعيد التبعية.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {projects.length > 0 ? (
            <Select value={selectedProjectId} onValueChange={setSelectedProjectId}>
              <SelectTrigger aria-label="اختيار المشروع" className="w-[min(100%,280px)] sm:w-64">
                <SelectValue placeholder="اختيار المشروع" />
              </SelectTrigger>
              <SelectContent>
                {projects.map((project) => (
                  <SelectItem key={project.id} value={project.id}>
                    {project.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null}
          <Button type="button" variant="outline" size="icon" title="تحديث المخطط" aria-label="تحديث المخطط" onClick={reload}>
            <RefreshCw aria-hidden="true" />
          </Button>
        </div>
      </section>

      {loadError ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">
          <span>{loadError}</span>
          <Button type="button" variant="outline" size="sm" onClick={reload}>
            إعادة المحاولة
          </Button>
        </div>
      ) : null}

      {projectsLoading || projectLoading ? (
        <div className="flex min-h-64 items-center justify-center gap-3 text-sm text-muted-foreground">
          <LoaderCircle className="size-5 animate-spin text-primary" aria-hidden="true" />
          جارٍ تحميل المشاريع والجدول…
        </div>
      ) : projects.length === 0 ? (
        <div className="flex min-h-72 flex-col items-center justify-center border-y border-border px-6 text-center">
          <Layers3 className="size-9 text-muted-foreground" aria-hidden="true" />
          <h2 className="mt-4 text-lg font-semibold">لا توجد مشاريع متاحة بعد</h2>
          <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
            ستظهر هنا مشاريع مساحة العمل التي تضم مراحل ومهاماً. يحدد المخطط المهام الأولى من الاعتماديات تلقائياً.
          </p>
          <Button type="button" variant="outline" className="mt-5" onClick={reload}>
            <RefreshCw aria-hidden="true" />
            تحديث المشاريع
          </Button>
        </div>
      ) : tasks.length === 0 ? (
        <div className="flex min-h-72 flex-col items-center justify-center border-y border-border px-6 text-center">
          <CalendarDays className="size-9 text-muted-foreground" aria-hidden="true" />
          <h2 className="mt-4 text-lg font-semibold">لا توجد مهام في هذا المشروع</h2>
          <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
            أضيفي المهام إلى المشروع لتظهر تواريخها واعتمادياتها هنا.
          </p>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
              <span className="font-semibold text-foreground">{selectedProject?.title}</span>
              <span>{tasks.length} مهمة</span>
              <span className="flex items-center gap-1.5">
                <GitBranch className="size-3.5" aria-hidden="true" />
                {dependencies.length} اعتمادية
              </span>
              <span>{firstTaskIds.size} مهمة بداية</span>
              {violations.size > 0 ? (
                <span className="flex items-center gap-1.5 text-destructive">
                  <CircleAlert className="size-3.5" aria-hidden="true" />
                  {violations.size} اعتمادية تحتاج مراجعة
                </span>
              ) : null}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center rounded-md border border-border p-0.5" role="group" aria-label="وضع تحديث التواريخ">
                <Button
                  type="button"
                  size="sm"
                  variant={scheduleMode === "automatic" ? "secondary" : "ghost"}
                  aria-pressed={scheduleMode === "automatic"}
                  onClick={() => setScheduleMode("automatic")}
                >
                  تلقائي
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={scheduleMode === "manual" ? "secondary" : "ghost"}
                  aria-pressed={scheduleMode === "manual"}
                  onClick={() => setScheduleMode("manual")}
                >
                  يدوي
                </Button>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={autoScheduleChanges.length === 0 || !autoSchedulePreview}
                onClick={() => setAutoScheduleDialogOpen(true)}
              >
                <CalendarDays aria-hidden="true" />
                إعادة احتساب
              </Button>
              <Button type="button" size="sm" onClick={() => setDependencyDialogOpen(true)}>
                <Plus aria-hidden="true" />
                إضافة اعتمادية
              </Button>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-[minmax(220px,1fr)_auto] md:items-center">
            <div className="relative max-w-xl">
              <Search className="absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="ابحث برمز المهمة أو اسمها"
                aria-label="البحث في مهام المشروع"
                className="pr-9"
              />
            </div>
            <p className="text-xs text-muted-foreground">تُحسب المهام الأولى من غياب المهام السابقة في الرسم البياني.</p>
          </div>

          {visibleTasks.length === 0 ? (
            <p className="border-y border-border py-12 text-center text-sm text-muted-foreground">لا توجد مهام تطابق البحث.</p>
          ) : timeline.days.length === 0 ? (
            <p className="border-y border-border py-12 text-center text-sm text-muted-foreground">أضيفي تواريخ للمهام لعرضها على المخطط.</p>
          ) : (
            <div className="overflow-auto rounded-md border border-border" dir="rtl">
              <div className="grid" style={gridStyle}>
                <div className="sticky right-0 z-30 flex h-12 items-center border-b border-l border-border bg-muted/80 px-4 text-xs font-semibold text-muted-foreground">
                  المرحلة / المهمة
                </div>
                <div className="h-12 overflow-hidden border-b border-border bg-muted/50" dir="ltr">
                  <div className="grid h-full" style={{ gridTemplateColumns: chartColumns, width: chartWidth }}>
                    {timeline.days.map((day, index) => {
                      const showLabel = timeline.days.length <= 31 || index % (timeline.days.length <= 90 ? 7 : 30) === 0;
                      return (
                        <div key={day} className="flex h-full flex-col justify-center border-l border-border px-1 text-center text-[10px] text-muted-foreground">
                          {showLabel ? formatDay(day) : null}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="sticky right-0 z-10 bg-background">
                  {rows.map((row) =>
                    row.kind === "stage" ? (
                      <div key={`stage-${row.id}`} className="flex h-11 items-center border-b border-border bg-muted/50 px-4 text-xs font-semibold text-foreground">
                        <Layers3 className="ml-2 size-3.5 text-muted-foreground" aria-hidden="true" />
                        <span className="truncate">{row.label}</span>
                      </div>
                    ) : (
                      <div key={row.task.id} className="flex h-11 items-center gap-2 border-b border-border px-2">
                        <Button
                          type="button"
                          variant="ghost"
                          className="h-auto min-w-0 flex-1 justify-start gap-2 px-2 py-1 text-right"
                          aria-label={`تعديل تواريخ ${row.task.code} ${row.task.title}`}
                          onClick={() => setSelectedTaskId(row.task.id)}
                        >
                          <span className="shrink-0 font-mono text-[10px] font-semibold text-muted-foreground">{row.task.code}</span>
                          <span className="min-w-0 truncate text-xs">{row.task.title}</span>
                        </Button>
                        {firstTaskIds.has(row.task.id) ? (
                          <Badge variant="outline" className="shrink-0 border-chart-2/30 bg-chart-2/10 px-1.5 text-[9px] text-foreground">
                            بداية
                          </Badge>
                        ) : null}
                      </div>
                    ),
                  )}
                </div>

                <div className="relative" dir="ltr" style={{ width: chartWidth, height: rows.length * 44 }}>
                  <svg
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 z-0 overflow-visible text-muted-foreground/60"
                    width={chartWidth}
                    height={rows.length * 44}
                  >
                    <defs>
                      <marker id="gantt-dependency-arrow" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
                        <path d="M0,0 L7,3.5 L0,7 z" fill="currentColor" />
                      </marker>
                    </defs>
                    {dependencies.map((dependency) => {
                      const fromIndex = taskRowIndex.get(dependency.predecessor_id);
                      const toIndex = taskRowIndex.get(dependency.successor_id);
                      const predecessor = taskById.get(dependency.predecessor_id);
                      const successor = taskById.get(dependency.successor_id);
                      if (fromIndex === undefined || toIndex === undefined || !predecessor || !successor) return null;
                      const predecessorEnd = dateToDay(predecessor.current_end_date);
                      const successorStart = dateToDay(successor.current_start_date);
                      if (predecessorEnd === null || successorStart === null) return null;
                      const startX = Math.min(chartWidth - 2, Math.max(0, (predecessorEnd - timeline.firstDay + 1) * dayWidth));
                      const endX = Math.min(chartWidth - 2, Math.max(0, (successorStart - timeline.firstDay) * dayWidth));
                      const startY = fromIndex * 44 + 22;
                      const endY = toIndex * 44 + 22;
                      const bendX = endX >= startX ? Math.round((startX + endX) / 2) : startX + 12;
                      return (
                        <path
                          key={dependency.id}
                          d={`M ${startX} ${startY} H ${bendX} V ${endY} H ${endX}`}
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeDasharray={violations.has(dependency.id) ? "4 3" : undefined}
                          markerEnd="url(#gantt-dependency-arrow)"
                        />
                      );
                    })}
                  </svg>
                  {rows.map((row, index) => {
                    if (row.kind === "stage") {
                      return <div key={`track-${row.id}`} className="relative z-10 h-11 border-b border-border bg-muted/50" />;
                    }
                    const start = dateToDay(row.task.current_start_date);
                    const end = getTaskEndDay(row.task);
                    if (start === null) return <div key={row.task.id} className="h-11 border-b border-border" />;
                    const left = Math.max(0, (start - timeline.firstDay) * dayWidth + 2);
                    const width = Math.max(dayWidth - 4, (end - start + 1) * dayWidth - 4);
                    const barClass = barByStatus[row.task.status] ?? "bg-chart-1 text-primary-foreground";
                    return (
                      <div
                        key={row.task.id}
                        className="relative z-10 h-11 border-b border-border/70 bg-transparent"
                        style={{ backgroundImage: "linear-gradient(to right, var(--color-border) 1px, transparent 1px)", backgroundSize: `${dayWidth}px 100%` }}
                      >
                        <Button
                          type="button"
                          variant="ghost"
                          className={`absolute top-2 z-20 h-7 min-w-0 justify-start overflow-hidden rounded-sm px-2 text-[10px] font-medium shadow-sm hover:opacity-90 ${barClass}`}
                          style={{ left, width }}
                          title={`${row.task.code} · ${row.task.title} · ${row.task.current_start_date} — ${row.task.current_end_date}`}
                          aria-label={`تعديل ${row.task.code}: ${row.task.current_start_date} إلى ${row.task.current_end_date}`}
                          onClick={() => setSelectedTaskId(row.task.id)}
                        >
                          <span className="truncate">{row.task.code}</span>
                        </Button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border pt-4 text-xs text-muted-foreground">
            <span className="flex items-center gap-2"><span className="size-2.5 rounded-sm bg-chart-1" />لم تبدأ</span>
            <span className="flex items-center gap-2"><span className="size-2.5 rounded-sm bg-chart-3" />قيد التنفيذ</span>
            <span className="flex items-center gap-2"><span className="size-2.5 rounded-sm bg-chart-2" />مكتملة</span>
            <span className="flex items-center gap-2"><span className="size-2.5 rounded-sm bg-destructive" />متوقفة</span>
            <span className="mr-auto">اضغطي على اسم المهمة أو شريطها لتعديل START / END.</span>
          </div>
        </>
      )}

      <Dialog open={Boolean(selectedTask)} onOpenChange={(open) => { if (!open) setSelectedTaskId(null); }}>
        <DialogContent dir="rtl" className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>تواريخ المهمة</DialogTitle>
            <DialogDescription>{selectedTask ? `${selectedTask.code} · ${selectedTask.title}` : ""}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="task-start-date">START — تاريخ البدء</Label>
              <Input id="task-start-date" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="task-end-date">END — تاريخ الانتهاء</Label>
              <Input id="task-end-date" type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} />
            </div>
          </div>
          {scheduleMode === "automatic" ? (
            <p className="text-xs leading-5 text-muted-foreground">سيُعاد حساب تواريخ المهام التابعة مع الحفاظ على مددها وفواصل الاعتماديات.</p>
          ) : (
            <p className="text-xs leading-5 text-muted-foreground">سيقتصر التعديل على هذه المهمة؛ تبقى المهام الأخرى كما هي.</p>
          )}
          {selectedTask && relatedDependencies.length > 0 ? (
            <div className="space-y-2 border-t border-border pt-4">
              <h3 className="text-sm font-medium">المهام السابقة</h3>
              {relatedDependencies.map((dependency) => {
                const predecessor = taskById.get(dependency.predecessor_id);
                return (
                  <div key={dependency.id} className="flex items-center justify-between gap-3 rounded-sm border border-border px-3 py-2 text-xs">
                    <span className="min-w-0 truncate">
                      <span className="font-mono font-semibold">{predecessor?.code ?? "—"}</span>
                      <span className="mx-2 text-muted-foreground">{dependencyLabel(dependency.dependency_type)}</span>
                      <span className="text-muted-foreground">فاصل {dependency.lag_days} يوم</span>
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      title="إزالة الاعتمادية"
                      aria-label="إزالة الاعتمادية"
                      onClick={() => void handleRemoveDependency(dependency.id)}
                    >
                      <Trash2 aria-hidden="true" />
                    </Button>
                  </div>
                );
              })}
            </div>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setSelectedTaskId(null)}>إلغاء</Button>
            <Button type="button" disabled={saving || !startDate || !endDate} onClick={() => void handleSaveTaskDates()}>
              {saving ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : null}
              حفظ التواريخ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={dependencyDialogOpen} onOpenChange={setDependencyDialogOpen}>
        <DialogContent dir="rtl" className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>إضافة اعتمادية بين مهمتين</DialogTitle>
            <DialogDescription>تُحفظ العلاقة ضمن المشروع نفسه، ويُرفض أي رابط ينشئ دورة.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>المهمة السابقة</Label>
              <Select value={predecessorId} onValueChange={setPredecessorId}>
                <SelectTrigger aria-label="اختيار المهمة السابقة"><SelectValue placeholder="اختيار المهمة" /></SelectTrigger>
                <SelectContent>
                  {sortedTasks.map((task) => <SelectItem key={task.id} value={task.id}>{task.code} · {task.title}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>المهمة اللاحقة</Label>
              <Select value={successorId} onValueChange={setSuccessorId}>
                <SelectTrigger aria-label="اختيار المهمة اللاحقة"><SelectValue placeholder="اختيار المهمة" /></SelectTrigger>
                <SelectContent>
                  {sortedTasks.map((task) => <SelectItem key={task.id} value={task.id}>{task.code} · {task.title}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>نوع العلاقة</Label>
              <Select value={dependencyType} onValueChange={setDependencyType}>
                <SelectTrigger aria-label="نوع الاعتمادية"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {dependencyTypes.map((dependency) => <SelectItem key={dependency.value} value={dependency.value}>{dependency.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="dependency-lag">الفاصل بالأيام</Label>
              <Input id="dependency-lag" type="number" step="1" value={dependencyLag} onChange={(event) => setDependencyLag(event.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDependencyDialogOpen(false)}>إلغاء</Button>
            <Button type="button" disabled={saving || !predecessorId || !successorId} onClick={() => void handleAddDependency()}>
              {saving ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Plus aria-hidden="true" />}
              إضافة الاعتمادية
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={autoScheduleDialogOpen} onOpenChange={setAutoScheduleDialogOpen}>
        <DialogContent dir="rtl" className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>إعادة احتساب تواريخ المشروع</DialogTitle>
            <DialogDescription>
              ستتحرك المهام فقط عندما تتعارض تواريخها الحالية مع اعتمادياتها؛ تبقى المهام الأولى دون تغيير.
            </DialogDescription>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">عدد المهام التي ستتغير: <span className="font-semibold text-foreground">{autoScheduleChanges.length}</span></p>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setAutoScheduleDialogOpen(false)}>إلغاء</Button>
            <Button type="button" disabled={saving} onClick={() => void handleAutoSchedule()}>
              {saving ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <CalendarDays aria-hidden="true" />}
              تطبيق الجدول
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}