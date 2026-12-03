-- Isolated PostgreSQL only; NEVER run on the shared Supabase database.
DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='postgres') THEN CREATE ROLE postgres LOGIN SUPERUSER; END IF; END $$;
DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon; END IF; END $$;
DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated; END IF; END $$;
DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN CREATE ROLE service_role; END IF; END $$;
DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='unrelated') THEN CREATE ROLE unrelated; END IF; END $$;
CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
 SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid;
$$;
CREATE TYPE public.recommendation_visibility AS ENUM ('public','private','circle_only');
CREATE TYPE public.entity_type AS ENUM ('book','movie','place','product','food','tv_show','course','app','game','experience','brand','event','service','professional','others');
CREATE TABLE public.entities (id uuid PRIMARY KEY, type public.entity_type, is_deleted boolean NOT NULL DEFAULT false, approval_status text NOT NULL DEFAULT 'approved');
CREATE TABLE public.reviews (id uuid PRIMARY KEY,user_id uuid NOT NULL,entity_id uuid REFERENCES public.entities,category text,rating integer,latest_rating numeric,metadata jsonb,status text,visibility public.recommendation_visibility);
CREATE UNIQUE INDEX reviews_one_per_user_entity ON public.reviews(user_id,entity_id) WHERE entity_id IS NOT NULL;
CREATE TABLE public.review_updates (id uuid PRIMARY KEY,review_id uuid REFERENCES public.reviews,user_id uuid,rating integer,would_recommend text,created_at timestamptz);
CREATE TABLE public.follows (follower_id uuid,following_id uuid,PRIMARY KEY(follower_id,following_id));
-- Ensure SECURITY DEFINER executes as the same owner as production.
GRANT ALL ON ALL TABLES IN SCHEMA public TO postgres;
GRANT USAGE ON SCHEMA auth TO postgres;
GRANT EXECUTE ON FUNCTION auth.uid() TO postgres;
