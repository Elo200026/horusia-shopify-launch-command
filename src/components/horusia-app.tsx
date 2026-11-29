import { useCallback, useMemo, useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  Activity,
  ArrowUpLeft,
  BadgeCheck,
  Bot,
  CalendarDays,
  Check,
  CheckCheck,
  ChevronDown,
  CircleAlert,
  CircleCheck,
  Clock3,
  FileCheck2,
  FileSearch,
  Github,
  Layers3,
  LayoutDashboard,
  ListChecks,
  LoaderCircle,
  LockKeyhole,
  LogOut,
  MessageSquareText,
  PackageCheck,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Workflow,
  X,
} from "lucide-react";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { toast } from "sonner";

import {
  horusiaPhases,
  horusiaTasks,
  horusiaWorkflows,
  type HorusiaPhase,
  type HorusiaTask,
  type HorusiaWorkflow,
} from "@/data/horusia-plan";
import { useHorusiaAuth } from "@/hooks/use-horusia-auth";
import { lovable } from "@/integrations/lovable/index";
import { supabase } from "@/integrations/supabase/client";
import {
  agentReportSchema,
  canApprovePhase,
  getPhaseProgress,
  type AgentReport,
  type AgentRunRecord,
  type HorusiaTaskStatus,
  type PhaseGateState,
  type TaskState,
} from "@/lib/horusia-logic";
import { runHorusiaAgent } from "@/lib/horusia-agents.functions";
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
import { Textarea } from "@/components/ui/textarea";

type ViewId = "overview" | "timeline" | "tasks" | "agents" | "approvals";
type GateStatus = PhaseGateState["status"];

const navigation: Array<{ id: ViewId; label: string; icon: typeof LayoutDashboard }> = [
  { id: "overview", label: "نظرة عامة", icon: LayoutDashboard },
  { id: "timeline", label: "مخطط جانت", icon: CalendarDays },
  { id: "tasks", label: "المهام", icon: ListChecks },
  { id: "agents", label: "الوكلاء والأتمتة", icon: Bot },
  { id: "approvals", label: "اعتمادات المالك", icon: ShieldCheck },
];

const taskStatusLabels: Record<HorusiaTaskStatus, string> = {
  todo: "لم تبدأ",
  in_progress: "قيد التنفيذ",
  done: "مكتملة",
  blocked: "متوقفة",
};

const taskStatusClasses: Record<HorusiaTaskStatus, string> = {
  todo: "border-border bg-muted text-muted-foreground",
  in_progress: "border-chart-3/30 bg-chart-3/10 text-foreground",
  done: "border-chart-2/30 bg-chart-2/10 text-foreground",
  blocked: "border-destructive/25 bg-destructive/10 text-destructive",
};

const gateStatusLabels: Record<GateStatus, string> = {
  pending: "بانتظار الاعتماد",
  approved: "معتمدة",
  changes_requested: "تحتاج تعديلاً",
};

const gateStatusClasses: Record<GateStatus, string> = {
  pending: "border-chart-4/30 bg-chart-4/10 text-foreground",
  approved: "border-chart-2/30 bg-chart-2/10 text-foreground",
  changes_requested: "border-destructive/25 bg-destructive/10 text-destructive",
};

const severityLabels = {
  critical: "حرج",
  warning: "تنبيه",
  info: "معلومة",
} as const;

const severityClasses = {
  critical: "border-destructive/25 bg-destructive/10 text-destructive",
  warning: "border-chart-4/30 bg-chart-4/10 text-foreground",
  info: "border-chart-1/30 bg-chart-1/10 text-foreground",
} as const;

const phaseColors = ["bg-chart-1", "bg-chart-2", "bg-chart-3", "bg-chart-4", "bg-chart-5"];

function parseTaskStatus(value: string): HorusiaTaskStatus {
  if (value === "in_progress" || value === "done" || value === "blocked") return value;
  return "todo";
}

function parseGateStatus(value: string): GateStatus {
  if (value === "approved" || value === "changes_requested") return value;
  return "pending";
}

function parseAgentRuns(
  rows: Array<{
    id: string;
    workflow_id: string;
    status: string;
    review_status: string;
    input_context: string;
    result: unknown;
    error_message: string | null;
    created_at: string;
  }>,
): AgentRunRecord[] {
  return rows.map((row) => {
    const report = row.result === null ? null : agentReportSchema.safeParse(row.result);
    const status =
      row.status === "completed" || row.status === "failed" || row.status === "unknown"
        ? row.status
        : "running";
    const reviewStatus =
      row.review_status === "approved" || row.review_status === "changes_requested"
        ? row.review_status
        : "pending";
    return {
      id: row.id,
      workflow_id: row.workflow_id,
      status,
      review_status: reviewStatus,
      input_context: row.input_context,
      result: report && report.success ? report.data : null,
      error_message: row.error_message,
      created_at: row.created_at,
    };
  });
}

function dateLabel(date: Date) {
  return new Intl.DateTimeFormat("ar-EG", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(date);
}

function getLaunchDays() {
  return Array.from({ length: 10 }, (_, index) => {
    const date = new Date(Date.UTC(2026, 10, 28 + index));
    return { key: date.toISOString().slice(0, 10), label: dateLabel(date), date };
  });
}

export function HorusiaApp() {
  const auth = useHorusiaAuth();

  if (auth.status === "checking") return <LoadingScreen />;
  if (auth.status === "signed_out") return <SignInScreen auth={auth} />;
  if (auth.status === "denied") return <AccessDenied onSignOut={auth.signOut} />;

  return <HorusiaWorkspace email={auth.user?.email ?? ""} onSignOut={auth.signOut} />;
}

function LoadingScreen() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6 text-foreground" dir="rtl">
      <div className="flex items-center gap-3 text-sm text-muted-foreground">
        <LoaderCircle className="size-5 animate-spin text-primary" aria-hidden="true" />
        <span>جارٍ التحقق من صلاحية المالك…</span>
      </div>
    </main>
  );
}

