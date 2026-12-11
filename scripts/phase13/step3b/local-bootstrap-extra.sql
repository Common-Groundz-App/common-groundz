-- Isolated PostgreSQL only; NEVER run on the shared database.
-- Adds the pieces Step 3B touches that the Phase 12B subset lacks.
ALTER TABLE public.reviews ADD COLUMN created_at timestamptz NOT NULL DEFAULT now();
CREATE TYPE public.app_role AS ENUM ('admin','moderator','user');
CREATE TABLE public.user_roles (user_id uuid NOT NULL, role public.app_role NOT NULL, PRIMARY KEY (user_id, role));
-- Exact production definition (read-only inspection, 2026-12-11).
CREATE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  );
$function$;
ALTER FUNCTION public.has_role(uuid, public.app_role) OWNER TO postgres;
GRANT ALL ON public.user_roles TO postgres;
