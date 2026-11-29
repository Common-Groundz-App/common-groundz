CREATE FUNCTION public.get_owner_review_likes_batch(p_review_ids uuid[])
RETURNS TABLE(review_id uuid, like_count bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_uid uuid := auth.uid();
BEGIN
 IF v_uid IS NULL THEN RAISE EXCEPTION 'Authentication required' USING ERRCODE='42501'; END IF;
 IF pg_catalog.cardinality(p_review_ids) > 200 THEN RAISE EXCEPTION 'At most 200 review IDs per request' USING ERRCODE='22023'; END IF;
 -- Return explicit zero rows for eligible roots, never for unauthorized/ineligible IDs.
 RETURN QUERY
 SELECT r.id, pg_catalog.count(l.id)::bigint
 FROM public.reviews r
 LEFT JOIN public.review_likes l ON l.review_id=r.id AND l.user_id<>r.user_id
 WHERE r.id=ANY(p_review_ids) AND r.user_id=v_uid AND r.visibility='private' AND r.status='published'
 GROUP BY r.id;
END $$;
ALTER FUNCTION public.get_owner_review_likes_batch(uuid[]) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.get_owner_review_likes_batch(uuid[]) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_owner_review_likes_batch(uuid[]) TO authenticated;
COMMENT ON FUNCTION public.get_owner_review_likes_batch(uuid[]) IS 'Author-only aggregate historical Helpful totals for Private published roots; explicit zero proves current eligibility. No vote mutation or voter identities.';