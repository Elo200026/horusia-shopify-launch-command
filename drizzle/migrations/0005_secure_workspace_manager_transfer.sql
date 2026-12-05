CREATE INDEX project_categories_created_by_idx ON public.project_categories (created_by);
CREATE INDEX projects_category_workspace_idx ON public.projects (category_id, workspace_id);
CREATE OR REPLACE FUNCTION public.transfer_workspace_manager(p_workspace_id uuid, p_new_manager_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_workspace_role(p_workspace_id, ARRAY['manager'::public.workspace_role]) THEN
    RAISE EXCEPTION 'Only the current workspace manager may transfer management.' USING ERRCODE = '42501';
  END IF;

  IF p_new_manager_user_id = auth.uid() THEN
    RETURN;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.workspace_members
    WHERE workspace_id = p_workspace_id AND user_id = p_new_manager_user_id
  ) THEN
    RAISE EXCEPTION 'The new manager must already be a workspace member.' USING ERRCODE = '23503';
  END IF;

  UPDATE public.workspace_members
  SET role = 'viewer'::public.workspace_role, updated_at = now()
  WHERE workspace_id = p_workspace_id AND user_id = auth.uid() AND role = 'manager'::public.workspace_role;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'The current manager membership could not be found.' USING ERRCODE = '42501';
  END IF;

  UPDATE public.workspace_members
  SET role = 'manager'::public.workspace_role, updated_at = now()
  WHERE workspace_id = p_workspace_id AND user_id = p_new_manager_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'The target member could not be promoted.' USING ERRCODE = '23503';
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.transfer_workspace_manager(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.transfer_workspace_manager(uuid, uuid) TO authenticated, service_role;