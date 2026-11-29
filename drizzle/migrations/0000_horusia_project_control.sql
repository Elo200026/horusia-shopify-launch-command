CREATE TYPE public.app_role AS ENUM ('owner');

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can read their own role" ON public.user_roles
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE INDEX user_roles_user_id_idx ON public.user_roles (user_id);

CREATE OR REPLACE FUNCTION public.is_horusia_owner()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = (SELECT auth.uid())
      AND role = 'owner'::public.app_role
  );
$$;
REVOKE ALL ON FUNCTION public.is_horusia_owner() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_horusia_owner() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.assign_horusia_owner()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF pg_catalog.lower(pg_catalog.coalesce(NEW.email, '')) = 'dooleyallie56@gmail.com' THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'owner'::public.app_role)
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.assign_horusia_owner() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER horusia_assign_owner_after_signup
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.assign_horusia_owner();
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'owner'::public.app_role
FROM auth.users
WHERE pg_catalog.lower(email) = 'dooleyallie56@gmail.com'
ON CONFLICT (user_id, role) DO NOTHING;

CREATE TABLE public.horusia_phase_gates (
  phase_id smallint PRIMARY KEY CHECK (phase_id BETWEEN 1 AND 16),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'changes_requested')),
  decision_note text NOT NULL DEFAULT '',
  approved_by uuid,
  approved_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.horusia_phase_gates TO authenticated;
GRANT ALL ON public.horusia_phase_gates TO service_role;
ALTER TABLE public.horusia_phase_gates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "HORUSIA owner controls phase gates" ON public.horusia_phase_gates
  FOR ALL TO authenticated USING ((SELECT public.is_horusia_owner()))
  WITH CHECK ((SELECT public.is_horusia_owner()));