function SignInScreen({
  auth,
}: {
  auth: ReturnType<typeof useHorusiaAuth>;
}) {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"error" | "success">("error");

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const result =
      mode === "signup"
        ? await auth.signUp(email.trim(), password)
        : await auth.signIn(email.trim(), password);
    setBusy(false);

    if (result.error) {
      setMessageType("error");
      setMessage(
        mode === "signup"
          ? "تعذر إنشاء الحساب. تحقق من البريد وكلمة المرور ثم أعد المحاولة."
          : "تعذر تسجيل الدخول. تحقق من البريد وكلمة المرور.",
      );
      return;
    }

    if (result.needsConfirmation) {
      setMessageType("success");
      setMessage("أرسلنا رابط تأكيد إلى بريدك؛ أكّد الحساب ثم عُد إلى هنا لتسجيل الدخول.");
    }
  };

  const handleProvider = async (provider: "google" | "lovable") => {
    setBusy(true);
    setMessage("");
    const result = await lovable.auth.signInWithOAuth(provider, {
      redirect_uri: window.location.origin,
    });
    setBusy(false);
    if (result.error) {
      setMessageType("error");
      setMessage("تعذر بدء تسجيل الدخول بهذه الطريقة. جرّب البريد وكلمة المرور.");
      return;
    }
    if (result.redirected) return;
  };

  return (
    <main className="min-h-screen bg-background text-foreground" dir="rtl">
      <div className="grid min-h-screen lg:grid-cols-[minmax(0,1.1fr)_minmax(340px,0.9fr)]">
        <section className="relative flex min-h-[38vh] flex-col justify-between overflow-hidden bg-sidebar px-6 py-7 text-sidebar-foreground sm:px-10 lg:min-h-screen lg:px-14 lg:py-12">
          <div className="flex items-center gap-3">
            <div className="flex size-11 items-center justify-center rounded-md bg-sidebar-primary text-sidebar-primary-foreground">
              <Store className="size-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs text-sidebar-foreground/70">غرفة الإطلاق</p>
              <p className="text-lg font-semibold">HORUSIA</p>
            </div>
          </div>
          <div className="relative z-10 max-w-xl py-10 lg:pb-24 lg:pt-0">
            <p className="mb-4 text-sm font-medium text-chart-2">28 نوفمبر — 7 ديسمبر 2026</p>
            <h1 className="text-3xl font-semibold leading-tight sm:text-4xl">
              من خطة الانتقال
              <br />
              إلى إطلاق Shopify
            </h1>
            <p className="mt-5 max-w-lg text-sm leading-7 text-sidebar-foreground/75">
              سجّل الدخول بحساب المالك لمتابعة المهام، مراجعة مخرجات الوكلاء، واعتماد بوابات الإطلاق.
            </p>
          </div>
          <div className="relative z-10 flex flex-wrap gap-2 text-xs text-sidebar-foreground/75">
            <span className="rounded-md border border-sidebar-border px-3 py-2">16 مرحلة</span>
            <span className="rounded-md border border-sidebar-border px-3 py-2">104 مهام</span>
            <span className="rounded-md border border-sidebar-border px-3 py-2">5 مسارات تشغيل</span>
          </div>
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 opacity-20">
            <div className="absolute inset-x-0 bottom-10 h-px bg-sidebar-border" />
            <div className="absolute inset-x-12 bottom-20 h-px bg-sidebar-border" />
            <div className="absolute inset-x-24 bottom-30 h-px bg-sidebar-border" />
            <div className="absolute bottom-0 left-1/4 h-40 w-px bg-sidebar-border" />
            <div className="absolute bottom-0 left-1/2 h-52 w-px bg-sidebar-border" />
            <div className="absolute bottom-0 left-3/4 h-32 w-px bg-sidebar-border" />
          </div>
        </section>

        <section className="flex items-center justify-center px-5 py-10 sm:px-10">
          <div className="w-full max-w-md">
            <div className="mb-8">
              <p className="text-sm font-medium text-primary">مساحة تشغيل خاصة</p>
              <h2 className="mt-2 text-2xl font-semibold">
                {mode === "signup" ? "إنشاء حساب المالك" : "تسجيل الدخول"}
              </h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                لا تُنشأ ملفات شخصية؛ تُستخدم بيانات الدخول للتحقق من صلاحية الاعتماد فقط.
              </p>
            </div>

            <form className="space-y-4" onSubmit={handleSubmit}>
              <div className="space-y-2">
                <Label htmlFor="owner-email">البريد الإلكتروني</Label>
                <Input
                  id="owner-email"
                  type="email"
                  autoComplete="email"
                  dir="ltr"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="owner-password">كلمة المرور</Label>
                <Input
                  id="owner-password"
                  type="password"
                  autoComplete={mode === "signup" ? "new-password" : "current-password"}
                  dir="ltr"
                  minLength={8}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
              </div>
              {message ? (
                <p
                  className={`rounded-md border px-3 py-2 text-sm leading-6 ${
                    messageType === "success"
                      ? "border-chart-2/30 bg-chart-2/10 text-foreground"
                      : "border-destructive/25 bg-destructive/10 text-destructive"
                  }`}
                  role="status"
                >
                  {message}
                </p>
              ) : null}
              <Button className="w-full" type="submit" disabled={busy}>
                {busy ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <LockKeyhole aria-hidden="true" />}
                {mode === "signup" ? "إنشاء الحساب" : "دخول إلى لوحة HORUSIA"}
              </Button>
            </form>

            <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground">
              <span className="h-px flex-1 bg-border" />
              <span>أو تابع باستخدام</span>
              <span className="h-px flex-1 bg-border" />
            </div>
            <div className="space-y-3">
              <Button
                type="button"
                variant="outline"
                className="h-10 w-full border-border bg-background text-foreground hover:bg-muted"
                disabled={busy}
                onClick={() => void handleProvider("google")}
              >
                <GoogleMark />
                متابعة باستخدام Google
              </Button>
              <Button
                type="button"
                variant="outline"
                className="h-10 w-full"
                disabled={busy}
                onClick={() => void handleProvider("lovable")}
              >
                <LovableMark className="size-[18px]" />
                متابعة باستخدام Lovable
              </Button>
            </div>

            <div className="mt-6 border-t border-border pt-5 text-center text-sm text-muted-foreground">
              {mode === "signup" ? "لديك حساب بالفعل؟" : "أول مرة هنا؟"}{" "}
              <Button
                type="button"
                variant="link"
                className="h-auto px-1 py-0 text-sm"
                onClick={() => {
                  setMode(mode === "signup" ? "signin" : "signup");
                  setMessage("");
                }}
              >
                {mode === "signup" ? "سجّل الدخول" : "أنشئ حساباً"}
              </Button>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

function GoogleMark() {
  return (
    <svg aria-hidden="true" className="size-[18px]" viewBox="0 0 24 24">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
    </svg>
  );
}

function AccessDenied({ onSignOut }: { onSignOut: () => Promise<void> }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-5 text-foreground" dir="rtl">
      <div className="max-w-md text-center">
        <div className="mx-auto flex size-12 items-center justify-center rounded-md bg-destructive/10 text-destructive">
          <LockKeyhole className="size-5" aria-hidden="true" />
        </div>
        <h1 className="mt-5 text-xl font-semibold">هذه المساحة مخصصة لحساب المالك</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          تم تسجيل الدخول، لكن هذا الحساب لا يملك صلاحية مشاهدة الخطة أو اعتمادها.
        </p>
        <Button className="mt-6" variant="outline" onClick={() => void onSignOut()}>
          <LogOut aria-hidden="true" />
          تسجيل الخروج
        </Button>
      </div>
    </main>
  );
}

