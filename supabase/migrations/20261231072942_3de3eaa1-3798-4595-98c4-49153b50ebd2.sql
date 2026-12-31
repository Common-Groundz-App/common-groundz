DO $$
DECLARE n bigint;
BEGIN
  SELECT (SELECT count(*) FROM public.posts WHERE visibility::text = 'circle_only')
       + (SELECT count(*) FROM public.reviews WHERE visibility::text = 'circle_only')
       + (SELECT count(*) FROM public.reviews_backup WHERE visibility::text = 'circle_only')
       + (SELECT count(*) FROM public.recommendations_backup WHERE visibility::text = 'circle_only')
    INTO n;
  IF n <> 0 THEN
    RAISE EXCEPTION 'C1 aborted: % circle_only rows exist', n;
  END IF;
END $$;

DROP POLICY IF EXISTS "Users can view entities for circle_only posts they have access " ON public.post_entities;
DROP POLICY IF EXISTS "Users can view entities for circle_only posts they have access" ON public.post_entities;
DROP POLICY IF EXISTS "View mentions on circle posts with access" ON public.post_user_mentions;