CREATE TABLE public.horusia_task_states (
  task_id text PRIMARY KEY,
  phase_id smallint NOT NULL REFERENCES public.horusia_phase_gates(phase_id),
  status text NOT NULL DEFAULT 'todo' CHECK (status IN ('todo', 'in_progress', 'done', 'blocked')),
  note text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.horusia_task_states TO authenticated;
GRANT ALL ON public.horusia_task_states TO service_role;
ALTER TABLE public.horusia_task_states ENABLE ROW LEVEL SECURITY;
CREATE POLICY "HORUSIA owner controls task states" ON public.horusia_task_states
  FOR ALL TO authenticated USING ((SELECT public.is_horusia_owner()))
  WITH CHECK ((SELECT public.is_horusia_owner()));
CREATE INDEX horusia_task_states_phase_id_idx ON public.horusia_task_states (phase_id);

INSERT INTO public.horusia_phase_gates (phase_id, status) VALUES
  (1, 'pending'), (2, 'pending'), (3, 'pending'), (4, 'pending'),
  (5, 'pending'), (6, 'pending'), (7, 'pending'), (8, 'pending'),
  (9, 'pending'), (10, 'pending'), (11, 'pending'), (12, 'pending'),
  (13, 'pending'), (14, 'pending'), (15, 'pending'), (16, 'pending');

INSERT INTO public.horusia_task_states (task_id, phase_id, status) VALUES
  ('1.1', 1, 'todo'), ('1.2', 1, 'todo'), ('1.3', 1, 'todo'), ('1.4', 1, 'todo'), ('1.5', 1, 'todo'),
  ('2.1', 2, 'todo'), ('2.2', 2, 'todo'), ('2.3', 2, 'todo'), ('2.4', 2, 'todo'), ('2.5', 2, 'todo'), ('2.6', 2, 'todo'),
  ('3.1', 3, 'todo'), ('3.2', 3, 'todo'), ('3.3', 3, 'todo'), ('3.4', 3, 'todo'), ('3.5', 3, 'todo'), ('3.6', 3, 'todo'), ('3.7', 3, 'todo'), ('3.8', 3, 'todo'), ('3.9', 3, 'todo'),
  ('4.1', 4, 'todo'), ('4.2', 4, 'todo'), ('4.3', 4, 'todo'), ('4.4', 4, 'todo'), ('4.5', 4, 'todo'),
  ('5.1', 5, 'todo'), ('5.2', 5, 'todo'), ('5.3', 5, 'todo'), ('5.4', 5, 'todo'), ('5.5', 5, 'todo'), ('5.6', 5, 'todo'), ('5.7', 5, 'todo'), ('5.8', 5, 'todo'), ('5.9', 5, 'todo'),
  ('6.1', 6, 'todo'), ('6.2', 6, 'todo'), ('6.3', 6, 'todo'), ('6.4', 6, 'todo'), ('6.5', 6, 'todo'), ('6.6', 6, 'todo'),
  ('7.1', 7, 'todo'), ('7.2', 7, 'todo'), ('7.3', 7, 'todo'), ('7.4', 7, 'todo'), ('7.5', 7, 'todo'),
  ('8.1', 8, 'todo'), ('8.2', 8, 'todo'), ('8.3', 8, 'todo'), ('8.4', 8, 'todo'), ('8.5', 8, 'todo'), ('8.6', 8, 'todo'),
  ('9.1', 9, 'todo'), ('9.2', 9, 'todo'), ('9.3', 9, 'todo'), ('9.4', 9, 'todo'), ('9.5', 9, 'todo'), ('9.6', 9, 'todo'), ('9.7', 9, 'todo'), ('9.8', 9, 'todo'),
  ('10.1', 10, 'todo'), ('10.2', 10, 'todo'), ('10.3', 10, 'todo'), ('10.4', 10, 'todo'), ('10.5', 10, 'todo'),
  ('11.1', 11, 'todo'), ('11.2', 11, 'todo'), ('11.3', 11, 'todo'), ('11.4', 11, 'todo'), ('11.5', 11, 'todo'), ('11.6', 11, 'todo'),
  ('12.1', 12, 'todo'), ('12.2', 12, 'todo'), ('12.3', 12, 'todo'), ('12.4', 12, 'todo'), ('12.5', 12, 'todo'), ('12.6', 12, 'todo'), ('12.7', 12, 'todo'), ('12.8', 12, 'todo'), ('12.9', 12, 'todo'),
  ('13.1', 13, 'todo'), ('13.2', 13, 'todo'), ('13.3', 13, 'todo'), ('13.4', 13, 'todo'), ('13.5', 13, 'todo'), ('13.6', 13, 'todo'),
  ('14.1', 14, 'todo'), ('14.2', 14, 'todo'), ('14.3', 14, 'todo'), ('14.4', 14, 'todo'), ('14.5', 14, 'todo'), ('14.6', 14, 'todo'),
  ('15.1', 15, 'todo'), ('15.2', 15, 'todo'), ('15.3', 15, 'todo'), ('15.4', 15, 'todo'), ('15.5', 15, 'todo'),
  ('16.1', 16, 'todo'), ('16.2', 16, 'todo'), ('16.3', 16, 'todo'), ('16.4', 16, 'todo'), ('16.5', 16, 'todo'), ('16.6', 16, 'todo'), ('16.7', 16, 'todo'), ('16.8', 16, 'todo');

CREATE OR REPLACE FUNCTION public.guard_horusia_phase_gate()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  task_total integer;
  task_done integer;
BEGIN
  IF NEW.status = 'approved' THEN
    SELECT pg_catalog.count(*)::integer,
           pg_catalog.count(*) FILTER (WHERE status = 'done')::integer
      INTO task_total, task_done
      FROM public.horusia_task_states
      WHERE phase_id = NEW.phase_id;
    IF task_total = 0 OR task_done <> task_total THEN
      RAISE EXCEPTION 'Complete every task in this phase before approval.'
        USING ERRCODE = '23514';
    END IF;
    IF OLD.status IS DISTINCT FROM 'approved' THEN
      NEW.approved_by := (SELECT auth.uid());
      NEW.approved_at := pg_catalog.now();
    END IF;
  ELSE
    NEW.approved_by := NULL;
    NEW.approved_at := NULL;
  END IF;
  NEW.updated_at := pg_catalog.now();
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.guard_horusia_phase_gate() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER horusia_guard_phase_approval
  BEFORE UPDATE ON public.horusia_phase_gates
  FOR EACH ROW EXECUTE FUNCTION public.guard_horusia_phase_gate();

CREATE OR REPLACE FUNCTION public.guard_horusia_task_state()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status
     AND EXISTS (
       SELECT 1 FROM public.horusia_phase_gates
       WHERE phase_id = OLD.phase_id AND status = 'approved'
     ) THEN
    RAISE EXCEPTION 'Reopen the phase gate before changing an approved task.'
      USING ERRCODE = '23514';
  END IF;
  NEW.updated_at := pg_catalog.now();
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.guard_horusia_task_state() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER horusia_guard_approved_task
  BEFORE UPDATE ON public.horusia_task_states
  FOR EACH ROW EXECUTE FUNCTION public.guard_horusia_task_state();

CREATE TABLE public.horusia_agent_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workflow_id text NOT NULL,
  status text NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'completed', 'failed', 'unknown')),
  review_status text NOT NULL DEFAULT 'pending' CHECK (review_status IN ('pending', 'approved', 'changes_requested')),
  input_context text NOT NULL DEFAULT '',
  result jsonb,
  error_message text,
  model text NOT NULL DEFAULT 'openai/gpt-6-astra',
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.horusia_agent_runs TO authenticated;
GRANT ALL ON public.horusia_agent_runs TO service_role;
ALTER TABLE public.horusia_agent_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "HORUSIA owner controls agent runs" ON public.horusia_agent_runs
  FOR ALL TO authenticated USING ((SELECT public.is_horusia_owner()))
  WITH CHECK ((SELECT public.is_horusia_owner()));
CREATE INDEX horusia_agent_runs_created_at_idx ON public.horusia_agent_runs (created_at DESC);
