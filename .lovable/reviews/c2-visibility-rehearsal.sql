-- C2 REHEARSAL DRAFT ONLY — NOT EXECUTED IN THIS FORM. Rehearsal blocked, not accepted.
-- The owner has approved rehearsal ONLY, not a committed migration.
-- Use a verified one-connection executor for BEGIN ... ROLLBACK rehearsal;
-- do not substitute an exception-cancelled tool call for that requirement.
-- A failed rehearsal found an index rebuild requires 61 MB but
-- maintenance_work_mem is 32 MB. No memory setting is changed by this draft.
-- Resolve and rehearse the resource requirement before seeking final approval.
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
  comparison_sql text;
  difference_count integer;
  difference_names text;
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

  -- Mandatory security and structural comparison, before any object is removed.
  -- Snapshot the public schema rather than only direct enum dependencies, so
  -- policies on referencing tables and untouched privacy functions are covered.
  -- Effective ACLs include grantor, grantee, privilege and grant option; sorted
  -- textual ACL rows avoid treating order-only ACL changes as permission changes.
  comparison_sql := $metadata$
    SELECT 'relation' AS kind, c.relname::text AS name,
      jsonb_build_object('kind', c.relkind, 'owner', c.relowner,
        'rls', c.relrowsecurity, 'force_rls', c.relforcerowsecurity,
        'options', c.reloptions, 'persistence', c.relpersistence,
        'populated', c.relispopulated, 'tablespace', c.reltablespace,
        'replica_identity', c.relreplident,
        'comment', obj_description(c.oid, 'pg_class'),
        'definition', CASE WHEN c.relkind IN ('v','m') THEN pg_get_viewdef(c.oid) ELSE NULL END,
        'acl', (SELECT jsonb_agg(to_jsonb(x) ORDER BY x.grantor, x.grantee, x.privilege_type, x.is_grantable)
                  FROM aclexplode(coalesce(c.relacl, acldefault('r', c.relowner))) x)) AS value
      FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace
        AND c.relkind IN ('r','p','v','m','f')
    UNION ALL
    SELECT 'column', c.relname::text || '.' || a.attname::text,
      jsonb_build_object('position', a.attnum, 'type', format_type(a.atttypid, a.atttypmod),
        'not_null', a.attnotnull, 'default', pg_get_expr(d.adbin, d.adrelid),
        'generated', a.attgenerated, 'identity', a.attidentity,
        'collation', a.attcollation, 'acl', a.attacl,
        'comment', col_description(c.oid, a.attnum))
      FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid
      LEFT JOIN pg_attrdef d ON d.adrelid = a.attrelid AND d.adnum = a.attnum
      WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r','p','v','m','f')
        AND a.attnum > 0 AND NOT a.attisdropped
    UNION ALL
    SELECT 'policy', c.relname::text || ' / ' || p.polname::text,
      jsonb_build_object('command', p.polcmd, 'permissive', p.polpermissive,
        'roles', (SELECT jsonb_agg(ro ORDER BY ro) FROM unnest(p.polroles) ro),
        'using', pg_get_expr(p.polqual, p.polrelid),
        'check', pg_get_expr(p.polwithcheck, p.polrelid),
        'comment', obj_description(p.oid, 'pg_policy'))
      FROM pg_policy p JOIN pg_class c ON c.oid = p.polrelid
      WHERE c.relnamespace = 'public'::regnamespace
    UNION ALL
    SELECT 'function', p.oid::regprocedure::text,
      jsonb_build_object('owner', p.proowner, 'security_definer', p.prosecdef,
        'settings', p.proconfig, 'volatility', p.provolatile, 'language', p.prolang,
        'strict', p.proisstrict, 'leakproof', p.proleakproof, 'parallel', p.proparallel,
        'cost', p.procost, 'rows', p.prorows, 'support', p.prosupport::text,
        'definition', CASE WHEN p.prokind IN ('f','p') THEN pg_get_functiondef(p.oid) ELSE NULL END,
        'comment', obj_description(p.oid, 'pg_proc'),
        'acl', (SELECT jsonb_agg(to_jsonb(x) ORDER BY x.grantor, x.grantee, x.privilege_type, x.is_grantable)
                  FROM aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) x))
      FROM pg_proc p WHERE p.pronamespace = 'public'::regnamespace
    UNION ALL
    SELECT 'constraint', co.conrelid::regclass::text || '.' || co.conname::text,
      jsonb_build_object('validated', co.convalidated, 'deferrable', co.condeferrable,
        'deferred', co.condeferred, 'no_inherit', co.connoinherit,
        'definition', pg_get_constraintdef(co.oid),
        'comment', obj_description(co.oid, 'pg_constraint'))
      FROM pg_constraint co WHERE co.connamespace = 'public'::regnamespace AND co.conrelid <> 0
    UNION ALL
    SELECT 'index', ic.relname::text,
      jsonb_build_object('valid', i.indisvalid, 'ready', i.indisready, 'unique', i.indisunique,
        'primary', i.indisprimary, 'clustered', i.indisclustered,
        'replica_identity', i.indisreplident, 'owner', ic.relowner,
        'options', ic.reloptions, 'tablespace', ic.reltablespace,
        'definition', pg_get_indexdef(i.indexrelid), 'comment', obj_description(ic.oid, 'pg_class'))
      FROM pg_index i JOIN pg_class ic ON ic.oid = i.indexrelid
      WHERE ic.relnamespace = 'public'::regnamespace
    UNION ALL
    SELECT 'trigger', t.tgrelid::regclass::text || '.' || t.tgname::text,
      jsonb_build_object('enabled', t.tgenabled, 'definition', pg_get_triggerdef(t.oid),
        'comment', obj_description(t.oid, 'pg_trigger'))
      FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
      WHERE c.relnamespace = 'public'::regnamespace AND NOT t.tgisinternal
    UNION ALL
    SELECT 'trigger_order', c.relname::text,
      jsonb_agg(jsonb_build_object('name', t.tgname, 'type', t.tgtype) ORDER BY t.tgname)
      FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
      WHERE c.relnamespace = 'public'::regnamespace AND NOT t.tgisinternal
      GROUP BY c.relname
    UNION ALL
    SELECT 'enum_metadata', ty.typname::text,
      jsonb_build_object('owner', ty.typowner, 'comment', obj_description(ty.oid, 'pg_type'),
        'acl', (SELECT jsonb_agg(to_jsonb(x) ORDER BY x.grantor, x.grantee, x.privilege_type, x.is_grantable)
                  FROM aclexplode(coalesce(ty.typacl, acldefault('T', ty.typowner))) x))
      FROM pg_type ty WHERE ty.typnamespace = 'public'::regnamespace AND ty.typtype = 'e'
    UNION ALL
    SELECT 'schedule', j.jobid::text, to_jsonb(j) FROM cron.job j
    UNION ALL
    SELECT 'publication', pt.pubname::text || ' / ' || pt.schemaname::text || '.' || pt.tablename::text,
      to_jsonb(pt) FROM pg_publication_tables pt WHERE pt.schemaname = 'public'
  $metadata$;
  CREATE TEMP TABLE c2_metadata (phase text, kind text, name text, value jsonb) ON COMMIT DROP;
  EXECUTE 'INSERT INTO c2_metadata SELECT ''before'', m.* FROM (' || comparison_sql || ') m';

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

  -- Compare BEFORE allowing the transaction to finish. Enum OIDs/labels and
  -- refreshed materialized-view data are intentional changes, not metadata.
  EXECUTE 'INSERT INTO c2_metadata SELECT ''after'', m.* FROM (' || comparison_sql || ') m';
  SELECT count(*), string_agg(d.kind || ':' || d.name, '; ' ORDER BY d.kind, d.name)
    INTO difference_count, difference_names
    FROM (
      (SELECT kind, name, value FROM c2_metadata WHERE phase = 'before'
       EXCEPT SELECT kind, name, value FROM c2_metadata WHERE phase = 'after')
      UNION ALL
      (SELECT kind, name, value FROM c2_metadata WHERE phase = 'after'
       EXCEPT SELECT kind, name, value FROM c2_metadata WHERE phase = 'before')
    ) d;
  IF difference_count <> 0 THEN
    RAISE EXCEPTION 'C2 security/structure mismatch (%): %', difference_count, left(difference_names, 1800);
  END IF;
  IF (SELECT count(*) FROM c2_metadata WHERE phase = 'before') < 500 THEN
    RAISE EXCEPTION 'C2 metadata coverage unexpectedly small';
  END IF;

  FOR r IN SELECT * FROM c2_rows LOOP
    EXECUTE format('SELECT md5(coalesce(string_agg(to_jsonb(t)::text, E''\n'' ORDER BY t.id), '''')) FROM public.%I t',r.name) INTO fingerprint;
    IF fingerprint IS DISTINCT FROM r.fingerprint THEN RAISE EXCEPTION 'C2 changed data in %',r.name; END IF;
  END LOOP;
  IF (SELECT array_agg(enumlabel::text ORDER BY enumsortorder) FROM pg_enum WHERE enumtypid='public.recommendation_visibility'::regtype)
      IS DISTINCT FROM ARRAY['public','private'] THEN RAISE EXCEPTION 'C2 final enum check failed'; END IF;
END $c2$;
NOTIFY pgrst, 'reload schema';
-- Runtime test fixtures and assertions must be inserted here before execution.
-- This is not a passed or runtime-complete rehearsal.
ROLLBACK;
