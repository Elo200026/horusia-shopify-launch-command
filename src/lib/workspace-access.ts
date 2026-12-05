import type { Database } from "@/integrations/supabase/types";

export type WorkspaceRole = Database["public"]["Enums"]["workspace_role"];

export function canManageWorkspaceMembers(role: WorkspaceRole | null | undefined) {
  return role === "manager";
}

export function canManageWorkspaceProjects(role: WorkspaceRole | null | undefined) {
  return role === "manager" || role === "project_lead";
}