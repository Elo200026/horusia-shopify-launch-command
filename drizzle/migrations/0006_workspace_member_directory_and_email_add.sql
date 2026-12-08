CREATE OR REPLACE FUNCTION public.workspace_member_directory(p_workspace_id uuid)
RETURNS TABLE (
  member_id uuid,
  user_id uuid,
  email text,
  full_name text,
  role public.workspace_role,
  joined_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT COALESCE(
    public.has_workspace_role(p_workspace_id, ARRAY['manager'::public.workspace_role]),
    FALSE
  ) THEN
    RAISE EXCEPTION 'Only the workspace manager may view member contact details.' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT wm.id, wm.user_id, au.email::text, p.full_name, wm.role, wm.created_at
  FROM public.workspace_members AS wm
  JOIN auth.users AS au ON au.id = wm.user_id
  LEFT JOIN public.profiles AS p ON p.id = wm.user_id
  WHERE wm.workspace_id = p_workspace_id
  ORDER BY (wm.role = 'manager'::public.workspace_role) DESC, wm.created_at ASC;
END;
$$;

REVOKE ALL ON FUNCTION public.workspace_member_directory(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.workspace_member_directory(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.add_workspace_member_by_email(
  p_workspace_id uuid,
  p_email text,
  p_role public.workspace_role
)
RETURNS TABLE (
  member_id uuid,
  user_id uuid,
  email text,
  full_name text,
  role public.workspace_role,
  joined_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  normalized_email text := pg_catalog.lower(pg_catalog.btrim(p_email));
  target_user_id uuid;
  inserted_count integer;
BEGIN
  IF auth.uid() IS NULL OR NOT COALESCE(
    public.has_workspace_role(p_workspace_id, ARRAY['manager'::public.workspace_role]),
    FALSE
  ) THEN
    RAISE EXCEPTION 'Only the workspace manager may add members.' USING ERRCODE = '42501';
  END IF;

  IF normalized_email IS NULL
     OR pg_catalog.length(normalized_email) > 254
     OR normalized_email !~ '^[^[:space:]@]+@[^[:space:]@]+$' THEN
    RAISE EXCEPTION 'Enter a valid email address.' USING ERRCODE = '22023';
  END IF;

  IF p_role = 'manager'::public.workspace_role THEN
    RAISE EXCEPTION 'A workspace has one manager; transfer management to an existing member instead.' USING ERRCODE = '22023';
  END IF;

  SELECT au.id INTO target_user_id
  FROM auth.users AS au
  WHERE pg_catalog.lower(au.email) = normalized_email
    AND au.email_confirmed_at IS NOT NULL
  LIMIT 1;

  IF target_user_id IS NULL THEN
    RAISE EXCEPTION 'No confirmed account matches this email address.' USING ERRCODE = 'P0002';
  END IF;

  INSERT INTO public.workspace_members (workspace_id, user_id, role)
  VALUES (p_workspace_id, target_user_id, p_role)
  ON CONFLICT (workspace_id, user_id) DO NOTHING;
  GET DIAGNOSTICS inserted_count = ROW_COUNT;

  IF inserted_count = 0 THEN
    RAISE EXCEPTION 'This account is already a member of the workspace.' USING ERRCODE = '23505';
  END IF;

  RETURN QUERY
  SELECT wm.id, wm.user_id, au.email::text, p.full_name, wm.role, wm.created_at
  FROM public.workspace_members AS wm
  JOIN auth.users AS au ON au.id = wm.user_id
  LEFT JOIN public.profiles AS p ON p.id = wm.user_id
  WHERE wm.workspace_id = p_workspace_id AND wm.user_id = target_user_id;
END;
$$;

REVOKE ALL ON FUNCTION public.add_workspace_member_by_email(uuid, text, public.workspace_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.add_workspace_member_by_email(uuid, text, public.workspace_role) TO authenticated;