CREATE TABLE public.project_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  name text NOT NULL,
  created_by uuid NOT NULL REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT project_categories_workspace_name_unique UNIQUE (workspace_id, name),
  CONSTRAINT project_categories_id_workspace_unique UNIQUE (id, workspace_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.project_categories TO authenticated;
GRANT ALL ON public.project_categories TO service_role;
ALTER TABLE public.project_categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY project_categories_select_member ON public.project_categories
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id));
CREATE POLICY project_categories_insert_lead ON public.project_categories
  FOR INSERT TO authenticated
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['manager'::public.workspace_role, 'project_lead'::public.workspace_role]));
CREATE POLICY project_categories_update_lead ON public.project_categories
  FOR UPDATE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['manager'::public.workspace_role, 'project_lead'::public.workspace_role]))
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['manager'::public.workspace_role, 'project_lead'::public.workspace_role]));
CREATE POLICY project_categories_delete_manager ON public.project_categories
  FOR DELETE TO authenticated
  USING (public.has_workspace_role(workspace_id, ARRAY['manager'::public.workspace_role]));
ALTER TABLE public.projects ADD COLUMN category_id uuid;
ALTER TABLE public.projects ADD CONSTRAINT projects_category_same_workspace_fk
  FOREIGN KEY (category_id, workspace_id)
  REFERENCES public.project_categories(id, workspace_id)
  ON DELETE RESTRICT;
CREATE INDEX projects_workspace_category_idx ON public.projects (workspace_id, category_id);