function HorusiaWorkspace({ email, onSignOut }: { email: string; onSignOut: () => Promise<void> }) {
  const [view, setView] = useState<ViewId>("overview");
  const [taskStates, setTaskStates] = useState<TaskState[]>([]);
  const [phaseGates, setPhaseGates] = useState<PhaseGateState[]>([]);
  const [agentRuns, setAgentRuns] = useState<AgentRunRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [selectedTask, setSelectedTask] = useState<HorusiaTask | null>(null);
  const [selectedGatePhase, setSelectedGatePhase] = useState<HorusiaPhase | null>(null);
  const [activeWorkflow, setActiveWorkflow] = useState<HorusiaWorkflow | null>(null);
  const [activeReview, setActiveReview] = useState<AgentRunRecord | null>(null);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    const [tasksResult, gatesResult, runsResult] = await Promise.all([
      supabase.from("horusia_task_states").select("task_id,status,note").order("task_id"),
      supabase.from("horusia_phase_gates").select("phase_id,status,decision_note,approved_at"),
      supabase
        .from("horusia_agent_runs")
        .select("id,workflow_id,status,review_status,input_context,result,error_message,created_at")
        .order("created_at", { ascending: false })
        .limit(30),
    ]);

    if (tasksResult.error || gatesResult.error || runsResult.error) {
      setLoadError("تعذر تحميل بيانات الخطة. حدّث الصفحة أو سجّل الدخول مرة أخرى.");
      setLoading(false);
      return;
    }

    setTaskStates(
      (tasksResult.data ?? []).map((row) => ({
        task_id: row.task_id,
        status: parseTaskStatus(row.status),
        note: row.note,
      })),
    );
    setPhaseGates(
      (gatesResult.data ?? []).map((row) => ({
        phase_id: row.phase_id,
        status: parseGateStatus(row.status),
        decision_note: row.decision_note,
        approved_at: row.approved_at,
      })),
    );
    setAgentRuns(parseAgentRuns(runsResult.data ?? []));
    setLoading(false);
  }, []);

  useStateEffect(loadWorkspace);

  const taskStateById = useMemo(() => new Map(taskStates.map((state) => [state.task_id, state])), [taskStates]);
  const gateByPhase = useMemo(() => new Map(phaseGates.map((gate) => [gate.phase_id, gate])), [phaseGates]);
  const completedTasks = taskStates.filter((state) => state.status === "done").length;
  const blockedTasks = taskStates.filter((state) => state.status === "blocked").length;
  const completionPercent = Math.round((completedTasks / horusiaTasks.length) * 100);
  const automatedTaskCount = horusiaTasks.filter(
    (task) => task.assignee === "AI Agent" || task.assignee.includes("أتمتة"),
  ).length;
  const pendingGates = phaseGates.filter((gate) => gate.status !== "approved").length;

  const handleTaskSave = async (task: HorusiaTask, status: HorusiaTaskStatus, note: string) => {
    const gate = gateByPhase.get(task.phaseId);
    const currentState = taskStateById.get(task.id);
    if (gate?.status === "approved" && currentState?.status !== status) {
      toast.error("أعد فتح اعتماد المرحلة قبل تغيير مهامها.");
      return false;
    }

    const { error } = await supabase
      .from("horusia_task_states")
      .update({ status, note })
      .eq("task_id", task.id);
    if (error) {
      toast.error("تعذر حفظ المهمة. تحقق من حالة اعتماد المرحلة.");
      return false;
    }

    setTaskStates((current) =>
      current.map((state) => (state.task_id === task.id ? { ...state, status, note } : state)),
    );
    toast.success("تم حفظ حالة المهمة.");
    return true;
  };

  const handleGateDecision = async (phaseId: number, status: GateStatus, note: string) => {
    if (status === "approved" && !canApprovePhase(phaseId, taskStates)) {
      toast.error("أكمل جميع مهام المرحلة قبل اعتمادها.");
      return false;
    }

    const { error } = await supabase
      .from("horusia_phase_gates")
      .update({ status, decision_note: note })
      .eq("phase_id", phaseId);
    if (error) {
      toast.error(
        error.code === "23514"
          ? "أكمل كل مهام المرحلة قبل الاعتماد."
          : "تعذر حفظ قرار المالك.",
      );
      return false;
    }

    const approvedAt = status === "approved" ? new Date().toISOString() : null;
    setPhaseGates((current) =>
      current.map((gate) =>
        gate.phase_id === phaseId
          ? { ...gate, status, decision_note: note, approved_at: approvedAt }
          : gate,
      ),
    );
    toast.success(status === "approved" ? "تم اعتماد المرحلة." : "تم تسجيل طلب التعديل.");
    return true;
  };

  const handleReviewDecision = async (run: AgentRunRecord, reviewStatus: "approved" | "changes_requested") => {
    const { error } = await supabase
      .from("horusia_agent_runs")
      .update({ review_status: reviewStatus, updated_at: new Date().toISOString() })
      .eq("id", run.id);
    if (error) {
      toast.error("تعذر حفظ مراجعة المخرج.");
      return;
    }

    const updatedRun = { ...run, review_status: reviewStatus };
    setAgentRuns((current) => current.map((item) => (item.id === run.id ? updatedRun : item)));
    setActiveReview(updatedRun);
    toast.success(reviewStatus === "approved" ? "تم اعتماد المسودة." : "تم طلب تعديل المسودة.");
  };

  const currentNav = navigation.find((item) => item.id === view);
  const CurrentIcon = currentNav?.icon ?? LayoutDashboard;

  return (
    <div className="min-h-screen bg-background text-foreground" dir="rtl">
      <div className="min-h-screen lg:flex">
        <aside className="hidden w-64 shrink-0 border-l border-sidebar-border bg-sidebar text-sidebar-foreground lg:flex lg:flex-col">
          <div className="flex h-20 items-center gap-3 border-b border-sidebar-border px-6">
            <div className="flex size-10 items-center justify-center rounded-md bg-sidebar-primary text-sidebar-primary-foreground">
              <Store className="size-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs text-sidebar-foreground/65">غرفة الإطلاق</p>
              <p className="text-lg font-semibold">HORUSIA</p>
            </div>
          </div>
          <div className="px-4 pt-6">
            <p className="px-3 text-[11px] font-semibold text-sidebar-foreground/55">مساحة المشروع</p>
            <nav className="mt-3 space-y-1" aria-label="التنقل الرئيسي">
              {navigation.map((item) => {
                const Icon = item.icon;
                const active = view === item.id;
                return (
                  <Button
                    key={item.id}
                    type="button"
                    variant="ghost"
                    className={`h-10 w-full justify-start text-sm ${
                      active
                        ? "bg-sidebar-accent text-sidebar-accent-foreground hover:bg-sidebar-accent"
                        : "text-sidebar-foreground/75 hover:bg-sidebar-accent/70 hover:text-sidebar-foreground"
                    }`}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setView(item.id)}
                  >
                    <Icon aria-hidden="true" />
                    {item.label}
                    {item.id === "approvals" && pendingGates > 0 ? (
                      <span className="mr-auto min-w-6 rounded-sm bg-sidebar-primary px-1.5 py-0.5 text-center text-[10px] text-sidebar-primary-foreground">
                        {pendingGates}
                      </span>
                    ) : null}
                  </Button>
                );
              })}
            </nav>
          </div>
          <div className="mt-auto border-t border-sidebar-border p-4">
            <div className="flex items-start gap-3 rounded-md bg-sidebar-accent/60 p-3">
              <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-sm bg-chart-2/15 text-sidebar-foreground">
                <ShieldCheck className="size-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium">اعتمادات المالك</p>
                <p className="mt-1 text-[11px] leading-5 text-sidebar-foreground/65">
                  لا تُفتح المرحلة التالية قبل اكتمال المهام واعتمادها.
                </p>
              </div>
            </div>
            <p className="mt-4 truncate px-2 text-[11px] text-sidebar-foreground/55" title={email}>
              {email}
            </p>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="mt-2 w-full justify-start text-sidebar-foreground/75 hover:bg-sidebar-accent"
              onClick={() => void onSignOut()}
            >
              <LogOut aria-hidden="true" />
              تسجيل الخروج
            </Button>
          </div>
        </aside>

        <main className="min-w-0 flex-1">
          <header className="border-b border-border bg-background/95">
            <div className="flex min-h-16 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary lg:hidden">
                  <Store className="size-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs text-muted-foreground">HORUSIA / Shopify</p>
                  <p className="truncate text-sm font-semibold">{currentNav?.label ?? "نظرة عامة"}</p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <ConnectionPill label="Shopify" connected icon={ShoppingBag} />
                <ConnectionPill label="GitHub" connected icon={Github} />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="lg:hidden"
                  title="تسجيل الخروج"
                  aria-label="تسجيل الخروج"
                  onClick={() => void onSignOut()}
                >
                  <LogOut aria-hidden="true" />
                </Button>
              </div>
            </div>
            <nav className="flex gap-1 overflow-x-auto border-t border-border px-3 py-2 lg:hidden" aria-label="التنقل الرئيسي">
              {navigation.map((item) => {
                const Icon = item.icon;
                const active = view === item.id;
                return (
                  <Button
                    key={item.id}
                    type="button"
                    variant={active ? "secondary" : "ghost"}
                    size="sm"
                    className="shrink-0"
                    aria-current={active ? "page" : undefined}
                    onClick={() => setView(item.id)}
                  >
                    <Icon aria-hidden="true" />
                    {item.label}
                  </Button>
                );
              })}
            </nav>
          </header>

          <div className="mx-auto max-w-[1500px] space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            {loadError ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">
                <span>{loadError}</span>
                <Button type="button" variant="outline" size="sm" onClick={() => void loadWorkspace()}>
                  إعادة التحميل
                </Button>
              </div>
            ) : null}

            {loading ? (
              <div className="flex min-h-64 items-center justify-center gap-3 text-sm text-muted-foreground">
                <LoaderCircle className="size-5 animate-spin text-primary" aria-hidden="true" />
                جارٍ تحميل خطة الإطلاق…
              </div>
            ) : (
              <>
                {view === "overview" ? (
                  <OverviewView
                    taskStates={taskStates}
                    phaseGates={phaseGates}
                    completedTasks={completedTasks}
                    blockedTasks={blockedTasks}
                    completionPercent={completionPercent}
                    automatedTaskCount={automatedTaskCount}
                    onNavigate={setView}
                    onOpenGate={setSelectedGatePhase}
                  />
                ) : null}
                {view === "timeline" ? (
                  <TimelineView
                    taskStates={taskStates}
                    phaseGates={phaseGates}
                    onOpenGate={setSelectedGatePhase}
                  />
                ) : null}
                {view === "tasks" ? (
                  <TasksView
                    taskStates={taskStates}
                    phaseGates={phaseGates}
                    onOpenTask={setSelectedTask}
                  />
                ) : null}
                {view === "agents" ? (
                  <AgentsView
                    runs={agentRuns}
                    onOpenWorkflow={setActiveWorkflow}
                    onOpenReview={setActiveReview}
                  />
                ) : null}
                {view === "approvals" ? (
                  <ApprovalsView
                    taskStates={taskStates}
                    phaseGates={phaseGates}
                    onOpenGate={setSelectedGatePhase}
                  />
                ) : null}
              </>
            )}
          </div>
        </main>
      </div>

      <TaskDialog
        task={selectedTask}
        state={selectedTask ? taskStateById.get(selectedTask.id) ?? null : null}
        gate={selectedTask ? gateByPhase.get(selectedTask.phaseId) ?? null : null}
        onOpenChange={(open) => {
          if (!open) setSelectedTask(null);
        }}
        onSave={handleTaskSave}
        onOpenGate={(task) => {
          const phase = horusiaPhases.find((item) => item.id === task.phaseId) ?? null;
          setSelectedTask(null);
          setSelectedGatePhase(phase);
        }}
      />
      <GateDialog
        phase={selectedGatePhase}
        taskStates={taskStates}
        gate={selectedGatePhase ? gateByPhase.get(selectedGatePhase.id) ?? null : null}
        onOpenChange={(open) => {
          if (!open) setSelectedGatePhase(null);
        }}
        onDecision={handleGateDecision}
      />
      <WorkflowDialog
        workflow={activeWorkflow}
        onOpenChange={(open) => {
          if (!open) setActiveWorkflow(null);
        }}
        onCompleted={async (run) => {
          setActiveWorkflow(null);
          setActiveReview(run);
          await loadWorkspace();
        }}
        onReload={loadWorkspace}
      />
      <ReviewDialog
        run={activeReview}
        onOpenChange={(open) => {
          if (!open) setActiveReview(null);
        }}
        onDecision={handleReviewDecision}
        onOpenTask={(taskId) => {
          const task = horusiaTasks.find((item) => item.id === taskId);
          if (task) {
            setActiveReview(null);
            setSelectedTask(task);
          }
        }}
      />
    </div>
  );
}

function useStateEffect(effect: () => void | (() => void)) {
  // Kept as a small hook so the workspace load remains explicit at first render.
  useMemo(() => {
    effect();
    return undefined;
  }, [effect]);
}

function ConnectionPill({
  label,
  connected,
  icon: Icon,
}: {
  label: string;
  connected: boolean;
  icon: typeof ShoppingBag;
}) {
  return (
    <Badge
      variant="outline"
      className={`hidden h-8 items-center gap-1.5 whitespace-nowrap sm:inline-flex ${
        connected
          ? "border-chart-2/30 bg-chart-2/10 text-foreground"
          : "border-border bg-muted text-muted-foreground"
      }`}
    >
      <Icon className="size-3.5" aria-hidden="true" />
      {label}
      <span className="size-1.5 rounded-full bg-chart-2" aria-hidden="true" />
    </Badge>
  );
}

function SectionHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow ? <p className="text-xs font-semibold text-primary">{eyebrow}</p> : null}
        <h1 className="mt-1 text-2xl font-semibold tracking-normal sm:text-3xl">{title}</h1>
        {description ? <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}

function MetricTile({
  label,
  value,
  note,
  icon: Icon,
  accentClass,
}: {
  label: string;
  value: string;
  note: string;
  icon: typeof Layers3;
  accentClass: string;
}) {
  return (
    <div className="min-w-0 rounded-md border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums">{value}</p>
        </div>
        <span className={`flex size-9 shrink-0 items-center justify-center rounded-sm ${accentClass}`}>
          <Icon className="size-4" aria-hidden="true" />
        </span>
      </div>
      <p className="mt-3 truncate text-[11px] text-muted-foreground">{note}</p>
    </div>
  );
}

