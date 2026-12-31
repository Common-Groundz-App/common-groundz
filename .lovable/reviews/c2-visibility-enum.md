# C2 — proposed database enum retirement

**Proposal only. Not applied. C1 is independent of this migration.**

The full proposed SQL is in `.lovable/reviews/c2-visibility-enum.sql`. Submit through the database migration tool only after separate approval and rollback testing.

## Confirmed dependencies

- Four columns: `posts.visibility`, `reviews.visibility`, `reviews_backup.visibility`, `recommendations_backup.visibility`.
- Two Public defaults and two existing Public/Private validation constraints.
- Eight remaining access policies refer to these visibility columns or the enum. Preserve their exact conditions, roles and permissive/restrictive settings.
- Two dependent views: `entity_stats_v2` (materialized) and `eligible_user_entity_journeys`. Preserve their definitions, owners, grants, options, comments and the materialized view's two indexes.
- No functions accept or return the enum; no dependencies on its array type. Stored function bodies contain casts to the enum and will be rebound without changing their logic or permissions.
- The visibility guard trigger has no visibility-dependent WHEN clause. It remains installed, as do all review/edit-window/media/derived-data triggers.

## Proposed transaction

1. Lock all four tables; recheck dependencies and zero obsolete values immediately before conversion. Abort on unexpected dependencies, incompatible values or lock timeout.
2. Fingerprint all rows, including timestamps, to prove no review, Experience or backup data changed.
3. Capture dependent object definitions and permissions. Temporarily remove only the blocking policies, constraints and two views. RLS remains enabled throughout.
4. Rename the old enum, create Public/Private-only `recommendation_visibility`, cast the four columns through text, and restore defaults, constraints, policies, function bodies, views, grants, indexes and comments.
5. Drop the old enum with RESTRICT, never CASCADE. Any missed dependency aborts the whole transaction.
6. Verify unchanged row fingerprints and final enum values, and refresh the API schema cache. Regenerate database types through the migration tool.

## Compatibility and operational impact

- Public/Private request payloads and response strings remain identical. The published application already authors only these values; C1 removes remaining active branches. Existing Circle social features are unrelated.
- The four column conversions may rewrite tables and briefly block readers/writers. Use a quiet period; the proposal times out rather than waiting indefinitely.
- Recreating `entity_stats_v2` deliberately refreshes its snapshot using its unchanged public aggregation definition. The hourly refresh schedule is untouched; card totals may advance to the current snapshot at this point.
- No record deletion, backup deletion, historical migration rewriting, media pipeline changes or unrelated functionality repairs.

## Approval and verification gates

This draft is dependency-reviewed, **not executed or rollback-tested yet**. Approval to proceed with C2 must include a rollback rehearsal of the complete transaction before applying it. If rehearsal finds a missing dependency or compatibility issue, show the revised SQL before applying it.

Run before/after policy/grant comparisons and owner/non-owner/Public/Private access checks; assert unchanged rows/timestamps, defaults, validation rules, view definitions, index definitions, trigger ordering, function grants and schedules; check all existing privacy/lifecycle/search tests, the full suite and production build. Review Hub stays unpublished; Step 4 waits for C2 and D.

## Full proposed SQL

Outer SQL and PL/pgSQL syntax checks passed. These do not replace the required database rollback rehearsal.

```sql
-- C2 PROPOSAL ONLY — NOT APPLIED.
-- Run through the migration tool only after separate approval and rollback testing.
-- No CASCADE, row deletion, backup-table deletion, or refresh-schedule change.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '120s';
LOCK TABLE public.posts, public.reviews, public.reviews_backup,
  public.recommendations_backup IN ACCESS EXCLUSIVE MODE;

DO $c2$
DECLARE
  old_type oid := 'public.recommendation_visibility'::regtype;
  r record;
  v record;
  actual text[];
  fingerprint text;
BEGIN
  SELECT array_agg(n.nspname || '.' || c.relname || '.' || a.attname ORDER BY n.nspname, c.relname, a.attname)
    INTO actual
    FROM pg_attribute a JOIN pg_class c ON c.oid=a.attrelid JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE a.atttypid=old_type AND a.attnum>0 AND NOT a.attisdropped;
  IF actual IS DISTINCT FROM ARRAY['public.posts.visibility','public.recommendations_backup.visibility',
      'public.reviews.visibility','public.reviews_backup.visibility'] THEN
    RAISE EXCEPTION 'C2 dependency audit changed: %', actual;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE prorettype=old_type OR old_type=ANY(proargtypes)) THEN
    RAISE EXCEPTION 'C2 unexpected typed function dependency';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_depend WHERE refobjid=(SELECT typarray FROM pg_type WHERE oid=old_type)) THEN
    RAISE EXCEPTION 'C2 unexpected enum-array dependency';
  END IF;
  IF (SELECT array_agg(enumlabel::text ORDER BY enumsortorder) FROM pg_enum WHERE enumtypid=old_type)
      IS DISTINCT FROM ARRAY['public','private','circle_only'] THEN
    RAISE EXCEPTION 'C2 enum definition changed';
  END IF;
  IF EXISTS (SELECT 1 FROM public.posts WHERE visibility::text NOT IN ('public','private'))
    OR EXISTS (SELECT 1 FROM public.reviews WHERE visibility::text NOT IN ('public','private'))
    OR EXISTS (SELECT 1 FROM public.reviews_backup WHERE visibility::text NOT IN ('public','private'))
    OR EXISTS (SELECT 1 FROM public.recommendations_backup WHERE visibility::text NOT IN ('public','private')) THEN
    RAISE EXCEPTION 'C2 aborted: obsolete visibility rows found';
  END IF;

  CREATE TEMP TABLE c2_rows (name text, fingerprint text) ON COMMIT DROP;
  FOR r IN SELECT unnest(ARRAY['posts','reviews','reviews_backup','recommendations_backup']) name LOOP
    EXECUTE format('SELECT md5(coalesce(string_agg(to_jsonb(t)::text, E''\n'' ORDER BY t.id), '''')) FROM public.%I t', r.name) INTO fingerprint;
    INSERT INTO c2_rows VALUES (r.name, fingerprint);
  END LOOP;

  -- Save exact policy definitions. All role lists, permissive/restrictive flags
  -- and conditions are restored; RLS itself stays enabled throughout.
  CREATE TEMP TABLE c2_policies ON COMMIT DROP AS
    SELECT DISTINCT p.oid, n.nspname, c.relname, p.polname, p.polcmd, p.polpermissive,
      p.polroles, pg_get_expr(p.polqual,p.polrelid) qual,
      pg_get_expr(p.polwithcheck,p.polrelid) checks
    FROM pg_policy p JOIN pg_class c ON c.oid=p.polrelid JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE p.oid IN (SELECT d.objid FROM pg_depend d WHERE d.classid='pg_policy'::regclass
      AND (d.refobjid=old_type AND d.refclassid='pg_type'::regclass OR
        d.refclassid='pg_class'::regclass AND d.refobjid IN ('public.posts'::regclass,'public.reviews'::regclass,
          'public.reviews_backup'::regclass,'public.recommendations_backup'::regclass)
        AND d.refobjsubid IN (SELECT attnum FROM pg_attribute WHERE attrelid=d.refobjid AND attname='visibility')));
  IF EXISTS (SELECT 1 FROM c2_policies WHERE coalesce(qual,'') ILIKE '%circle_only%' OR coalesce(checks,'') ILIKE '%circle_only%') THEN
    RAISE EXCEPTION 'C2 requires C1 policy retirement first';
  END IF;

  CREATE TEMP TABLE c2_constraints ON COMMIT DROP AS
    SELECT conrelid::regclass::text rel, conname, pg_get_constraintdef(oid) def
    FROM pg_constraint WHERE oid IN (SELECT objid FROM pg_depend
      WHERE classid='pg_constraint'::regclass AND refobjid=old_type AND refclassid='pg_type'::regclass);
  CREATE TEMP TABLE c2_defaults ON COMMIT DROP AS
    SELECT c.oid::regclass::text rel, a.attname, pg_get_expr(d.adbin,d.adrelid) def
    FROM pg_attrdef d JOIN pg_class c ON c.oid=d.adrelid JOIN pg_attribute a ON a.attrelid=c.oid AND a.attnum=d.adnum
    WHERE a.atttypid=old_type;

  -- Both view dependencies were confirmed in C1. RESTRICT drops below are a
  -- final fail-closed guard against newly added dependent objects.
  CREATE TEMP TABLE c2_views ON COMMIT DROP AS
    SELECT c.oid, n.nspname, c.relname, c.relkind, c.relowner, c.reloptions,
      c.relacl, pg_get_viewdef(c.oid) def, obj_description(c.oid,'pg_class') comment
    FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE c.oid IN ('public.entity_stats_v2'::regclass,'public.eligible_user_entity_journeys'::regclass);
  CREATE TEMP TABLE c2_indexes ON COMMIT DROP AS
    SELECT pg_get_indexdef(indexrelid) def FROM pg_index WHERE indrelid='public.entity_stats_v2'::regclass;
  CREATE TEMP TABLE c2_comments ON COMMIT DROP AS
    SELECT a.attrelid, a.attname, col_description(a.attrelid,a.attnum) comment
    FROM pg_attribute a WHERE a.attrelid IN (SELECT oid FROM c2_views) AND a.attnum>0 AND NOT a.attisdropped;
  IF EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid IN (SELECT oid FROM c2_views) AND attacl IS NOT NULL) THEN
    RAISE EXCEPTION 'C2 unexpected column-specific grants; extend snapshot before proceeding';
  END IF;
  CREATE TEMP TABLE c2_enum ON COMMIT DROP AS
    SELECT typowner, typacl, obj_description(oid,'pg_type') comment FROM pg_type WHERE oid=old_type;
  CREATE TEMP TABLE c2_functions ON COMMIT DROP AS
    SELECT pg_get_functiondef(p.oid) def FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE p.prokind='f' AND n.nspname='public' AND pg_get_functiondef(p.oid) ILIKE '%recommendation_visibility%';

  DROP VIEW public.eligible_user_entity_journeys RESTRICT;
  DROP MATERIALIZED VIEW public.entity_stats_v2 RESTRICT;
  FOR r IN SELECT * FROM c2_policies LOOP
    EXECUTE format('DROP POLICY %I ON %I.%I',r.polname,r.nspname,r.relname);
  END LOOP;
  FOR r IN SELECT * FROM c2_constraints LOOP
    EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I',r.rel,r.conname);
  END LOOP;
  FOR r IN SELECT * FROM c2_defaults LOOP
    EXECUTE format('ALTER TABLE %s ALTER COLUMN %I DROP DEFAULT',r.rel,r.attname);
  END LOOP;

  ALTER TYPE public.recommendation_visibility RENAME TO recommendation_visibility_c2_old;
  CREATE TYPE public.recommendation_visibility AS ENUM ('public','private');
  FOR r IN SELECT name FROM c2_rows LOOP
    EXECUTE format('ALTER TABLE public.%I ALTER COLUMN visibility TYPE public.recommendation_visibility USING visibility::text::public.recommendation_visibility',r.name);
  END LOOP;
  FOR r IN SELECT * FROM c2_defaults LOOP
    EXECUTE format('ALTER TABLE %s ALTER COLUMN %I SET DEFAULT %s',r.rel,r.attname,r.def);
  END LOOP;
  FOR r IN SELECT * FROM c2_constraints LOOP
    EXECUTE format('ALTER TABLE %s ADD CONSTRAINT %I %s',r.rel,r.conname,r.def);
  END LOOP;
  FOR r IN SELECT * FROM c2_functions LOOP EXECUTE r.def; END LOOP;

  FOR r IN SELECT * FROM c2_policies LOOP
    EXECUTE format('CREATE POLICY %I ON %I.%I AS %s FOR %s TO %s%s%s',
      r.polname,r.nspname,r.relname,CASE WHEN r.polpermissive THEN 'PERMISSIVE' ELSE 'RESTRICTIVE' END,
      CASE r.polcmd WHEN 'r' THEN 'SELECT' WHEN 'a' THEN 'INSERT' WHEN 'w' THEN 'UPDATE' WHEN 'd' THEN 'DELETE' ELSE 'ALL' END,
      (SELECT string_agg(CASE WHEN role_id=0 THEN 'PUBLIC' ELSE quote_ident(pg_get_userbyid(role_id)) END,',') FROM unnest(r.polroles) role_id),
      CASE WHEN r.qual IS NULL THEN '' ELSE ' USING ('||r.qual||')' END,
      CASE WHEN r.checks IS NULL THEN '' ELSE ' WITH CHECK ('||r.checks||')' END);
  END LOOP;

  FOR r IN SELECT * FROM c2_views LOOP
    EXECUTE format('CREATE %sVIEW %I.%I%s AS %s',CASE WHEN r.relkind='m' THEN 'MATERIALIZED ' ELSE '' END,
      r.nspname,r.relname,CASE WHEN r.reloptions IS NULL THEN '' ELSE ' WITH ('||array_to_string(r.reloptions,',')||')' END,r.def);
    EXECUTE format('ALTER %sVIEW %I.%I OWNER TO %I',CASE WHEN r.relkind='m' THEN 'MATERIALIZED ' ELSE '' END,r.nspname,r.relname,pg_get_userbyid(r.relowner));
    EXECUTE format('COMMENT ON %sVIEW %I.%I IS %L',CASE WHEN r.relkind='m' THEN 'MATERIALIZED ' ELSE '' END,r.nspname,r.relname,r.comment);
    -- Remove any grants from creation-time defaults before restoring old ACLs.
    FOR v IN SELECT DISTINCT grantee FROM aclexplode(coalesce((SELECT relacl FROM pg_class WHERE oid=format('%I.%I',r.nspname,r.relname)::regclass),acldefault('r',r.relowner))) LOOP
      EXECUTE format('REVOKE ALL ON %I.%I FROM %s',r.nspname,r.relname,CASE WHEN v.grantee=0 THEN 'PUBLIC' ELSE quote_ident(pg_get_userbyid(v.grantee)) END);
    END LOOP;
    FOR v IN SELECT * FROM aclexplode(coalesce(r.relacl,acldefault('r',r.relowner))) LOOP
      EXECUTE format('GRANT %s ON %I.%I TO %s%s',v.privilege_type,r.nspname,r.relname,CASE WHEN v.grantee=0 THEN 'PUBLIC' ELSE quote_ident(pg_get_userbyid(v.grantee)) END,CASE WHEN v.is_grantable THEN ' WITH GRANT OPTION' ELSE '' END);
    END LOOP;
  END LOOP;
  FOR r IN SELECT * FROM c2_indexes LOOP EXECUTE r.def; END LOOP;
  FOR r IN SELECT c.nspname,c.relname,a.attname,a.comment FROM c2_comments a JOIN c2_views c ON c.oid=a.attrelid WHERE a.comment IS NOT NULL LOOP
    EXECUTE format('COMMENT ON COLUMN %I.%I.%I IS %L',r.nspname,r.relname,r.attname,r.comment);
  END LOOP;

  SELECT * INTO r FROM c2_enum;
  EXECUTE format('ALTER TYPE public.recommendation_visibility OWNER TO %I',pg_get_userbyid(r.typowner));
  EXECUTE format('COMMENT ON TYPE public.recommendation_visibility IS %L',r.comment);
  FOR v IN SELECT DISTINCT grantee FROM aclexplode(coalesce((SELECT typacl FROM pg_type WHERE oid='public.recommendation_visibility'::regtype),acldefault('T',r.typowner))) LOOP
    EXECUTE format('REVOKE ALL ON TYPE public.recommendation_visibility FROM %s',CASE WHEN v.grantee=0 THEN 'PUBLIC' ELSE quote_ident(pg_get_userbyid(v.grantee)) END);
  END LOOP;
  FOR v IN SELECT * FROM aclexplode(coalesce(r.typacl,acldefault('T',r.typowner))) LOOP
    EXECUTE format('GRANT %s ON TYPE public.recommendation_visibility TO %s%s',v.privilege_type,CASE WHEN v.grantee=0 THEN 'PUBLIC' ELSE quote_ident(pg_get_userbyid(v.grantee)) END,CASE WHEN v.is_grantable THEN ' WITH GRANT OPTION' ELSE '' END);
  END LOOP;
  DROP TYPE public.recommendation_visibility_c2_old RESTRICT;

  FOR r IN SELECT * FROM c2_rows LOOP
    EXECUTE format('SELECT md5(coalesce(string_agg(to_jsonb(t)::text, E''\n'' ORDER BY t.id), '''')) FROM public.%I t',r.name) INTO fingerprint;
    IF fingerprint IS DISTINCT FROM r.fingerprint THEN RAISE EXCEPTION 'C2 changed data in %',r.name; END IF;
  END LOOP;
  IF (SELECT array_agg(enumlabel::text ORDER BY enumsortorder) FROM pg_enum WHERE enumtypid='public.recommendation_visibility'::regtype)
      IS DISTINCT FROM ARRAY['public','private'] THEN RAISE EXCEPTION 'C2 final enum check failed'; END IF;
END $c2$;
NOTIFY pgrst, 'reload schema';
COMMIT;

```