function OverviewView({
  taskStates,
  phaseGates,
  completedTasks,
  blockedTasks,
  completionPercent,
  automatedTaskCount,
  onNavigate,
  onOpenGate,
}: {
  taskStates: TaskState[];
  phaseGates: PhaseGateState[];
  completedTasks: number;
  blockedTasks: number;
  completionPercent: number;
  automatedTaskCount: number;
  onNavigate: (view: ViewId) => void;
  onOpenGate: (phase: HorusiaPhase) => void;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const launchDays = getLaunchDays();
  const dayIndex = launchDays.findIndex((day) => day.key === today);
  const launchDay = dayIndex < 0 ? 1 : dayIndex + 1;
  const activePhases = horusiaPhases.filter(
    (phase) => phase.start <= today && (phase.end === "ongoing" || phase.end >= today),
  );
  const nextPhase = activePhases[0] ?? horusiaPhases.find((phase) => phase.id === 1);
  const pendingApproval = phaseGates.filter((gate) => gate.status !== "approved").length;
  const latestPhases = horusiaPhases.slice(0, 5);

  return (
    <div className="space-y-7">
      <section className="grid gap-7 border-b border-border pb-7 xl:grid-cols-[minmax(0,1.2fr)_minmax(400px,0.8fr)] xl:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span>Fast Track</span>
            <span aria-hidden="true">/</span>
            <span>28 نوفمبر — 7 ديسمبر 2026</span>
            <Badge variant="outline" className="border-chart-1/30 bg-chart-1/10 text-foreground">
              اليوم {launchDay} من 10
            </Badge>
          </div>
          <h1 className="mt-4 text-3xl font-semibold leading-tight sm:text-4xl">
            HORUSIA <span className="text-primary">× Shopify</span>
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-muted-foreground">
            خطة الانتقال والإطلاق في مكان واحد، من تثبيت النسخة المعتمدة حتى متابعة أول الطلبات.
          </p>
          {nextPhase ? (
            <div className="mt-5 flex flex-wrap items-center gap-3 border-r-2 border-primary pr-3">
              <div>
                <p className="text-[11px] text-muted-foreground">تركيز اليوم</p>
                <p className="mt-1 text-sm font-medium">المرحلة {nextPhase.id} · {nextPhase.name}</p>
              </div>
              <Badge variant="outline" className="border-border bg-muted text-muted-foreground">
                {nextPhase.track}
              </Badge>
            </div>
          ) : null}
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-2">
          <MetricTile label="المهام الكلية" value="104" note="موزعة على 16 مرحلة" icon={Layers3} accentClass="bg-chart-1/10 text-chart-1" />
          <MetricTile label="مهام الوكلاء والأتمتة" value={String(automatedTaskCount)} note="31 من أصل 104 · 29.8%" icon={Bot} accentClass="bg-chart-2/10 text-chart-2" />
          <MetricTile label="المكتمل" value={String(completedTasks)} note={`${completionPercent}% من الخطة`} icon={CheckCheck} accentClass="bg-chart-3/10 text-chart-3" />
          <MetricTile label="اعتمادات تنتظر المالك" value={String(pendingApproval)} note={blockedTasks > 0 ? `${blockedTasks} مهام متوقفة` : "كل مرحلة لها بوابة اعتماد"} icon={ShieldCheck} accentClass="bg-chart-4/10 text-chart-4" />
        </div>
      </section>

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1.4fr)_minmax(300px,0.6fr)]">
        <section className="min-w-0">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">مسار الأيام العشرة</h2>
              <p className="mt-1 text-xs text-muted-foreground">المراحل المتوازية والاعتماديات حسب الخطة المعتمدة</p>
            </div>
            <Button type="button" variant="ghost" size="sm" onClick={() => onNavigate("timeline")}>
              عرض جانت
              <ArrowUpLeft aria-hidden="true" />
            </Button>
          </div>
          <div className="mt-5 overflow-hidden rounded-md border border-border bg-card">
            {latestPhases.map((phase, index) => {
              const progress = getPhaseProgress(phase.id, taskStates);
              const gate = phaseGates.find((item) => item.phase_id === phase.id);
              return (
                <div key={phase.id} className={`grid gap-3 px-4 py-4 sm:grid-cols-[48px_minmax(0,1fr)_90px] sm:items-center ${index > 0 ? "border-t border-border" : ""}`}>
                  <div className="flex size-9 items-center justify-center rounded-sm bg-muted text-sm font-semibold tabular-nums">
                    {String(phase.id).padStart(2, "0")}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{phase.name}</p>
                    <p className="mt-1 truncate text-xs text-muted-foreground">{phase.track} · {progress.done}/{progress.total} مهام</p>
                    <div className="mt-3 h-1.5 overflow-hidden rounded-sm bg-muted">
                      <div className="h-full rounded-sm bg-primary transition-[width]" style={{ width: `${progress.percent}%` }} />
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 sm:justify-end">
                    <span className="text-xs tabular-nums text-muted-foreground">{progress.percent}%</span>
                    <Button type="button" variant="outline" size="sm" onClick={() => onOpenGate(phase)}>
                      <BadgeCheck aria-hidden="true" />
                      {gate?.status === "approved" ? "معتمدة" : "مراجعة"}
                    </Button>
                  </div>
                </div>
              );
            })}
            <div className="border-t border-border px-4 py-3">
              <Button type="button" variant="link" className="h-auto px-0 text-sm" onClick={() => onNavigate("timeline")}>
                استعراض المراحل الـ16
                <ArrowUpLeft aria-hidden="true" />
              </Button>
            </div>
          </div>
        </section>

        <section className="min-w-0">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">بوابات الاعتماد</h2>
              <p className="mt-1 text-xs text-muted-foreground">لا يُعتمد أي انتقال قبل اكتمال مهامه</p>
            </div>
            <Button type="button" variant="ghost" size="sm" onClick={() => onNavigate("approvals")}>
              الكل
              <ArrowUpLeft aria-hidden="true" />
            </Button>
          </div>
          <div className="mt-5 space-y-3">
            {phaseGates
              .filter((gate) => gate.status !== "approved")
              .slice(0, 4)
              .map((gate) => {
                const phase = horusiaPhases.find((item) => item.id === gate.phase_id);
                if (!phase) return null;
                const ready = canApprovePhase(phase.id, taskStates);
                const progress = getPhaseProgress(phase.id, taskStates);
                return (
                  <button
                    type="button"
                    key={gate.phase_id}
                    className="flex w-full items-start gap-3 border-b border-border pb-3 text-right transition-colors hover:text-primary"
                    onClick={() => onOpenGate(phase)}
                  >
                    <span className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-sm ${ready ? "bg-chart-2/10 text-chart-2" : "bg-muted text-muted-foreground"}`}>
                      {ready ? <CircleCheck className="size-4" aria-hidden="true" /> : <Clock3 className="size-4" aria-hidden="true" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">المرحلة {phase.id} · {phase.name}</span>
                      <span className="mt-1 block text-xs text-muted-foreground">
                        {ready ? "جاهزة للمراجعة" : `${progress.done} من ${progress.total} مهام مكتملة`}
                      </span>
                    </span>
                    <ChevronDown className="mt-1 size-4 shrink-0 -rotate-90 text-muted-foreground" aria-hidden="true" />
                  </button>
                );
              })}
            {pendingApproval === 0 ? (
              <div className="rounded-md border border-chart-2/25 bg-chart-2/10 p-4 text-sm">لا توجد اعتمادات معلقة.</div>
            ) : null}
            <div className="flex items-start gap-3 rounded-md bg-muted/60 p-4">
              <CircleAlert className="mt-0.5 size-4 shrink-0 text-chart-4" aria-hidden="true" />
              <p className="text-xs leading-5 text-muted-foreground">
                اعتماد المرحلة 14 ينشر المتجر للجمهور؛ راجع جاهزية الطلب والدفع والدومين قبل الموافقة.
              </p>
            </div>
          </div>
        </section>
      </div>

      <OperationsStrip onNavigate={onNavigate} />
    </div>
  );
}

function OperationsStrip({ onNavigate }: { onNavigate: (view: ViewId) => void }) {
  return (
    <section className="border-t border-border pt-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-primary">المسارات المتخصصة</p>
          <h2 className="mt-1 text-lg font-semibold">خمسة مسارات، ومراجعة مالك واحدة</h2>
          <p className="mt-1 text-sm text-muted-foreground">مخرجات التحليل تُحفظ للمراجعة؛ النشر الحي يحتاج موافقة صريحة.</p>
        </div>
        <Button type="button" variant="outline" onClick={() => onNavigate("agents")}>
          <Bot aria-hidden="true" />
          فتح مسارات الوكلاء
        </Button>
      </div>
    </section>
  );
}

function TimelineView({
  taskStates,
  phaseGates,
  onOpenGate,
}: {
  taskStates: TaskState[];
  phaseGates: PhaseGateState[];
  onOpenGate: (phase: HorusiaPhase) => void;
}) {
  const days = getLaunchDays();
  const currentDate = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-6">
      <SectionHeading
        eyebrow="28 نوفمبر — 7 ديسمبر 2026"
        title="مخطط جانت"
        description="تسلسل المراحل واعتمادياتها خلال نافذة الإطلاق ذات الأيام العشرة."
        action={
          <Badge variant="outline" className="border-chart-1/30 bg-chart-1/10 text-foreground">
            <CalendarDays className="ml-1 size-3.5" aria-hidden="true" />
            10 أيام
          </Badge>
        }
      />

      <div className="overflow-hidden rounded-md border border-border bg-card">
        <div className="grid grid-cols-[minmax(220px,0.9fr)_minmax(0,1.7fr)] gap-4 border-b border-border bg-muted/50 px-4 py-3">
          <div className="text-xs font-medium text-muted-foreground">المرحلة / الاعتمادية</div>
          <div className="overflow-x-auto">
            <div className="grid min-w-[680px] grid-cols-10 gap-1">
              {days.map((day, index) => (
                <div key={day.key} className={`min-w-0 rounded-sm px-1 py-1.5 text-center ${day.key === currentDate ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
                  <p className="text-[10px]">ي{index + 1}</p>
                  <p className="mt-0.5 truncate text-[10px]">{day.label}</p>
                  {index === 8 ? <p className="mt-0.5 text-[9px]">الإطلاق</p> : null}
                  {index === 9 ? <p className="mt-0.5 text-[9px]">النمو</p> : null}
                </div>
              ))}
            </div>
          </div>
        </div>

        {horusiaPhases.map((phase, index) => {
          const progress = getPhaseProgress(phase.id, taskStates);
          const gate = phaseGates.find((item) => item.phase_id === phase.id);
          const endDate = phase.end === "ongoing" ? "2026-12-07" : phase.end;
          const startIndex = Math.max(0, days.findIndex((day) => day.key === phase.start));
          const endIndexRaw = days.findIndex((day) => day.key === endDate);
          const endIndex = endIndexRaw < 0 ? 9 : endIndexRaw;
          const color = phaseColors[(phase.id - 1) % phaseColors.length] ?? "bg-primary";

          return (
            <div key={phase.id} className={`grid grid-cols-[minmax(220px,0.9fr)_minmax(0,1.7fr)] gap-4 px-4 py-3 ${index > 0 ? "border-t border-border" : ""}`}>
              <div className="min-w-0">
                <button type="button" className="block w-full truncate text-right text-sm font-medium hover:text-primary" onClick={() => onOpenGate(phase)}>
                  <span className="ml-2 font-mono text-xs text-muted-foreground">{String(phase.id).padStart(2, "0")}</span>
                  {phase.name}
                </button>
                <p className="mt-1 truncate text-[11px] text-muted-foreground">{phase.track} · {phase.dependencies}</p>
                <div className="mt-2 flex items-center gap-2 text-[10px] text-muted-foreground">
                  <span>{progress.done}/{progress.total} مهام</span>
                  <span aria-hidden="true">·</span>
                  <span>{gate ? gateStatusLabels[gate.status] : "بانتظار المزامنة"}</span>
                </div>
              </div>
              <div className="overflow-x-auto">
                <div className="relative grid min-w-[680px] grid-cols-10 gap-1 py-1">
                  {days.map((day) => (
                    <div key={day.key} className="h-7 rounded-sm bg-muted/70" />
                  ))}
                  <div
                    className={`row-start-1 h-7 rounded-sm ${color} ${progress.percent === 0 ? "opacity-65" : "opacity-90"}`}
                    style={{ gridColumn: `${startIndex + 1} / ${endIndex + 2}` }}
                    title={`${dateLabel(new Date(`${phase.start}T00:00:00Z`))} — ${dateLabel(new Date(`${endDate}T00:00:00Z`))}`}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-md border border-border p-4">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Layers3 className="size-4 text-primary" aria-hidden="true" />
            نقاط الاعتماد
          </div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            كل مرحلة لها بوابة مالك. لا يمكن اعتمادها قبل اكتمال مهامها، وتظهر الاعتمادية على المرحلة السابقة في القائمة.
          </p>
        </div>
        <div className="rounded-md border border-chart-4/25 bg-chart-4/10 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <CircleAlert className="size-4" aria-hidden="true" />
            نقطة الإطلاق
          </div>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            تاريخ الإطلاق المحدد في الخطة هو 6 ديسمبر 2026. التغيير إلى النشر الحي يتطلب اعتماد المرحلة 14.
          </p>
        </div>
      </div>
    </div>
  );
}

function TasksView({
  taskStates,
  phaseGates,
  onOpenTask,
}: {
  taskStates: TaskState[];
  phaseGates: PhaseGateState[];
  onOpenTask: (task: HorusiaTask) => void;
}) {
  const [search, setSearch] = useState("");
  const [phaseFilter, setPhaseFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const stateById = useMemo(() => new Map(taskStates.map((state) => [state.task_id, state])), [taskStates]);
  const gateById = useMemo(() => new Map(phaseGates.map((gate) => [gate.phase_id, gate])), [phaseGates]);

  const visibleTasks = horusiaTasks.filter((task) => {
    const state = stateById.get(task.id);
    const queryMatch =
      !search.trim() ||
      task.id.toLowerCase().includes(search.trim().toLowerCase()) ||
      task.description.toLowerCase().includes(search.trim().toLowerCase());
    const phaseMatch = phaseFilter === "all" || task.phaseId === Number(phaseFilter);
    const taskStatus = state?.status ?? "todo";
    const statusMatch = statusFilter === "all" || taskStatus === statusFilter;
    const isAutomated = task.assignee === "AI Agent" || task.assignee.includes("أتمتة");
    const typeMatch = typeFilter === "all" || (typeFilter === "automated" ? isAutomated : !isAutomated);
    return queryMatch && phaseMatch && statusMatch && typeMatch;
  });

  return (
    <div className="space-y-6">
      <SectionHeading
        eyebrow="قائمة التنفيذ"
        title="المهام"
        description="104 مهمة مع المسؤول والأداة المطلوبة، وحالة محفوظة لحساب المالك."
        action={<Badge variant="outline" className="border-border bg-muted text-foreground">{visibleTasks.length} نتيجة</Badge>}
      />

      <div className="grid gap-3 md:grid-cols-[minmax(220px,1.3fr)_repeat(3,minmax(140px,0.7fr))]">
        <div className="relative">
          <Search className="absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input className="pr-9" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="ابحث برقم المهمة أو الوصف" />
        </div>
        <Select value={phaseFilter} onValueChange={setPhaseFilter}>
          <SelectTrigger aria-label="تصفية حسب المرحلة"><SelectValue placeholder="كل المراحل" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">كل المراحل</SelectItem>
            {horusiaPhases.map((phase) => <SelectItem key={phase.id} value={String(phase.id)}>المرحلة {phase.id}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger aria-label="تصفية حسب الحالة"><SelectValue placeholder="كل الحالات" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">كل الحالات</SelectItem>
            {Object.entries(taskStatusLabels).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger aria-label="تصفية حسب نوع التنفيذ"><SelectValue placeholder="كل أنواع التنفيذ" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">كل أنواع التنفيذ</SelectItem>
            <SelectItem value="automated">وكيل أو أتمتة</SelectItem>
            <SelectItem value="manual">يدوي أو مشترك</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="overflow-hidden rounded-md border border-border bg-card">
        <div className="hidden grid-cols-[80px_minmax(0,1.5fr)_minmax(120px,0.5fr)_minmax(130px,0.5fr)] gap-4 border-b border-border bg-muted/50 px-4 py-3 text-[11px] font-semibold text-muted-foreground sm:grid">
          <span>الرمز</span><span>المهمة</span><span>المسؤول</span><span>الحالة</span>
        </div>
        {visibleTasks.length === 0 ? (
          <div className="px-5 py-14 text-center text-sm text-muted-foreground">لا توجد مهام تطابق هذه المرشحات.</div>
        ) : (
          visibleTasks.map((task) => {
            const state = stateById.get(task.id);
            const status = state?.status ?? "todo";
            const gateApproved = gateById.get(task.phaseId)?.status === "approved";
            return (
              <Button
                key={task.id}
                type="button"
                variant="ghost"
                className="grid h-auto w-full grid-cols-[52px_minmax(0,1fr)] items-center gap-x-3 gap-y-2 rounded-none border-b border-border px-4 py-3 text-right last:border-b-0 hover:bg-muted/50 sm:grid-cols-[80px_minmax(0,1.5fr)_minmax(120px,0.5fr)_minmax(130px,0.5fr)] sm:gap-4"
                aria-label={`فتح المهمة ${task.id}: ${task.description}`}
                onClick={() => onOpenTask(task)}
              >
                <span className="font-mono text-xs font-semibold text-primary">{task.id}</span>
                <span className="min-w-0">
                  <span className="block line-clamp-2 text-sm font-medium leading-5 text-foreground">{task.description}</span>
                  <span className="mt-1 block truncate text-[11px] text-muted-foreground">المرحلة {task.phaseId} · {task.tools || "لا توجد أدوات محددة"}</span>
                </span>
                <span className="hidden truncate text-xs text-muted-foreground sm:block">{task.assignee || "غير محدد"}</span>
                <span className="flex items-center justify-between gap-2 sm:justify-start">
                  <StatusBadge status={status} />
                  {gateApproved ? <span className="text-[10px] text-muted-foreground">مقفلة</span> : null}
                </span>
              </Button>
            );
          })
        )}
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: HorusiaTaskStatus }) {
  return (
    <Badge variant="outline" className={taskStatusClasses[status]}>
      {status === "done" ? <Check className="ml-1 size-3" aria-hidden="true" /> : null}
      {taskStatusLabels[status]}
    </Badge>
  );
}

function TaskDialog({
  task,
  state,
  gate,
  onOpenChange,
  onSave,
  onOpenGate,
}: {
  task: HorusiaTask | null;
  state: TaskState | null;
  gate: PhaseGateState | null;
  onOpenChange: (open: boolean) => void;
  onSave: (task: HorusiaTask, status: HorusiaTaskStatus, note: string) => Promise<boolean>;
  onOpenGate: (task: HorusiaTask) => void;
}) {
  const [status, setStatus] = useState<HorusiaTaskStatus>("todo");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  useMemo(() => {
    setStatus(state?.status ?? "todo");
    setNote(state?.note ?? "");
    return undefined;
  }, [task?.id, state?.status, state?.note]);

  const handleSave = async () => {
    if (!task) return;
    setSaving(true);
    const saved = await onSave(task, status, note);
    setSaving(false);
    if (saved) onOpenChange(false);
  };

  return (
    <Dialog open={task !== null} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl" dir="rtl">
        {task ? (
          <>
            <DialogHeader>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline" className="font-mono text-primary">{task.id}</Badge>
                <Badge variant="outline" className="border-border bg-muted text-muted-foreground">المرحلة {task.phaseId}</Badge>
                {gate ? <Badge variant="outline" className={gateStatusClasses[gate.status]}>{gateStatusLabels[gate.status]}</Badge> : null}
              </div>
              <DialogTitle className="mt-3 text-right leading-7">{task.description}</DialogTitle>
              <DialogDescription className="text-right">{task.phaseName}</DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-md bg-muted/60 p-3">
                <p className="text-[11px] text-muted-foreground">المسار الزمني</p>
                <p className="mt-1 text-sm">{task.track}</p>
              </div>
              <div className="rounded-md bg-muted/60 p-3">
                <p className="text-[11px] text-muted-foreground">المسؤول</p>
                <p className="mt-1 text-sm">{task.assignee || "غير محدد"}</p>
              </div>
              <div className="rounded-md bg-muted/60 p-3 sm:col-span-2">
                <p className="text-[11px] text-muted-foreground">الأدوات والتنفيذ المقترح</p>
                <p className="mt-1 text-sm leading-6">{task.tools || "لا توجد أدوات محددة"}</p>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">{task.execution || "لا توجد تفاصيل تنفيذ إضافية"}</p>
              </div>
              {task.notes ? (
                <div className="rounded-md border border-border p-3 sm:col-span-2">
                  <p className="text-[11px] text-muted-foreground">ملاحظة الخطة</p>
                  <p className="mt-1 text-sm leading-6">{task.notes}</p>
                </div>
              ) : null}
            </div>
            <div className="space-y-3">
              <div className="space-y-2">
                <Label>حالة المهمة</Label>
                <Select value={status} onValueChange={(value) => setStatus(parseTaskStatus(value))} disabled={gate?.status === "approved"}>
                  <SelectTrigger aria-label="حالة المهمة"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(taskStatusLabels).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="task-note">ملاحظات التنفيذ</Label>
                <Textarea id="task-note" value={note} onChange={(event) => setNote(event.target.value)} placeholder="أضف ملاحظة للمراجعة" disabled={gate?.status === "approved"} />
              </div>
            </div>
            <DialogFooter className="gap-2 sm:justify-between">
              {gate?.status === "approved" ? (
                <Button type="button" variant="outline" onClick={() => onOpenGate(task)}>
                  <ShieldCheck aria-hidden="true" />
                  إعادة فتح اعتماد المرحلة
                </Button>
              ) : <span />}
              <Button type="button" disabled={saving || gate?.status === "approved"} onClick={() => void handleSave()}>
                {saving ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Check aria-hidden="true" />}
                حفظ المهمة
              </Button>
            </DialogFooter>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function ApprovalsView({
  taskStates,
  phaseGates,
  onOpenGate,
}: {
  taskStates: TaskState[];
  phaseGates: PhaseGateState[];
  onOpenGate: (phase: HorusiaPhase) => void;
}) {
  const approvedCount = phaseGates.filter((gate) => gate.status === "approved").length;
  const readyCount = horusiaPhases.filter((phase) => canApprovePhase(phase.id, taskStates)).length;

  return (
    <div className="space-y-6">
      <SectionHeading
        eyebrow="قرار المالك"
        title="اعتمادات المراحل"
        description="تُسجّل الموافقة باسم حساب المالك، ولا يمكن اعتماد مرحلة قبل اكتمال جميع مهامها."
        action={<Badge variant="outline" className="border-chart-2/30 bg-chart-2/10 text-foreground">{approvedCount}/16 معتمدة</Badge>}
      />
      <div className="grid gap-3 sm:grid-cols-3">
        <MetricTile label="معتمدة" value={String(approvedCount)} note="لا تُعاد كتابة المهام بعد اعتمادها" icon={CheckCheck} accentClass="bg-chart-2/10 text-chart-2" />
        <MetricTile label="جاهزة للمراجعة" value={String(readyCount)} note="كل مهام المرحلة مكتملة" icon={FileCheck2} accentClass="bg-chart-1/10 text-chart-1" />
        <MetricTile label="بانتظار التنفيذ" value={String(16 - approvedCount)} note="البوابة تحمي الانتقال إلى المرحلة التالية" icon={Clock3} accentClass="bg-chart-4/10 text-chart-4" />
      </div>

      <div className="space-y-2">
        {horusiaPhases.map((phase) => {
          const gate = phaseGates.find((item) => item.phase_id === phase.id);
          const state = gate?.status ?? "pending";
          const progress = getPhaseProgress(phase.id, taskStates);
          const ready = canApprovePhase(phase.id, taskStates);
          return (
            <div key={phase.id} className="grid gap-4 rounded-md border border-border bg-card p-4 sm:grid-cols-[minmax(0,1fr)_160px] sm:items-center">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs text-primary">{String(phase.id).padStart(2, "0")}</span>
                  <h2 className="text-sm font-semibold">{phase.name}</h2>
                  <Badge variant="outline" className={gateStatusClasses[state]}>{gateStatusLabels[state]}</Badge>
                </div>
                <p className="mt-2 text-xs leading-5 text-muted-foreground">{phase.ownerApproval}</p>
                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                  <span>{progress.done}/{progress.total} مهام مكتملة</span>
                  <span>{ready ? "جاهزة للاعتماد" : "الاعتماد مقفل حتى اكتمال المهام"}</span>
                  {gate?.approved_at ? <span>اعتمدت في {new Intl.DateTimeFormat("ar-EG", { dateStyle: "medium" }).format(new Date(gate.approved_at))}</span> : null}
                </div>
                {gate?.decision_note ? <p className="mt-2 text-xs leading-5">ملاحظة المالك: {gate.decision_note}</p> : null}
              </div>
              <Button type="button" variant={state === "approved" ? "outline" : "default"} onClick={() => onOpenGate(phase)}>
                <ShieldCheck aria-hidden="true" />
                {state === "approved" ? "عرض الاعتماد" : "مراجعة المرحلة"}
              </Button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function GateDialog({
  phase,
  taskStates,
  gate,
  onOpenChange,
  onDecision,
}: {
  phase: HorusiaPhase | null;
  taskStates: TaskState[];
  gate: PhaseGateState | null;
  onOpenChange: (open: boolean) => void;
  onDecision: (phaseId: number, status: GateStatus, note: string) => Promise<boolean>;
}) {
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const progress = phase ? getPhaseProgress(phase.id, taskStates) : { total: 0, done: 0, percent: 0 };
  const canApprove = phase ? canApprovePhase(phase.id, taskStates) : false;

  useMemo(() => {
    setNote(gate?.decision_note ?? "");
    return undefined;
  }, [phase?.id, gate?.decision_note]);

  const decide = async (status: GateStatus) => {
    if (!phase) return;
    setSaving(true);
    const saved = await onDecision(phase.id, status, note);
    setSaving(false);
    if (saved) onOpenChange(false);
  };

  return (
    <Dialog open={phase !== null} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl" dir="rtl">
        {phase ? (
          <>
            <DialogHeader>
              <Badge variant="outline" className="w-fit border-border bg-muted text-muted-foreground">المرحلة {phase.id} · {phase.track}</Badge>
              <DialogTitle className="mt-2 text-right leading-7">{phase.name}</DialogTitle>
              <DialogDescription className="text-right leading-6">{phase.ownerApproval}</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="rounded-md bg-muted/60 p-4">
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span>جاهزية المهام</span>
                  <span className="font-medium tabular-nums">{progress.done}/{progress.total} · {progress.percent}%</span>
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-sm bg-background">
                  <div className="h-full rounded-sm bg-primary transition-[width]" style={{ width: `${progress.percent}%` }} />
                </div>
                <p className="mt-3 text-xs leading-5 text-muted-foreground">شرط الانتهاء: {phase.exitCriteria}</p>
              </div>
              <div className="rounded-md border border-border p-3">
                <p className="text-xs font-medium">الاعتمادية</p>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">{phase.dependencies}</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="gate-note">ملاحظة الاعتماد</Label>
                <Textarea id="gate-note" value={note} onChange={(event) => setNote(event.target.value)} placeholder="سبب القرار أو ما يحتاج إلى تعديل" />
              </div>
              {gate?.status === "approved" ? (
                <p className="rounded-md border border-chart-2/25 bg-chart-2/10 px-3 py-2 text-sm">
                  هذه المرحلة معتمدة. أعد فتح الاعتماد إذا احتجت إلى تعديل إحدى مهامها.
                </p>
              ) : null}
            </div>
            <DialogFooter className="flex-wrap gap-2 sm:justify-between">
              {gate?.status === "approved" ? (
                <Button type="button" variant="outline" disabled={saving} onClick={() => void decide("pending")}>
                  <X aria-hidden="true" />
                  إعادة فتح الاعتماد
                </Button>
              ) : (
                <Button type="button" variant="outline" disabled={saving} onClick={() => void decide("changes_requested")}>
                  <MessageSquareText aria-hidden="true" />
                  طلب تعديل
                </Button>
              )}
              <Button type="button" disabled={saving || !canApprove || gate?.status === "approved"} onClick={() => void decide("approved")}>
                {saving ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <BadgeCheck aria-hidden="true" />}
                اعتماد المرحلة
              </Button>
            </DialogFooter>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function AgentsView({
  runs,
  onOpenWorkflow,
  onOpenReview,
}: {
  runs: AgentRunRecord[];
  onOpenWorkflow: (workflow: HorusiaWorkflow) => void;
  onOpenReview: (run: AgentRunRecord) => void;
}) {
  const automatedTaskCount = horusiaTasks.filter(
    (task) => task.assignee === "AI Agent" || task.assignee.includes("أتمتة"),
  ).length;

  return (
    <div className="space-y-7">
      <SectionHeading
        eyebrow="5 مسارات · 31 مهمة مسندة"
        title="الوكلاء والأتمتة"
        description="المراجعات الذكية تنتج مسودات قابلة للفحص. لا تنفّذ هذه الشاشة نشر القالب أو نقل بيانات العملاء."
        action={<Badge variant="outline" className="border-chart-2/30 bg-chart-2/10 text-foreground">{automatedTaskCount}/104 مهمة</Badge>}
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {horusiaWorkflows.map((workflow, index) => {
          const Icon = workflow.id === "code-audit"
            ? FileSearch
            : workflow.id === "data-migration"
              ? PackageCheck
              : workflow.id === "content-seo"
                ? Sparkles
                : workflow.id === "shopify-deployment"
                  ? Workflow
                  : Activity;
          const latestRun = runs.find((run) => run.workflow_id === workflow.id);
          const color = phaseColors[index % phaseColors.length] ?? "bg-primary";
          const status = getWorkflowConnectionLabel(workflow.id);

          return (
            <article key={workflow.id} className="flex min-h-[300px] flex-col rounded-md border border-border bg-card p-4">
              <div className="flex items-start justify-between gap-3">
                <span className={`flex size-10 shrink-0 items-center justify-center rounded-sm ${color} text-primary-foreground`}>
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <Badge variant="outline" className={workflow.kind === "agent" ? "border-chart-1/30 bg-chart-1/10 text-foreground" : "border-chart-3/30 bg-chart-3/10 text-foreground"}>
                  {workflow.kind === "agent" ? "وكيل ذكي" : "مسار أتمتة"}
                </Badge>
              </div>
              <h2 className="mt-4 text-base font-semibold leading-6">{workflow.name}</h2>
              <p className="mt-2 line-clamp-3 text-sm leading-6 text-muted-foreground">{workflow.output}</p>
              <div className="mt-4 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">المدخلات</span>
                  <span className="truncate text-left">{workflow.input}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">المهام</span>
                  <span className="font-mono">{workflow.tasks.length}</span>
                </div>
                <div className="flex items-start justify-between gap-2">
                  <span className="shrink-0 text-muted-foreground">الاتصال</span>
                  <span className="text-left leading-5">{status}</span>
                </div>
              </div>
              <div className="mt-auto flex flex-wrap gap-2 border-t border-border pt-4">
                <Button type="button" className="flex-1" onClick={() => onOpenWorkflow(workflow)}>
                  <Sparkles aria-hidden="true" />
                  إنشاء مراجعة
                </Button>
                {latestRun ? (
                  <Button type="button" variant="outline" onClick={() => onOpenReview(latestRun)} title="عرض آخر مخرج">
                    <FileCheck2 aria-hidden="true" />
                    آخر مخرج
                  </Button>
                ) : null}
              </div>
              {latestRun ? (
                <p className="mt-2 truncate text-[10px] text-muted-foreground">
                  آخر محاولة: {runStatusLabel(latestRun.status)} · {runReviewLabel(latestRun.review_status)}
                </p>
              ) : null}
            </article>
          );
        })}
      </div>

      <IntegrationStatus />

      <section className="border-t border-border pt-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">سجل المخرجات</h2>
            <p className="mt-1 text-xs text-muted-foreground">المسودات التي تحتاج مراجعة المالك قبل اعتمادها</p>
          </div>
          <Badge variant="outline" className="border-border bg-muted text-muted-foreground">{runs.length} تشغيلات</Badge>
        </div>
        {runs.length === 0 ? (
          <div className="mt-4 rounded-md border border-dashed border-border px-5 py-10 text-center">
            <Bot className="mx-auto size-6 text-muted-foreground" aria-hidden="true" />
            <p className="mt-3 text-sm font-medium">لا توجد مخرجات بعد</p>
            <p className="mt-1 text-xs text-muted-foreground">ابدأ مراجعة من أحد المسارات أعلاه.</p>
          </div>
        ) : (
          <div className="mt-4 overflow-hidden rounded-md border border-border bg-card">
            {runs.map((run, index) => (
              <div key={run.id} className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 ${index > 0 ? "border-t border-border" : ""}`}>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{workflowName(run.workflow_id)}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{runStatusLabel(run.status)} · {runReviewLabel(run.review_status)} · {formatRunDate(run.created_at)}</p>
                </div>
                <Button type="button" variant="outline" size="sm" onClick={() => onOpenReview(run)}>
                  مراجعة
                  <ArrowUpLeft aria-hidden="true" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function getWorkflowConnectionLabel(workflowId: string) {
  if (workflowId === "code-audit") return "GitHub متصل؛ يحتاج owner/repository";
  if (workflowId === "data-migration") return "يحتاج ملفات CSV منزوعة الهوية";
  if (workflowId === "content-seo") return "جاهز لمسودة بالذكاء الاصطناعي";
  if (workflowId === "shopify-deployment") return "متجر Shopify متصل؛ النشر الحي بانتظار الاعتماد";
  return "Telegram وn8n غير مرتبطين";
}

function IntegrationStatus() {
  const items = [
    { name: "Shopify", detail: "متجر الإنتاج متصل؛ لا تُجرى تغييرات حية من هذه اللوحة.", connected: true, icon: ShoppingBag },
    { name: "GitHub", detail: "متصل؛ يقرأ الوكيل المستودع الذي تحدده للمراجعة فقط.", connected: true, icon: Github },
    { name: "n8n", detail: "غير مرتبط؛ لا يمكن إرسال تشغيلات إلى سير العمل بعد.", connected: false, icon: Workflow },
    { name: "Telegram", detail: "غير مرتبط؛ اعتماد المالك متاح داخل اللوحة فقط حالياً.", connected: false, icon: MessageSquareText },
  ];

  return (
    <section className="border-t border-border pt-6">
      <div className="flex items-center gap-2">
        <Store className="size-4 text-primary" aria-hidden="true" />
        <h2 className="text-lg font-semibold">اتصالات التشغيل</h2>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.name} className="flex min-h-[112px] items-start gap-3 rounded-md border border-border p-3">
              <span className={`flex size-8 shrink-0 items-center justify-center rounded-sm ${item.connected ? "bg-chart-2/10 text-chart-2" : "bg-muted text-muted-foreground"}`}>
                <Icon className="size-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-medium">{item.name}</p>
                  <Badge variant="outline" className={item.connected ? "border-chart-2/30 bg-chart-2/10 text-foreground" : "border-border bg-muted text-muted-foreground"}>
                    {item.connected ? "متصل" : "غير مرتبط"}
                  </Badge>
                </div>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">{item.detail}</p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function WorkflowDialog({
  workflow,
  onOpenChange,
  onCompleted,
  onReload,
}: {
  workflow: HorusiaWorkflow | null;
  onOpenChange: (open: boolean) => void;
  onCompleted: (run: AgentRunRecord) => Promise<void>;
  onReload: () => Promise<void>;
}) {
  const runAgent = useServerFn(runHorusiaAgent);
  const [inputContext, setInputContext] = useState("");
  const [repoReference, setRepoReference] = useState("");
  const [busy, setBusy] = useState(false);
  const [runMessage, setRunMessage] = useState("");

  useMemo(() => {
    setInputContext("");
    setRepoReference("");
    setRunMessage("");
    return undefined;
  }, [workflow?.id]);

  const startReview = async () => {
    if (!workflow) return;
    setBusy(true);
    setRunMessage("");
    try {
      const result = await runAgent({
        data: {
          workflowId: workflow.id,
          inputContext,
          repoReference,
        },
      });
      await onReload();
      if (result.status === "completed" && result.report) {
        await onCompleted({
          id: result.runId,
          workflow_id: workflow.id,
          status: "completed",
          review_status: "pending",
          input_context: repoReference.trim() ? `مستودع GitHub: ${repoReference.trim()}` : "مراجعة جديدة",
          result: result.report,
          error_message: null,
          created_at: new Date().toISOString(),
        });
      } else {
        setRunMessage(result.errorMessage ?? "لم تكتمل المراجعة.");
      }
    } catch {
      setRunMessage("تعذر بدء المراجعة. تحقق من صلاحية المالك وحالة الخدمة.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={workflow !== null} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl" dir="rtl">
        {workflow ? (
          <>
            <DialogHeader>
              <Badge variant="outline" className="w-fit border-chart-1/30 bg-chart-1/10 text-foreground">
                {workflow.kind === "agent" ? "وكيل ذكي" : "مسار أتمتة"}
              </Badge>
              <DialogTitle className="mt-2 text-right">{workflow.name}</DialogTitle>
              <DialogDescription className="text-right leading-6">{workflow.output}</DialogDescription>
            </DialogHeader>

            {workflow.id === "code-audit" ? (
              <div className="space-y-2">
                <Label htmlFor="repository-reference">مستودع GitHub</Label>
                <Input
                  id="repository-reference"
                  dir="ltr"
                  placeholder="owner/repository"
                  value={repoReference}
                  onChange={(event) => setRepoReference(event.target.value)}
                />
                <p className="text-xs leading-5 text-muted-foreground">يقرأ الوكيل ملفات مصدر محدودة من المستودع المحدد؛ لا يكتب أو يغيّر أي شيء فيه.</p>
              </div>
            ) : null}

            <div className="space-y-2">
              <Label htmlFor="agent-context">سياق إضافي للمراجعة</Label>
              <Textarea
                id="agent-context"
                className="min-h-28"
                value={inputContext}
                onChange={(event) => setInputContext(event.target.value)}
                placeholder={workflow.id === "content-seo" ? "أضف وصف المنتج أو نبرة العلامة أو الكلمات المطلوبة" : "أضف ملاحظات موجزة منزوعة البيانات الشخصية"}
              />
              <p className="text-xs leading-5 text-muted-foreground">
                لا تُدرج كلمات مرور أو مفاتيح أو بيانات عملاء. لا تحفظ لوحة المراجعة النص المرفق في سجل التشغيل.
              </p>
            </div>

            <div className="rounded-md border border-chart-4/25 bg-chart-4/10 p-3 text-xs leading-5 text-muted-foreground">
              هذه مراجعة ومسودة فقط. النشر أو نقل البيانات أو تشغيل الأتمتة الخارجية غير منفذ من هذا الإجراء.
            </div>
            {runMessage ? <p className="rounded-md border border-destructive/25 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">{runMessage}</p> : null}

            <DialogFooter>
              <Button type="button" variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>إغلاق</Button>
              <Button type="button" disabled={busy} onClick={() => void startReview()}>
                {busy ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Sparkles aria-hidden="true" />}
                {busy ? "جارٍ إنشاء المراجعة…" : "إنشاء المراجعة"}
              </Button>
            </DialogFooter>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function ReviewDialog({
  run,
  onOpenChange,
  onDecision,
  onOpenTask,
}: {
  run: AgentRunRecord | null;
  onOpenChange: (open: boolean) => void;
  onDecision: (run: AgentRunRecord, status: "approved" | "changes_requested") => Promise<void>;
  onOpenTask: (taskId: string) => void;
}) {
  const report: AgentReport | null = run?.result ?? null;
  const workflow = run ? horusiaWorkflows.find((item) => item.id === run.workflow_id) : null;

  return (
    <Dialog open={run !== null} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl" dir="rtl">
        {run ? (
          <>
            <DialogHeader>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline" className={run.status === "completed" ? "border-chart-2/30 bg-chart-2/10 text-foreground" : "border-chart-4/30 bg-chart-4/10 text-foreground"}>
                  {runStatusLabel(run.status)}
                </Badge>
                <Badge variant="outline" className="border-border bg-muted text-muted-foreground">{runReviewLabel(run.review_status)}</Badge>
                {workflow ? <Badge variant="outline" className="border-chart-1/30 bg-chart-1/10 text-foreground">{workflow.name}</Badge> : null}
              </div>
              <DialogTitle className="mt-2 text-right">مراجعة المخرج</DialogTitle>
              <DialogDescription className="text-right">{formatRunDate(run.created_at)} · {run.input_context}</DialogDescription>
            </DialogHeader>

            {report ? (
              <div className="space-y-5">
                <section className="rounded-md border border-border bg-muted/40 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="text-sm font-semibold">الخلاصة</h3>
                    <Badge variant="outline" className={readinessClasses(report.readiness)}>{readinessLabel(report.readiness)}</Badge>
                  </div>
                  <p className="mt-2 text-sm leading-7">{report.summary}</p>
                </section>

                {report.findings.length > 0 ? (
                  <section>
                    <h3 className="text-sm font-semibold">النتائج والملاحظات</h3>
                    <div className="mt-3 space-y-2">
                      {report.findings.map((finding, index) => (
                        <article key={`${finding.title}-${index}`} className="rounded-md border border-border p-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant="outline" className={severityClasses[finding.severity]}>{severityLabels[finding.severity]}</Badge>
                            <h4 className="text-sm font-medium">{finding.title}</h4>
                          </div>
                          <p className="mt-2 text-sm leading-6 text-muted-foreground">{finding.detail}</p>
                          {finding.evidence ? <p className="mt-2 border-r border-border pr-3 text-xs leading-5 text-muted-foreground">المصدر: {finding.evidence}</p> : null}
                        </article>
                      ))}
                    </div>
                  </section>
                ) : null}

                {report.actions.length > 0 ? (
                  <section>
                    <h3 className="text-sm font-semibold">خطوات مقترحة</h3>
                    <div className="mt-3 space-y-2">
                      {report.actions.map((action, index) => (
                        <div key={`${action.title}-${index}`} className="flex items-start gap-3 rounded-md border border-border p-3">
                          <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-sm bg-primary/10 text-xs font-semibold text-primary">{index + 1}</span>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium">{action.title}</p>
                            <p className="mt-1 text-xs leading-5 text-muted-foreground">{action.detail}</p>
                          </div>
                          {action.taskId && horusiaTasks.some((task) => task.id === action.taskId) ? (
                            <Button type="button" variant="ghost" size="sm" onClick={() => onOpenTask(action.taskId)}>
                              {action.taskId}
                              <ArrowUpLeft aria-hidden="true" />
                            </Button>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  </section>
                ) : null}

                {report.missingInputs.length > 0 ? (
                  <section className="rounded-md border border-chart-4/25 bg-chart-4/10 p-4">
                    <h3 className="text-sm font-semibold">مدخلات ناقصة</h3>
                    <ul className="mt-2 space-y-1 text-sm leading-6 text-muted-foreground">
                      {report.missingInputs.map((item, index) => <li key={`${item}-${index}`}>— {item}</li>)}
                    </ul>
                  </section>
                ) : null}

                <p className="border-t border-border pt-4 text-xs leading-5 text-muted-foreground">حدود المراجعة: {report.boundary}</p>
              </div>
            ) : (
              <div className="rounded-md border border-chart-4/25 bg-chart-4/10 p-4 text-sm leading-6">
                {run.error_message ?? "لا يتوفر مخرج صالح لهذه المحاولة. راجع السجل قبل إعادة التشغيل."}
              </div>
            )}

            {report ? (
              <DialogFooter className="gap-2 sm:justify-between">
                {run.review_status === "pending" ? (
                  <Button type="button" variant="outline" onClick={() => void onDecision(run, "changes_requested")}>
                    <MessageSquareText aria-hidden="true" />
                    طلب تعديل
                  </Button>
                ) : <span className="text-xs text-muted-foreground">{runReviewLabel(run.review_status)}</span>}
                <Button type="button" disabled={run.review_status !== "pending"} onClick={() => void onDecision(run, "approved")}>
                  <BadgeCheck aria-hidden="true" />
                  اعتماد المسودة
                </Button>
              </DialogFooter>
            ) : null}
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function readinessLabel(value: AgentReport["readiness"]) {
  if (value === "ready") return "جاهز للمراجعة";
  if (value === "blocked") return "مدخلات ناقصة";
  return "يحتاج مراجعة";
}

function readinessClasses(value: AgentReport["readiness"]) {
  if (value === "ready") return "border-chart-2/30 bg-chart-2/10 text-foreground";
  if (value === "blocked") return "border-destructive/25 bg-destructive/10 text-destructive";
  return "border-chart-4/30 bg-chart-4/10 text-foreground";
}

function runStatusLabel(value: AgentRunRecord["status"]) {
  if (value === "completed") return "مكتملة";
  if (value === "running") return "قيد التشغيل";
  if (value === "unknown") return "النتيجة غير مؤكدة";
  return "تعذر الإكمال";
}

function runReviewLabel(value: AgentRunRecord["review_status"]) {
  if (value === "approved") return "معتمدة";
  if (value === "changes_requested") return "تحتاج تعديلاً";
  return "بانتظار مراجعة المالك";
}

function workflowName(id: string) {
  return horusiaWorkflows.find((item) => item.id === id)?.name ?? "مسار غير معروف";
}

function formatRunDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "وقت غير متاح";
  return new Intl.DateTimeFormat("ar-EG", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}